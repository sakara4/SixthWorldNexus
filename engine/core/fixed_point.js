/**
 * Sixth World Nexus – Fixed-Point Arithmetic Core
 * All Essence- och decimalräkning körs i exakt BigInt- och heltalsaritmetik
 * för att helt eliminera IEEE-754-flyttalsfel.
 */

const MIN_SAFE_BIG = BigInt(Number.MIN_SAFE_INTEGER);
const MAX_SAFE_BIG = BigInt(Number.MAX_SAFE_INTEGER);

function assertSafeInt(value, label = "value") {
  if (typeof value !== "number" || !Number.isSafeInteger(value)) {
    throw new TypeError(`${label} måste vara ett säkert heltal (fick ${String(value)}).`);
  }
}

function assertValidScale(scale) {
  if (typeof scale !== "number" || !Number.isSafeInteger(scale) || scale <= 0) {
    throw new RangeError(`precisionScale måste vara ett positivt heltal (fick ${String(scale)}).`);
  }
}

export function toSafeNumber(bigIntValue) {
  if (typeof bigIntValue !== "bigint") {
    throw new TypeError(`Förväntade BigInt, fick ${typeof bigIntValue}.`);
  }
  if (bigIntValue < MIN_SAFE_BIG || bigIntValue > MAX_SAFE_BIG) {
    throw new RangeError(`Värdet ${bigIntValue.toString()} överskrider Number.MAX_SAFE_INTEGER.`);
  }
  return Number(bigIntValue);
}

function bigAbs(n) {
  return n < 0n ? -n : n;
}

function bigGcd(a, b) {
  let x = bigAbs(a);
  let y = bigAbs(b);
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x === 0n ? 1n : x;
}

export function reduceRational({ num, den }) {
  if (den === 0n) {
    throw new RangeError("Nämnaren i ett rationellt tal får inte vara 0.");
  }
  if (num === 0n) {
    return { num: 0n, den: 1n };
  }
  let n = num;
  let d = den;
  if (d < 0n) {
    n = -n;
    d = -d;
  }
  const g = bigGcd(n, d);
  return { num: n / g, den: d / g };
}

/**
 * Konverterar ett tal eller en talsträng (inkl. vetenskaplig notation) till
 * exakt bråkform { num: BigInt, den: BigInt } utan binär flyttalsprecisionsförlust.
 */
export function parseDecimalToRational(value) {
  let str;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new RangeError(`Ogiltigt decimaltal: ${String(value)}.`);
    }
    if (value === 0) {
      return { num: 0n, den: 1n };
    }
    str = String(value);
  } else if (typeof value === "string") {
    str = value.trim();
  } else {
    throw new TypeError(`Förväntade number eller string, fick ${typeof value}.`);
  }

  const match = /^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/.exec(str);
  if (!match) {
    throw new RangeError(`Kan inte tolka decimaltal: "${str}".`);
  }

  const sign = match[1] === "-" ? -1n : 1n;
  const intPart = match[2] ?? "";
  const fracPart = match[3] ?? match[4] ?? "";
  const exp = match[5] ? Number.parseInt(match[5], 10) : 0;

  const rawDigits = intPart + fracPart;
  const digits = rawDigits.replace(/^0+/, "") || "0";
  if (digits === "0") {
    return { num: 0n, den: 1n };
  }

  const netExp = exp - fracPart.length;
  let num = sign * BigInt(digits);
  let den = 1n;

  if (netExp >= 0) {
    num *= 10n ** BigInt(netExp);
  } else {
    den = 10n ** BigInt(-netExp);
  }

  return reduceRational({ num, den });
}

function bigFloorDiv(a, b) {
  if (b === 0n) {
    throw new RangeError("Division med noll är inte tillåten.");
  }
  let num = a;
  let den = b;
  if (den < 0n) {
    num = -num;
    den = -den;
  }
  const q = num / den;
  const r = num % den;
  return r !== 0n && num < 0n ? q - 1n : q;
}

function bigCeilDiv(a, b) {
  if (b === 0n) {
    throw new RangeError("Division med noll är inte tillåten.");
  }
  let num = a;
  let den = b;
  if (den < 0n) {
    num = -num;
    den = -den;
  }
  const q = num / den;
  const r = num % den;
  return r !== 0n && num > 0n ? q + 1n : q;
}

function bigRoundHalfUpDiv(a, b) {
  if (b === 0n) {
    throw new RangeError("Division med noll är inte tillåten.");
  }
  let num = a;
  let den = b;
  if (den < 0n) {
    num = -num;
    den = -den;
  }
  return bigFloorDiv(2n * num + den, 2n * den);
}

function divideWithMode(num, den, mode) {
  switch (mode) {
    case "exact":
      if (num % den !== 0n) {
        throw new RangeError(`Icke-exakt division (${num.toString()} / ${den.toString()}).`);
      }
      return num / den;
    case "floor":
      return bigFloorDiv(num, den);
    case "ceil":
      return bigCeilDiv(num, den);
    case "round_half_up":
      return bigRoundHalfUpDiv(num, den);
    default:
      throw new RangeError(`Okänt avrundningsläge: "${String(mode)}".`);
  }
}

// --- Exakta rationella tal { num: BigInt, den: BigInt } (den > 0, förkortade) ---
// Används internt av AST-, intervall- och ankarpunktsupplösaren. JS-number
// förekommer enbart vid gränsytor (indata, AnchorResult, trace, visning).

const RAT_ONE_DEN = 1n;

export function isRational(value) {
  return (
    value !== null &&
    typeof value === "object" &&
    typeof value.num === "bigint" &&
    typeof value.den === "bigint"
  );
}

const SMALL_RAT_MIN = -32;
const SMALL_RAT_MAX = 256;
const SMALL_INT_RATS = Array.from(
  { length: SMALL_RAT_MAX - SMALL_RAT_MIN + 1 },
  (_, i) => Object.freeze({ num: BigInt(i + SMALL_RAT_MIN), den: RAT_ONE_DEN })
);

/**
 * Konverterar number, decimalsträng, BigInt eller rationellt tal till exakt rationell form.
 * Ett JS-number tolkas som sin kortaste decimalrepresentation (0.1 => 1/10).
 */
export function toRational(value) {
  if (typeof value === "number") {
    if (Number.isSafeInteger(value)) {
      if (value >= SMALL_RAT_MIN && value <= SMALL_RAT_MAX) {
        return SMALL_INT_RATS[value - SMALL_RAT_MIN];
      }
      return { num: BigInt(value), den: RAT_ONE_DEN };
    }
    return parseDecimalToRational(value);
  }
  if (isRational(value)) return value;
  if (typeof value === "bigint") {
    return { num: value, den: RAT_ONE_DEN };
  }
  return parseDecimalToRational(value);
}

export function ratAdd(a, b) {
  if (a.den === RAT_ONE_DEN && b.den === RAT_ONE_DEN) return { num: a.num + b.num, den: RAT_ONE_DEN };
  return reduceRational({ num: a.num * b.den + b.num * a.den, den: a.den * b.den });
}

export function ratSub(a, b) {
  if (a.den === RAT_ONE_DEN && b.den === RAT_ONE_DEN) return { num: a.num - b.num, den: RAT_ONE_DEN };
  return reduceRational({ num: a.num * b.den - b.num * a.den, den: a.den * b.den });
}

export function ratMul(a, b) {
  if (a.den === RAT_ONE_DEN && b.den === RAT_ONE_DEN) return { num: a.num * b.num, den: RAT_ONE_DEN };
  return reduceRational({ num: a.num * b.num, den: a.den * b.den });
}

export function ratDiv(a, b) {
  if (b.num === 0n) {
    throw new RangeError("Division med noll är inte tillåten.");
  }
  return reduceRational({ num: a.num * b.den, den: a.den * b.num });
}

export function ratCmp(a, b) {
  const diff = a.num * b.den - b.num * a.den;
  return diff < 0n ? -1 : diff > 0n ? 1 : 0;
}

/** Golv mot -oändligheten, som heltal i rationell form. */
export function ratFloor(r) {
  return { num: bigFloorDiv(r.num, r.den), den: RAT_ONE_DEN };
}

/** Tak mot +oändligheten, som heltal i rationell form. */
export function ratCeil(r) {
  return { num: bigCeilDiv(r.num, r.den), den: RAT_ONE_DEN };
}

/**
 * Konverterar till JS-number vid gränsytor. Heltal blir exakta (och kontrolleras
 * mot MAX_SAFE_INTEGER); icke-heltal blir närmaste flyttal och får inte räknas vidare på.
 */
export function ratToNumber(r) {
  if (r.den === RAT_ONE_DEN) return toSafeNumber(r.num);
  return Number(r.num) / Number(r.den);
}

/**
 * Exakt heltalsdivision avrundad uppåt mot +oändligheten.
 */
export function ceilDiv(a, b) {
  assertSafeInt(a, "täljare (a)");
  assertSafeInt(b, "nämnare (b)");
  return toSafeNumber(bigCeilDiv(BigInt(a), BigInt(b)));
}

/**
 * Exakt heltalsdivision avrundad nedåt mot -oändligheten.
 */
export function floorDiv(a, b) {
  assertSafeInt(a, "täljare (a)");
  assertSafeInt(b, "nämnare (b)");
  return toSafeNumber(bigFloorDiv(BigInt(a), BigInt(b)));
}

/**
 * Skalar ett decimaltal till exakt heltal enligt precisionScale.
 * Exempel: toScaledInt(0.29, 10000) === 2900.
 */
export function toScaledInt(value, scale = 10000, roundingMode = "round_half_up") {
  assertValidScale(scale);
  const { num, den } = parseDecimalToRational(value);
  const scaledNum = num * BigInt(scale);
  return toSafeNumber(divideWithMode(scaledNum, den, roundingMode));
}

/**
 * Konverterar tillbaka till JS-number enbart för gränsytor/visning (ej vidare matte).
 */
export function fromScaledInt(intVal, scale = 10000) {
  assertSafeInt(intVal, "intVal");
  assertValidScale(scale);
  return intVal / scale;
}

/**
 * Multiplicerar ett skalat heltal med en kedja av decimalfaktorer i exakt
 * rationell aritmetik utan mellanliggande flyttalsfel.
 */
export function multiplyChainExact(baseInt, factors) {
  assertSafeInt(baseInt, "baseInt");
  if (!Array.isArray(factors)) {
    throw new TypeError("factors måste vara en array.");
  }
  let num = BigInt(baseInt);
  let den = 1n;
  for (const factor of factors) {
    const r = parseDecimalToRational(factor);
    num *= r.num;
    den *= r.den;
  }
  return reduceRational({ num, den });
}

/**
 * Multiplicerar ett skalat heltal med en decimalfaktor och rundar enligt valt läge.
 */
export function multiplyScaled(intVal, factor, roundingMode = "round_half_up") {
  const rational = multiplyChainExact(intVal, [factor]);
  return toSafeNumber(divideWithMode(rational.num, rational.den, roundingMode));
}

/**
 * Avrundar ett rationellt tal (uttryckt i precisionScale-enheter) enligt
 * ankarpunktens rounding-objekt { mode, step }.
 * Exempel: 1944 (scale 10000) med { mode: "floor", step: 0.01 } => 1900.
 */
export function applyRoundingRational(rational, roundingObj, scale = 10000) {
  assertValidScale(scale);
  if (!rational || typeof rational.num !== "bigint" || typeof rational.den !== "bigint") {
    throw new TypeError("rational måste ha BigInt-fälten num och den.");
  }
  if (!roundingObj || typeof roundingObj !== "object") {
    throw new TypeError("roundingObj måste vara ett objekt.");
  }

  const { mode = "none", step = 1 } = roundingObj;
  if (mode === "none") {
    return toSafeNumber(divideWithMode(rational.num, rational.den, "round_half_up"));
  }

  const stepInt = BigInt(toScaledInt(step, scale, "exact"));
  if (stepInt <= 0n) {
    throw new RangeError(`rounding.step måste ge ett positivt skalat steg (fick ${String(step)}).`);
  }

  const combinedDen = rational.den * stepInt;
  const steps = divideWithMode(rational.num, combinedDen, mode);
  return toSafeNumber(steps * stepInt);
}

/**
 * Avrundar ett skalat heltal enligt ankarpunktens rounding-objekt { mode, step }.
 */
export function applyRounding(intVal, roundingObj, scale = 10000) {
  assertSafeInt(intVal, "intVal");
  if (!roundingObj || roundingObj.mode === "none") {
    return intVal;
  }
  return applyRoundingRational({ num: BigInt(intVal), den: 1n }, roundingObj, scale);
}

/**
 * Formaterar ett skalat heltal för UI-visning utan att dölja nollskilda decimaler.
 * Exempel (scale 10000, minDecimals 2):
 *   45100 -> "4.51", 50000 -> "5.00", 900 -> "0.09", 10125 -> "1.0125".
 */
export function formatScaled(intVal, scale = 10000, options = {}) {
  assertSafeInt(intVal, "intVal");
  assertValidScale(scale);

  if (scale === 1) {
    return String(intVal);
  }

  const minDecimals = typeof options === "number" ? options : (options.minDecimals ?? 2);
  const scaleStr = String(scale);
  const isPowerOfTen = /^10+$/.test(scaleStr);

  if (!isPowerOfTen) {
    return (intVal / scale).toFixed(minDecimals);
  }

  const maxDecimals = scaleStr.length - 1;
  const sign = intVal < 0 ? "-" : "";
  const absVal = Math.abs(intVal);
  const wholePart = Math.floor(absVal / scale);
  const fracPart = String(absVal % scale).padStart(maxDecimals, "0");

  let trimmed = fracPart.replace(/0+$/, "");
  if (trimmed.length < minDecimals) {
    trimmed = trimmed.padEnd(minDecimals, "0");
  }

  return trimmed.length > 0 ? `${sign}${wholePart}.${trimmed}` : `${sign}${wholePart}`;
}