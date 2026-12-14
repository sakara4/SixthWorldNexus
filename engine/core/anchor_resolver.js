/**
 * Sixth World Nexus – 7-Step Anchor Resolver (No-Regret Architecture v1.1)
 * Exekverar ankarpunkter strikt efter fas (1–7), tillämpar de 7 räknestegen
 * i exakt rationell aritmetik, hanterar boolean/enum/roll_parameter, sprider
 * intervall linjärt nedströms och returnerar alltid fulla AnchorResult-kuvert.
 */

import {
  applyRoundingRational,
  isRational,
  ratAdd,
  ratCmp,
  ratMul,
  ratSub,
  ratToNumber,
  toRational
} from "./fixed_point.js";
import {
  evaluateAst,
  evaluatePredicate,
  extractAstReferences,
  resolveFactPath
} from "./ast_evaluator.js";
import {
  buildEntityContext,
  getBoundInstancesForRule,
  getScopeEntities
} from "./entity_graph.js";
import {
  compileProfile,
  getResolvedConflictPolicy
} from "./profile_loader.js";
import {
  aggregateAnchorResultsExact,
  deduplicateBlockers,
  evaluateAstIntervalExact,
  isCollapsed,
  isUnbounded,
  makeInterval,
  makeRatInterval,
  resultToRatInterval,
  UNBOUNDED_INTERVAL
} from "./interval_propagator.js";
import { buildAncestorChains, indexRulesByAnchor, orderAnchors } from "./anchor_order.js";

const NUMERIC_VALUE_KINDS = new Set(["integer", "fixed_decimal"]);
const EMPTY_ARRAY = Object.freeze([]);
const EMPTY_MATCH_RESULT = Object.freeze({
  matched: EMPTY_ARRAY,
  missingFactBlockers: EMPTY_ARRAY,
  predicateConflictBlockers: EMPTY_ARRAY
});
const EMPTY_BY_OP = Object.freeze({
  base: EMPTY_ARRAY,
  substitute_component: EMPTY_ARRAY,
  multiply: EMPTY_ARRAY,
  add_modifier: EMPTY_ARRAY,
  hard_override: EMPTY_ARRAY
});

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function normalizeList(data, key) {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data[key])) return data[key];
  return [];
}

// --- Exakt BigInt-rationell aritmetik för Steg 1–6 (ingen mellanavrundning) ---

const toRat = toRational;

// Gränsyta: trace och AnchorResult bär JS-number (JSON-serialiserbart), aldrig BigInt.
function numericToBoundary(value) {
  return isRational(value) ? ratToNumber(value) : value;
}

function rangeToBoundary(range) {
  if (isUnbounded(range)) return null;
  return range ? { min: numericToBoundary(range.min), max: numericToBoundary(range.max) } : range;
}

function toTraceValue(res) {
  return res.status === "ok" ? numericToBoundary(res.value) : rangeToBoundary(res.provisionalRange);
}

function ratMin(list) {
  return list.reduce((best, cur) => (ratCmp(cur, best) < 0 ? cur : best));
}

function ratMax(list) {
  return list.reduce((best, cur) => (ratCmp(cur, best) > 0 ? cur : best));
}

// Hjälpare över exakta intervall. UNBOUNDED_INTERVAL (konflikt utan spann) smittar alltid.
function ivUnion(list) {
  if (list.some(isUnbounded)) return UNBOUNDED_INTERVAL;
  return { min: ratMin(list.map((iv) => iv.min)), max: ratMax(list.map((iv) => iv.max)) };
}

function ivPointwise(list, pick) {
  if (list.some(isUnbounded)) return UNBOUNDED_INTERVAL;
  return { min: pick(list.map((iv) => iv.min)), max: pick(list.map((iv) => iv.max)) };
}

function ratIvAdd(a, b) {
  if (isUnbounded(a) || isUnbounded(b)) return UNBOUNDED_INTERVAL;
  return { min: ratAdd(a.min, b.min), max: ratAdd(a.max, b.max) };
}

function ratIvMulScalar(iv, factorRat) {
  if (isUnbounded(iv)) return UNBOUNDED_INTERVAL;
  const p1 = ratMul(iv.min, factorRat);
  const p2 = ratMul(iv.max, factorRat);
  return ratCmp(p1, p2) <= 0 ? { min: p1, max: p2 } : { min: p2, max: p1 };
}

function ratIvMul(a, b) {
  if (isUnbounded(a) || isUnbounded(b)) return UNBOUNDED_INTERVAL;
  const products = [
    ratMul(a.min, b.min),
    ratMul(a.min, b.max),
    ratMul(a.max, b.min),
    ratMul(a.max, b.max)
  ];
  return { min: ratMin(products), max: ratMax(products) };
}

function ratIvSub(a, b) {
  if (isUnbounded(a) || isUnbounded(b)) return UNBOUNDED_INTERVAL;
  return { min: ratSub(a.min, b.max), max: ratSub(a.max, b.min) };
}

function ratIvClamp(iv, minIv, maxIv) {
  if (isUnbounded(iv) || isUnbounded(minIv) || isUnbounded(maxIv)) return UNBOUNDED_INTERVAL;
  let lo = iv.min;
  let hi = iv.max;
  if (minIv) {
    lo = ratCmp(lo, minIv.min) >= 0 ? lo : minIv.min;
    hi = ratCmp(hi, minIv.max) >= 0 ? hi : minIv.max;
  }
  if (maxIv) {
    lo = ratCmp(lo, maxIv.min) <= 0 ? lo : maxIv.min;
    hi = ratCmp(hi, maxIv.max) <= 0 ? hi : maxIv.max;
  }
  return ratCmp(lo, hi) <= 0 ? { min: lo, max: hi } : { min: hi, max: lo };
}

// --- Hjälpare för overrideTag och ankarpunktshierarki ---

function mergeOverrideTag(current, incoming) {
  if (current === "house_rule" || incoming === "house_rule") return "house_rule";
  if (current === "table_override" || incoming === "table_override") return "table_override";
  return null;
}

function buildEnvelope({
  anchorId,
  status,
  value = null,
  precisionScale = 1,
  provisionalRange = null,
  overrideTag = null,
  trace = [],
  blockers = []
}) {
  return {
    anchorId,
    status,
    value,
    precisionScale,
    provisionalRange,
    overrideTag,
    trace,
    blockers: deduplicateBlockers(blockers)
  };
}

// --- Multiplikatorupplösning (Steg 3) ---

function evaluateMultiplierItems(multipliers, resolvedAnchors) {
  const entries = [];
  const blockers = [];
  let upstreamUnresolved = false;
  let overrideTag = null;

  for (const item of multipliers) {
    const evalRes = evaluateEffectNumeric(item.rule.effect, item.facts, resolvedAnchors);
    if (evalRes.status === "unknown") {
      return { status: "unknown", blockers: evalRes.blockers };
    }
    if (evalRes.status === "unresolved") {
      upstreamUnresolved = true;
      blockers.push(...(evalRes.blockers ?? []));
    }
    overrideTag = mergeOverrideTag(overrideTag, item.rule._overrideTag);
    entries.push({
      item,
      factorIv: resultToRatInterval(evalRes),
      traceFactor: toTraceValue(evalRes)
    });
  }

  return { status: "ok", entries, blockers, upstreamUnresolved, overrideTag };
}

function computeCombinedMultiplierFactor(evaluatedEntries, policyMode) {
  const oneIv = makeRatInterval(1, 1);

  if (policyMode === "multiply_sequential") {
    let acc = oneIv;
    for (const entry of evaluatedEntries) {
      acc = ratIvMul(acc, entry.factorIv);
    }
    return acc;
  }

  if (policyMode === "add_offsets_to_grade") {
    let acc = oneIv;
    for (const entry of evaluatedEntries) {
      const eff = entry.item.rule.effect;
      const offsetIv =
        eff.offset !== undefined && eff.offset !== null
          ? makeRatInterval(eff.offset, eff.offset)
          : ratIvSub(entry.factorIv, oneIv);
      acc = ratIvAdd(acc, offsetIv);
    }
    return acc;
  }

  if (policyMode === "grade_times_summed_discounts") {
    let gradeFactorIv = oneIv;
    let discountSumIv = oneIv;
    for (const entry of evaluatedEntries) {
      const eff = entry.item.rule.effect;
      if (eff.multiplierRole === "grade") {
        gradeFactorIv = ratIvMul(gradeFactorIv, entry.factorIv);
      } else {
        const offsetIv =
          eff.offset !== undefined && eff.offset !== null
            ? makeRatInterval(eff.offset, eff.offset)
            : ratIvSub(entry.factorIv, oneIv);
        discountSumIv = ratIvAdd(discountSumIv, offsetIv);
      }
    }
    return ratIvMul(gradeFactorIv, discountSumIv);
  }

  throw new RangeError(`Okänd combineMultipliers-policy: "${String(policyMode)}".`);
}

function findSharedConflict(items, compiledProfile, anchorId) {
  const refIds = new Set();
  for (const item of items) {
    const ref = item.rule?.compatibility?.effectResolutionRef;
    if (ref) {
      const c = compiledProfile.conflictsById.get(ref);
      if (c && (!c.affectedAnchors || c.affectedAnchors.includes(anchorId))) {
        refIds.add(ref);
      }
    }
    for (const c of compiledProfile.conflictsByRuleId.get(item.rule.ruleId) ?? []) {
      if (!c.affectedAnchors || c.affectedAnchors.includes(anchorId)) {
        refIds.add(c.conflictId);
      }
    }
  }

  // En konfliktpost får bara avgöra om den täcker samtliga konkurrerande regler
  // (via affectedRules eller regelns effectResolutionRef). Annars skulle dess val
  // tyst tillämpas även på regler den aldrig beskriver.
  const covers = (conflict, item) =>
    (conflict.affectedRules ?? []).includes(item.rule.ruleId) ||
    item.rule?.compatibility?.effectResolutionRef === conflict.conflictId;

  for (const conflictId of refIds) {
    const conflict = compiledProfile.conflictsById.get(conflictId);
    if (conflict && items.every((item) => covers(conflict, item))) {
      return conflict;
    }
  }
  return null;
}

// --- Utvärdera predikat för alla matchande regler (Steg A) ---

function evaluateMatchingRules({
  anchor,
  candidateRules,
  state,
  selfEntity,
  actionContext,
  resolvedAnchors,
  runtimeOptions,
  baseEntityCtx = null,
  boundInstancesByRuleId = null
}) {
  if (!candidateRules || candidateRules.length === 0) {
    return EMPTY_MATCH_RESULT;
  }
  let matched = null;
  let missingFactBlockers = null;
  let predicateConflictBlockers = null;
  const character = state?.character ?? null;

  // candidateRules är förfiltrerade via indexRulesByAnchor (mål/förfader + excludeAnchors)
  for (let rIdx = 0; rIdx < candidateRules.length; rIdx += 1) {
    const rule = candidateRules[rIdx];
    const op = rule?.effect?.operation;
    if (op !== "base" && Array.isArray(anchor.allowedOperations) && !anchor.allowedOperations.includes(op)) {
      throw new Error(
        `Regeln "${rule.ruleId}" försöker köra otillåten operation "${op}" på ankarpunkt "${anchor.anchorId}".`
      );
    }

    // Parameteriserad mall (Avsnitt 11.2): evalueras endast mot karaktärens bundna instanser
    const isTemplate = rule.paramsSchema !== null && rule.paramsSchema !== undefined;
    if (isTemplate) {
      // O(1) snabbspår: saknar karaktären bundna instanser för denna regel hoppar vi över direkt
      if (boundInstancesByRuleId && !boundInstancesByRuleId.has(rule.ruleId)) {
        continue;
      }
      const instances = getBoundInstancesForRule(character, rule);
      if (instances.length === 0) {
        continue;
      }

      for (let i = 0; i < instances.length; i += 1) {
        const instance = instances[i];
        const entityCtx = buildEntityContext(
          state,
          { self: selfEntity, instance, actionContext },
          runtimeOptions
        );

        const predRes = evaluatePredicate(rule.predicate, {
          facts: entityCtx.facts,
          anchors: resolvedAnchors
        });

        if (predRes.state === "unknown") {
          if (!missingFactBlockers) missingFactBlockers = [];
          for (const mf of predRes.missingFacts) {
            missingFactBlockers.push({
              kind: "missing_fact",
              factKey: mf.factKey,
              prompt: mf.prompt,
              ruleId: rule.ruleId
            });
          }
          continue;
        }

        if (predRes.state === "unresolved") {
          if (!predicateConflictBlockers) predicateConflictBlockers = [];
          for (const cb of predRes.conflictBlockers ?? []) {
            predicateConflictBlockers.push(cb);
          }
          continue;
        }

        if (predRes.state === "true") {
          if (!matched) matched = [];
          matched.push({ rule, instance, facts: entityCtx.facts });
        }
      }
      continue;
    }

    // Icke-parameteriserad regel: återanvänd färdigbyggd entityCtx (instance === null)
    const entityCtx =
      baseEntityCtx ??
      buildEntityContext(state, { self: selfEntity, instance: null, actionContext }, runtimeOptions);

    const predRes = evaluatePredicate(rule.predicate, {
      facts: entityCtx.facts,
      anchors: resolvedAnchors
    });

    if (predRes.state === "unknown") {
      if (!missingFactBlockers) missingFactBlockers = [];
      for (const mf of predRes.missingFacts) {
        missingFactBlockers.push({
          kind: "missing_fact",
          factKey: mf.factKey,
          prompt: mf.prompt,
          ruleId: rule.ruleId
        });
      }
      continue;
    }

    if (predRes.state === "unresolved") {
      if (!predicateConflictBlockers) predicateConflictBlockers = [];
      for (const cb of predRes.conflictBlockers ?? []) {
        predicateConflictBlockers.push(cb);
      }
      continue;
    }

    if (predRes.state === "true") {
      if (!matched) matched = [];
      matched.push({ rule, instance: null, facts: entityCtx.facts });
    }
  }

  if (!matched && !missingFactBlockers && !predicateConflictBlockers) {
    return EMPTY_MATCH_RESULT;
  }
  return {
    matched: matched ?? EMPTY_ARRAY,
    missingFactBlockers: missingFactBlockers ?? EMPTY_ARRAY,
    predicateConflictBlockers: predicateConflictBlockers ?? EMPTY_ARRAY
  };
}

// --- Hjälpare för värdeutvärdering av regler och gränser ---

function evaluateEffectNumeric(effect, facts, resolvedAnchors) {
  if (effect.valueExpr !== undefined && effect.valueExpr !== null) {
    return evaluateAstIntervalExact(effect.valueExpr, { facts, anchors: resolvedAnchors });
  }
  if (typeof effect.value === "number" && Number.isFinite(effect.value)) {
    return { status: "ok", value: toRat(effect.value), provisionalRange: null, blockers: [] };
  }
  throw new Error(`Effekt på "${effect.targetAnchorId}" saknar numeriskt value/valueExpr.`);
}

function resolveBoundValue(boundSpec, resolvedAnchors) {
  if (boundSpec === null || boundSpec === undefined) {
    return { status: "none", interval: null, blockers: [] };
  }
  if (typeof boundSpec === "number") {
    return { status: "ok", interval: makeRatInterval(boundSpec, boundSpec), blockers: [] };
  }
  if (isPlainObject(boundSpec) && typeof boundSpec.anchor === "string") {
    const env = resolvedAnchors[boundSpec.anchor];
    if (!env) {
      throw new Error(`Dynamisk gräns refererar till okänd/senare ankarpunkt "${boundSpec.anchor}".`);
    }
    if (env.status === "unknown") {
      return { status: "unknown", interval: null, blockers: env.blockers ?? [] };
    }
    if (env.status === "unresolved") {
      return {
        status: "unresolved",
        interval: resultToRatInterval(env),
        blockers: env.blockers ?? []
      };
    }
    return { status: "ok", interval: makeRatInterval(env.value, env.value), blockers: [] };
  }
  throw new Error(`Ogiltig gränsspecifikation: ${JSON.stringify(boundSpec)}.`);
}

function resolveAnchorBase({ anchor, baseRules, entityCtx, resolvedAnchors, scopedResults }) {
  // 1. Om aktiva base-regler finns i rules.json används dessa i första hand (för full spårbarhet)
  if (baseRules.length > 0) {
    if (baseRules.length > 1) {
      // Endast en gemensam ordningspolicy (explicit_last) får välja sista regeln. single_base
      // betyder "ensam bas", så flera samtidiga är en datakonflikt; blandade eller okända
      // policyer avgör inget och ger också baskonflikt i stället för tyst sista-vinner.
      const ordersByLast = baseRules.every((b) => b.rule.effect.resolutionPolicy === "explicit_last");
      if (!ordersByLast) {
        // Fail-closed: varje kandidat räknas med. Saknat faktum i någon kandidat ger
        // unknown; annars täcker startintervallet alla kandidater (inkl. deras spann).
        const evaluated = baseRules.map((b) => ({
          item: b,
          res: evaluateEffectNumeric(b.rule.effect, b.facts, resolvedAnchors)
        }));
        const hasUnknown = evaluated.some((e) => e.res.status === "unknown");
        if (hasUnknown) {
          const unknownBlockers = evaluated
            .filter((e) => e.res.status === "unknown")
            .flatMap((e) => e.res.blockers ?? []);
          return { status: "unknown", blockers: unknownBlockers, trace: [] };
        }
        return {
          status: "unresolved",
          directConflict: true,
          interval: ivUnion(evaluated.map((e) => resultToRatInterval(e.res))),
          overrideTag: null,
          trace: evaluated.map((e) => ({
            step: "base",
            ruleId: e.item.rule.ruleId,
            value: toTraceValue(e.res)
          })),
          blockers: [
            ...evaluated.flatMap((e) => (e.res.status === "unresolved" ? e.res.blockers : [])),
            {
              kind: "conflict",
              conflictId: `UNREGISTERED_BASE_CONFLICT:${anchor.anchorId}`,
              selectableOptions: baseRules.map((b) => b.rule.ruleId)
            }
          ]
        };
      }
    }

    const chosen = baseRules[baseRules.length - 1];
    const evalRes = evaluateEffectNumeric(chosen.rule.effect, chosen.facts, resolvedAnchors);
    if (evalRes.status === "unknown") {
      return { status: "unknown", blockers: evalRes.blockers, trace: [] };
    }
    const iv = resultToRatInterval(evalRes);
    return {
      status: evalRes.status,
      upstreamUnresolved: evalRes.status === "unresolved",
      interval: iv,
      overrideTag: chosen.rule._overrideTag ?? null,
      trace: [
        {
          step: "base",
          ruleId: chosen.rule.ruleId,
          value: toTraceValue(evalRes)
        }
      ],
      blockers: evalRes.blockers ?? []
    };
  }

  // 2. Annars används ankarpunktens deklarerade baseSource
  const src = anchor.baseSource;
  if (!src || src.kind === "direct") {
    const factKey = src?.factKey;
    const lookup = resolveFactPath(entityCtx.facts, factKey);
    if (!lookup.found || lookup.value === undefined || lookup.value === null) {
      return {
        status: "unknown",
        blockers: [{ kind: "missing_fact", factKey, prompt: null }],
        trace: []
      };
    }
    return {
      status: "ok",
      upstreamUnresolved: false,
      interval: makeRatInterval(lookup.value, lookup.value),
      overrideTag: null,
      trace: [{ step: "base", ruleId: null, factKey, value: lookup.value }],
      blockers: []
    };
  }

  if (src.kind === "formula") {
    const evalRes = evaluateAstIntervalExact(src.expr, {
      facts: entityCtx.facts,
      anchors: resolvedAnchors
    });
    if (evalRes.status === "unknown") {
      return { status: "unknown", blockers: evalRes.blockers, trace: [] };
    }
    const iv = resultToRatInterval(evalRes);
    return {
      status: evalRes.status,
      upstreamUnresolved: evalRes.status === "unresolved",
      interval: iv,
      overrideTag: null,
      trace: [
        {
          step: "base",
          ruleId: null,
          source: "formula",
          value: toTraceValue(evalRes)
        }
      ],
      blockers: evalRes.blockers ?? []
    };
  }

  if (src.kind === "aggregate") {
    const childAnchorId = src.childAnchorId;
    const childEnvelopes = [];
    for (const entityMap of Object.values(scopedResults)) {
      for (const perAnchor of Object.values(entityMap)) {
        if (perAnchor[childAnchorId]) {
          childEnvelopes.push(perAnchor[childAnchorId]);
        }
      }
    }
    const aggRes = aggregateAnchorResultsExact(childEnvelopes, src.op);
    if (aggRes.status === "unknown") {
      return { status: "unknown", blockers: aggRes.blockers, trace: [] };
    }
    const iv = resultToRatInterval(aggRes);
    return {
      status: aggRes.status,
      upstreamUnresolved: aggRes.status === "unresolved",
      interval: iv,
      overrideTag: null,
      trace: [
        {
          step: "base",
          ruleId: null,
          source: `aggregate:${src.op}:${childAnchorId}`,
          value: toTraceValue(aggRes)
        }
      ],
      blockers: aggRes.blockers ?? []
    };
  }

  throw new RangeError(`Okänd baseSource.kind "${String(src.kind)}" på "${anchor.anchorId}".`);
}

// --- Körning av Steg 4–6 (delas mellan vanlig gren och konfliktkandidater) ---

function runSteps4To6({
  anchor,
  startInterval,
  addModifierRules,
  resolvedAnchors,
  compiledProfile,
  gmModifier = null
}) {
  let currentIv = startInterval;
  let upstreamUnresolved = false;
  let directConflict = false;
  let overrideTag = null;
  const trace = [];
  const blockers = [];

  // Steg 4: add_modifier (grupperat per stackingGroup)
  if (addModifierRules.length > 0) {
    const groups = new Map();
  for (const item of addModifierRules) {
    const groupKey = item.rule.effect.stackingGroup ?? "default";
    if (!groups.has(groupKey)) groups.set(groupKey, []);
    groups.get(groupKey).push(item);
  }

  for (const [groupKey, groupItems] of groups.entries()) {
    // Kontrollera explicit house_rule_wins INNAN förkastade RAW-regler evalueras i gruppen
    if (groupItems.length > 1) {
      const houseGroupItems = groupItems.filter((item) => item.rule._sourceType === "house_rule");
      const explicitHouseWins =
        houseGroupItems.length === 1 &&
        (houseGroupItems[0].rule.effect.resolutionPolicy === "house_rule_wins" ||
          houseGroupItems[0].rule.compatibility?.effectStacking === "house_rule_wins");
      if (explicitHouseWins) {
        const chosenItem = houseGroupItems[0];
        const res = evaluateEffectNumeric(chosenItem.rule.effect, chosenItem.facts, resolvedAnchors);
        if (res.status === "unknown") {
          return { status: "unknown", blockers: res.blockers, trace };
        }
        if (res.status === "unresolved") {
          upstreamUnresolved = true;
          blockers.push(...(res.blockers ?? []));
        }
        overrideTag = mergeOverrideTag(overrideTag, chosenItem.rule._overrideTag);
        currentIv = ratIvAdd(currentIv, resultToRatInterval(res));
        trace.push({
          step: "add_modifier",
          ruleId: chosenItem.rule.ruleId,
          stackingGroup: groupKey,
          policy: "house_rule_wins",
          delta: toTraceValue(res)
        });
        continue;
      }
    }

    const evaluated = [];
    for (const item of groupItems) {
      const res = evaluateEffectNumeric(item.rule.effect, item.facts, resolvedAnchors);
      if (res.status === "unknown") {
        return { status: "unknown", blockers: res.blockers, trace };
      }
      if (res.status === "unresolved") {
        upstreamUnresolved = true;
        blockers.push(...(res.blockers ?? []));
      }
      overrideTag = mergeOverrideTag(overrideTag, item.rule._overrideTag);
      const iv = resultToRatInterval(res);
      evaluated.push({ item, iv, raw: res });
    }

    if (evaluated.length === 1) {
      currentIv = ratIvAdd(currentIv, evaluated[0].iv);
      trace.push({
        step: "add_modifier",
        ruleId: evaluated[0].item.rule.ruleId,
        stackingGroup: groupKey,
        delta: toTraceValue(evaluated[0].raw)
      });
      continue;
    }

    // Flera poster i samma stackingGroup => kräver källbelagd policy
    const policies = new Set(
      evaluated.map((e) => e.item.rule.effect.resolutionPolicy ?? e.item.rule.compatibility?.effectStacking)
    );

    const singlePolicy = policies.size === 1 ? [...policies][0] : null;
    if (singlePolicy === "additive") {
      for (const e of evaluated) {
        currentIv = ratIvAdd(currentIv, e.iv);
        trace.push({
          step: "add_modifier",
          ruleId: e.item.rule.ruleId,
          stackingGroup: groupKey,
          policy: "additive",
          delta: toTraceValue(e.raw)
        });
      }
    } else if (singlePolicy === "highest_only") {
      currentIv = ratIvAdd(currentIv, ivPointwise(evaluated.map((e) => e.iv), ratMax));
      trace.push({
        step: "add_modifier",
        ruleIds: evaluated.map((e) => e.item.rule.ruleId),
        stackingGroup: groupKey,
        policy: "highest_only"
      });
    } else if (singlePolicy === "lowest_only") {
      currentIv = ratIvAdd(currentIv, ivPointwise(evaluated.map((e) => e.iv), ratMin));
      trace.push({
        step: "add_modifier",
        ruleIds: evaluated.map((e) => e.item.rule.ruleId),
        stackingGroup: groupKey,
        policy: "lowest_only"
      });
    } else {
      const conflict = findSharedConflict(groupItems, compiledProfile, anchor.anchorId);
      const resolvedPolicy = conflict
        ? getResolvedConflictPolicy(compiledProfile, conflict.conflictId)
        : null;

      if (resolvedPolicy?.enginePolicy?.stacking === "additive") {
        overrideTag = mergeOverrideTag(overrideTag, resolvedPolicy.overrideTag);
        for (const e of evaluated) {
          currentIv = ratIvAdd(currentIv, e.iv);
        }
      } else if (resolvedPolicy?.enginePolicy?.stacking === "highest_only") {
        overrideTag = mergeOverrideTag(overrideTag, resolvedPolicy.overrideTag);
        currentIv = ratIvAdd(currentIv, ivPointwise(evaluated.map((e) => e.iv), ratMax));
      } else if (resolvedPolicy?.enginePolicy?.stacking === "lowest_only") {
        overrideTag = mergeOverrideTag(overrideTag, resolvedPolicy.overrideTag);
        currentIv = ratIvAdd(currentIv, ivPointwise(evaluated.map((e) => e.iv), ratMin));
      } else {
        directConflict = true;
        const sumIv = evaluated.reduce((acc, e) => ratIvAdd(acc, e.iv), makeRatInterval(0, 0));
        const maxIv = ivPointwise(evaluated.map((e) => e.iv), ratMax);
        const minIv = ivPointwise(evaluated.map((e) => e.iv), ratMin);
        const deltaRange = ivUnion([sumIv, maxIv, minIv]);
        currentIv = ratIvAdd(currentIv, deltaRange);
        blockers.push({
          kind: "conflict",
          conflictId: conflict?.conflictId ?? `UNREGISTERED_STACKING_CONFLICT:${anchor.anchorId}:${groupKey}`,
          selectableOptions: conflict
            ? conflict.positions.map((p) => p.optionId)
            : groupItems.map((g) => g.rule.ruleId)
        });
      }
      trace.push({
        step: "add_modifier",
        ruleIds: evaluated.map((e) => e.item.rule.ruleId),
        stackingGroup: groupKey,
        policy: resolvedPolicy?.enginePolicy?.stacking ?? "unresolved_conflict",
        ...(conflict ? { conflictId: conflict.conflictId } : {})
      });
    }
  }
  }

  // Eventuellt manuellt SL-tillägg i action_context (utan att kräva nya ankarpunkter)
  if (typeof gmModifier === "number" && Number.isFinite(gmModifier) && gmModifier !== 0) {
    currentIv = ratIvAdd(currentIv, makeRatInterval(gmModifier, gmModifier));
    trace.push({ step: "add_modifier", ruleId: "GM_MANUAL_MODIFIER", delta: gmModifier });
  }

  // Steg 5: clamp_bounds
  const minBound = resolveBoundValue(anchor.bounds?.min, resolvedAnchors);
  const maxBound = resolveBoundValue(anchor.bounds?.max, resolvedAnchors);
  if (minBound.status === "unknown" || maxBound.status === "unknown") {
    return {
      status: "unknown",
      blockers: [
        ...(minBound.status === "unknown" ? minBound.blockers : []),
        ...(maxBound.status === "unknown" ? maxBound.blockers : [])
      ],
      trace
    };
  }
  if (minBound.status === "unresolved" || maxBound.status === "unresolved") {
    upstreamUnresolved = true;
    blockers.push(...minBound.blockers, ...maxBound.blockers);
  }
  currentIv = ratIvClamp(currentIv, minBound.interval, maxBound.interval);

  // Steg 6: round (exakt rationell avrundning till heltal i precisionScale)
  const scale = anchor.precisionScale ?? 1;
  const roundingObj = anchor.rounding ?? { mode: "none", step: 1 };
  const roundedIv = isUnbounded(currentIv)
    ? UNBOUNDED_INTERVAL
    : makeInterval(
        applyRoundingRational(currentIv.min, roundingObj, scale),
        applyRoundingRational(currentIv.max, roundingObj, scale)
      );

  if (roundingObj && roundingObj.mode !== "none") {
    trace.push({
      step: "round",
      mode: anchor.rounding.mode,
      stepSize: anchor.rounding.step,
      result: isCollapsed(roundedIv) ? roundedIv.min : rangeToBoundary(roundedIv)
    });
  }

  return {
    status: directConflict ? "unresolved" : upstreamUnresolved ? "unresolved" : "ok",
    directConflict,
    upstreamUnresolved,
    interval: roundedIv,
    overrideTag,
    trace,
    blockers
  };
}

// --- Huvudupplösare för numerisk ankarpunkt (Steg 1–7) ---

function resolveNumericAnchor({
  anchor,
  matched,
  missingFactBlockers,
  predicateConflictBlockers = EMPTY_ARRAY,
  entityCtx,
  resolvedAnchors,
  scopedResults,
  compiledProfile,
  gmModifier
}) {
  const scale = anchor.precisionScale ?? 1;

  // Saknade fakta i predikat har alltid företräde (aldrig tyst true/false)
  if (missingFactBlockers.length > 0) {
    return buildEnvelope({
      anchorId: anchor.anchorId,
      status: "unknown",
      precisionScale: scale,
      blockers: missingFactBlockers
    });
  }

  // Hjälpare som alltid väger in eventuell predikatkonflikt om inget steg gav unknown
  function finalizeNumericEnvelope(env) {
    if (env.status === "unknown" || predicateConflictBlockers.length === 0) {
      return env;
    }
    return buildEnvelope({
      anchorId: anchor.anchorId,
      status: "unresolved",
      value: null,
      precisionScale: scale,
      provisionalRange: null,
      overrideTag: env.overrideTag ?? null,
      trace: env.trace ?? [],
      blockers: [...predicateConflictBlockers, ...(env.blockers ?? [])]
    });
  }

  // Dela upp matchade effekter per steg (undvik allokeringar när inga regler matchade)
  let byOp;
  if (matched.length === 0) {
    byOp = EMPTY_BY_OP;
  } else {
    byOp = {
      base: [],
      substitute_component: [],
      multiply: [],
      add_modifier: [],
      hard_override: []
    };
    for (let i = 0; i < matched.length; i += 1) {
      const item = matched[i];
      const op = item.rule.effect.operation;
      if (byOp[op]) byOp[op].push(item);
    }
  }

  // Steg 7 (kortslutande koll): om en entydig hard_override gäller kan den åsidosätta hela beräkningen
  if (byOp.hard_override.length > 0) {
    const houseOverrides = byOp.hard_override.filter((o) => o.rule._sourceType === "house_rule");
    const winners =
      houseOverrides.length > 0 &&
      houseOverrides.some((h) => h.rule.effect.resolutionPolicy === "house_rule_wins")
        ? houseOverrides
        : byOp.hard_override;

    if (winners.length === 1) {
      const winner = winners[0];
      const evalRes = evaluateEffectNumeric(winner.rule.effect, winner.facts, resolvedAnchors);
      if (evalRes.status === "unknown") {
        return buildEnvelope({
          anchorId: anchor.anchorId,
          status: "unknown",
          precisionScale: scale,
          blockers: evalRes.blockers
        });
      }
      return finalizeNumericEnvelope(buildEnvelope({
        anchorId: anchor.anchorId,
        status: evalRes.status,
        value: evalRes.status === "ok" ? numericToBoundary(evalRes.value) : null,
        precisionScale: scale,
        provisionalRange: rangeToBoundary(evalRes.provisionalRange),
        overrideTag: winner.rule._overrideTag ?? null,
        trace: [
          {
            step: "hard_override",
            ruleId: winner.rule.ruleId,
            value: toTraceValue(evalRes)
          }
        ],
        blockers: evalRes.blockers
      }));
    }

    // Flera hard_override utan house_rule_wins:
    // Fail-closed: saknat faktum i någon kandidat gör ankarpunkten unknown;
    // samstämmiga ok-värden ger ok, olika eller unresolved värden ger OVERRIDE_CONFLICT.
    const vals = winners.map((w) => evaluateEffectNumeric(w.rule.effect, w.facts, resolvedAnchors));
    if (vals.some((v) => v.status === "unknown")) {
      return buildEnvelope({
        anchorId: anchor.anchorId,
        status: "unknown",
        precisionScale: scale,
        blockers: vals.filter((v) => v.status === "unknown").flatMap((v) => v.blockers ?? [])
      });
    }
    const mergedOverrideTag = winners.reduce((acc, w) => mergeOverrideTag(acc, w.rule._overrideTag), null);
    if (vals.every((v) => v.status === "ok" && ratCmp(v.value, vals[0].value) === 0)) {
      return finalizeNumericEnvelope(buildEnvelope({
        anchorId: anchor.anchorId,
        status: "ok",
        value: numericToBoundary(vals[0].value),
        precisionScale: scale,
        overrideTag: mergedOverrideTag,
        trace: winners.map((w, i) => ({
          step: "hard_override",
          ruleId: w.rule.ruleId,
          value: toTraceValue(vals[i])
        }))
      }));
    }
    const candidateIvs = vals.map(resultToRatInterval);
    return finalizeNumericEnvelope(buildEnvelope({
      anchorId: anchor.anchorId,
      status: "unresolved",
      precisionScale: scale,
      provisionalRange: rangeToBoundary(ivUnion(candidateIvs)),
      overrideTag: mergedOverrideTag,
      blockers: [
        ...vals.flatMap((v) => (v.status === "unresolved" ? v.blockers : [])),
        {
          kind: "conflict",
          conflictId: `OVERRIDE_CONFLICT:${anchor.anchorId}`,
          selectableOptions: winners.map((w) => w.rule.ruleId)
        }
      ]
    }));
  }

  // Steg 1: base
  const baseRes = resolveAnchorBase({
    anchor,
    baseRules: byOp.base,
    entityCtx,
    resolvedAnchors,
    scopedResults
  });
  if (baseRes.status === "unknown") {
    return buildEnvelope({
      anchorId: anchor.anchorId,
      status: "unknown",
      precisionScale: scale,
      blockers: baseRes.blockers
    });
  }
  // Baskonflikt (directConflict) körs vidare genom Steg 2–6 så att saknade fakta
  // i senare steg rapporteras (unknown har företräde) och spannet blir fullständigt.
  let currentIv = baseRes.interval;
  let upstreamUnresolved = Boolean(baseRes.upstreamUnresolved);
  let directConflict = Boolean(baseRes.directConflict);
  let overrideTag = baseRes.overrideTag ?? null;
  const trace = [...baseRes.trace];
  const blockers = [...baseRes.blockers];

  // Steg 2: substitute_component
  // Tillämpar en entydig substitution (ensam regel eller vald via profil).
  // Returnerar ett unknown-kuvert om värdet saknar fakta, annars null.
  function applySubstitution(subItem, extraOverrideTag) {
    const evalRes = evaluateEffectNumeric(subItem.rule.effect, subItem.facts, resolvedAnchors);
    if (evalRes.status === "unknown") {
      return buildEnvelope({
        anchorId: anchor.anchorId,
        status: "unknown",
        precisionScale: scale,
        blockers: evalRes.blockers
      });
    }
    overrideTag = mergeOverrideTag(mergeOverrideTag(overrideTag, extraOverrideTag), subItem.rule._overrideTag);
    if (evalRes.status === "unresolved") {
      upstreamUnresolved = true;
      blockers.push(...evalRes.blockers);
    }
    currentIv = resultToRatInterval(evalRes);
    trace.push({
      step: "substitute_component",
      ruleId: subItem.rule.ruleId,
      value: toTraceValue(evalRes)
    });
    return null;
  }

  if (byOp.substitute_component.length === 1) {
    const unknownEnvelope = applySubstitution(byOp.substitute_component[0], null);
    if (unknownEnvelope) return unknownEnvelope;
  } else if (byOp.substitute_component.length > 1) {
    const conflict = findSharedConflict(byOp.substitute_component, compiledProfile, anchor.anchorId);
    const resolved = conflict
      ? getResolvedConflictPolicy(compiledProfile, conflict.conflictId)
      : null;
    const chosenRuleId = resolved?.enginePolicy?.chooseRuleId;
    const chosenItem = chosenRuleId
      ? byOp.substitute_component.find((s) => s.rule.ruleId === chosenRuleId)
      : null;

    if (chosenItem) {
      const unknownEnvelope = applySubstitution(chosenItem, resolved.overrideTag);
      if (unknownEnvelope) return unknownEnvelope;
    } else {
      // Fail-closed: varje kandidat måste räknas med. Saknat faktum i någon kandidat
      // gör ankarpunkten unknown; unresolved kandidater bidrar med hela sitt intervall.
      // Basvärdet används aldrig som reserv (det ersätts av substitutionen).
      directConflict = true;
      const candidateIvs = [];
      let candidateHasUnknown = false;
      const candidateUnknownBlockers = [];
      for (const s of byOp.substitute_component) {
        const r = evaluateEffectNumeric(s.rule.effect, s.facts, resolvedAnchors);
        if (r.status === "unknown") {
          candidateHasUnknown = true;
          candidateUnknownBlockers.push(...(r.blockers ?? []));
        } else if (r.status === "unresolved") {
          blockers.push(...r.blockers);
          candidateIvs.push(resultToRatInterval(r));
        } else {
          candidateIvs.push(resultToRatInterval(r));
        }
      }
      if (candidateHasUnknown) {
        return buildEnvelope({
          anchorId: anchor.anchorId,
          status: "unknown",
          precisionScale: scale,
          blockers: candidateUnknownBlockers
        });
      }
      currentIv = ivUnion(candidateIvs);
      blockers.push({
        kind: "conflict",
        conflictId: conflict?.conflictId ?? `SUBSTITUTE_CONFLICT:${anchor.anchorId}`,
        selectableOptions: conflict
          ? conflict.positions.map((p) => p.optionId)
          : byOp.substitute_component.map((s) => s.rule.ruleId)
      });
    }
  }

  // Steg 3: multiply (stöder både fast value och valueExpr)
  if (byOp.multiply.length > 0) {
    const multEval = evaluateMultiplierItems(byOp.multiply, resolvedAnchors);
    if (multEval.status === "unknown") {
      return buildEnvelope({
        anchorId: anchor.anchorId,
        status: "unknown",
        precisionScale: scale,
        blockers: multEval.blockers
      });
    }
    overrideTag = mergeOverrideTag(overrideTag, multEval.overrideTag);
    if (multEval.upstreamUnresolved) {
      upstreamUnresolved = true;
      blockers.push(...multEval.blockers);
    }

    if (multEval.entries.length === 1) {
      const entry = multEval.entries[0];
      currentIv = ratIvMul(currentIv, entry.factorIv);
      trace.push({
        step: "multiply",
        ruleId: entry.item.rule.ruleId,
        factor: entry.traceFactor
      });
    } else {
      // Kontrollera om alla aktiva multiplikatorer delar en entydig policy, annars konfliktlådan
      const explicitPolicies = new Set(
        byOp.multiply.map((m) => m.rule.effect.resolutionPolicy).filter(Boolean)
      );
      const conflict = findSharedConflict(byOp.multiply, compiledProfile, anchor.anchorId);
      const resolved = conflict
        ? getResolvedConflictPolicy(compiledProfile, conflict.conflictId)
        : null;

      let combineMode = null;
      if (explicitPolicies.size === 1 && byOp.multiply.every((m) => m.rule.effect.resolutionPolicy)) {
        combineMode = [...explicitPolicies][0];
      } else if (resolved?.enginePolicy?.combineMultipliers) {
        combineMode = resolved.enginePolicy.combineMultipliers;
        overrideTag = mergeOverrideTag(overrideTag, resolved.overrideTag);
      }

      if (combineMode) {
        const factorIv = computeCombinedMultiplierFactor(multEval.entries, combineMode);
        currentIv = ratIvMul(currentIv, factorIv);
        for (const entry of multEval.entries) {
          trace.push({
            step: "multiply",
            ruleId: entry.item.rule.ruleId,
            factor: entry.traceFactor,
            policy: combineMode
          });
        }
      } else if (conflict && Array.isArray(conflict.positions) && conflict.positions.length > 0) {
        // Öppen konflikt: utvärdera Steg 3–6 över varje alternativ för exakt provisionalRange.
        // Fail-closed: ett alternativ utan körbar combineMultipliers kan inte räknas fram, så
        // spannet blir oberäkneligt (UNBOUNDED) i stället för ett delspann. Steg 4–6 körs ändå
        // för det alternativet så att saknade fakta har företräde.
        // Blockers och overrideTag från alla kandidaters Steg 4–6 och från tidigare steg behålls.
        const mins = [];
        const maxs = [];
        let tailUnbounded = false;
        const tailBlockers = [];
        let conflictOverrideTag = overrideTag;
        for (const pos of conflict.positions) {
          const mode = pos.enginePolicy?.combineMultipliers;
          const candIv = mode
            ? ratIvMul(currentIv, computeCombinedMultiplierFactor(multEval.entries, mode))
            : UNBOUNDED_INTERVAL;
          const tail = runSteps4To6({
            anchor,
            startInterval: candIv,
            addModifierRules: byOp.add_modifier,
            resolvedAnchors,
            compiledProfile,
            gmModifier
          });
          if (tail.status === "unknown") {
            return buildEnvelope({
              anchorId: anchor.anchorId,
              status: "unknown",
              precisionScale: scale,
              blockers: tail.blockers
            });
          }
          tailBlockers.push(...tail.blockers);
          conflictOverrideTag = mergeOverrideTag(conflictOverrideTag, tail.overrideTag);
          if (isUnbounded(tail.interval)) {
            tailUnbounded = true;
          } else {
            mins.push(tail.interval.min);
            maxs.push(tail.interval.max);
          }
        }

        for (const entry of multEval.entries) {
          trace.push({ step: "multiply", ruleId: entry.item.rule.ruleId, factor: entry.traceFactor });
        }

        return finalizeNumericEnvelope(buildEnvelope({
          anchorId: anchor.anchorId,
          status: "unresolved",
          value: null,
          precisionScale: scale,
          provisionalRange: tailUnbounded ? null : makeInterval(Math.min(...mins), Math.max(...maxs)),
          overrideTag: conflictOverrideTag,
          trace,
          blockers: [
            ...blockers,
            ...tailBlockers,
            {
              kind: "conflict",
              conflictId: conflict.conflictId,
              selectableOptions: conflict.positions.map((p) => p.optionId)
            }
          ]
        }));
      } else {
        // Flera multiplikatorer utan policy och utan registrerad konfliktpost => fail-closed
        // unresolved utan spann. Steg 4–6 körs ändå så att saknade fakta får företräde.
        directConflict = true;
        currentIv = UNBOUNDED_INTERVAL;
        for (const entry of multEval.entries) {
          trace.push({ step: "multiply", ruleId: entry.item.rule.ruleId, factor: entry.traceFactor });
        }
        blockers.push({
          kind: "conflict",
          conflictId: `UNREGISTERED_MULTIPLIER_CONFLICT:${anchor.anchorId}`,
          selectableOptions: byOp.multiply.map((m) => m.rule.ruleId)
        });
      }
    }
  }

  // Steg 4–6 för entydig eller intervallpropagerad gren
  const tail = runSteps4To6({
    anchor,
    startInterval: currentIv,
    addModifierRules: byOp.add_modifier,
    resolvedAnchors,
    compiledProfile,
    gmModifier
  });

  if (tail.status === "unknown") {
    return buildEnvelope({
      anchorId: anchor.anchorId,
      status: "unknown",
      precisionScale: scale,
      blockers: tail.blockers
    });
  }

  const finalDirectConflict = directConflict || tail.directConflict;
  const finalUpstreamUnresolved = upstreamUnresolved || tail.upstreamUnresolved;
  const finalOverrideTag = mergeOverrideTag(overrideTag, tail.overrideTag);
  const finalTrace = [...trace, ...tail.trace];
  const finalBlockers = [...blockers, ...tail.blockers];

  // Smart spridning nedströms (Avsnitt 6): uppströmskonflikt kollapsar till "ok" om min === max
  if (!finalDirectConflict && finalUpstreamUnresolved && isCollapsed(tail.interval)) {
    return finalizeNumericEnvelope(buildEnvelope({
      anchorId: anchor.anchorId,
      status: "ok",
      value: tail.interval.min,
      precisionScale: scale,
      provisionalRange: null,
      overrideTag: finalOverrideTag,
      trace: finalTrace,
      blockers: []
    }));
  }

  if (finalDirectConflict || finalUpstreamUnresolved) {
    return finalizeNumericEnvelope(buildEnvelope({
      anchorId: anchor.anchorId,
      status: "unresolved",
      value: null,
      precisionScale: scale,
      provisionalRange: isUnbounded(tail.interval) ? null : tail.interval,
      overrideTag: finalOverrideTag,
      trace: finalTrace,
      blockers: finalBlockers
    }));
  }

  return finalizeNumericEnvelope(buildEnvelope({
    anchorId: anchor.anchorId,
    status: "ok",
    value: tail.interval.min,
    precisionScale: scale,
    provisionalRange: null,
    overrideTag: finalOverrideTag,
    trace: finalTrace,
    blockers: []
  }));
}

// --- Icke-numeriska ankarpunkter (boolean, enum, roll_parameter) ---

function resolveNonNumericAnchor({
  anchor,
  matched,
  missingFactBlockers,
  predicateConflictBlockers = EMPTY_ARRAY,
  entityCtx,
  resolvedAnchors,
  compiledProfile
}) {
  if (missingFactBlockers.length > 0) {
    return buildEnvelope({
      anchorId: anchor.anchorId,
      status: "unknown",
      precisionScale: 1,
      blockers: missingFactBlockers
    });
  }

  // Ett saknat direkt faktum får aldrig tyst bli defaultValue/false. Det ger unknown,
  // men först där basvärdet faktiskt avgör resultatet (hard_override/allow/forbid/
  // set_policy använder det inte), på samma sätt som numerisk hard_override kortsluter.
  // Samma gäller formelbas: saknade fakta eller unknown uppströmsankare ger unknown,
  // unresolved uppströmsankare ger unresolved (icke-numeriskt värde har inget spann).
  let baseVal = anchor.baseSource?.defaultValue ?? null;
  let baseBlocked = null; // { status: "unknown" | "unresolved", blockers }
  const isMissing = (lookup) => !lookup.found || lookup.value === undefined || lookup.value === null;
  if (anchor.baseSource?.kind === "direct" && anchor.baseSource.factKey) {
    const factKey = anchor.baseSource.factKey;
    const lookup = resolveFactPath(entityCtx.facts, factKey);
    if (!isMissing(lookup)) {
      baseVal = lookup.value;
    } else {
      baseVal = null;
      baseBlocked = { status: "unknown", blockers: [{ kind: "missing_fact", factKey, prompt: null }] };
    }
  } else if (anchor.baseSource?.kind === "formula" && anchor.baseSource.expr !== undefined) {
    const refs = extractAstReferences(anchor.baseSource.expr);
    const unknownBlockers = refs.facts
      .filter((factKey) => isMissing(resolveFactPath(entityCtx.facts, factKey)))
      .map((factKey) => ({ kind: "missing_fact", factKey, prompt: null }));
    let hasUnknown = unknownBlockers.length > 0;
    let hasUnresolved = false;
    const unresolvedBlockers = [];
    for (const refId of refs.anchors) {
      // Okänd/senare ankarpunkt lämnas åt evaluateAst, som felar högljutt (katalogfel).
      const env = resolvedAnchors[refId];
      if (env?.status === "unknown") {
        hasUnknown = true;
        unknownBlockers.push(...(env.blockers ?? []));
      }
      if (env?.status === "unresolved") {
        hasUnresolved = true;
        unresolvedBlockers.push(...(env.blockers ?? []));
      }
    }
    if (hasUnknown) {
      baseVal = null;
      baseBlocked = { status: "unknown", blockers: unknownBlockers };
    } else if (hasUnresolved) {
      baseVal = null;
      baseBlocked = { status: "unresolved", blockers: unresolvedBlockers };
    } else {
      baseVal = evaluateAst(anchor.baseSource.expr, {
        facts: entityCtx.facts,
        anchors: resolvedAnchors
      });
    }
  }

  const trace = [{ step: "base", ruleId: null, value: baseVal }];
  let overrideTag = null;
  const baseBlockedEnvelope = () =>
    buildEnvelope({
      anchorId: anchor.anchorId,
      status: baseBlocked.status,
      value: null,
      precisionScale: 1,
      trace: baseBlocked.status === "unresolved" ? trace : [],
      blockers: baseBlocked.blockers
    });

  // Predikatkonflikt hanteras efter baskontroll så att saknade basfakta alltid ger unknown först.
  if (predicateConflictBlockers.length > 0) {
    if (baseBlocked?.status === "unknown") {
      return baseBlockedEnvelope();
    }
    return buildEnvelope({
      anchorId: anchor.anchorId,
      status: "unresolved",
      value: null,
      precisionScale: 1,
      trace,
      blockers: [
        ...predicateConflictBlockers,
        ...(baseBlocked?.status === "unresolved" ? baseBlocked.blockers : [])
      ]
    });
  }

  // Steg 7: hard_override. Flera overrides avgörs som för numeriska ankarpunkter:
  // husregel med house_rule_wins vinner, samstämmiga värden ger ok, annars unresolved.
  const overrides = matched.filter((m) => m.rule.effect.operation === "hard_override");
  if (overrides.length > 0) {
    const houseOverrides = overrides.filter((o) => o.rule._sourceType === "house_rule");
    const winners =
      houseOverrides.length > 0 &&
      houseOverrides.some((h) => h.rule.effect.resolutionPolicy === "house_rule_wins")
        ? houseOverrides
        : overrides;
    const distinctOverrideValues = [...new Set(winners.map((w) => w.rule.effect.value))];

    if (distinctOverrideValues.length === 1) {
      return buildEnvelope({
        anchorId: anchor.anchorId,
        status: "ok",
        value: distinctOverrideValues[0],
        overrideTag: winners.reduce((acc, w) => mergeOverrideTag(acc, w.rule._overrideTag), null),
        trace: [
          ...trace,
          ...winners.map((w) => ({ step: "hard_override", ruleId: w.rule.ruleId, value: w.rule.effect.value }))
        ]
      });
    }

    return buildEnvelope({
      anchorId: anchor.anchorId,
      status: "unresolved",
      value: null,
      trace,
      blockers: [
        {
          kind: "conflict",
          conflictId: `OVERRIDE_CONFLICT:${anchor.anchorId}`,
          selectableOptions: winners.map((w) => w.rule.ruleId)
        }
      ]
    });
  }

  if (anchor.valueKind === "boolean") {
    const allows = matched.filter(
      (m) => m.rule.effect.operation === "allow" || m.rule.effect.value === true
    );
    const forbids = matched.filter(
      (m) => m.rule.effect.operation === "forbid" || m.rule.effect.value === false
    );

    if (allows.length > 0 && forbids.length > 0) {
      const conflict = findSharedConflict([...allows, ...forbids], compiledProfile, anchor.anchorId);
      const resolved = conflict
        ? getResolvedConflictPolicy(compiledProfile, conflict.conflictId)
        : null;

      if (resolved?.enginePolicy?.booleanWinner !== undefined) {
        return buildEnvelope({
          anchorId: anchor.anchorId,
          status: "ok",
          value: Boolean(resolved.enginePolicy.booleanWinner),
          overrideTag: resolved.overrideTag,
          trace: [...trace, { step: "boolean_conflict_resolved", conflictId: conflict.conflictId }]
        });
      }

      return buildEnvelope({
        anchorId: anchor.anchorId,
        status: "unresolved",
        value: null,
        trace,
        blockers: [
          {
            kind: "conflict",
            conflictId: conflict?.conflictId ?? `BOOLEAN_CONFLICT:${anchor.anchorId}`,
            selectableOptions: conflict
              ? conflict.positions.map((p) => p.optionId)
              : ["allow", "forbid"]
          }
        ]
      });
    }

    if (forbids.length > 0) {
      overrideTag = forbids.reduce((acc, f) => mergeOverrideTag(acc, f.rule._overrideTag), null);
      return buildEnvelope({
        anchorId: anchor.anchorId,
        status: "ok",
        value: false,
        overrideTag,
        trace: [...trace, ...forbids.map((f) => ({ step: "forbid", ruleId: f.rule.ruleId }))]
      });
    }
    if (allows.length > 0) {
      overrideTag = allows.reduce((acc, a) => mergeOverrideTag(acc, a.rule._overrideTag), null);
      return buildEnvelope({
        anchorId: anchor.anchorId,
        status: "ok",
        value: true,
        overrideTag,
        trace: [...trace, ...allows.map((a) => ({ step: "allow", ruleId: a.rule.ruleId }))]
      });
    }

    if (baseBlocked) return baseBlockedEnvelope();
    return buildEnvelope({ anchorId: anchor.anchorId, status: "ok", value: Boolean(baseVal), trace });
  }

  // enum / roll_parameter
  const policySetters = matched.filter((m) => m.rule.effect.operation === "set_policy");
  if (policySetters.length === 0) {
    if (baseBlocked) return baseBlockedEnvelope();
    return buildEnvelope({ anchorId: anchor.anchorId, status: "ok", value: baseVal, trace });
  }

  const distinctValues = [...new Set(policySetters.map((p) => p.rule.effect.value))];
  if (distinctValues.length === 1) {
    overrideTag = policySetters.reduce((acc, p) => mergeOverrideTag(acc, p.rule._overrideTag), null);
    return buildEnvelope({
      anchorId: anchor.anchorId,
      status: "ok",
      value: distinctValues[0],
      overrideTag,
      trace: [
        ...trace,
        ...policySetters.map((p) => ({
          step: "set_policy",
          ruleId: p.rule.ruleId,
          value: p.rule.effect.value
        }))
      ]
    });
  }

  return buildEnvelope({
    anchorId: anchor.anchorId,
    status: "unresolved",
    value: null,
    trace,
    blockers: [
      {
        kind: "conflict",
        conflictId: `POLICY_CONFLICT:${anchor.anchorId}`,
        selectableOptions: distinctValues.map(String)
      }
    ]
  });
}

// --- Förberedelse (en gång per profil + katalog) och gemensam fas-exekverare ---

/**
 * Kompilerar profilen och bygger förfaderskedjor. Exekveringsplanen per
 * evaluationMode (topologisk ordning + regelindex) byggs lat vid första behov.
 */
function applyMissingBookPolicyEnvelope(envelope, unresolvedBookRules) {
  if (!unresolvedBookRules || unresolvedBookRules.length === 0 || envelope.status === "unknown") {
    return envelope;
  }
  const bookIds = [...new Set(unresolvedBookRules.flatMap((r) => r._unresolvedBookIds ?? []))];
  if (bookIds.length === 0) {
    return envelope;
  }
  const bookBlockers = bookIds.map((bookId) => ({
    kind: "conflict",
    conflictId: `MISSING_BOOK:${bookId}`,
    selectableOptions: ["enable_book", "allow_exception"]
  }));
  return buildEnvelope({
    anchorId: envelope.anchorId,
    status: "unresolved",
    value: null,
    precisionScale: envelope.precisionScale ?? 1,
    provisionalRange: null,
    overrideTag: envelope.overrideTag ?? null,
    trace: envelope.trace ?? [],
    blockers: [...(envelope.blockers ?? []), ...bookBlockers]
  });
}

function prepareExecution(profile, catalogs, options = {}) {
  const allAnchors = normalizeList(catalogs.anchors, "anchors");
  const anchorsById = new Map(allAnchors.map((a) => [a.anchorId, a]));
  const ancestorChains = buildAncestorChains(anchorsById);

  const compiledProfile = compileProfile(profile, catalogs, {
    characterBookIds: options.characterBookIds
  });

  const plans = new Map();
  function getPlan(evaluationMode) {
    if (!plans.has(evaluationMode)) {
      // Topologisk ordning ur beroendegrafen (ankarpunkter + aktiva regler), stabilt efter (fas, anchorId)
      const targetAnchors = orderAnchors(
        allAnchors.filter(
          (a) => a.evaluationMode === evaluationMode && a.valueKind !== "none" && a.baseSource?.kind !== "group_root"
        ),
        { allAnchors, rules: compiledProfile.activeRules }
      );
      const rulesByAnchor = indexRulesByAnchor(targetAnchors, compiledProfile.activeRules, ancestorChains);
      const unresolvedBookRulesByAnchor =
        compiledProfile.unresolvedBookRules?.length > 0
          ? indexRulesByAnchor(targetAnchors, compiledProfile.unresolvedBookRules, ancestorChains)
          : null;
      const entries = targetAnchors.map((anchor) => ({
        anchor,
        candidateRules: rulesByAnchor.get(anchor.anchorId) ?? EMPTY_ARRAY,
        unresolvedBookRules: unresolvedBookRulesByAnchor?.get(anchor.anchorId) ?? EMPTY_ARRAY,
        isNumeric: NUMERIC_VALUE_KINDS.has(anchor.valueKind)
      }));
      plans.set(evaluationMode, { targetAnchors, rulesByAnchor, entries });
    }
    return plans.get(evaluationMode);
  }

  return { compiledProfile, getPlan };
}

function executeAnchors({
  evaluationMode,
  state,
  actionContext = null,
  initialAnchors = {},
  initialScoped = {},
  prepared,
  options = {}
}) {
  const { compiledProfile } = prepared;
  const { entries } = prepared.getPlan(evaluationMode);

  const accessLog = options.trackAccess === true ? [] : null;
  const runtimeOptions = accessLog ? { trackAccess: true, accessLog } : {};

  // Kopiera ned till ankarpunktsnivå (scope -> entitet -> ankarpunkt) så att resolveAction()
  // aldrig skriver in i det inskickade compute()-resultatet. Kuverten själva muteras aldrig.
  const resolvedAnchors = { ...initialAnchors };
  const scopedResults = {};
  for (const [scopeType, entityMap] of Object.entries(initialScoped)) {
    scopedResults[scopeType] = {};
    for (const [entityKey, perAnchor] of Object.entries(entityMap ?? {})) {
      scopedResults[scopeType][entityKey] = { ...perAnchor };
    }
  }

  // Per-anrop snabbindex (ingen cache mellan compute()-anrop):
  // 1) boundInstancesByRuleId: O(1)-slagning för parameteriserade regelmallar
  const boundInstancesByRuleId = new Set();
  const rawBound = state?.character?.boundInstances;
  if (Array.isArray(rawBound) && rawBound.length > 0) {
    for (let i = 0; i < rawBound.length; i += 1) {
      const inst = rawBound[i];
      if (inst && inst.ruleId) {
        boundInstancesByRuleId.add(inst.ruleId);
      }
    }
  }

  // 2) scopeEntitiesByType & sharedEntityCtxByScope: undvik upprepad objektallokering per ankarpunkt
  const scopeEntitiesByType = new Map();
  const sharedSingleEntityCtx = new Map();
  function getCachedScopeEntities(scopeType) {
    let list = scopeEntitiesByType.get(scopeType);
    if (list === undefined) {
      list = getScopeEntities(state, scopeType, actionContext);
      scopeEntitiesByType.set(scopeType, list);
    }
    return list;
  }

  for (let aIdx = 0; aIdx < entries.length; aIdx += 1) {
    const { anchor, candidateRules, unresolvedBookRules, isNumeric } = entries[aIdx];
    const entities = getCachedScopeEntities(anchor.scopeType);

    if (anchor.scopeType === "character" || anchor.scopeType === "action") {
      const selfEntity = entities[0] ?? null;
      let entityCtx = sharedSingleEntityCtx.get(anchor.scopeType);
      if (!entityCtx) {
        entityCtx = buildEntityContext(
          state,
          { self: selfEntity, actionContext },
          runtimeOptions
        );
        sharedSingleEntityCtx.set(anchor.scopeType, entityCtx);
      }

      const { matched, missingFactBlockers, predicateConflictBlockers } = evaluateMatchingRules({
        anchor,
        candidateRules,
        state,
        selfEntity,
        actionContext,
        resolvedAnchors,
        runtimeOptions,
        baseEntityCtx: entityCtx,
        boundInstancesByRuleId
      });

      const gmMod =
        evaluationMode === "action_context" &&
        actionContext?.gmModifier &&
        (actionContext.gmModifier.targetAnchorId === undefined ||
          actionContext.gmModifier.targetAnchorId === anchor.anchorId)
          ? typeof actionContext.gmModifier === "number"
            ? actionContext.gmModifier
            : actionContext.gmModifier.value
          : null;

      const rawEnvelope = isNumeric
        ? resolveNumericAnchor({
            anchor,
            matched,
            missingFactBlockers,
            predicateConflictBlockers,
            entityCtx,
            resolvedAnchors,
            scopedResults,
            compiledProfile,
            gmModifier: gmMod
          })
        : resolveNonNumericAnchor({
            anchor,
            matched,
            missingFactBlockers,
            predicateConflictBlockers,
            entityCtx,
            resolvedAnchors,
            compiledProfile
          });

      resolvedAnchors[anchor.anchorId] = applyMissingBookPolicyEnvelope(rawEnvelope, unresolvedBookRules);
      continue;
    }

    // Flerentitets-scope (augmentation, cyberlimb, weapon, vehicle, matrix_device, focus, spell)
    if (!scopedResults[anchor.scopeType]) {
      scopedResults[anchor.scopeType] = {};
    }

    for (let idx = 0; idx < entities.length; idx += 1) {
      const entity = entities[idx];
      const entityKey = entity?.id ?? `${anchor.scopeType}_${idx}`;
      if (!scopedResults[anchor.scopeType][entityKey]) {
        scopedResults[anchor.scopeType][entityKey] = {};
      }
      // Ge scoped syskonankarpunkter tillgång till redan utvärderade ankarpunkter på samma entitet
      const entityResolvedAnchors = {
        ...resolvedAnchors,
        ...scopedResults[anchor.scopeType][entityKey]
      };

      const entityCtx = buildEntityContext(
        state,
        { self: entity, actionContext },
        runtimeOptions
      );

      const { matched, missingFactBlockers, predicateConflictBlockers } = evaluateMatchingRules({
        anchor,
        candidateRules,
        state,
        selfEntity: entity,
        actionContext,
        resolvedAnchors: entityResolvedAnchors,
        runtimeOptions,
        baseEntityCtx: entityCtx,
        boundInstancesByRuleId
      });

      const rawEnvelope = isNumeric
        ? resolveNumericAnchor({
            anchor,
            matched,
            missingFactBlockers,
            predicateConflictBlockers,
            entityCtx,
            resolvedAnchors: entityResolvedAnchors,
            scopedResults,
            compiledProfile,
            gmModifier: null
          })
        : resolveNonNumericAnchor({
            anchor,
            matched,
            missingFactBlockers,
            predicateConflictBlockers,
            entityCtx,
            resolvedAnchors: entityResolvedAnchors,
            compiledProfile
          });

      scopedResults[anchor.scopeType][entityKey][anchor.anchorId] = applyMissingBookPolicyEnvelope(
        rawEnvelope,
        unresolvedBookRules
      );
    }
  }

  return {
    profileId: compiledProfile.profileId,
    activeMode: actionContext?.activeMode ?? state?.activeMode ?? "physical",
    warnings: [...compiledProfile.warnings],
    errors: [...compiledProfile.errors],
    anchors: resolvedAnchors,
    scoped: scopedResults,
    accessLog
  };
}

/**
 * Skapar en återanvändbar motor för en profil + katalog. Profilkompilering,
 * förfaderskedjor, topologisk ordning och regelindex byggs en gång i stället
 * för vid varje anrop. Motorn är en ögonblicksbild: ändras profilen eller
 * katalogen efteråt måste en ny motor skapas.
 * options.characterBookIds styr missingBookPolicy; options.trackAccess anges per anrop.
 */
export function createEngine(profile, catalogs, options = {}) {
  const prepared = prepareExecution(profile, catalogs, options);

  return Object.freeze({
    profileId: prepared.compiledProfile.profileId,

    /** Beräknar samtliga statiska karaktärsarks-ankarpunkter (evaluationMode: "sheet_static"). */
    compute(characterState, runOptions = {}) {
      return executeAnchors({
        evaluationMode: "sheet_static",
        state: characterState,
        actionContext: null,
        prepared,
        options: runOptions
      });
    },

    /**
     * Beräknar situationsbundna handlingsankarpunkter (evaluationMode: "action_context")
     * ovanpå ett färdigt compute()-resultat och aktuella scenfakta.
     */
    resolveAction(computedSheet, characterState, actionContext, runOptions = {}) {
      return executeAnchors({
        evaluationMode: "action_context",
        state: characterState,
        actionContext,
        initialAnchors: computedSheet?.anchors ?? {},
        initialScoped: computedSheet?.scoped ?? {},
        prepared,
        options: runOptions
      });
    }
  });
}

/**
 * Beräknar samtliga statiska karaktärsarks-ankarpunkter (evaluationMode: "sheet_static").
 * Engångsvariant: förbereder motorn vid varje anrop. Använd createEngine() i heta loopar.
 */
export function compute(characterState, profile, catalogs, options = {}) {
  return createEngine(profile, catalogs, options).compute(characterState, options);
}

/**
 * Beräknar situationsbundna handlingsankarpunkter (evaluationMode: "action_context")
 * ovanpå ett färdigt compute()-resultat och aktuella scenfakta.
 * Engångsvariant: förbereder motorn vid varje anrop. Använd createEngine() i heta loopar.
 */
export function resolveAction(computedSheet, characterState, actionContext, profile, catalogs, options = {}) {
  return createEngine(profile, catalogs, options).resolveAction(computedSheet, characterState, actionContext, options);
}
