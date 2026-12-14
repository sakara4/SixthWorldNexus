/**
 * SIXTH WORLD NEXUS ENGINE - QUALITY MECHANICS
 * Deterministisk max-rating, clampning och effektbeskrivning för SR5 Qualities.
 * Exponeras på window.SR5QualityMechanics (100% offline, inga eval/new Function).
 */
window.SR5QualityMechanics = (function() {
  function toArray(val) {
    if (window.SR5Registry && typeof window.SR5Registry.ensureArray === "function") {
      return window.SR5Registry.ensureArray(val);
    }
    if (Array.isArray(val)) return val;
    return val !== undefined && val !== null ? [val] : [];
  }

  function getMaxRating(qDef) {
    if (!qDef || typeof qDef !== "object") return 1;
    if ("nolevels" in qDef && qDef.nolevels !== false) return 1;
    const b = qDef.bonus || {};
    // Flerinstanskvaliteter (Allergy, Addiction, Phobia, Codeslinger) har rating 1 per instans
    if (("selecttext" in b) && (qDef.limit === false || qDef.limit === undefined)) return 1;

    if (typeof qDef.limit === "number" && qDef.limit > 1) {
      return qDef.limit;
    }
    if (typeof qDef.chargenlimit === "number" && qDef.chargenlimit > 1) {
      return qDef.chargenlimit;
    }
    if (JSON.stringify(b).includes("Rating")) {
      return typeof qDef.limit === "number" && qDef.limit > 0 ? qDef.limit : 6;
    }
    return 1;
  }

  function clampRating(qDef, requestedRating) {
    const maxR = getMaxRating(qDef);
    const r = Math.max(1, parseInt(requestedRating, 10) || 1);
    return Math.min(r, maxR);
  }

  function describeEffect(qDef, rating = 1, target = "") {
    if (!qDef) return "";
    const maxR = getMaxRating(qDef);
    const r = Math.min(Math.max(1, Number(rating || 1)), maxR);
    const b = qDef.bonus || {};
    const effects = [];
    const nm = String(qDef.name || "");
    const tLabel = target ? ` (${target})` : "";

    if (/focused concentration/i.test(nm)) {
      effects.push(`Sustain 1 Spell/Complex Form up to Force/Level ${r} without -2 penalty`);
    }
    if (/ambidextrous/i.test(nm)) {
      effects.push("No -2 off-hand weapon penalty");
    }

    const scaleVal = (v) => {
      if (typeof v === "number") return v * r;
      if (String(v).includes("Rating")) return r;
      const parsed = parseInt(v, 10);
      return isNaN(parsed) ? r : parsed * r;
    };

    if (b.selectattribute) {
      const sa = b.selectattribute;
      if (sa.max) effects.push(`+${scaleVal(sa.max)} Max Attribute${tLabel || " (Chosen Attr)"}`);
      if (sa.val) effects.push(`+${scaleVal(sa.val)} Attribute${tLabel || " (Chosen Attr)"}`);
    }
    if (b.selectskill) {
      const ss = b.selectskill;
      if (ss.max) effects.push(`+${scaleVal(ss.max)} Max Skill Rating${tLabel || " (Chosen Skill)"}`);
      if (ss.val || ss.bonus) effects.push(`+${scaleVal(ss.val ?? ss.bonus)} Dice${tLabel || " (Chosen Skill)"}`);
    }
    if (b.specificattribute) {
      for (const sa of toArray(b.specificattribute)) {
        if (sa?.name && sa.val !== undefined) effects.push(`${scaleVal(sa.val) >= 0 ? "+" : ""}${scaleVal(sa.val)} ${sa.name}`);
        if (sa?.name && sa.max !== undefined) effects.push(`+${scaleVal(sa.max)} Max ${sa.name}`);
      }
    }
    if (b.specificskill) {
      for (const sk of toArray(b.specificskill)) {
        if (sk?.name) effects.push(`+${scaleVal(sk.bonus ?? sk.val ?? 1)} ${sk.name}`);
      }
    }
    if (b.conditionmonitor && typeof b.conditionmonitor === "object") {
      const cm = b.conditionmonitor;
      if (cm.thresholdoffset) effects.push(`Ignore ${scaleVal(cm.thresholdoffset)} box(es) of Physical/Stun wound modifiers`);
      if (cm.sharedthresholdoffset) effects.push(`Ignore ${scaleVal(cm.sharedthresholdoffset)} box(es) of wound modifiers`);
      if (cm.overflow) effects.push(`+${scaleVal(cm.overflow)} Physical Overflow boxes`);
      if (cm.physical) effects.push(`${scaleVal(cm.physical) >= 0 ? "+" : ""}${scaleVal(cm.physical)} Physical Condition Monitor boxes`);
      if (cm.stun) effects.push(`${scaleVal(cm.stun) >= 0 ? "+" : ""}${scaleVal(cm.stun)} Stun Condition Monitor boxes`);
    }
    if (b.physicallimit) effects.push(`${scaleVal(b.physicallimit) >= 0 ? "+" : ""}${scaleVal(b.physicallimit)} Physical Limit`);
    if (b.mentallimit) effects.push(`${scaleVal(b.mentallimit) >= 0 ? "+" : ""}${scaleVal(b.mentallimit)} Mental Limit`);
    if (b.sociallimit) effects.push(`${scaleVal(b.sociallimit) >= 0 ? "+" : ""}${scaleVal(b.sociallimit)} Social Limit`);
    if (b.astrallimit) effects.push(`${scaleVal(b.astrallimit) >= 0 ? "+" : ""}${scaleVal(b.astrallimit)} Astral Limit`);
    if (b.limitmodifier) {
      for (const lm of toArray(b.limitmodifier)) {
        if (lm) effects.push(`${scaleVal(lm.value ?? 1) >= 0 ? "+" : ""}${scaleVal(lm.value ?? 1)} ${lm.limit || ""} Limit (${lm.condition || "Conditional"})`);
      }
    }
    if (b.armor) effects.push(`+${scaleVal(typeof b.armor === "object" ? (b.armor[0]?._val ?? 1) : b.armor)} Armor`);
    if (b.damageresistance) effects.push(`+${scaleVal(b.damageresistance)} Damage Resistance (Soak)`);
    if (b.spellresistance) effects.push(`+${scaleVal(b.spellresistance)} Spell Resistance`);
    if (b.drainresist) effects.push(`${scaleVal(b.drainresist) >= 0 ? "+" : ""}${scaleVal(b.drainresist)} Drain Resistance`);
    if (b.fadingresist) effects.push(`${scaleVal(b.fadingresist) >= 0 ? "+" : ""}${scaleVal(b.fadingresist)} Fading Resistance`);
    if (b.initiative) effects.push(`${scaleVal(b.initiative) >= 0 ? "+" : ""}${scaleVal(b.initiative)} Initiative`);
    if (b.initiativedice || b.initiativepass) effects.push(`+${scaleVal(b.initiativedice ?? b.initiativepass)}d6 Initiative Dice`);
    if (b.composure) effects.push(`${scaleVal(b.composure) >= 0 ? "+" : ""}${scaleVal(b.composure)} Composure`);
    if (b.judgeintentions) effects.push(`${scaleVal(b.judgeintentions) >= 0 ? "+" : ""}${scaleVal(b.judgeintentions)} Judge Intentions`);
    if (b.memory) effects.push(`${scaleVal(b.memory) >= 0 ? "+" : ""}${scaleVal(b.memory)} Memory`);
    if (b.notoriety) effects.push(`${scaleVal(b.notoriety) >= 0 ? "+" : ""}${scaleVal(b.notoriety)} Notoriety`);
    if (b.lifestylecost) effects.push(`${scaleVal(b.lifestylecost)}% Lifestyle Cost`);
    if (b.cyberwaretotalessmultiplier) effects.push(`Cyberware Essence Cost x${Number(b.cyberwaretotalessmultiplier) / 100}`);
    if (b.biowaretotalessmultiplier) effects.push(`Bioware Essence Cost x${Number(b.biowaretotalessmultiplier) / 100}`);
    if (b.toxincontactresist || b.toxiningestionresist || b.toxininhalationresist || b.toxininjectionresist) {
      effects.push(`+${scaleVal(b.toxincontactresist || b.toxiningestionresist || 1)} Toxin Resistance`);
    }
    if (b.pathogencontactresist || b.pathogeningestionresist || b.pathogeninhalationresist || b.pathogeninjectionresist) {
      effects.push(`+${scaleVal(b.pathogencontactresist || b.pathogeningestionresist || 1)} Pathogen Resistance`);
    }

    if (effects.length === 0) {
      if ("selecttext" in b) return target ? `Target: ${target}` : "Narrative / Situational Rule Effect (Specify target)";
      return "Roleplay / Situational Rule Effect (see book page)";
    }
    return effects.join(" | ");
  }

  return { getMaxRating, clampRating, describeEffect };
})();
