/**
 * Sixth World Nexus – Declarative JSON AST Evaluator & Predicate Engine
 * Helt fri från eval()/new Function(). Stöder tvåstegslogik med requiredFacts
 * och conditionalRequiredFacts samt statisk referensanalys för vaktkontrollerna.
 */

import {
  isRational,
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

export const ALLOWED_OPERATORS = Object.freeze(
  new Set([
    // Logik & jämförelse
    "and",
    "or",
    "not",
    "eq",
    "neq",
    "gt",
    "gte",
    "lt",
    "lte",
    "in",
    // Matematik & aggregering
    "add",
    "sub",
    "mul",
    "ceilDiv",
    "floorDiv",
    "min",
    "max",
    "sum",
    "avg",
    // Uppslag
    "fact",
    "anchor"
  ])
);

const FORBIDDEN_PATH_SEGMENTS = new Set(["__proto__", "constructor", "prototype"]);

export class AstValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "AstValidationError";
  }
}

export class AstEvaluationError extends Error {
  constructor(message) {
    super(message);
    this.name = "AstEvaluationError";
  }
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

// Memo av enbart GODKÄNDA valideringar. Fel kastas alltid på nytt, så memot
// kan aldrig släppa igenom något som validering skulle ha stoppat.
const MAX_CACHED_FACT_KEYS = 10000;
const validFactKeySegments = new Map();
const validatedAstNodes = new WeakSet();
const astReferenceCache = new WeakMap();

function validateFactKey(factKey, path = "$") {
  const cached = validFactKeySegments.get(factKey);
  if (cached) {
    return cached;
  }
  if (typeof factKey !== "string" || factKey.length === 0) {
    throw new AstValidationError(`${path}: factKey måste vara en icke-tom sträng.`);
  }
  const segments = factKey.split(".");
  for (const seg of segments) {
    if (seg.length === 0) {
      throw new AstValidationError(`${path}: Ogiltigt tomt segment i factKey "${factKey}".`);
    }
    if (FORBIDDEN_PATH_SEGMENTS.has(seg)) {
      throw new AstValidationError(`${path}: Förbjudet segment "${seg}" i factKey "${factKey}".`);
    }
  }
  if (validFactKeySegments.size >= MAX_CACHED_FACT_KEYS) {
    validFactKeySegments.clear();
  }
  const frozen = Object.freeze(segments);
  validFactKeySegments.set(factKey, frozen);
  return frozen;
}

/**
 * Säkert uppslag av punktseparerade fakta (t.ex. "character.genetech.adapsin.installOrder").
 * Läser enbart egna egenskaper (hasOwnProperty) för att stoppa prototype pollution.
 */
export function resolveFactPath(facts, factKey) {
  const segments = validateFactKey(factKey);

  if (typeof facts === "function") {
    const val = facts(factKey);
    return { found: val !== undefined, value: val };
  }

  let current = facts;
  for (const seg of segments) {
    if (current === null || current === undefined || typeof current !== "object") {
      return { found: false, value: undefined };
    }
    if (!Object.prototype.hasOwnProperty.call(current, seg)) {
      return { found: false, value: undefined };
    }
    current = current[seg];
  }

  return { found: true, value: current };
}

/**
 * Slår upp en ankarpunkt från en funktion, Map eller ett vanligt objekt.
 * Stöder både råa värden och fulla AnchorResult-kuvert ({ status, value }).
 */
function readAnchorEnvelope(anchors, anchorId) {
  let found = false;
  let raw;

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

  return { found, raw };
}

export function resolveAnchorValue(anchors, anchorId) {
  if (typeof anchorId !== "string" || anchorId.length === 0) {
    throw new AstValidationError("anchorId måste vara en icke-tom sträng.");
  }

  const { found, raw } = readAnchorEnvelope(anchors, anchorId);

  if (!found || raw === undefined) {
    return { found: false, status: "missing", value: undefined };
  }

  if (
    isPlainObject(raw) &&
    Object.prototype.hasOwnProperty.call(raw, "status") &&
    Object.prototype.hasOwnProperty.call(raw, "value")
  ) {
    return {
      found: true,
      status: raw.status,
      value: raw.status === "ok" ? raw.value : null
    };
  }

  return { found: true, status: "ok", value: raw };
}

function isMissingValue(lookupResult) {
  return !lookupResult.found || lookupResult.value === undefined || lookupResult.value === null;
}

/**
 * Statisk schemavalidering av ett AST-uttryck utan att köra det (används av Vakt 2).
 * Godkända objekt-/arraynoder memoreras per identitet (WeakSet), så katalogens
 * AST valideras en gång i stället för vid varje utvärdering. Katalogdata ska
 * behandlas som oföränderlig; muteras en redan validerad nod fångas okända
 * operatorer ändå vid utvärderingen.
 */
export function validateAst(node, path = "$") {
  if (node !== null && typeof node === "object" && validatedAstNodes.has(node)) {
    return true;
  }
  validateAstUncached(node, path);
  if (node !== null && typeof node === "object") {
    validatedAstNodes.add(node);
  }
  return true;
}

function validateAstUncached(node, path) {
  if (
    node === null ||
    typeof node === "boolean" ||
    typeof node === "number" ||
    typeof node === "string"
  ) {
    if (typeof node === "number" && !Number.isFinite(node)) {
      throw new AstValidationError(`${path}: Icke-ändligt tal är inte tillåtet i AST.`);
    }
    return true;
  }

  if (Array.isArray(node)) {
    for (let i = 0; i < node.length; i += 1) {
      validateAst(node[i], `${path}[${i}]`);
    }
    return true;
  }

  if (!isPlainObject(node)) {
    throw new AstValidationError(`${path}: Ogiltig AST-nodtyp (${typeof node}).`);
  }

  const keys = Object.keys(node);
  if (keys.length !== 1) {
    throw new AstValidationError(
      `${path}: En AST-operatornod måste ha exakt en nyckel (fick ${keys.length}: ${keys.join(", ")}).`
    );
  }

  const op = keys[0];
  if (!ALLOWED_OPERATORS.has(op)) {
    throw new AstValidationError(`${path}: Ej godkänd AST-operator "${op}".`);
  }

  const arg = node[op];
  const childPath = `${path}.${op}`;

  switch (op) {
    case "fact":
      validateFactKey(arg, childPath);
      return true;

    case "anchor":
      if (typeof arg !== "string" || arg.length === 0) {
        throw new AstValidationError(`${childPath}: anchor kräver en icke-tom sträng.`);
      }
      return true;

    case "not":
      if (Array.isArray(arg)) {
        throw new AstValidationError(`${childPath}: not tar ett enskilt uttryck, inte en array.`);
      }
      return validateAst(arg, childPath);

    case "and":
    case "or":
      if (!Array.isArray(arg) || arg.length === 0) {
        throw new AstValidationError(`${childPath}: ${op} kräver en icke-tom array av uttryck.`);
      }
      return arg.every((item, idx) => validateAst(item, `${childPath}[${idx}]`));

    case "eq":
    case "neq":
    case "gt":
    case "gte":
    case "lt":
    case "lte":
    case "in":
    case "ceilDiv":
    case "floorDiv":
      if (!Array.isArray(arg) || arg.length !== 2) {
        throw new AstValidationError(`${childPath}: ${op} kräver exakt 2 argument.`);
      }
      return validateAst(arg[0], `${childPath}[0]`) && validateAst(arg[1], `${childPath}[1]`);

    case "add":
    case "sub":
    case "mul":
      if (!Array.isArray(arg) || arg.length < 2) {
        throw new AstValidationError(`${childPath}: ${op} kräver minst 2 argument.`);
      }
      return arg.every((item, idx) => validateAst(item, `${childPath}[${idx}]`));

    case "min":
    case "max":
    case "sum":
    case "avg":
      if (Array.isArray(arg)) {
        if (arg.length === 0) {
          throw new AstValidationError(`${childPath}: ${op} kräver minst 1 element.`);
        }
        return arg.every((item, idx) => validateAst(item, `${childPath}[${idx}]`));
      }
      return validateAst(arg, childPath);

    default:
      throw new AstValidationError(`${path}: Ohanterad operator "${op}".`);
  }
}

/**
 * Extraherar alla refererade fakta, ankarpunkter och operatorer ur ett AST-träd.
 * Används statiskt av Vakt 2 och Vakt 3.
 */
export function extractAstReferences(node) {
  const isObjectNode = node !== null && typeof node === "object";
  const cached = isObjectNode ? astReferenceCache.get(node) : undefined;
  if (cached) {
    return { facts: [...cached.facts], anchors: [...cached.anchors], operators: [...cached.operators] };
  }
  const refs = extractAstReferencesUncached(node);
  if (isObjectNode) {
    astReferenceCache.set(node, refs);
  }
  return { facts: [...refs.facts], anchors: [...refs.anchors], operators: [...refs.operators] };
}

function extractAstReferencesUncached(node) {
  validateAst(node);

  const facts = new Set();
  const anchors = new Set();
  const operators = new Set();

  function walk(current) {
    if (Array.isArray(current)) {
      for (const item of current) {
        walk(item);
      }
      return;
    }
    if (!isPlainObject(current)) {
      return;
    }

    const op = Object.keys(current)[0];
    const arg = current[op];
    operators.add(op);

    if (op === "fact") {
      facts.add(arg);
      return;
    }
    if (op === "anchor") {
      anchors.add(arg);
      return;
    }
    walk(arg);
  }

  walk(node);

  return {
    facts: [...facts].sort(),
    anchors: [...anchors].sort(),
    operators: [...operators].sort()
  };
}

function normalizeFactEntry(entry) {
  if (typeof entry === "string") {
    validateFactKey(entry);
    return { factKey: entry, prompt: null };
  }
  if (isPlainObject(entry) && typeof entry.factKey === "string") {
    validateFactKey(entry.factKey);
    return { factKey: entry.factKey, prompt: entry.prompt ?? null };
  }
  throw new AstValidationError(
    `Ogiltig post i requiredFacts/conditionalRequiredFacts: ${JSON.stringify(entry)}`
  );
}

/**
 * Statisk kontroll för Vakt 2: verifierar att varje fact i predicate.expression
 * och conditionalRequiredFacts[].when faktiskt är deklarerat.
 */
export function validatePredicateDeclarations(predicate) {
  const errors = [];
  const undeclaredFacts = new Set();

  if (!isPlainObject(predicate)) {
    return { valid: false, undeclaredFacts: [], errors: ["predicate måste vara ett objekt."] };
  }

  const requiredSet = new Set();
  for (const entry of predicate.requiredFacts ?? []) {
    try {
      requiredSet.add(normalizeFactEntry(entry).factKey);
    } catch (err) {
      errors.push(err.message);
    }
  }

  const conditionalSet = new Set();
  for (let i = 0; i < (predicate.conditionalRequiredFacts ?? []).length; i += 1) {
    const rule = predicate.conditionalRequiredFacts[i];
    if (!isPlainObject(rule) || !rule.when || !Array.isArray(rule.require)) {
      errors.push(`conditionalRequiredFacts[${i}] måste innehålla when och require[].`);
      continue;
    }
    try {
      const whenRefs = extractAstReferences(rule.when);
      for (const f of whenRefs.facts) {
        if (!requiredSet.has(f)) {
          undeclaredFacts.add(f);
          errors.push(`conditionalRequiredFacts[${i}].when använder odeklarerat faktum "${f}".`);
        }
      }
    } catch (err) {
      errors.push(err.message);
    }

    for (const reqEntry of rule.require) {
      try {
        conditionalSet.add(normalizeFactEntry(reqEntry).factKey);
      } catch (err) {
        errors.push(err.message);
      }
    }
  }

  try {
    const exprRefs = extractAstReferences(predicate.expression);
    for (const f of exprRefs.facts) {
      if (!requiredSet.has(f) && !conditionalSet.has(f)) {
        undeclaredFacts.add(f);
        errors.push(`predicate.expression använder odeklarerat faktum "${f}".`);
      }
    }
  } catch (err) {
    errors.push(err.message);
  }

  return {
    valid: errors.length === 0,
    undeclaredFacts: [...undeclaredFacts].sort(),
    errors
  };
}

// Numeriska mellanresultat hålls som exakta rationella tal; JS-number från
// fakta/literaler konverteras vid behov. Endast slutresultatet blir JS-number.
function isNumeric(value) {
  return (typeof value === "number" && Number.isFinite(value)) || isRational(value);
}

function assertNumeric(value, op) {
  if (!isNumeric(value)) {
    throw new AstEvaluationError(`Operatorn "${op}" kräver ändliga tal (fick ${String(value)}).`);
  }
  return toRational(value);
}

function valuesEqual(a, b) {
  if (isNumeric(a) && isNumeric(b)) {
    return ratCmp(toRational(a), toRational(b)) === 0;
  }
  return a === b;
}

function toBoundaryValue(value) {
  if (isRational(value)) return ratToNumber(value);
  if (Array.isArray(value)) return value.map(toBoundaryValue);
  return value;
}

/**
 * Evaluerar ett validerat AST-uttryck mot { facts, anchors }.
 */
export function evaluateAst(node, context = {}) {
  validateAst(node);
  const { facts = {}, anchors = {} } = context;

  function evalNode(current) {
    if (
      current === null ||
      typeof current === "boolean" ||
      typeof current === "number" ||
      typeof current === "string"
    ) {
      return current;
    }

    if (Array.isArray(current)) {
      return current.map((item) => evalNode(item));
    }

    const op = Object.keys(current)[0];
    const arg = current[op];

    switch (op) {
      case "fact": {
        const res = resolveFactPath(facts, arg);
        if (isMissingValue(res)) {
          throw new AstEvaluationError(`Saknat faktum vid AST-evaluering: "${arg}".`);
        }
        return res.value;
      }

      case "anchor": {
        const res = resolveAnchorValue(anchors, arg);
        if (!res.found || res.status !== "ok") {
          throw new AstEvaluationError(
            `Ankarpunkten "${arg}" kan inte läsas (status: ${res.status}).`
          );
        }
        return res.value;
      }

      case "and":
        for (const item of arg) {
          const val = evalNode(item);
          if (typeof val !== "boolean") {
            throw new AstEvaluationError(`"and" kräver booleska operander (fick ${typeof val}).`);
          }
          if (!val) return false;
        }
        return true;

      case "or":
        for (const item of arg) {
          const val = evalNode(item);
          if (typeof val !== "boolean") {
            throw new AstEvaluationError(`"or" kräver booleska operander (fick ${typeof val}).`);
          }
          if (val) return true;
        }
        return false;

      case "not": {
        const val = evalNode(arg);
        if (typeof val !== "boolean") {
          throw new AstEvaluationError(`"not" kräver boolesk operand (fick ${typeof val}).`);
        }
        return !val;
      }

      case "eq":
        return valuesEqual(evalNode(arg[0]), evalNode(arg[1]));

      case "neq":
        return !valuesEqual(evalNode(arg[0]), evalNode(arg[1]));

      case "gt":
      case "gte":
      case "lt":
      case "lte": {
        const cmp = ratCmp(assertNumeric(evalNode(arg[0]), op), assertNumeric(evalNode(arg[1]), op));
        if (op === "gt") return cmp > 0;
        if (op === "gte") return cmp >= 0;
        if (op === "lt") return cmp < 0;
        return cmp <= 0;
      }

      case "in": {
        const needle = evalNode(arg[0]);
        const haystack = evalNode(arg[1]);
        if (!Array.isArray(haystack)) {
          throw new AstEvaluationError(`"in" kräver en array som andra argument.`);
        }
        return haystack.some((item) => valuesEqual(needle, item));
      }

      case "add":
      case "sub":
      case "mul": {
        const vals = arg.map((item) => assertNumeric(evalNode(item), op));
        const combine = op === "add" ? ratAdd : op === "sub" ? ratSub : ratMul;
        return vals.slice(1).reduce(combine, vals[0]);
      }

      case "ceilDiv":
      case "floorDiv": {
        const quotient = ratDiv(assertNumeric(evalNode(arg[0]), op), assertNumeric(evalNode(arg[1]), op));
        return op === "ceilDiv" ? ratCeil(quotient) : ratFloor(quotient);
      }

      case "min":
      case "max":
      case "sum":
      case "avg": {
        const list = Array.isArray(arg) ? arg.map((item) => evalNode(item)) : evalNode(arg);
        if (!Array.isArray(list) || list.length === 0) {
          throw new AstEvaluationError(`"${op}" kräver en icke-tom tal-array.`);
        }
        const rats = list.map((v) => assertNumeric(v, op));
        if (op === "min") return rats.reduce((best, cur) => (ratCmp(cur, best) < 0 ? cur : best));
        if (op === "max") return rats.reduce((best, cur) => (ratCmp(cur, best) > 0 ? cur : best));
        const total = rats.reduce(ratAdd);
        if (op === "sum") return total;
        return ratDiv(total, toRational(rats.length));
      }

      default:
        throw new AstEvaluationError(`Okänd operator: "${op}".`);
    }
  }

  return toBoundaryValue(evalNode(node));
}

function evalPredicateBooleanNode(node, context, seenMissing, missingFacts) {
  if (typeof node === "boolean") {
    return { state: node ? "true" : "false" };
  }

  if (isPlainObject(node)) {
    const keys = Object.keys(node);
    if (keys.length === 1) {
      const op = keys[0];
      const arg = node[op];
      if (op === "and" && Array.isArray(arg)) {
        const branchMissing = [];
        const branchSeen = new Set();
        let sawUnknown = false;
        const conflictBlockers = [];
        for (const item of arg) {
          const sub = evalPredicateBooleanNode(item, context, branchSeen, branchMissing);
          // Vid kortslutning till false ska inga saknade fakta från andra grenar läcka ut
          if (sub.state === "false") {
            return { state: "false" };
          }
          if (sub.state === "unknown") {
            sawUnknown = true;
          } else if (sub.state === "unresolved") {
            conflictBlockers.push(...(sub.conflictBlockers ?? []));
          }
        }
        if (sawUnknown) {
          for (const mf of branchMissing) {
            if (!seenMissing.has(mf.factKey)) {
              seenMissing.add(mf.factKey);
              missingFacts.push(mf);
            }
          }
          return { state: "unknown" };
        }
        if (conflictBlockers.length > 0) return { state: "unresolved", conflictBlockers };
        return { state: "true" };
      }

      if (op === "or" && Array.isArray(arg)) {
        const branchMissing = [];
        const branchSeen = new Set();
        let sawUnknown = false;
        const conflictBlockers = [];
        for (const item of arg) {
          const sub = evalPredicateBooleanNode(item, context, branchSeen, branchMissing);
          // Vid kortslutning till true ska inga saknade fakta från andra grenar läcka ut
          if (sub.state === "true") {
            return { state: "true" };
          }
          if (sub.state === "unknown") {
            sawUnknown = true;
          } else if (sub.state === "unresolved") {
            conflictBlockers.push(...(sub.conflictBlockers ?? []));
          }
        }
        if (sawUnknown) {
          for (const mf of branchMissing) {
            if (!seenMissing.has(mf.factKey)) {
              seenMissing.add(mf.factKey);
              missingFacts.push(mf);
            }
          }
          return { state: "unknown" };
        }
        if (conflictBlockers.length > 0) return { state: "unresolved", conflictBlockers };
        return { state: "false" };
      }

      if (op === "not") {
        const sub = evalPredicateBooleanNode(arg, context, seenMissing, missingFacts);
        if (sub.state === "true") return { state: "false" };
        if (sub.state === "false") return { state: "true" };
        return sub;
      }
    }
  }

  // Bladuttryck (eq, gte, in, ...): kontrollera lästa ankarpunkter innan evaluateAst
  const refs = extractAstReferences(node);
  let leafUnknown = false;
  let leafUnresolved = false;
  const leafConflicts = [];

  for (const refId of refs.anchors) {
    const { found, raw } = readAnchorEnvelope(context.anchors, refId);
    if (!found || raw === undefined || !isPlainObject(raw)) {
      continue;
    }
    if (raw.status === "unknown") {
      leafUnknown = true;
      let pushedMissing = false;
      for (const b of raw.blockers ?? []) {
        if (b?.kind === "missing_fact" && b.factKey) {
          pushedMissing = true;
          if (!seenMissing.has(b.factKey)) {
            seenMissing.add(b.factKey);
            missingFacts.push({ factKey: b.factKey, prompt: b.prompt ?? null });
          }
        }
      }
      if (!pushedMissing && !seenMissing.has(refId)) {
        seenMissing.add(refId);
        missingFacts.push({ factKey: refId, prompt: null });
      }
    } else if (raw.status === "unresolved") {
      leafUnresolved = true;
      leafConflicts.push(...(raw.blockers ?? []));
    }
  }

  if (leafUnknown) {
    return { state: "unknown" };
  }
  if (leafUnresolved) {
    return { state: "unresolved", conflictBlockers: leafConflicts };
  }

  const result = evaluateAst(node, context);
  if (typeof result !== "boolean") {
    throw new AstEvaluationError(
      `predicate.expression måste returnera boolean (fick ${typeof result}).`
    );
  }
  return { state: result ? "true" : "false" };
}

/**
 * Tvåstegs predikatutvärdering enligt NO_REGRET_ARCHITECTURE.md (Avsnitt 4):
 * 1. Kontrollerar requiredFacts och conditionalRequiredFacts. Saknas något => "unknown".
 * 2. Evaluerar predicate.expression => "true" | "false" (eller fail-closed "unknown"/"unresolved"
 *    om en läst uppströmsankarpunkt är spärrad).
 */
export function evaluatePredicate(predicate, context = {}) {
  const { facts = {} } = context;
  const missingFacts = [];
  const seenMissing = new Set();

  function checkRequiredList(entries) {
    for (const rawEntry of entries) {
      const entry = normalizeFactEntry(rawEntry);
      const lookup = resolveFactPath(facts, entry.factKey);
      if (isMissingValue(lookup) && !seenMissing.has(entry.factKey)) {
        seenMissing.add(entry.factKey);
        missingFacts.push(entry);
      }
    }
  }

  // Steg 1A: Ovkorliga grundfakta
  checkRequiredList(predicate.requiredFacts ?? []);
  if (missingFacts.length > 0) {
    return { state: "unknown", missingFacts };
  }

  // Steg 1B: Villkorade fakta (t.ex. installOrder endast när Adapsin + cyberware gäller)
  // Kör alla villkor innan unresolved returneras så att saknade fakta i senare villkor
  // eller i predicate.expression alltid vinner över konflikter.
  let sawUnresolvedCond = false;
  const pendingConflictBlockers = [];
  for (const cond of predicate.conditionalRequiredFacts ?? []) {
    const whenRefs = extractAstReferences(cond.when);
    checkRequiredList(whenRefs.facts);
    if (missingFacts.length > 0) {
      return { state: "unknown", missingFacts };
    }

    const whenRes = evalPredicateBooleanNode(cond.when, context, seenMissing, missingFacts);
    if (whenRes.state === "unknown") {
      return { state: "unknown", missingFacts };
    }
    if (whenRes.state === "unresolved") {
      sawUnresolvedCond = true;
      pendingConflictBlockers.push(...(whenRes.conflictBlockers ?? []));
      continue;
    }
    if (whenRes.state === "true") {
      checkRequiredList(cond.require ?? []);
    }
  }

  if (missingFacts.length > 0) {
    return { state: "unknown", missingFacts };
  }

  // Steg 2: Evaluera själva predikatuttrycket
  const exprRes = evalPredicateBooleanNode(
    predicate.expression,
    context,
    seenMissing,
    missingFacts
  );
  if (exprRes.state === "unknown") {
    return { state: "unknown", missingFacts };
  }
  if (sawUnresolvedCond || exprRes.state === "unresolved") {
    return {
      state: "unresolved",
      missingFacts: [],
      conflictBlockers: [...pendingConflictBlockers, ...(exprRes.conflictBlockers ?? [])]
    };
  }

  return {
    state: exprRes.state,
    missingFacts: []
  };
}