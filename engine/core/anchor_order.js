/**
 * Sixth World Nexus – Topologisk exekveringsordning för ankarpunkter
 * Härleder beroendegrafen ur baseSource, dynamiska gränser, aggregat och
 * regler (predikat + valueExpr) och ordnar ankarpunkterna så att varje
 * beroende alltid beräknas före den som läser det. `phase` är kvar som
 * grov semantisk spärr (ingen läsning från en senare fas, se Vakt 2) men är
 * inte längre den enda ordningsnyckeln: läsning inom samma fas är tillåten
 * så länge grafen är acyklisk. Oberoende ankarpunkter ordnas stabilt efter
 * (fas, anchorId), vilket ger exakt samma ordning som tidigare när inga
 * beroenden finns inom en fas.
 */

export class AnchorDependencyCycleError extends Error {
  constructor(cycle) {
    super(`Beroendecykel mellan ankarpunkter: ${[...cycle, cycle[0]].join(" -> ")}.`);
    this.name = "AnchorDependencyCycleError";
    this.cycle = cycle;
  }
}

/**
 * Bygger förfaderskedjan [self, parent, grandparent, ...] för varje ankarpunkt.
 */
export function buildAncestorChains(anchorsById) {
  const chains = new Map();
  for (const anchorId of anchorsById.keys()) {
    const chain = [];
    const seen = new Set();
    let cursor = anchorId;
    while (cursor) {
      if (seen.has(cursor)) {
        throw new Error(`Cyklicitet upptäckt i anchor_registry vid "${cursor}".`);
      }
      seen.add(cursor);
      chain.push(cursor);
      cursor = anchorsById.get(cursor)?.parentAnchorId ?? null;
    }
    chains.set(anchorId, chain);
  }
  return chains;
}

/**
 * Avgör om en regel (via targetAnchorId + excludeAnchors) träffar en ankarpunkt
 * givet dess förfaderskedja. Exkludering gäller om ankarpunkten själv eller
 * någon mellanliggande nod under målet är exkluderad.
 */
export function ruleAppliesToAnchor(rule, ancestorChain) {
  const targetId = rule?.effect?.targetAnchorId;
  if (!targetId) return false;
  const matchIdx = ancestorChain.indexOf(targetId);
  if (matchIdx === -1) return false;

  const excluded = rule?.effect?.excludeAnchors ?? [];
  if (excluded.length === 0) return true;
  return !ancestorChain.slice(0, matchIdx).some((id) => excluded.includes(id));
}

/**
 * Indexerar vilka regler som träffar varje ankarpunkt (målet självt eller en
 * förfader, med excludeAnchors). Listorna behåller reglernas ordning i `rules`,
 * eftersom upplösaren är ordningskänslig (sista base-regeln vinner, trace-ordning).
 */
export function indexRulesByAnchor(anchors, rules, ancestorChains) {
  const rulesByTarget = new Map();
  rules.forEach((rule, idx) => {
    const targetId = rule?.effect?.targetAnchorId;
    if (!targetId) return;
    if (!rulesByTarget.has(targetId)) rulesByTarget.set(targetId, []);
    rulesByTarget.get(targetId).push({ rule, idx });
  });

  const index = new Map();
  for (const anchor of anchors) {
    const chain = ancestorChains.get(anchor.anchorId) ?? [anchor.anchorId];
    const hits = [];
    for (const ancestorId of chain) {
      for (const entry of rulesByTarget.get(ancestorId) ?? []) {
        if (ruleAppliesToAnchor(entry.rule, chain)) hits.push(entry);
      }
    }
    hits.sort((a, b) => a.idx - b.idx);
    index.set(anchor.anchorId, hits.map((h) => h.rule));
  }
  return index;
}

// Strukturell genomgång utan validering: AST-validering rapporteras separat av Vakt 2.
function collectAnchorRefs(node, out) {
  if (Array.isArray(node)) {
    for (const item of node) collectAnchorRefs(item, out);
    return out;
  }
  if (node === null || typeof node !== "object") {
    return out;
  }
  for (const [key, value] of Object.entries(node)) {
    if (key === "anchor" && typeof value === "string") {
      out.add(value);
    } else {
      collectAnchorRefs(value, out);
    }
  }
  return out;
}

function anchorOwnDependencies(anchor) {
  const deps = new Set();
  const src = anchor.baseSource;
  if (src?.kind === "formula" && src.expr !== undefined) {
    collectAnchorRefs(src.expr, deps);
  } else if (src?.kind === "aggregate" && typeof src.childAnchorId === "string") {
    deps.add(src.childAnchorId);
  }
  for (const boundKey of ["min", "max"]) {
    const bound = anchor.bounds?.[boundKey];
    if (bound && typeof bound === "object" && typeof bound.anchor === "string") {
      deps.add(bound.anchor);
    }
  }
  return deps;
}

function ruleDependencies(rule) {
  const deps = new Set();
  const predicate = rule?.predicate;
  if (predicate?.expression !== undefined) {
    collectAnchorRefs(predicate.expression, deps);
  }
  for (const cond of predicate?.conditionalRequiredFacts ?? []) {
    collectAnchorRefs(cond?.when, deps);
  }
  if (rule?.effect?.valueExpr !== undefined && rule?.effect?.valueExpr !== null) {
    collectAnchorRefs(rule.effect.valueExpr, deps);
  }
  return deps;
}

/**
 * Returnerar Map<anchorId, Set<anchorId>> med varje ankarpunkts direkta beroenden.
 */
export function buildAnchorDependencies(allAnchors, rules = []) {
  const anchorsById = new Map(allAnchors.map((a) => [a.anchorId, a]));
  const chains = buildAncestorChains(anchorsById);

  const rulesByTarget = new Map();
  for (const rule of rules) {
    const targetId = rule?.effect?.targetAnchorId;
    if (!targetId) continue;
    if (!rulesByTarget.has(targetId)) rulesByTarget.set(targetId, []);
    rulesByTarget.get(targetId).push({ rule, deps: ruleDependencies(rule) });
  }

  const dependencies = new Map();
  for (const anchor of allAnchors) {
    const deps = anchorOwnDependencies(anchor);
    const chain = chains.get(anchor.anchorId);
    for (const ancestorId of chain) {
      for (const { rule, deps: ruleDeps } of rulesByTarget.get(ancestorId) ?? []) {
        if (!ruleAppliesToAnchor(rule, chain)) continue;
        for (const d of ruleDeps) deps.add(d);
      }
    }
    dependencies.set(anchor.anchorId, deps);
  }
  return dependencies;
}

function compareAnchors(a, b) {
  return a.phase - b.phase || a.anchorId.localeCompare(b.anchorId);
}

function insertSorted(list, item) {
  let lo = 0;
  let hi = list.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (compareAnchors(list[mid], item) <= 0) lo = mid + 1;
    else hi = mid;
  }
  list.splice(lo, 0, item);
}

function extractCycle(remainingIds, dependencies) {
  // Varje kvarvarande nod har minst ett kvarvarande beroende, så vandringen når alltid en cykel.
  const path = [];
  const indexInPath = new Map();
  let cursor = [...remainingIds].sort()[0];
  while (!indexInPath.has(cursor)) {
    indexInPath.set(cursor, path.length);
    path.push(cursor);
    cursor = [...dependencies.get(cursor)].filter((d) => remainingIds.has(d)).sort()[0];
  }
  return path.slice(indexInPath.get(cursor));
}

/**
 * Ordnar targetAnchors topologiskt (Kahn) med stabil (fas, anchorId)-ordning
 * mellan oberoende noder. Beroenden till ankarpunkter utanför targetAnchors
 * (t.ex. redan beräknade sheet_static-värden vid resolveAction) ignoreras.
 * Kastar AnchorDependencyCycleError vid cykel.
 */
export function orderAnchors(targetAnchors, { allAnchors = targetAnchors, rules = [] } = {}) {
  const dependencies = buildAnchorDependencies(allAnchors, rules);
  const targetsById = new Map(targetAnchors.map((a) => [a.anchorId, a]));

  const inDegree = new Map();
  const dependents = new Map();
  for (const anchorId of targetsById.keys()) {
    const localDeps = [...(dependencies.get(anchorId) ?? [])].filter((d) => targetsById.has(d));
    inDegree.set(anchorId, localDeps.length);
    for (const d of localDeps) {
      if (!dependents.has(d)) dependents.set(d, []);
      dependents.get(d).push(anchorId);
    }
  }

  const ready = [];
  for (const anchor of targetAnchors) {
    if (inDegree.get(anchor.anchorId) === 0) insertSorted(ready, anchor);
  }

  const ordered = [];
  while (ready.length > 0) {
    const next = ready.shift();
    ordered.push(next);
    for (const dependentId of dependents.get(next.anchorId) ?? []) {
      const remaining = inDegree.get(dependentId) - 1;
      inDegree.set(dependentId, remaining);
      if (remaining === 0) insertSorted(ready, targetsById.get(dependentId));
    }
  }

  if (ordered.length < targetsById.size) {
    const orderedIds = new Set(ordered.map((a) => a.anchorId));
    const remainingIds = new Set([...targetsById.keys()].filter((id) => !orderedIds.has(id)));
    throw new AnchorDependencyCycleError(extractCycle(remainingIds, dependencies));
  }

  return ordered;
}
