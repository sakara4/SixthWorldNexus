/**
 * Sixth World Nexus – Linear Interval Propagator ([min, max])
 * Sprider provisionalRange nedströms i O(N) utan kombinatorisk 2^N-explosion
 * och kollapsar automatiskt tillbaka till status: "ok" när min === max.
 *
 * All aritmetik sker i exakta rationella tal (BigInt). De publika funktionerna
 * evaluateAstInterval/aggregateAnchorResults konverterar till JS-number vid
 * gränsytan; ankarpunktsupplösaren använder de exakta *Exact-varianterna så
 * att inga flyttalsrester når avrundningen (t.ex. 4/3 * 0.75 = 1, inte 0).
 */

import {
  applyRounding,
  ratAdd,
  ratCeil,
  ratCmp,
  ratDiv,
  ratFloor,
  ratMul,
  ratSub,
  ratToNumber,
  toRational
} from "./fixed_point.js";
import {
  AstEvaluationError,
  resolveFactPath,
  validateAst
} from "./ast_evaluator.js";

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

// --- Intervall över vanliga tal (avrundade AnchorResult-värden och gränsytor) ---

export function makeInterval(min, max = min) {
  if (typeof min !== "number" || !Number.isFinite(min)) {
    throw new TypeError(`Intervallets min måste vara ett ändligt tal (fick ${String(min)}).`);
  }
  if (typeof max !== "number" || !Number.isFinite(max)) {
    throw new TypeError(`Intervallets max måste vara ett ändligt tal (fick ${String(max)}).`);
  }
  return min <= max ? { min, max } : { min: max, max: min };
}

export function isCollapsed(interval) {
  return !isUnbounded(interval) && interval.min === interval.max;
}

// --- Obegränsat intervall: unresolved utan provisionalRange ---
// En konflikt vars spann inte kan härledas (t.ex. oregistrerad multiplikatorkonflikt)
// representeras som ett obegränsat intervall. Det sprids genom all intervallaritmetik
// och blir vid gränsytan unresolved med provisionalRange: null (UI: "⚠ Konflikt").
// Det kollapsar aldrig till ok.
export const UNBOUNDED_INTERVAL = Object.freeze({ unbounded: true });

export function isUnbounded(interval) {
  return interval === UNBOUNDED_INTERVAL;
}

/**
 * Exakt intervall för ett ok- eller unresolved-resultat (rationella tal).
 * unresolved utan provisionalRange ger UNBOUNDED_INTERVAL.
 */
export function resultToRatInterval(res) {
  if (res.status === "ok") return makeRatInterval(res.value, res.value);
  if (res.status === "unresolved") {
    return res.provisionalRange
      ? makeRatInterval(res.provisionalRange.min, res.provisionalRange.max)
      : UNBOUNDED_INTERVAL;
  }
  throw new TypeError(`Resultat med status "${String(res.status)}" saknar intervall.`);
}

/**
 * Klampning av ett intervall mot statiska tal eller mot dynamiska intervallgränser
 * (t.ex. ANC.MAGIC.CURRENT klampad mot ANC.MAGIC.RATING_MAX).
 */
export function intervalClamp(interval, minBound = null, maxBound = null) {
  if (isUnbounded(interval) || minBound === UNBOUNDED_INTERVAL || maxBound === UNBOUNDED_INTERVAL) {
    return UNBOUNDED_INTERVAL;
  }
  let lo = interval.min;
  let hi = interval.max;

  if (minBound !== null && minBound !== undefined) {
    const minIv = isPlainObject(minBound) ? minBound : makeInterval(minBound);
    lo = Math.max(lo, minIv.min);
    hi = Math.max(hi, minIv.max);
  }
  if (maxBound !== null && maxBound !== undefined) {
    const maxIv = isPlainObject(maxBound) ? maxBound : makeInterval(maxBound);
    lo = Math.min(lo, maxIv.min);
    hi = Math.min(hi, maxIv.max);
  }

  return makeInterval(lo, hi);
}

/**
 * Avrundning av ett intervall — floor, ceil och round_half_up är monotona,
 * så slutintervallet ges direkt av [round(min), round(max)].
 */
export function intervalRound(interval, roundingObj, scale = 10000) {
  if (isUnbounded(interval)) {
    return UNBOUNDED_INTERVAL;
  }
  if (!roundingObj || roundingObj.mode === "none") {
    return interval;
  }
  return makeInterval(
    applyRounding(interval.min, roundingObj, scale),
    applyRounding(interval.max, roundingObj, scale)
  );
}

// --- Exakta rationella intervall ---

function ratMinOf(list) {
  return list.reduce((best, cur) => (ratCmp(cur, best) < 0 ? cur : best));
}

function ratMaxOf(list) {
  return list.reduce((best, cur) => (ratCmp(cur, best) > 0 ? cur : best));
}

export function makeRatInterval(min, max = min) {
  const lo = toRational(min);
  const hi = toRational(max);
  return ratCmp(lo, hi) <= 0 ? { min: lo, max: hi } : { min: hi, max: lo };
}

export function isRatIntervalCollapsed(interval) {
  if (isUnbounded(interval)) return false;
  return ratCmp(interval.min, interval.max) === 0;
}

export function ratIntervalAdd(a, b) {
  return { min: ratAdd(a.min, b.min), max: ratAdd(a.max, b.max) };
}

export function ratIntervalSub(a, b) {
  return { min: ratSub(a.min, b.max), max: ratSub(a.max, b.min) };
}

export function ratIntervalMul(a, b) {
  const products = [ratMul(a.min, b.min), ratMul(a.min, b.max), ratMul(a.max, b.min), ratMul(a.max, b.max)];
  return { min: ratMinOf(products), max: ratMaxOf(products) };
}

function ratIntervalRoundedDiv(a, b, roundFn) {
  if (ratCmp(b.min, { num: 0n, den: 1n }) <= 0 && ratCmp(b.max, { num: 0n, den: 1n }) >= 0) {
    throw new RangeError("Intervalldivision över noll är inte tillåten.");
  }
  // floor/ceil är monotona, så hörnkvoterna ger exakta gränser
  const quotients = [ratDiv(a.min, b.min), ratDiv(a.min, b.max), ratDiv(a.max, b.min), ratDiv(a.max, b.max)];
  return { min: roundFn(ratMinOf(quotients)), max: roundFn(ratMaxOf(quotients)) };
}

export function ratIntervalCeilDiv(a, b) {
  return ratIntervalRoundedDiv(a, b, ratCeil);
}

export function ratIntervalFloorDiv(a, b) {
  return ratIntervalRoundedDiv(a, b, ratFloor);
}

export function ratIntervalMin(intervals) {
  return { min: ratMinOf(intervals.map((i) => i.min)), max: ratMinOf(intervals.map((i) => i.max)) };
}

export function ratIntervalMax(intervals) {
  return { min: ratMaxOf(intervals.map((i) => i.min)), max: ratMaxOf(intervals.map((i) => i.max)) };
}

function ratIntervalAvg(intervals) {
  const summed = intervals.reduce((acc, iv) => ratIntervalAdd(acc, iv));
  const n = toRational(intervals.length);
  return { min: ratDiv(summed.min, n), max: ratDiv(summed.max, n) };
}

/** Konverterar ett exakt utfall { value, provisionalRange } till JS-number vid gränsytan. */
export function exactResultToNumbers(result) {
  return {
    ...result,
    value: result.value === null || result.value === undefined ? result.value : ratToNumber(result.value),
    provisionalRange: result.provisionalRange
      ? { min: ratToNumber(result.provisionalRange.min), max: ratToNumber(result.provisionalRange.max) }
      : result.provisionalRange
  };
}

export function deduplicateBlockers(blockers) {
  if (!blockers || blockers.length === 0) return [];
  if (blockers.length === 1) return blockers[0] ? [blockers[0]] : [];
  const seen = new Set();
  const out = [];
  for (const b of blockers) {
    if (!b) continue;
    const key =
      b.kind === "conflict"
        ? `conflict:${b.conflictId}`
        : b.kind === "missing_fact"
          ? `missing_fact:${b.factKey}`
          : JSON.stringify(b);
    if (!seen.has(key)) {
      seen.add(key);
      out.push(b);
    }
  }
  return out;
}

/**
 * Aggregerar AnchorResult-kuvert exakt (value/provisionalRange som rationella tal).
 */
export function aggregateAnchorResultsExact(results, op) {
  if (!Array.isArray(results)) {
    throw new TypeError("results måste vara en array.");
  }

  const unknownBlockers = [];
  const conflictBlockers = [];
  let hasUnknown = false;
  let hasUnresolved = false;
  const intervals = [];

  for (const res of results) {
    if (!res) continue;
    if (res.status === "unknown") {
      hasUnknown = true;
      unknownBlockers.push(...(res.blockers ?? []));
      continue;
    }
    if (res.status === "unresolved") {
      hasUnresolved = true;
      conflictBlockers.push(...(res.blockers ?? []));
      intervals.push(resultToRatInterval(res));
      continue;
    }
    if (res.status === "ok") {
      intervals.push(makeRatInterval(res.value, res.value));
      continue;
    }
    throw new AstEvaluationError(`Okänd AnchorResult-status: "${String(res.status)}".`);
  }

  if (hasUnknown) {
    return {
      status: "unknown",
      value: null,
      provisionalRange: null,
      blockers: deduplicateBlockers(unknownBlockers)
    };
  }

  if (intervals.length === 0) {
    return { status: "ok", value: toRational(0), provisionalRange: null, blockers: [] };
  }

  if (intervals.some(isUnbounded)) {
    return {
      status: "unresolved",
      value: null,
      provisionalRange: null,
      blockers: deduplicateBlockers(conflictBlockers)
    };
  }

  let combined;
  if (op === "sum") {
    combined = intervals.reduce((acc, iv) => ratIntervalAdd(acc, iv));
  } else if (op === "min") {
    combined = ratIntervalMin(intervals);
  } else if (op === "max") {
    combined = ratIntervalMax(intervals);
  } else if (op === "avg") {
    combined = ratIntervalAvg(intervals);
  } else {
    throw new RangeError(`Okänd aggregeringsoperator: "${String(op)}".`);
  }

  if (hasUnresolved && !isRatIntervalCollapsed(combined)) {
    return {
      status: "unresolved",
      value: null,
      provisionalRange: combined,
      blockers: deduplicateBlockers(conflictBlockers)
    };
  }

  return {
    status: "ok",
    value: combined.min,
    provisionalRange: null,
    collapsedFromConflict: hasUnresolved && isRatIntervalCollapsed(combined),
    blockers: []
  };
}

/**
 * Aggregerar en lista av AnchorResult-kuvert (t.ex. alla implantats ITEM_COST
 * till ANC.ESS.TOTAL_LOSS) med full status- och intervallspridning.
 * Gränsyta: value/provisionalRange som JS-number.
 */
export function aggregateAnchorResults(results, op) {
  return exactResultToNumbers(aggregateAnchorResultsExact(results, op));
}

function lookupAnchorEnvelope(anchors, anchorId) {
  let raw;
  let found = false;

  if (typeof anchors === "function") {
    raw = anchors(anchorId);
    found = raw !== undefined;
  } else if (anchors instanceof Map) {
    found = anchors.has(anchorId);
    raw = anchors.get(anchorId);
  } else if (anchors && typeof anchors === "object") {
    found = Object.prototype.hasOwnProperty.call(anchors, anchorId);
    raw = found ? anchors[anchorId] : undefined;
  }

  if (!found || raw === undefined) {
    return { found: false, status: "missing" };
  }

  if (isPlainObject(raw) && Object.prototype.hasOwnProperty.call(raw, "status")) {
    return { found: true, ...raw };
  }

  return { found: true, status: "ok", value: raw, blockers: [] };
}

/**
 * Evaluerar ett numeriskt AST-uttryck exakt med intervallpropagering över
 * AnchorResult-kuvert. value/provisionalRange returneras som rationella tal.
 */
export function evaluateAstIntervalExact(node, context = {}) {
  validateAst(node);
  const { facts = {}, anchors = {} } = context;
  const conflictBlockers = [];
  const unknownBlockers = [];
  let sawUnresolved = false;

  function evalNode(current) {
    if (typeof current === "number") {
      return makeRatInterval(current, current);
    }

    if (!isPlainObject(current)) {
      throw new AstEvaluationError(
        `evaluateAstInterval stöder endast numeriska uttryck (fick ${typeof current}).`
      );
    }

    const op = Object.keys(current)[0];
    const arg = current[op];

    switch (op) {
      case "fact": {
        const res = resolveFactPath(facts, arg);
        if (!res.found || res.value === undefined || res.value === null) {
          unknownBlockers.push({ kind: "missing_fact", factKey: arg, prompt: null });
          return null;
        }
        if (typeof res.value !== "number" || !Number.isFinite(res.value)) {
          throw new AstEvaluationError(`Faktumet "${arg}" måste vara ett tal (fick ${String(res.value)}).`);
        }
        return makeRatInterval(res.value, res.value);
      }

      case "anchor": {
        const env = lookupAnchorEnvelope(anchors, arg);
        if (!env.found) {
          throw new AstEvaluationError(`Ankarpunkten "${arg}" saknas i kontexten.`);
        }
        if (env.status === "unknown") {
          unknownBlockers.push(...(env.blockers ?? [{ kind: "missing_fact", factKey: arg, prompt: null }]));
          return null;
        }
        if (env.status === "unresolved") {
          sawUnresolved = true;
          conflictBlockers.push(...(env.blockers ?? []));
          return resultToRatInterval(env);
        }
        if (env.status === "ok") {
          return makeRatInterval(env.value, env.value);
        }
        throw new AstEvaluationError(`Okänd ankarpunktsstatus "${String(env.status)}" på "${arg}".`);
      }

      case "add": {
        const ivs = arg.map(evalNode);
        if (!allBounded(ivs)) return blockedInterval(ivs);
        return ivs.reduce((acc, iv) => ratIntervalAdd(acc, iv));
      }

      case "sub": {
        const ivs = arg.map(evalNode);
        if (!allBounded(ivs)) return blockedInterval(ivs);
        return ivs.slice(1).reduce((acc, iv) => ratIntervalSub(acc, iv), ivs[0]);
      }

      case "mul": {
        const ivs = arg.map(evalNode);
        if (!allBounded(ivs)) return blockedInterval(ivs);
        return ivs.reduce((acc, iv) => ratIntervalMul(acc, iv));
      }

      case "ceilDiv":
      case "floorDiv": {
        const left = evalNode(arg[0]);
        const right = evalNode(arg[1]);
        if (!allBounded([left, right])) return blockedInterval([left, right]);
        return op === "ceilDiv" ? ratIntervalCeilDiv(left, right) : ratIntervalFloorDiv(left, right);
      }

      case "min":
      case "max":
      case "sum":
      case "avg": {
        let list;
        if (Array.isArray(arg)) {
          list = arg.map(evalNode);
        } else if (isPlainObject(arg) && typeof arg.fact === "string") {
          // Stöd `{ sum: { fact: "character.scores" } }` på samma sätt som evaluateAst
          const res = resolveFactPath(facts, arg.fact);
          if (!res.found || res.value === undefined || res.value === null) {
            unknownBlockers.push({ kind: "missing_fact", factKey: arg.fact, prompt: null });
            return null;
          }
          if (!Array.isArray(res.value) || res.value.length === 0) {
            throw new AstEvaluationError(`"${op}" kräver en icke-tom tal-array.`);
          }
          list = res.value.map((v) => {
            if (typeof v !== "number" || !Number.isFinite(v)) {
              throw new AstEvaluationError(`"${op}" kräver ändliga tal i arrayen.`);
            }
            return makeRatInterval(v, v);
          });
        } else {
          throw new AstEvaluationError(`"${op}" kräver en icke-tom tal-array.`);
        }
        if (list.length === 0) {
          throw new AstEvaluationError(`"${op}" kräver en icke-tom tal-array.`);
        }
        if (!allBounded(list)) return blockedInterval(list);
        if (op === "min") return ratIntervalMin(list);
        if (op === "max") return ratIntervalMax(list);
        if (op === "sum") return list.reduce((acc, iv) => ratIntervalAdd(acc, iv));
        return ratIntervalAvg(list);
      }

      default:
        throw new AstEvaluationError(`Operatorn "${op}" stöds inte i numerisk intervallpropagering.`);
    }
  }

  // null = saknat faktum (unknown, har företräde); UNBOUNDED_INTERVAL = konflikt utan spann.
  function allBounded(ivs) {
    return ivs.every((iv) => iv !== null && !isUnbounded(iv));
  }
  function blockedInterval(ivs) {
    return ivs.some((iv) => iv === null) ? null : UNBOUNDED_INTERVAL;
  }

  const finalInterval = evalNode(node);

  if (unknownBlockers.length > 0 || finalInterval === null) {
    return {
      status: "unknown",
      value: null,
      provisionalRange: null,
      blockers: deduplicateBlockers(unknownBlockers)
    };
  }

  if (sawUnresolved && !isRatIntervalCollapsed(finalInterval)) {
    return {
      status: "unresolved",
      value: null,
      provisionalRange: isUnbounded(finalInterval) ? null : finalInterval,
      blockers: deduplicateBlockers(conflictBlockers)
    };
  }

  return {
    status: "ok",
    value: finalInterval.min,
    provisionalRange: null,
    collapsedFromConflict: sawUnresolved && isRatIntervalCollapsed(finalInterval),
    blockers: []
  };
}

/**
 * Evaluerar ett numeriskt AST-uttryck med intervallpropagering över AnchorResult-kuvert.
 * Om uppströms konflikt inte längre påverkar slutvärdet (min === max) kollapsar
 * statusen automatiskt tillbaka till "ok" enligt Avsnitt 6.
 * Gränsyta: value/provisionalRange som JS-number (beräkningen är exakt).
 */
export function evaluateAstInterval(node, context = {}) {
  return exactResultToNumbers(evaluateAstIntervalExact(node, context));
}
