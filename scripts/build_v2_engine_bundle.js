// @ts-check
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { loadRuleGraph } from "../engine/core/rule_graph_loader.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function collectModulesTopologically(entryFile, visited = new Set(), ordered = []) {
  const absPath = path.resolve(entryFile);
  if (visited.has(absPath)) return ordered;
  visited.add(absPath);

  const src = fs.readFileSync(absPath, "utf8");
  const importRegex = /^\s*import\s+(?:[\s\S]*?\s+from\s+)?["'](\.[^"']+)["']\s*;?/gm;
  let match;
  while ((match = importRegex.exec(src)) !== null) {
    const relSpec = match[1];
    const depPath = path.resolve(path.dirname(absPath), relSpec);
    collectModulesTopologically(depPath, visited, ordered);
  }

  ordered.push(absPath);
  return ordered;
}

function transformModuleForInlineBundle(absPath) {
  const relId = path.relative(ROOT, absPath).replace(/\\/g, "/");
  let src = fs.readFileSync(absPath, "utf8");

  // 1. Stubba eventuella node:-imports för webbläsarläge
  src = src.replace(
    /^\s*import\s+([\s\S]*?)\s+from\s+["']node:[^"']+["']\s*;?/gm,
    () => "const {} = {};"
  );

  // 2. Ersätt relativa imports med läsning ur __swn_modules
  src = src.replace(
    /^\s*import\s+([\s\S]*?)\s+from\s+["'](\.[^"']+)["']\s*;?/gm,
    (_, clause, relSpec) => {
      const targetAbs = path.resolve(path.dirname(absPath), relSpec);
      const targetId = path.relative(ROOT, targetAbs).replace(/\\/g, "/");
      const trimmed = clause.trim();
      if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
        const inner = trimmed
          .slice(1, -1)
          .replace(/\b([A-Za-z0-9_$]+)\s+as\s+([A-Za-z0-9_$]+)/g, "$1: $2");
        return "const { " + inner + " } = __swn_modules[" + JSON.stringify(targetId) + "];";
      }
      return "const " + trimmed + " = __swn_modules[" + JSON.stringify(targetId) + "].default;";
    }
  );

  const exportedSymbols = [];

  // 3. Fånga export-deklarationer
  src = src.replace(
    /^\s*export\s+(async\s+function|function|class|const|let|var)\s+([A-Za-z0-9_$]+)/gm,
    (_, kind, name) => {
      exportedSymbols.push({ exported: name, local: name });
      return kind + " " + name;
    }
  );

  src = src.replace(/^\s*export\s*\{([^}]+)\}\s*;?/gm, (_, listStr) => {
    for (const part of listStr.split(",")) {
      const t = part.trim();
      if (!t) continue;
      const asMatch = /^([A-Za-z0-9_$]+)\s+as\s+([A-Za-z0-9_$]+)$/.exec(t);
      if (asMatch) {
        exportedSymbols.push({ local: asMatch[1], exported: asMatch[2] });
      } else {
        exportedSymbols.push({ local: t, exported: t });
      }
    }
    return "";
  });

  const exportLines = exportedSymbols
    .map((s) => s.exported + ": " + s.local)
    .join(", ");

  return [
    "// === Module: " + relId + " ===",
    "__swn_modules[" + JSON.stringify(relId) + "] = (() => {",
    src,
    "  return { " + exportLines + " };",
    "})();"
  ].join("\n");
}

function build() {
  const t0 = Date.now();
  const rawGraph = loadRuleGraph(path.join(ROOT, "rule_graph"));
  const multProfile = JSON.parse(
    fs.readFileSync(path.join(ROOT, "rule_profiles", "campaign_pilot_multiplicative.json"), "utf8")
  );

  // Trimma icke-runtime verifieringsmetadata (verbatim bokcitat, quoteHash, verifiedCommit)
  // ur den distribuerade bundlen så den blir både mindre och fri från bokcitat.
  const rawRules = rawGraph.rules.rules ?? rawGraph.rules;
  const slimRules = rawRules.map((rule) => {
    const out = { ...rule };
    delete out.verifiedCommit;
    delete out.notes;
    if (Array.isArray(out.evidence)) {
      out.evidence = out.evidence.map((ev) => {
        if (!ev || typeof ev !== "object") return ev;
        const slimEv = {};
        if (ev.evidenceId !== undefined) slimEv.evidenceId = ev.evidenceId;
        if (ev.bookId !== undefined) slimEv.bookId = ev.bookId;
        if (ev.page !== undefined) slimEv.page = ev.page;
        return slimEv;
      });
    }
    return out;
  });

  const catalogs = {
    anchors: rawGraph.anchors.anchors ?? rawGraph.anchors,
    rules: slimRules,
    conflicts: rawGraph.conflicts.conflicts ?? rawGraph.conflicts,
    sources: rawGraph.sources.sources ?? rawGraph.sources
  };

  const entryFile = path.join(ROOT, "engine", "v2_calculator_bridge.js");
  const modules = collectModulesTopologically(entryFile);
  const bundledModules = modules.map(transformModuleForInlineBundle).join("\n\n");

  const outputCode = [
    "/**",
    " * Sixth World Nexus (v2) - Standalone Deterministic Calculator Bundle",
    " * Exponerar window.SR5Calculator.compute() direkt till V1:s AppStore.",
    " */",
    "(function() {",
    "  const __swn_modules = Object.create(null);",
    bundledModules,
    "  const { createEngine } = __swn_modules[\"engine/core/anchor_resolver.js\"];",
    "  const { createV2CalculatorBridge } = __swn_modules[\"engine/v2_calculator_bridge.js\"];",
    "",
    "  const catalogs = " + JSON.stringify(catalogs).replace(/</g, "\\u003c") + ";",
    "  const defaultProfile = " + JSON.stringify(multProfile).replace(/</g, "\\u003c") + ";",
    "",
    "  let activeEngine = createEngine(defaultProfile, catalogs);",
    "  let bridge = createV2CalculatorBridge(activeEngine, catalogs, window.SR5_MASTER_DB || window.SR5_DATABASE || null);",
    "",
    "  window.SR5Calculator = {",
    "    compute(character, registry) {",
    "      return bridge.compute(character, registry || window.SR5Registry || null);",
    "    },",
    "    resolveAction(computedSheet, characterState, actionContext, runOptions) {",
    "      return bridge.resolveAction(computedSheet, characterState, actionContext, runOptions);",
    "    },",
    "    rebuildWithProfile(newProfile) {",
    "      activeEngine = createEngine(newProfile, catalogs);",
    "      bridge = createV2CalculatorBridge(activeEngine, catalogs, window.SR5_MASTER_DB || window.SR5_DATABASE || null);",
    "    },",
    "    getDefaultProfile() {",
    "      return JSON.parse(JSON.stringify(defaultProfile));",
    "    },",
    "    getEngine() { return activeEngine; },",
    "    getCatalogs() { return catalogs; }",
    "  };",
    "",
    "  console.log(\"[SWN v2] Deterministic Engine Bridge loaded: window.SR5Calculator ready.\");",
    "})();"
  ].join("\n");

  const outPath = path.join(ROOT, "engine", "v2_calculator_bundle.js");
  fs.writeFileSync(outPath, outputCode, "utf8");

  const kb = (Buffer.byteLength(outputCode, "utf8") / 1024).toFixed(1);
  console.log(`[PASS] Built engine/v2_calculator_bundle.js (${modules.length} modules, ${kb} KB, ${Date.now() - t0} ms)`);
}

build();
