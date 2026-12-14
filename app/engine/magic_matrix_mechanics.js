/**
 * SIXTH WORLD NEXUS ENGINE - MODULE 8: COMPLETE MAGIC, ADEPT, MATRIX & TECHNOMANCER ENGINE (v3)
 */
window.SR5MagicMatrixMechanics = (function() {

    const ADEPT_WAYS = [
    "The Artist's Way", "The Athlete's Way", "The Beast's Way", "The Burnout's Way",
    "The Explorer's Way", "The Invisible Way", "The Magician's Way", "The Speaker's Way",
    "The Spiritual Way", "The Warrior's Way"
  ];

  const INITIATION_ORDEALS = [
    { id: "asceticism", label: "Asceticism",       discount: 0.1, note: "Fasting & sensory deprivation during initiation." },
    { id: "astral",     label: "Astral Quest",     discount: 0.1, note: "Metaplanar journey past the Dweller on the Threshold." },
    { id: "deed",       label: "Deed",             discount: 0.1, note: "Major heroic or tradition-aligned trial." },
    { id: "familiar",   label: "Familiar / Ally",  discount: 0.1, note: "Summoning and binding an Ally Spirit or Homunculus." },
    { id: "geas",       label: "Geas",             discount: 0.1, note: "Voluntary magical restriction (SG p. 145)." },
    { id: "meditation", label: "Meditation",       discount: 0.1, note: "Extended meditative isolation." },
    { id: "oath",       label: "Oath",             discount: 0.1, note: "Binding magical oath sworn on the astral plane." },
    { id: "sacrifice",  label: "Sacrifice",        discount: 0.1, note: "Permanent sacrifice (Essence/Blood/Cyberware)." },
    { id: "thesis",     label: "Thesis",           discount: 0.1, note: "Academic/hermetic dissertation on magical theory." }
  ];

  const WARD_TYPES = {
    basic:  { label: "Basic Mana Barrier", drainMod: 0,  note: "Standard dual-natured astral/physical ward (Force x 2 resist)." },
    alarm:  { label: "Alarm Ward",         drainMod: 1,  note: "Alerts creator telepathically the instant the ward is touched or attacked." },
    masked: { label: "Masked Ward",        drainMod: 2,  note: "Appears as normal background aura until Assensed vs Force x 2." },
    mind:   { label: "Mind Ward",          drainMod: 2,  note: "Blocks mental manipulation & telepathy across the barrier." },
    trap:   { label: "Trap / Khamasin",    drainMod: 3,  note: "Inflicts Force Stun/Physical damage on unauthorized astral intruders." }
  };

  const ADVERSE_SPIRITS = {
    blood:  { label: "Blood Spirit",  powers: ["Energy Drain (Karma/Essence)", "Fear", "Guard", "Materialization"], note: "Summoned via Blood Magic / Sacrifice (SG p. 88)." },
    toxic:  { label: "Toxic Spirit",  powers: ["Corrosive Spit / Aura", "Fear", "Pestilence", "Pollution"], note: "Twisted elemental/nature spirits from polluted domains (SG p. 92)." },
    shadow: { label: "Shadow Spirit", powers: ["Compulsion", "Energy Drain", "Fear", "Hidden Life"], note: "Predatory metaplanar entities (Muse, Nightmare, Shade, Succubus, Wraith)." },
    insect: { label: "Insect Spirit", powers: ["Hive Mind", "Inhabitation (Flesh/Hybrid/True)", "Venom", "Binding"], note: "Inhabitation spirits (Scout, Worker, Soldier, Nymph, Queen)." },
    shedim: { label: "Shedim",        powers: ["Possession (Dead Vessels)", "Deathly Aura", "Energy Drain", "Regeneration"], note: "Astral parasites that animate dead bodies (Master Shedim can cast spells)." }
  };

  function evaluateAdvancedAlchemy(opts) {
    const o = opts || {};
    const mag = Math.max(1, Number(o.mag || 6));
    const artSk = Math.max(0, Number(o.artificing || 0));
    const alchSk = Math.max(0, Number(o.alchemy || 0));
    const force = Math.max(1, Number(o.force || 4));
    const objRes = Math.max(3, Number(o.objectResistance || 3));
    return {
      focusCraftPool: mag + artSk,
      focusResistPool: force + objRes,
      orichalcumPool: mag + alchSk,
      orichalcumThreshold: 6,
      orichalcumValuePerUnit: 25000
    };
  }

  function isAsdfSwapLocked(deckName, deckDef) {
    if (deckDef && (deckDef.fixedasdf || deckDef.lockedasdf)) return true;
    return /specialty|security deck|hunter|n-series|ex-series|fixed.?array/i.test(String(deckName || deckDef?.name || ""));
  }

  function parseDeckArray(gearDef) {
    if (!gearDef) return [0, 0, 0, 0];
    if (gearDef.attributearray) {
      const nums = String(gearDef.attributearray).split(",").map(x => parseInt(x.trim(), 10) || 1);
      if (nums.length >= 4) return nums.slice(0, 4);
    }
    const dr = parseInt(String(gearDef.devicerating || gearDef.rating || 3), 10) || 3;
    return [
      parseInt(String(gearDef.attack || dr), 10) || dr,
      parseInt(String(gearDef.sleaze || dr), 10) || dr,
      parseInt(String(gearDef.dataprocessing || dr), 10) || dr,
      parseInt(String(gearDef.firewall || dr), 10) || dr
    ];
  }

  function extractSpiritName(val, fallback) {
    if (!val) return fallback;
    if (typeof val === "object") return String(val._val || val.name || fallback);
    return String(val);
  }

  function evaluateMagic(state, attrs, skillRatings, mods, woundPenalty, registry) {
    const magTotal = attrs.MAG?.total || 0;
    const tradName = state.tradition || "Hermetic";
    const tradDef = registry.getByName("traditions", "traditions", tradName) || { name: "Hermetic", drain: "{WIL} + {LOG}" };

    const hasBarehanded = (state.qualities || []).some(q => /barehanded adept/i.test(q.name || ""));
    const drainFormula = hasBarehanded ? "{BOD} + {WIL}" : (tradDef.drain || "{WIL} + {LOG}");
    const baseDrainPool = window.SR5Formula.resolveDynamicNumber(drainFormula, { attrs });
    const totalDrainResistPool = baseDrainPool + (mods.drainResist || 0);

    const selectedForce = Number(state.selectedForce || 6);
    const focusedConc = (state.qualities || []).find(q => /focused concentration/i.test(q.name || ""));
    const fcRating = focusedConc ? Number(focusedConc.rating || 1) : 0;
    const sustainedCount = Math.max(0, Number(state.sustainedSpellsCount || 0));
    const freeSustained = 0;
    const sustainPenalty = -(sustainedCount * 2);
    const rawBgc = Math.max(-24, Math.min(24, parseInt(state.backgroundCount, 10) || 0));
    const bgcAbs = Math.abs(rawBgc);
    const bgcAspected = Boolean(state.bgCountAspected);
    const bgcAcclimated = Boolean(state.bgCountAcclimated);
    const initGForBgc = Math.max(0, Number(state.initiateGrade || 0));
    const effBgcMag = bgcAcclimated ? Math.max(0, bgcAbs - Math.max(1, initGForBgc)) : bgcAbs;
    const bgcPoolMod = (rawBgc === 0 || bgcAspected) ? 0 : -effBgcMag;
    const bgcLimitBonus = (rawBgc > 0 && bgcAspected) ? rawBgc : 0;

    const spellcastingRating = skillRatings["spellcasting"] || 0;
    const unarmedRating = skillRatings["unarmed combat"] || 0;
    const summoningRating = skillRatings["summoning"] || 0;
    const bindingRating = skillRatings["binding"] || 0;
    const banishingRating = skillRatings["banishing"] || 0;
    const alchemyRating = skillRatings["alchemy"] || 0;
    const ritualRating = skillRatings["ritual spellcasting"] || 0;
    const counterspellRating = skillRatings["counterspelling"] || 0;
    const astralCombatRating = skillRatings["astral combat"] || 0;

    const baseCastPool = Math.max(0, magTotal + (hasBarehanded ? unarmedRating : spellcastingRating) + woundPenalty + sustainPenalty + bgcPoolMod);
    const alchemyCastPool = Math.max(0, magTotal + alchemyRating + woundPenalty + sustainPenalty + bgcPoolMod);
    const ritualCastPool = Math.max(0, magTotal + ritualRating + woundPenalty + sustainPenalty + bgcPoolMod);
    const summonPool = Math.max(0, magTotal + summoningRating + woundPenalty + sustainPenalty + bgcPoolMod);
    const bindingPool = Math.max(0, magTotal + bindingRating + woundPenalty + sustainPenalty + bgcPoolMod);
    const banishingPool = Math.max(0, magTotal + banishingRating + woundPenalty + sustainPenalty + bgcPoolMod);
    const counterspellingPool = Math.max(0, magTotal + counterspellRating + woundPenalty + sustainPenalty + bgcPoolMod);
    const astralCombatPool = Math.max(0, (attrs.WIL?.total || 1) + astralCombatRating + woundPenalty + sustainPenalty + bgcPoolMod);
    const astralDefensePool = Math.max(0, (attrs.INT?.total || 1) + (attrs.LOG?.total || 1) + woundPenalty);
    const astralUnarmedDV = Math.ceil((attrs.CHA?.total || 1) / 2);

    const spiritForm = tradDef.spiritform || (/qabbal|vodou|voodoo|santer/i.test(tradDef.name || tradName) ? "Possession" : "Materialization");
    const traditionSpirits = tradDef.spirits ? {
      Combat: extractSpiritName(tradDef.spirits.spiritcombat, "Spirit of Fire"),
      Detection: extractSpiritName(tradDef.spirits.spiritdetection, "Spirit of Air"),
      Health: extractSpiritName(tradDef.spirits.spirithealth, "Spirit of Man"),
      Illusion: extractSpiritName(tradDef.spirits.spiritillusion, "Spirit of Water"),
      Manipulation: extractSpiritName(tradDef.spirits.spiritmanipulation, "Spirit of Earth")
    } : {
      Combat: "Spirit of Fire",
      Detection: "Spirit of Air",
      Health: "Spirit of Man",
      Illusion: "Spirit of Water",
      Manipulation: "Spirit of Earth"
    };

    let mentorInfo = null;
    if (state.mentorSpirit) {
      const mDef = registry.getById(state.mentorSpirit) || registry.getByName("mentors", "mentors", state.mentorSpirit);
      if (mDef) {
        mentorInfo = {
          id: mDef.id,
          name: mDef.name,
          advantage: mDef.advantage || "",
          disadvantage: mDef.disadvantage || "",
          source: `${mDef.source || 'SR5'} p.${mDef.page || '?'}`
        };
      }
    }

    const computedSpells = [];
    for (const spRef of (state.spells || [])) {
      const spDef = registry.getById(spRef.id) || registry.getByName("spells", "spells", spRef.name || spRef.id);
      if (!spDef) continue;
      const catBonus = mods.spellCategoryDice[spDef.category] || 0;
      const effSpellForce = hasBarehanded ? Math.min(selectedForce, Math.ceil(magTotal / 3)) : selectedForce;
      const rawDrainBase = window.SR5Formula.evalSpellDrain(spDef.dv, effSpellForce);
      const rawDrain = hasBarehanded ? (rawDrainBase * 2) : rawDrainBase;
      const catDrainMod = (mods.spellCategoryDrain?.[spDef.category] || 0) + (mods.spellCategoryDrain?.["All"] || 0) + (mods.drainValueMod || 0);
      const drainVal = Math.max(2, rawDrain + catDrainMod - (spRef.fetish ? 2 : 0));
      const canOvercastPhys = selectedForce > magTotal;
      computedSpells.push({
        id: spDef.id,
        name: spDef.name,
        category: spDef.category,
        type: spDef.type,
        castForm: spRef.castForm || "Spell",
        fetish: Boolean(spRef.fetish),
        range: spDef.range,
        duration: spDef.duration,
        dvFormula: spDef.dv,
        dicePool: ((spRef.castForm === "Preparation" ? alchemyCastPool : (spRef.castForm === "Ritual" ? ritualCastPool : baseCastPool)) + catBonus),
        forceLimit: effSpellForce + bgcLimitBonus,
        drainValue: drainVal,
        drainTrack: "S",
        drainDisplay: `${drainVal}S${canOvercastPhys ? " (P if Hits > MAG)" : ""}`,
        canOvercastPhys,
        source: `${spDef.source || 'SR5'} p.${spDef.page || '?'}`
      });
    }

    const ppMetamagics = (state.metamagics || []).filter(m => /power point/i.test(m.name || m)).length;
    const powerPointsBudget = (state.isAdept || state.isMysticAdept)
      ? (state.isMysticAdept ? Math.min(magTotal, Number(state.mysticPowerPointsBought ?? 0)) : magTotal) + (mods.adeptPowerPoints || 0) + ppMetamagics
      : 0;

    const hasAdeptWay = (state.qualities || []).some(q => /('s way|way of the|invisible way|spiritual way)/i.test(q.name || ""));
    const maxWayDiscounts = hasAdeptWay ? Math.floor(magTotal / 2) : 0;
    let wayDiscountsUsed = 0;
    let powerPointsSpent = 0;
    const computedPowers = [];

    for (const pRef of (state.powers || [])) {
      const pDef = registry.getById(pRef.id) || registry.getByName("powers", "powers", pRef.name || pRef.id);
      if (!pDef) continue;
      const lvl = Number(pRef.rating || 1);
      const hasWayTag = pDef.adeptway !== undefined || /improved ability/i.test(pDef.name || ""); const canWay = hasAdeptWay && hasWayTag && wayDiscountsUsed < maxWayDiscounts;
      const useWay = Boolean(pRef.wayDiscount && canWay);
      if (useWay) wayDiscountsUsed++;
      const costPerLvl = useWay ? (pDef.adeptway !== undefined ? Number(pDef.adeptway) : Number(pDef.points || 0.5) * 0.5) : Number(pDef.points || 0.5);
      const pts = pDef.levels ? (costPerLvl * lvl) : costPerLvl;
      powerPointsSpent += pts;
      computedPowers.push({
        id: pDef.id,
        name: pDef.name,
        rating: lvl,
        hasLevels: Boolean(pDef.levels),
        canWayDiscount: hasAdeptWay && hasWayTag,
        wayDiscounted: useWay,
        pointsCost: Number(pts.toFixed(2)),
        action: pDef.action || "Passive",
        source: `${pDef.source || 'SR5'} p.${pDef.page || '?'}`
      });
    }

    let totalBondedFocusForce = 0;
    let totalFocusKarma = 0;
    const computedFoci = (state.foci || []).map(f => {
      const force = Number(f.force || 1);
      const karmaMult = Number(f.karmaMult || 3);
      if (f.bonded !== false) {
        totalBondedFocusForce += force;
        totalFocusKarma += force * karmaMult;
      }
      return {
        name: f.name || "Focus",
        type: f.type || "Power Focus",
        force,
        bonded: f.bonded !== false,
        active: Boolean(f.active),
        karmaCost: force * karmaMult
      };
    });

    const initiateGrade = Math.max(0, Number(state.initiateGrade || 0));
    const computedArts = (state.arts || []).map(a => {
      const aDef = registry.getById(a.id) || registry.getByName("metamagic", "arts", a.name || a);
      return { id: aDef?.id || a.id, name: aDef?.name || a.name || a, source: `${aDef?.source || 'SG'} p.${aDef?.page || '?'}` };
    });
    const computedMetamagics = (state.metamagics || []).map(m => {
      const mDef = registry.getById(m.id) || registry.getByName("metamagic", "metamagics", m.name || m);
      return { id: mDef?.id || m.id, name: mDef?.name || m.name || m, source: `${mDef?.source || 'SR5'} p.${mDef?.page || '?'}` };
    });

    const computedSpirits = (state.spirits || []).map(s => ({
      name: s.name || "Spirit of Man",
      force: Number(s.force || 4),
      services: Math.max(0, Number(s.services ?? 1)),
      bound: Boolean(s.bound)
    }));

    return {
      tradition: tradDef.name,
      spiritForm,
      traditionSpirits,
      hasBarehanded,
      barehandedMaxForce: hasBarehanded ? Math.ceil(magTotal / 3) : null,
      drainFormula,
      drainResistancePool: totalDrainResistPool,
      summoningPool: summonPool,
      bindingPool,
      banishingPool,
      counterspellingPool,
      astralCombatPool,
      astralDefensePool,
      astralUnarmedDV,
      selectedForce,
      sustainedCount,
      sustainPenalty, backgroundCount: rawBgc, bgCountAspected: bgcAspected, bgCountModifier: bgcPoolMod, bgCountLimitBonus: bgcLimitBonus, conjuringLimit: selectedForce + bgcLimitBonus, bgcHighWarpStunPerTurn: bgcAbs >= 12 ? (bgcAbs - 12) : 0,
      mentor: mentorInfo,
      spells: computedSpells,
      initiateGrade,
      arts: computedArts,
      metamagics: computedMetamagics,
      spirits: computedSpirits,
      foci: {
        list: computedFoci,
        totalBondedForce: totalBondedFocusForce,
        addictionThreshold: magTotal * 2,
        overAddictionRisk: totalBondedFocusForce > (magTotal * 2),
        totalFocusKarma
      },
      adeptPowers: {
        available: Number(powerPointsBudget.toFixed(2)),
        spent: Number(powerPointsSpent.toFixed(2)),
        remaining: Number((powerPointsBudget - powerPointsSpent).toFixed(2)),
        list: computedPowers
      }
    };
  }

  function evaluateMatrixAndResonance(state, attrs, skillRatings, mods, woundPenalty, registry) {
    const log = attrs.LOG?.total || 1, int = attrs.INT?.total || 1;
    const wil = attrs.WIL?.total || 1, cha = attrs.CHA?.total || 1;
    const res = attrs.RES?.total || 0;
    const dep = attrs.DEP?.total || 0;
    const isAI = /a\.i\./i.test(state.metatype || "") || /a\.i\./i.test(state.selectedTalent || "") || dep > 0;

    const personaDR = isAI ? dep : res;
    const livingPersona = {
      deviceRating: personaDR,
      attack: cha + (mods.livingPersona?.attack || 0),
      sleaze: int + (mods.livingPersona?.sleaze || 0),
      dataProc: log + (mods.livingPersona?.dataProc || 0),
      firewall: wil + (mods.livingPersona?.firewall || 0)
    };

    const deckDef = state.cyberdeck?.name ? registry.getByName("gear", "gears", state.cyberdeck.name) : null;
    const deviceRating = Number(state.cyberdeck?.assignment?.deviceRating || deckDef?.devicerating || deckDef?.rating || 3);
        const djPlus = (state.augmentations || []).find(a => /datajack plus/i.test(a.name || ""));
    const djPlusSlots = djPlus ? Math.max(1, Number(djPlus.rating || 1)) : 0;
    const _deckModFx = { matrixInitDiceBonus: 0, convergenceThreshold: 40, extraPermanentPrograms: 0, noiseReductionBonus: 0 };
    const maxProgramSlots = Number(deckDef?.programs || deviceRating || 3) + djPlusSlots + Number(_deckModFx.extraPermanentPrograms || 0);

    // BLOCK2B2_COMMLINK_DONGLES: Check owned Commlink + installed Attack/Sleaze Dongles if no Cyberdeck active
    let commlinkPersona = null;
    if (!state.cyberdeck?.active && res === 0 && !isAI) {
      const comm = (state.gear || []).find(g => {
        const gd = registry.getByName("gear", "gears", g.name || g.id);
        return gd && /commlinks|cyberterminals/i.test(gd.category || "");
      });
      if (comm) {
        const commDef = registry.getByName("gear", "gears", comm.name || comm.id);
        const commDR = Number(commDef?.devicerating || comm.rating || 2);
        let dAtk = 0, dSlz = 0;
        for (const ch of (comm.children || [])) {
          if (/attack dongle/i.test(ch.name || "")) dAtk = Math.max(dAtk, Number(ch.rating || 1));
          if (/sleaze dongle/i.test(ch.name || "")) dSlz = Math.max(dSlz, Number(ch.rating || 1));
        }
        commlinkPersona = {
          name: comm.name,
          deviceRating: commDR,
          attack: dAtk,
          sleaze: dSlz,
          dataProc: commDR,
          firewall: commDR
        };
      }
    }

    const useLivingPersona = (res > 0 || isAI) && !state.cyberdeck?.active;
    const zeroDeck = { attack: 0, sleaze: 0, dataProc: 0, firewall: 0, deviceRating: 0 };
    const deckAssign = state.cyberdeck?.assignment || (deckDef ? (() => {
      const arr = parseDeckArray(deckDef);
      return { attack: arr[0], sleaze: arr[1], dataProc: arr[2], firewall: arr[3], deviceRating };
    })() : zeroDeck);
    const baseASDF = useLivingPersona
      ? { ...livingPersona }
      : (state.cyberdeck?.active ? { ...deckAssign } : (commlinkPersona || { ...deckAssign }));

    const hasOverclocker = (state.qualities || []).some(q => /overclocker/i.test(q.name || ""));
    if (hasOverclocker && !useLivingPersona) {
      const ocSlot = state.overclockerSlot || "attack";
      if (baseASDF[ocSlot] !== undefined) baseASDF[ocSlot] += 1;
    }

    let runningCount = 0;
    let hammerDV = 0, armorProgBonus = 0, shellDefBonus = 0, exploitBonus = 0;
    const seenRunningProgs = new Set();
    const computedPrograms = (state.programs || []).map(p => {
      const pDef = registry.getById(p.id) || registry.getByName("programs", "programs", p.name || p.id);
      const pn = String(pDef?.name || p.name || "").toLowerCase();
      if (p.running && pn && !seenRunningProgs.has(pn)) {
        seenRunningProgs.add(pn);
        runningCount++;
        if (pn.includes("hammer")) hammerDV = 2;
        if (pn === "armor") armorProgBonus = 2;
        if (pn === "shell") shellDefBonus = 1;
        if (pn.includes("exploit")) exploitBonus = 2;
        if (pn.includes("toolbox")) baseASDF.dataProc += 1;
        if (pn.includes("encryption")) baseASDF.firewall += 1;
      }
      return {
        id: pDef?.id || p.id,
        name: pDef?.name || p.name,
        category: pDef?.category || "Hacking",
        running: Boolean(p.running),
        source: `${pDef?.source || 'SR5'} p.${pDef?.page || '?'}`
      };
    });

    const asdf = baseASDF;
    const activeDR = useLivingPersona ? personaDR : (asdf.deviceRating || deviceRating);
    const noisePenalty = -Math.max(0, Number(state.matrixNoise || 0));
    const silentPenalty = state.panState?.silentRunning ? -2 : 0;
    const masterBricked = Boolean(state.panState?.masterBricked);
    const hotSimBonus = state.vrMode === "hotsim" ? 2 : 0;
    const csQual = (state.qualities || []).find(q => /codeslinger/i.test(q.name || ""));
    const csTarget = String(csQual?.selectedTarget || "").toLowerCase();
    const csBonus = (actName) => (csQual && csTarget && csTarget.includes(actName.toLowerCase())) ? 2 : 0;
    const hackR = skillRatings["hacking"] || 0, ccR = skillRatings["cybercombat"] || 0;
    const compR = skillRatings["computer"] || 0, ewR = skillRatings["electronic warfare"] || 0;
    const hwR = skillRatings["hardware"] || 0;

    const activeMarks = Math.max(0, ...(state.matrixMarks || []).map(m => Number(m.marks || 0)));
    const spikeWithMarks = asdf.attack + (activeMarks * 2);
    const spikeTotalDV = spikeWithMarks + hammerDV;

    const mxActPool = (base) => masterBricked ? 0 : Math.max(0, base + silentPenalty);
    const matrixActions = {
      hackOnTheFly: { pool: mxActPool(log + hackR + hotSimBonus + exploitBonus + csBonus("hack on the fly") + woundPenalty + noisePenalty), limit: asdf.sleaze },
      bruteForce: { pool: mxActPool(log + ccR + hotSimBonus + csBonus("brute force") + woundPenalty + noisePenalty), limit: asdf.attack },
      dataSpike: {
        pool: mxActPool(log + ccR + hotSimBonus + csBonus("data spike") + woundPenalty + noisePenalty),
        limit: asdf.attack,
        baseDV: `${spikeTotalDV} Matrix (${activeMarks}M=${spikeWithMarks}${hammerDV ? ' +2 Hammer' : ''})`
      },
      matrixPerception: { pool: mxActPool(int + compR + hotSimBonus + csBonus("matrix perception") + woundPenalty + noisePenalty), limit: asdf.dataProc },
      hideOrSnoop: { pool: mxActPool(int + ewR + hotSimBonus + csBonus("snoop") + woundPenalty + noisePenalty), limit: asdf.sleaze },
      spoofCommand: { pool: mxActPool(int + hackR + hotSimBonus + csBonus("spoof") + woundPenalty + noisePenalty), limit: asdf.sleaze },
      editFile: { pool: mxActPool(log + compR + hotSimBonus + csBonus("edit file") + woundPenalty + noisePenalty), limit: asdf.dataProc },
      jackOut: { pool: mxActPool(wil + hwR + hotSimBonus + csBonus("jack out") + woundPenalty), limit: asdf.firewall },
      matrixDefense: { pool: int + asdf.firewall + shellDefBonus },
      matrixDamageSoak: { pool: activeDR + asdf.firewall + armorProgBonus },
      biofeedbackSoak: { pool: masterBricked ? wil : (wil + asdf.firewall + shellDefBonus) }
    };

    const fadingResistancePool = wil + res + (mods.fadingResist || 0);
    const softwareR = skillRatings["software"] || 0;
    const compilingR = skillRatings["compiling"] || 0;
    const registeringR = skillRatings["registering"] || 0;
    const decompilingR = skillRatings["decompiling"] || 0;
    const selectedLevel = Number(state.selectedComplexFormLevel || 6);
    // BLOCK2B_PARAGON_AND_STREAMS: Technomancer Paragon, Streams & Sourceror free sustained CFs
    let paragonInfo = null;
    if (state.paragon) {
      const pDef = registry.getById(state.paragon) || registry.getByName("paragons", "mentors", state.paragon);
      if (pDef) {
        paragonInfo = {
          id: pDef.id,
          name: pDef.name,
          advantage: pDef.advantage || "",
          disadvantage: pDef.disadvantage || "",
          source: `${pDef.source || 'KC'} p.${pDef.page || '?'}`
        };
      }
    }
    const streamQual = (state.qualities || []).find(q => /(resonant|dissonant) stream:/i.test(q.name || ""));
    const streamInfo = streamQual ? { name: streamQual.name } : null;
    const isSourceror = Boolean(streamInfo && /sourceror/i.test(streamInfo.name));
    const freeCFCount = isSourceror ? Math.floor(Number(state.submersionGrade || 0) / 2) : 0;

    const sustainedCFCount = Math.max(0, Number(state.sustainedComplexFormsCount || 0));
    const cfSustainPenalty = -(Math.max(0, sustainedCFCount - freeCFCount) * 2);

    const computedComplexForms = [];
    for (const cfRef of (state.complexForms || [])) {
      const cfDef = registry.getById(cfRef.id) || registry.getByName("complexforms", "complexforms", cfRef.name || cfRef.id);
      if (!cfDef) continue;
      const fvFormula = String(cfDef.fv || "L").replace(/\bL\b/g, "F");
      const fadingVal = window.SR5Formula.evalSpellDrain(fvFormula, selectedLevel);
      const isPhys = selectedLevel > res;
      computedComplexForms.push({
        id: cfDef.id,
        name: cfDef.name,
        target: cfDef.target,
        duration: cfDef.duration,
        fvFormula: cfDef.fv,
        dicePool: Math.max(0, res + softwareR + hotSimBonus + woundPenalty + cfSustainPenalty),
        levelLimit: selectedLevel,
        fadingValue: fadingVal,
        fadingTrack: isPhys ? "P" : "S",
        fadingDisplay: `${fadingVal}${isPhys ? "P" : "S"}`
      });
    }

    const submersionGrade = Math.max(0, Number(state.submersionGrade || 0));
    const computedEchoes = (state.echoes || []).map(e => {
      const eDef = registry.getById(e.id) || registry.getByName("echoes", "echoes", e.name || e);
      return { id: eDef?.id || e.id, name: eDef?.name || e.name || e, source: `${eDef?.source || 'SR5'} p.${eDef?.page || '?'}` };
    });
    const computedSprites = (state.sprites || []).map(sp => ({
      name: sp.name || "Crack Sprite",
      level: Number(sp.level || 4),
      tasks: Math.max(0, Number(sp.tasks ?? 1)),
      registered: Boolean(sp.registered)
    }));

    return {
      isTechnomancer: res > 0,
      isAI,
      useLivingPersona,
      vrMode: state.vrMode || "ar",
      deckModel: useLivingPersona ? (isAI ? "A.I. Virtual Persona" : "Living Persona") : (commlinkPersona ? `${commlinkPersona.name} (Commlink + Dongles)` : (state.cyberdeck?.model || deckDef?.name || "Renraku Tsurugi (DR 3)")),
      deviceRating: activeDR, asdfLocked: isAsdfSwapLocked(state.cyberdeck?.name || state.cyberdeck?.model, deckDef),
      maxProgramSlots,
      runningProgramsCount: runningCount,
      programs: computedPrograms,
      asdf,
      livingPersona,
      overwatchScore: Number(state.cyberdeck?.overwatchScore || 0),
      convergenceThreshold: Number(_deckModFx.convergenceThreshold || 40),
      deckNoiseReductionBonus: Number(_deckModFx.noiseReductionBonus || 0),
      matrixCMMax: 8 + Math.ceil((asdf.deviceRating || deviceRating) / 2),
      matrixActions,
      fadingResistancePool,
      masterBricked,
      compilingPool: Math.max(0, res + compilingR + woundPenalty),
      registeringPool: Math.max(0, res + registeringR + woundPenalty),
      decompilingPool: Math.max(0, res + decompilingR + woundPenalty),
      selectedComplexFormLevel: selectedLevel,
      sustainedCFCount,
      cfSustainPenalty,
      complexForms: computedComplexForms,
      paragon: paragonInfo,
      stream: streamInfo,
      submersionGrade,
      echoes: computedEchoes,
      sprites: computedSprites
    };
  }

  return { ADEPT_WAYS, INITIATION_ORDEALS, WARD_TYPES, ADVERSE_SPIRITS, evaluateAdvancedAlchemy, parseDeckArray, isAsdfSwapLocked, evaluateMagic, evaluateMatrixAndResonance };
})();
