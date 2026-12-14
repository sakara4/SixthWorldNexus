/**
 * Sixth World Nexus – Standalone Dice Roller & Opposed Test Resolver
 * Strikt skild från anchor_resolver.js: tar emot färdiga slagparametrar eller
 * AnchorResult-kuvert och stödjer seedad slumpning samt fysiska bordstärningar.
 */

const MAX_EXPLODED_DICE_SAFETY = 500;

/**
 * Deterministisk Mulberry32-slumpgenerator för reproducerbara tester.
 */
export function createSeededRng(seed) {
  let state = seed >>> 0;
  return function nextFloat() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function unwrapParam(valueOrEnvelope, fallback = null) {
  if (
    valueOrEnvelope &&
    typeof valueOrEnvelope === "object" &&
    Object.prototype.hasOwnProperty.call(valueOrEnvelope, "status")
  ) {
    if (valueOrEnvelope.status !== "ok") {
      return {
        blocked: true,
        status: valueOrEnvelope.status,
        blockers: valueOrEnvelope.blockers ?? []
      };
    }
    return { blocked: false, value: valueOrEnvelope.value };
  }
  return { blocked: false, value: valueOrEnvelope !== undefined ? valueOrEnvelope : fallback };
}

function createDieSource(options = {}) {
  const safeOptions = options && typeof options === "object" ? options : {};
  if (Array.isArray(safeOptions.presetRolls)) {
    let idx = 0;
    return function nextPresetDie() {
      if (idx >= safeOptions.presetRolls.length) {
        throw new RangeError("presetRolls tog slut under tärningsslaget.");
      }
      const val = safeOptions.presetRolls[idx];
      idx += 1;
      if (!Number.isSafeInteger(val) || val < 1 || val > 6) {
        throw new RangeError(`Ogiltigt d6-värde i presetRolls: ${String(val)}.`);
      }
      return val;
    };
  }

  const rng =
    typeof safeOptions.rng === "function"
      ? safeOptions.rng
      : safeOptions.seed !== undefined
        ? createSeededRng(safeOptions.seed)
        : Math.random;

  return function nextRandomDie() {
    const raw = rng();
    if (typeof raw !== "number" || !Number.isFinite(raw) || raw < 0 || raw >= 1) {
      throw new RangeError(`Slumpgeneratorn returnerade ogiltigt värde utanför [0, 1): ${String(raw)}.`);
    }
    return Math.floor(raw * 6) + 1;
  };
}

function blockedRollResult(status, blockers) {
  return {
    status,
    blocked: true,
    blockers,
    pool: null,
    limit: null,
    initialDice: [],
    explodedDice: [],
    allDice: [],
    rawHits: 0,
    effectiveHits: 0,
    limitApplied: false,
    onesCount: 0,
    glitchRequiredOnes: null,
    isGlitch: false,
    isCriticalGlitch: false,
    threshold: null,
    thresholdMet: null,
    netHits: null
  };
}

/**
 * Utför ett Shadowrun 5E-tärningsslag givet färdiga parametrar från resolveAction.
 * Om något inskickat AnchorResult har status "unresolved" eller "unknown" blockeras
 * slaget kontrollerat (fail-closed) i stället för att tyst rulla 0 tärningar.
 */
export function rollShadowrunTest(params = {}, options = {}) {
  const safeParams = params && typeof params === "object" ? params : {};
  const poolCheck =
    safeParams.pool === undefined || safeParams.pool === null
      ? {
          blocked: true,
          status: "unknown",
          blockers: [{ kind: "missing_fact", factKey: "pool", prompt: "Tärningspöl saknas." }]
        }
      : unwrapParam(safeParams.pool, null);
  const limitCheck = unwrapParam(safeParams.limit, null);
  const explodeCheck = unwrapParam(safeParams.explodeSixes, false);
  const glitchOffsetCheck = unwrapParam(safeParams.glitchThresholdOffset, 0);
  const thresholdCheck = unwrapParam(safeParams.threshold, null);

  const checks = [poolCheck, limitCheck, explodeCheck, glitchOffsetCheck, thresholdCheck];
  // Precedens: unknown (saknat faktum) vinner alltid över unresolved (konflikt)
  const unknownBlockers = [];
  const conflictBlockers = [];
  let hasUnknown = false;
  let hasUnresolved = false;
  for (const check of checks) {
    if (!check.blocked) continue;
    if (check.status === "unknown") {
      hasUnknown = true;
      unknownBlockers.push(...(check.blockers ?? []));
    } else {
      hasUnresolved = true;
      conflictBlockers.push(...(check.blockers ?? []));
    }
  }
  if (hasUnknown) {
    return blockedRollResult("unknown", unknownBlockers);
  }
  if (hasUnresolved) {
    return blockedRollResult("unresolved", conflictBlockers);
  }

  const rawPool = poolCheck.value;
  if (typeof rawPool !== "number" || !Number.isFinite(rawPool)) {
    throw new RangeError(`Ogiltig tärningspöl: ${String(rawPool)}.`);
  }
  const pool = Math.max(0, Math.floor(rawPool));
  const limit = limitCheck.value;
  const explodeSixes = Boolean(explodeCheck.value);
  const glitchThresholdOffset = glitchOffsetCheck.value ?? 0;
  if (typeof glitchThresholdOffset !== "number" || !Number.isFinite(glitchThresholdOffset)) {
    throw new RangeError(`Ogiltig glitchThresholdOffset: ${String(glitchThresholdOffset)}.`);
  }
  const threshold = thresholdCheck.value;
  const hitThreshold = safeParams.hitThreshold ?? 5;
  if (typeof hitThreshold !== "number" || !Number.isFinite(hitThreshold)) {
    throw new RangeError(`Ogiltig hitThreshold: ${String(hitThreshold)}.`);
  }

  const rollDie = createDieSource(options);

  const initialDice = [];
  const explodedDice = [];

  for (let i = 0; i < pool; i += 1) {
    initialDice.push(rollDie());
  }

  if (explodeSixes) {
    let sixesToExplode = initialDice.filter((d) => d === 6).length;
    while (sixesToExplode > 0) {
      if (explodedDice.length >= MAX_EXPLODED_DICE_SAFETY) {
        throw new RangeError("Maxgräns för exploderande sexor överskriden (kontrollera slumpgeneratorn).");
      }
      sixesToExplode -= 1;
      const extra = rollDie();
      explodedDice.push(extra);
      if (extra === 6) {
        sixesToExplode += 1;
      }
    }
  }

  const allDice = [...initialDice, ...explodedDice];
  const rawHits = allDice.filter((d) => d >= hitThreshold).length;
  const hasNumericLimit = typeof limit === "number" && Number.isFinite(limit);
  const effectiveHits = hasNumericLimit ? Math.min(rawHits, Math.max(0, limit)) : rawHits;
  const limitApplied = hasNumericLimit && rawHits > effectiveHits;

  const totalDice = allDice.length;
  const onesCount = allDice.filter((d) => d === 1).length;
  const glitchRequiredOnes =
    totalDice > 0 ? Math.max(1, Math.floor(totalDice / 2) + 1 + glitchThresholdOffset) : null;

  const isGlitch = totalDice > 0 && onesCount >= glitchRequiredOnes;
  const isCriticalGlitch = isGlitch && effectiveHits === 0;

  const hasThreshold = typeof threshold === "number" && Number.isFinite(threshold);
  const thresholdMet = hasThreshold ? effectiveHits >= threshold : null;
  const netHits = hasThreshold ? effectiveHits - threshold : null;

  return {
    status: "ok",
    blocked: false,
    blockers: [],
    pool,
    limit: hasNumericLimit ? limit : null,
    explodeSixes,
    hitThreshold,
    initialDice,
    explodedDice,
    allDice,
    rawHits,
    effectiveHits,
    limitApplied,
    onesCount,
    glitchRequiredOnes,
    isGlitch,
    isCriticalGlitch,
    threshold: hasThreshold ? threshold : null,
    thresholdMet,
    netHits
  };
}

/**
 * Edge – Second Chance: slår om alla tärningar från ett tidigare slag som inte blev hits.
 * Lägger till nya hits, applicerar Limit på nytt och skapar aldrig en ny glitch.
 */
export function rollSecondChance(previousResult, options = {}) {
  if (!previousResult || previousResult.blocked) {
    return previousResult;
  }
  if (!Array.isArray(previousResult.allDice)) {
    throw new TypeError("rollSecondChance kräver previousResult.allDice som array.");
  }

  const hitThreshold = previousResult.hitThreshold ?? 5;
  const missesCount = previousResult.allDice.filter((d) => d < hitThreshold).length;
  const rollDie = createDieSource(options);

  const rerolledDice = [];
  for (let i = 0; i < missesCount; i += 1) {
    rerolledDice.push(rollDie());
  }

  const addedHits = rerolledDice.filter((d) => d >= hitThreshold).length;
  const rawHits = (previousResult.rawHits ?? 0) + addedHits;
  const hasNumericLimit = typeof previousResult.limit === "number" && Number.isFinite(previousResult.limit);
  const effectiveHits = hasNumericLimit
    ? Math.min(rawHits, Math.max(0, previousResult.limit))
    : rawHits;

  const hasThreshold = typeof previousResult.threshold === "number" && Number.isFinite(previousResult.threshold);

  return {
    ...previousResult,
    secondChanceDice: rerolledDice,
    rawHits,
    effectiveHits,
    limitApplied: hasNumericLimit && rawHits > effectiveHits,
    isGlitch: previousResult.isGlitch,
    isCriticalGlitch: previousResult.isGlitch && effectiveHits === 0,
    thresholdMet: hasThreshold ? effectiveHits >= previousResult.threshold : null,
    netHits: hasThreshold ? effectiveHits - previousResult.threshold : null
  };
}

/**
 * Jämför två färdiga slagresultat (eller manuella träfftal från fysiska tärningar).
 */
export function resolveOpposedTest(attackerResult, defenderResult) {
  if (!attackerResult || !defenderResult) {
    throw new TypeError("resolveOpposedTest kräver både attackerResult och defenderResult.");
  }

  if (attackerResult.blocked || defenderResult.blocked) {
    return {
      status: "blocked",
      blocked: true,
      blockers: [...(attackerResult.blockers ?? []), ...(defenderResult.blockers ?? [])],
      attackerHits: null,
      defenderHits: null,
      netHits: null,
      outcome: null
    };
  }

  const attackerHits = attackerResult.effectiveHits;
  const defenderHits = defenderResult.effectiveHits;
  if (
    typeof attackerHits !== "number" ||
    !Number.isFinite(attackerHits) ||
    typeof defenderHits !== "number" ||
    !Number.isFinite(defenderHits)
  ) {
    throw new TypeError("Både attackerResult och defenderResult måste ha ändligt numeriskt effectiveHits.");
  }

  const netHits = attackerHits - defenderHits;
  const outcome =
    netHits > 0 ? "attacker_wins" : netHits < 0 ? "defender_wins" : "tie";

  return {
    status: "ok",
    blocked: false,
    blockers: [],
    attackerHits,
    defenderHits,
    netHits,
    outcome,
    attackerGlitch: Boolean(attackerResult.isGlitch),
    attackerCriticalGlitch: Boolean(attackerResult.isCriticalGlitch),
    defenderGlitch: Boolean(defenderResult.isGlitch),
    defenderCriticalGlitch: Boolean(defenderResult.isCriticalGlitch)
  };
}