/**
 * SIXTH WORLD NEXUS ENGINE - ADVANCED COMBAT MECHANICS (NIVÅ 4B.1B)
 * Pure SR5 Core & Run & Gun combat math (zero DOM dependencies):
 * - Cumulative Defense Penalty (-1 per prior attack in pass)
 * - Stun -> Physical 2:1 Overflow & Bleeding Out (1 box / BOD turns)
 * - Surprise / Ambush (REA + INT, Threshold 3)
 * - Shotgun Choke, Blind Fire (-6), Dual-Wield (Ambidextrous check) & Small-Unit / PI-Tac
 */
window.SR5CombatMechanics = (function() {

  const SHOTGUN_CHOKES = {
    narrow: { label: "Narrow Choke", dvMod: 0,  defMod: 0,  note: "Tight spread; full DV, single target." },
    medium: { label: "Medium Choke", dvMod: -1, defMod: -3, note: "-1 DV, -3 Target Defense; can hit 2 adjacent targets." },
    wide:   { label: "Wide Choke",   dvMod: -3, defMod: -5, note: "-3 DV, -5 Target Defense; wide scatter cone." }
  };

  function applyDamageWithOverflow(physDmg, stunDmg, maxPhys, maxStun, amount, track) {
    let p = Math.max(0, Number(physDmg || 0));
    let s = Math.max(0, Number(stunDmg || 0));
    const mp = Math.max(1, Number(maxPhys || 10));
    const ms = Math.max(1, Number(maxStun || 10));
    const dmg = Math.max(0, Number(amount || 0));

    if (track === "stun") {
      const nextS = s + dmg;
      if (nextS > ms) {
        const excess = nextS - ms;
        s = ms;
        p += Math.floor(excess / 2); // SR5 Core p. 170: 2 Stun overflow = 1 Physical
      } else {
        s = nextS;
      }
    } else {
      p += dmg;
    }

    return {
      physical: p,
      stun: s,
      physOverflow: Math.max(0, p - mp),
      unconscious: s >= ms || p >= mp
    };
  }

  function evaluateVitalStatus(state, sheet) {
    const p = Math.max(0, Number(state?.damage?.physical || 0));
    const s = Math.max(0, Number(state?.damage?.stun || 0));
    const mp = Math.max(1, Number(sheet?.derived?.monitors?.maxPhysical || 10));
    const ms = Math.max(1, Number(sheet?.derived?.monitors?.maxStun || 10));
    const bod = Math.max(1, Number(sheet?.attrs?.BOD?.total || 1));
    const overflow = Math.max(0, p - mp);
    const maxOverflow = Number(sheet?.derived?.monitors?.overflow || bod);

    return {
      stunFull: s >= ms,
      physFull: p >= mp,
      overflow,
      maxOverflow,
      bleeding: overflow > 0 && overflow <= maxOverflow,
      bleedIntervalTurns: bod,
      dead: overflow > maxOverflow
    };
  }

  function evaluateCombatModifiers(state, sheet) {
    const tac = state?.combatTactical || {};
    const attacksDefended = Math.max(0, Number(tac.attacksDefended || 0));
    const baseDef = Number(sheet?.derived?.defensePool || 0);
    const baseFullDef = Number(sheet?.derived?.fullDefensePool || 0);
    const rea = Number(sheet?.attrs?.REA?.total || 1);
    const intVal = Number(sheet?.attrs?.INT?.total || 1);
    const pitacBonus = Math.max(0, Math.min(3, Number(tac.pitacBonus || 0)));
    const surprised = Boolean(tac.surprised);
    const blindFire = Boolean(tac.blindFire);
    const chokeKey = SHOTGUN_CHOKES[tac.shotgunChoke] ? tac.shotgunChoke : "narrow";
    const choke = SHOTGUN_CHOKES[chokeKey];
    const noOffHand = Boolean(sheet?.derived?.noOffHandPenalty);

    return {
      attacksDefended,
      cumulativeDefPenalty: -attacksDefended,
      effectiveDefense: surprised ? 0 : Math.max(0, baseDef - attacksDefended + pitacBonus),
      effectiveFullDefense: surprised ? 0 : Math.max(0, baseFullDef - attacksDefended + pitacBonus),
      surprisePool: Math.max(0, rea + intVal + pitacBonus + Number(sheet?.derived?.surpriseMod || 0)),
      surpriseThreshold: 3,
      surprised,
      blindFire,
      blindFireMod: blindFire ? -6 : 0,
      chokeKey,
      choke,
      pitacBonus,
      offHandPenalty: noOffHand ? 0 : -2,
      dualWieldSplit(basePool) {
        const p = Math.max(0, Number(basePool || 0));
        const mainHand = Math.ceil(p / 2);
        const offHand = Math.max(0, Math.floor(p / 2) + (noOffHand ? 0 : -2));
        return { mainHand, offHand };
      }
    };
  }

  return {
    SHOTGUN_CHOKES,
    applyDamageWithOverflow,
    evaluateVitalStatus,
    evaluateCombatModifiers
  };
})();