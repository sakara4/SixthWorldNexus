/**
 * Sixth World Nexus – Gemensam Node-laddare för regelgrafen (`rule_graph/`).
 *
 * Stödjer både uppdelade domänmappar (`anchors/*.json`, `rules/*.json`) och
 * bakåtkompatibla enfilsregister (`anchor_registry.json`, `rules.json`) så att
 * både produktion, samtliga vakter och befintliga vaktsjälvtester fungerar sömlöst.
 */

import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

function compareAscii(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function isDirectory(p) {
  return existsSync(p) && statSync(p).isDirectory();
}

function loadJsonIfExists(filePath) {
  if (!existsSync(filePath)) return null;
  return JSON.parse(readFileSync(filePath, "utf8"));
}

/**
 * Tolkar historisk JSON från en Git-commit. Saknad fil (`null`/`undefined`) ger `null`,
 * medan korrupt JSON kastar ett explicit fel (får aldrig sväljas tyst).
 */
function parseJsonAtCommit(raw, commitHash, relPath) {
  if (raw === null || raw === undefined) return null;
  try {
    return JSON.parse(raw);
  } catch (err) {
    throw new Error(`Ogiltig JSON i "${relPath}" vid commit ${commitHash}: ${err.message}`, { cause: err });
  }
}

function listJsonFiles(dirPath) {
  if (!isDirectory(dirPath)) return [];
  return readdirSync(dirPath)
    .filter((name) => name.endsWith(".json"))
    .sort(compareAscii);
}

function loadShardedOrLegacy(ruleGraphDir, { shardDirName, legacyFileName, arrayKey, defaultSchemaVersion }) {
  const shardDir = path.join(ruleGraphDir, shardDirName);
  if (isDirectory(shardDir)) {
    const files = listJsonFiles(shardDir);
    const merged = [];
    let schemaVersion = defaultSchemaVersion;
    for (const file of files) {
      const doc = loadJsonIfExists(path.join(shardDir, file));
      if (!doc || !Array.isArray(doc[arrayKey])) {
        throw new Error(`Ogiltig shard-fil "${path.join(shardDirName, file)}": saknar array "${arrayKey}".`);
      }
      if (doc.schemaVersion && schemaVersion === defaultSchemaVersion) {
        schemaVersion = doc.schemaVersion;
      }
      for (const item of doc[arrayKey]) {
        merged.push(item);
      }
    }
    return { schemaVersion, [arrayKey]: merged };
  }

  return loadJsonIfExists(path.join(ruleGraphDir, legacyFileName));
}

export function loadAnchors(ruleGraphDir) {
  return loadShardedOrLegacy(ruleGraphDir, {
    shardDirName: "anchors",
    legacyFileName: "anchor_registry.json",
    arrayKey: "anchors",
    defaultSchemaVersion: "1.1"
  });
}

export function loadRules(ruleGraphDir) {
  return loadShardedOrLegacy(ruleGraphDir, {
    shardDirName: "rules",
    legacyFileName: "rules.json",
    arrayKey: "rules",
    defaultSchemaVersion: "1.0"
  });
}

export function loadRuleGraph(ruleGraphDir) {
  return {
    anchors: loadAnchors(ruleGraphDir),
    rules: loadRules(ruleGraphDir),
    conflicts: loadJsonIfExists(path.join(ruleGraphDir, "source_conflicts.json")),
    sources: loadJsonIfExists(path.join(ruleGraphDir, "source_registry.json")),
    contracts: loadJsonIfExists(path.join(ruleGraphDir, "data_contracts.json"))
  };
}

/**
 * Kontrollerar att `manifest.json` (som används av webbläsarladdaren) stämmer
 * exakt överens med de faktiska shard-filerna i `anchors/` och `rules/`.
 */
export function validateRuleGraphManifest(ruleGraphDir) {
  const issues = [];
  const hasAnchorShards = isDirectory(path.join(ruleGraphDir, "anchors"));
  const hasRuleShards = isDirectory(path.join(ruleGraphDir, "rules"));
  if (!hasAnchorShards && !hasRuleShards) {
    return issues;
  }

  const manifestPath = path.join(ruleGraphDir, "manifest.json");
  const manifest = loadJsonIfExists(manifestPath);
  if (!manifest || typeof manifest !== "object") {
    issues.push({
      code: "MISSING_RULE_GRAPH_MANIFEST",
      message: `Saknar manifest.json på ${manifestPath} trots uppdelad anchors/- eller rules/-mapp.`
    });
    return issues;
  }

  const sections = [
    { key: "anchors", dir: "anchors", enabled: hasAnchorShards },
    { key: "rules", dir: "rules", enabled: hasRuleShards }
  ];

  for (const sec of sections) {
    if (!sec.enabled) continue;
    const diskFiles = new Set(
      listJsonFiles(path.join(ruleGraphDir, sec.dir)).map((f) => `${sec.dir}/${f}`)
    );
    const listed = Array.isArray(manifest[sec.key]) ? manifest[sec.key] : [];
    const listedSet = new Set(listed);

    for (const rel of diskFiles) {
      if (!listedSet.has(rel)) {
        issues.push({
          code: "MANIFEST_MISSING_SHARD",
          section: sec.key,
          file: rel,
          message: `Shard-filen "${rel}" finns på disk men saknas i rule_graph/manifest.json.`
        });
      }
    }
    for (const rel of listedSet) {
      if (!diskFiles.has(rel)) {
        issues.push({
          code: "MANIFEST_UNKNOWN_SHARD",
          section: sec.key,
          file: rel,
          message: `rule_graph/manifest.json refererar till "${rel}" som inte finns på disk.`
        });
      }
    }
  }

  return issues;
}

/**
 * Uppdaterar regelposter på plats i antingen berörda shard-filer (`rules/*.json`)
 * eller legacy-filen `rules.json`. Returnerar sökvägarna till ändrade filer.
 */
export function updateRulesInPlace(ruleGraphDir, mutatorFn) {
  const touchedFiles = [];
  const shardDir = path.join(ruleGraphDir, "rules");

  if (isDirectory(shardDir)) {
    for (const file of listJsonFiles(shardDir)) {
      const fullPath = path.join(shardDir, file);
      const doc = loadJsonIfExists(fullPath);
      if (!doc || !Array.isArray(doc.rules)) continue;
      let dirty = false;
      for (const rule of doc.rules) {
        if (mutatorFn(rule) === true) {
          dirty = true;
        }
      }
      if (dirty) {
        writeFileSync(fullPath, `${JSON.stringify(doc, null, 2)}\n`, "utf8");
        touchedFiles.push(fullPath);
      }
    }
    return touchedFiles;
  }

  const legacyPath = path.join(ruleGraphDir, "rules.json");
  const doc = loadJsonIfExists(legacyPath);
  if (!doc || !Array.isArray(doc.rules)) return touchedFiles;

  let dirty = false;
  for (const rule of doc.rules) {
    if (mutatorFn(rule) === true) {
      dirty = true;
    }
  }
  if (dirty) {
    writeFileSync(legacyPath, `${JSON.stringify(doc, null, 2)}\n`, "utf8");
    touchedFiles.push(legacyPath);
  }
  return touchedFiles;
}

function loadShardedOrLegacyAtCommit(gitProvider, commitHash, relRuleGraphDir, { shardDirName, legacyFileName, arrayKey }) {
  const prefix = relRuleGraphDir ? `${relRuleGraphDir}/` : "";
  const relShardDir = `${prefix}${shardDirName}`;

  if (typeof gitProvider.listFilesAtCommit === "function") {
    const listed = gitProvider.listFilesAtCommit(commitHash, relShardDir) ?? [];
    const jsonPaths = listed.filter((p) => p.endsWith(".json")).sort(compareAscii);
    if (jsonPaths.length > 0) {
      const merged = [];
      for (const relFile of jsonPaths) {
        const doc = parseJsonAtCommit(
          gitProvider.getFileAtCommit(commitHash, relFile),
          commitHash,
          relFile
        );
        for (const item of doc?.[arrayKey] ?? []) {
          merged.push(item);
        }
      }
      return merged;
    }
  }

  const legacyRelPath = `${prefix}${legacyFileName}`;
  const legacyDoc = parseJsonAtCommit(
    gitProvider.getFileAtCommit(commitHash, legacyRelPath),
    commitHash,
    legacyRelPath
  );
  return Array.isArray(legacyDoc?.[arrayKey]) ? legacyDoc[arrayKey] : [];
}

/**
 * Läser ankarpunkter, regler och konflikter ur en historisk Git-commit för Vakt 5.
 * Klarar sömlöst övergången från äldre monolitiska commits till uppdelade shards.
 */
export function loadRuleGraphAtCommit(gitProvider, commitHash, relRuleGraphDir = "rule_graph") {
  const normDir = String(relRuleGraphDir ?? "").replace(/\\/g, "/").replace(/\/+$/, "");
  const prefix = normDir ? `${normDir}/` : "";

  const anchors = loadShardedOrLegacyAtCommit(gitProvider, commitHash, normDir, {
    shardDirName: "anchors",
    legacyFileName: "anchor_registry.json",
    arrayKey: "anchors"
  });
  const rules = loadShardedOrLegacyAtCommit(gitProvider, commitHash, normDir, {
    shardDirName: "rules",
    legacyFileName: "rules.json",
    arrayKey: "rules"
  });
  const conflictsRelPath = `${prefix}source_conflicts.json`;
  const conflictsDoc = parseJsonAtCommit(
    gitProvider.getFileAtCommit(commitHash, conflictsRelPath),
    commitHash,
    conflictsRelPath
  );
  const conflicts = Array.isArray(conflictsDoc?.conflicts) ? conflictsDoc.conflicts : [];

  return { anchors, rules, conflicts };
}
