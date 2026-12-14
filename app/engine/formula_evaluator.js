/**
 * SIXTH WORLD NEXUS ENGINE - MODULE 2: FORMULA & EXPRESSION EVALUATOR (v2)
 * Evaluates AOT structures and dynamic Rating/Attribute expressions 100% free of eval/Function.
 */
window.SR5Formula = (function() {

  function safeEvalMath(exprStr) {
    const s = String(exprStr || "").replace(/[^0-9.+\-*/()]/g, "");
    if (!s) return 0;
    let pos = 0;
    const peek = () => s[pos];
    const consume = () => s[pos++];

    function parseExpression() {
      let val = parseTerm();
      while (pos < s.length && (peek() === "+" || peek() === "-")) {
        const op = consume();
        const right = parseTerm();
        val = op === "+" ? (val + right) : (val - right);
      }
      return val;
    }
    function parseTerm() {
      let val = parseFactor();
      while (pos < s.length && (peek() === "*" || peek() === "/")) {
        const op = consume();
        const right = parseFactor();
        val = op === "*" ? (val * right) : (right !== 0 ? (val / right) : 0);
      }
      return val;
    }
    function parseFactor() {
      if (peek() === "+") { consume(); return parseFactor(); }
      if (peek() === "-") { consume(); return -parseFactor(); }
      if (peek() === "(") {
        consume();
        const val = parseExpression();
        if (peek() === ")") consume();
        return val;
      }
      const start = pos;
      while (pos < s.length && /[0-9.]/.test(peek())) pos++;
      const num = parseFloat(s.slice(start, pos));
      return isNaN(num) ? 0 : num;
    }
    const res = parseExpression();
    return (typeof res === "number" && !isNaN(res) && isFinite(res)) ? res : 0;
  }

  function resolveDynamicNumber(expr, ctx = {}) {
    if (typeof expr === "number") return expr;
    if (expr === null || expr === undefined || expr === "") return 0;

    const rating = Number(ctx.rating ?? 1);
    const force = Number(ctx.force ?? rating);
    const attrs = ctx.attrs || {};

    let s = String(expr).trim();
    if (s === "Rating" || s === "[Rating]") return rating;
    if (s === "Rating-1" || s === "Rating - 1") return rating - 1;
    if (s === "F" || s === "Force") return force;

    if (s.startsWith("FixedValues(") && s.endsWith(")")) {
      const parts = s.slice(12, -1).split(",").map(x => x.trim().replace(/^\[|\]$/g, ""));
      const idx = Math.max(0, Math.min(parts.length - 1, rating - 1));
      const num = parseFloat(parts[idx]);
      return isNaN(num) ? 0 : num;
    }

    s = s.replace(/\{([A-Z]+)\}/g, (_, statKey) => {
      const a = attrs[statKey];
      if (a && typeof a === "object") return String(a.total ?? a.nat ?? 1);
      return String(Number(a || 1));
    });

    s = s.replace(/number\s*\(\s*Rating\s*>\s*(\d+)\s*\)/gi, (_, n) => (rating > Number(n) ? "1" : "0"));
    s = s.replace(/\bRating\b/gi, String(rating));
    s = s.replace(/\bF\b/g, String(force));
    return safeEvalMath(s);
  }

  function evalCost(item, ctx = {}) {
    if (!item) return 0;
    const rating = Number(ctx.rating ?? 1);
    const rawStr = String(item._cost?.raw ?? item.cost ?? "0").trim();
    const c = item._cost;

    if (c && c.type === "variable") return Number(ctx.customCost ?? c.min ?? 0);
    if (rawStr.startsWith("Variable(") && rawStr.endsWith(")")) {
      const minV = parseInt(rawStr.slice(9, -1).split("-")[0], 10) || 0;
      return Number(ctx.customCost ?? minV);
    }
    if (rawStr && /Rating|FixedValues|[+\-*/()]/i.test(rawStr)) {
      return resolveDynamicNumber(rawStr, { ...ctx, rating });
    }
    if (c && c.type === "flat") return c.value;
    if (c && c.type === "per_rating") return c.factor * rating;
    return resolveDynamicNumber(rawStr, { ...ctx, rating });
  }

  function evalEssence(item, ctx = {}) {
    if (!item) return 0;
    const rating = Number(ctx.rating ?? 1);
    const isPreDiscountedSuite = item.category === "Cybersuite" || item.forcegrade === "Standard";
    const gradeMult = isPreDiscountedSuite ? 1.0 : Number(ctx.gradeEssMult ?? 1.0);
    const discountMult = Number(ctx.discountEssMult ?? 1.0);
    const rawStr = String(item._ess?.raw ?? item.ess ?? "0").trim();
    const e = item._ess;

    let baseEss = 0;
    if (rawStr && /Rating|FixedValues|[+\-*/()]/i.test(rawStr)) {
      baseEss = resolveDynamicNumber(rawStr, { ...ctx, rating });
    } else if (e && e.type === "flat") {
      baseEss = e.value;
    } else if (e && e.type === "per_rating") {
      baseEss = e.factor * rating;
    } else {
      baseEss = resolveDynamicNumber(rawStr, { ...ctx, rating });
    }
    return Number((baseEss * gradeMult * discountMult).toFixed(4));
  }

  function evalAvailability(item, ctx = {}) {
    if (!item) return { value: 0, legality: "L", isAdditive: false, display: "0" };
    const rating = Number(ctx.rating ?? 1);
    const gradeMod = Number(ctx.gradeAvailMod ?? 0);
    let raw = String(item._avail?.raw ?? item.avail ?? item.availability ?? "0").trim();

    if (raw.startsWith("FixedValues(") && raw.endsWith(")")) {
      const parts = raw.slice(12, -1).split(",").map(x => x.trim().replace(/^\[|\]$/g, ""));
      const idx = Math.max(0, Math.min(parts.length - 1, rating - 1));
      raw = parts[idx] || "0";
    }

    const isAdditive = raw.startsWith("+");
    let legality = "L";
    let clean = raw;
    if (clean.endsWith("F")) { legality = "F"; clean = clean.slice(0, -1).trim(); }
    else if (clean.endsWith("R")) { legality = "R"; clean = clean.slice(0, -1).trim(); }

    const baseVal = resolveDynamicNumber(clean.replace(/^\+/, ""), { ...ctx, rating });
    const finalVal = Math.max(0, Math.round(baseVal + gradeMod));
    const prefix = isAdditive ? "+" : "";
    const suffix = legality === "L" ? "" : legality;
    return { value: finalVal, legality, isAdditive, display: `${prefix}${finalVal}${suffix}` };
  }

  function evalWeaponDamage(item, ctx = {}) {
    if (!item) return { dv: 0, track: "P", element: null, display: "0P" };
    const raw = String(item._damage?.raw ?? item.damage ?? "0P").trim();
    const dvBonus = Number(ctx.dvBonus ?? 0);

    // Strip parenthetical descriptors like (Special), (Splash), (f), (e) before checking Stun vs Physical track
    let element = null;
    const parenMatches = raw.match(/\(([^)]+)\)/g) || [];
    for (const pm of parenMatches) {
      const inner = pm.slice(1, -1).trim();
      if (/^(e|f|c|chem|acid|sonic)$/i.test(inner)) element = inner.toLowerCase();
    }
    const withoutParens = raw.replace(/\(\s*[a-zA-Z\s-]+\s*\)/g, "").trim();
    const track = /S\b/i.test(withoutParens.replace(/\{STR\}/gi, "")) ? "S" : "P";

    // Extract math formula portion by removing trailing P/S track designator
    const mathPart = withoutParens.replace(/[PS]\b/gi, "").trim();
    const baseDv = Math.max(0, Math.ceil(resolveDynamicNumber(mathPart, ctx)) + dvBonus);
    return {
      dv: baseDv,
      track,
      element,
      display: `${baseDv}${track}${element ? `(${element})` : ""}`
    };
  }

  function evalSpellDrain(dvFormula, force = 6) {
    if (!dvFormula) return 2;
    let s = String(dvFormula).toUpperCase().replace(/\bF\b/g, String(force)).replace(/\bL\b/g, String(force));
    s = s.replace(/÷/g, "/");
    return Math.max(2, Math.floor(safeEvalMath(s)));
  }

  return {
    safeEvalMath,
    resolveDynamicNumber,
    evalCost,
    evalEssence,
    evalAvailability,
    evalWeaponDamage,
    evalSpellDrain
  };
})();
