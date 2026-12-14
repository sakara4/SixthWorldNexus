/**
 * SIXTH WORLD NEXUS ENGINE - MODULE 6: CHARGEN SYSTEMS, LIFE MODULES & LEGALITY VALIDATOR (v2)
 */
window.SR5ChargenSystems = (function() {
  const PRIORITY_WEIGHTS = { A: 4, B: 3, C: 2, D: 1, E: 0 };

  function triangularKarmaCost(fromRating, toRating, multiplier) {
    if (toRating <= fromRating) return 0;
    let cost = 0;
    for (let r = fromRating + 1; r <= toRating; r++) cost += r * multiplier;
    return cost;
  }

  // NIVA2_5_2_CHARGEN_FIXES
  function extractLifeModuleBonuses(lifeModulesList, registry) {
    const attrBonuses = { BOD: 0, AGI: 0, REA: 0, STR: 0, WIL: 0, LOG: 0, INT: 0, CHA: 0, EDG: 0 };
    const skillBonuses = {};
    const grantedKnowledgeSkills = [];
    const grantedQualities = [];
    let totalKarmaCost = 0;
    const resolvedModules = [];

    for (const entry of (lifeModulesList || [])) {
      const modId = typeof entry === "object" ? entry.id : entry;
      const verName = typeof entry === "object" ? entry.versionName : null;
      const lm = registry.getById(modId) || registry.getByName("lifemodules", "modules", modId);
      if (!lm) continue;

      totalKarmaCost += Number(lm.karma || 0);
      const versions = lm.versions?.version ? registry.ensureArray(lm.versions.version) : [];
      const chosenVer = (verName && versions.find(v => v.name === verName)) || versions[0] || null;

      const bonusNodes = [lm.bonus, chosenVer?.bonus].filter(Boolean);
      const summaryGrants = [];

      for (const bNode of bonusNodes) {
        if (bNode.attributelevel) {
          for (const al of registry.ensureArray(bNode.attributelevel)) {
            const k = String(al?.name || "").toUpperCase();
            const v = Number(al?.val ?? 1);
            if (attrBonuses[k] !== undefined) {
              attrBonuses[k] += v;
              summaryGrants.push(`+${v} ${k}`);
            }
          }
        }
        if (bNode.skilllevel) {
          for (const sl of registry.ensureArray(bNode.skilllevel)) {
            const sk = String(sl?.name || "").toLowerCase();
            const v = Number(sl?.val ?? 1);
            if (sk) {
              skillBonuses[sk] = (skillBonuses[sk] || 0) + v;
              summaryGrants.push(`+${v} ${sl.name}`);
            }
          }
        }
        // NIVA3B_LIFEMOD_KNOWLEDGE_AND_QUALITIES
        if (bNode.knowledgeskilllevel) {
          for (const kl of registry.ensureArray(bNode.knowledgeskilllevel)) {
            const kName = kl?.name || (kl?.options ? "Language Choice" : "Knowledge");
            const kVal = Number(kl?.val ?? 1);
            const kCat = kl?.group || "Academic";
            grantedKnowledgeSkills.push({ name: kName, category: kCat, rating: kVal, fromLifeModule: lm.name });
            summaryGrants.push(`+${kVal} ${kName} (${kCat})`);
          }
        }
        if (bNode.qualitylevel) {
          for (const ql of registry.ensureArray(bNode.qualitylevel)) {
            const qName = typeof ql === "object" ? (ql.group || ql.name || ql._val || "Quality") : ql;
            const qRating = typeof ql === "object" ? Number(ql.val ?? ql.rating ?? 1) : 1;
            grantedQualities.push({ name: qName, rating: qRating, fromLifeModule: lm.name });
            summaryGrants.push(`Quality: ${qName}${qRating > 1 ? ` R${qRating}` : ""}`);
          }
        }
      }

      resolvedModules.push({
        id: lm.id,
        name: lm.name,
        stage: lm.stage || "Module",
        karma: Number(lm.karma || 0),
        versionName: chosenVer?.name || null,
        versions: versions.map(v => v.name),
        grants: summaryGrants,
        source: `${lm.source || 'RF'} p.${lm.page || '?'}`
      });
    }

    return { attrBonuses, skillBonuses, grantedKnowledgeSkills, grantedQualities, totalKarmaCost, resolvedModules };
  }

  function evaluateKarmaBuild(state, attrs, computedSkills, skillGroupRatings, meta, freeContactPts, contactPtsSpent, lifeModData, registry) {
    const buildMethod = state.buildMethod || "priority";
    const isKarmaGen = buildMethod === "karma";
    const isLifeModules = buildMethod === "lifemodules";

    const gl = state.gameplayLevel || "Standard";
    const defaultPrioKarma = gl === "Street Level" ? 13 : (gl === "Prime Runner" ? 35 : 25);
    const qualityKarmaCap = gl === "Street Level" ? 13 : (gl === "Prime Runner" ? 35 : 25);
    const startingKarma = isKarmaGen ? Number(state.startingKarma ?? 800)
                        : isLifeModules ? Number(state.startingKarma ?? 750)
                        : Number(state.startingKarma ?? defaultPrioKarma);

    let metatypeKarmaCost = 0;
    if (isKarmaGen || isLifeModules) {
      metatypeKarmaCost = Number(meta.karma || 0);
    } else {
      const prio = state.priorities || {};
      const hRow = registry.getPriorityRow("Heritage", prio.heritage || "D", state.gameplayLevel || "Standard");
      if (hRow?.metatypes) {
        // BLOCK1A_SHAPESHIFTER_KARMA_MATCH: Match both standard metavariants and composite Shapeshifter names
        const rawVName = String(meta._rawVariantName || "").toLowerCase();
        const parentLow = String(meta._parentMetatype || meta.name || "").toLowerCase();
        for (const m of registry.ensureArray(hRow.metatypes.metatype)) {
          const mLow = String(m.name || "").toLowerCase();
          if (mLow === String(meta.name).toLowerCase()) metatypeKarmaCost = Number(m.karma || 0);
          for (const mv of registry.ensureArray(m.metavariants?.metavariant)) {
            const mvLow = String(mv.name || "").toLowerCase();
            if (mvLow === String(meta.name).toLowerCase() || (rawVName && mLow === parentLow && mvLow === rawVName)) {
              metatypeKarmaCost = Number(mv.karma || 0);
            }
          }
        }
      }
    }

    // NIVA1B_ATTR_KARMA: Support Karma-raised attribute ranks in Priority/Sum-to-Ten as well
    let attrKarmaCost = 0;
    if (isKarmaGen || isLifeModules) {
      for (const [k, a] of Object.entries(attrs)) {
        const baseStart = a.min + (a.lifeModFree || 0);
        attrKarmaCost += triangularKarmaCost(baseStart, a.nat, 5);
      }
    } else {
      for (const [k, a] of Object.entries(attrs)) {
        const kr = Number(a.karmaSpentRanks || 0);
        if (kr > 0) attrKarmaCost += triangularKarmaCost(a.nat - kr, a.nat, 5);
      }
    }

    // NIVA1B_SKILL_KARMA: Support Karma-raised skills, groups & specs in Priority/Sum-to-Ten
    let skillKarmaCost = 0;
    if (isKarmaGen || isLifeModules) {
      for (const [gName, grpVal] of Object.entries(skillGroupRatings || {})) {
        const gK = Number(state.skillGroupKarma?.[gName] || 0);
        skillKarmaCost += triangularKarmaCost(0, Number(grpVal || 0) + gK, 5);
      }
      for (const sk of computedSkills) {
        const baseFree = sk.freeLevel || 0;
        if (sk.rating > baseFree) skillKarmaCost += triangularKarmaCost(baseFree, sk.rating, 2);
        if (sk.spec) skillKarmaCost += 7;
      }
    } else {
      const hasBetterThanBad = (state.qualities || []).some(q => /better than bad/i.test(q.name || ""));
      const groupKarmaRate = hasBetterThanBad ? 4 : 5;
      const skillKarmaRate = hasBetterThanBad ? 1.5 : 2;
      for (const [gName, gKRaw] of Object.entries(state.skillGroupKarma || {})) {
        const gK = Number(gKRaw || 0);
        const gPrio = Number(skillGroupRatings?.[gName] || 0);
        if (gK > 0) skillKarmaCost += triangularKarmaCost(gPrio, gPrio + gK, groupKarmaRate);
      }
      for (const sk of computedSkills) {
        const kr = Number(sk.karmaRanks || 0);
        if (kr > 0) {
          skillKarmaCost += triangularKarmaCost(sk.rating - kr, sk.rating, 2);
        }
        if (sk.spec && sk.specPaidWithKarma) skillKarmaCost += 7;
      }
    }

    // BLOCK2B_SURGE_METAGENIC_POOL: Separate Metagenic & contributetolimit:false qualities from 25K cap
    let posQualityKarma = 0, negQualityKarmaGranted = 0;
    let exemptPosKarma = 0, exemptNegKarma = 0;
    let metagenicPosKarma = 0, metagenicNegKarma = 0;
    let surgeBudget = 0;

    for (const q of (state.qualities || [])) {
      const qDef = registry.getById(q.id) || registry.getByName("qualities", "qualities", q.name || q.id);
      if (!qDef) continue;
      const qName = String(qDef.name || q.name || "");
      const kVal = Number(qDef.karma || 0) * Number(q.rating || 1);

      if (/class i surge/i.test(qName)) surgeBudget = Math.max(surgeBudget, 10);
      else if (/class ii surge/i.test(qName)) surgeBudget = Math.max(surgeBudget, 15);
      else if (/class iii surge/i.test(qName)) surgeBudget = Math.max(surgeBudget, 30);

      if (qDef.metagenic === true) {
        if (qDef.category === "Positive" || kVal > 0) metagenicPosKarma += Math.max(0, kVal);
        else metagenicNegKarma += Math.abs(kVal);
      } else if (qDef.contributetolimit === false) {
        if (qDef.category === "Positive" || kVal > 0) exemptPosKarma += Math.max(0, kVal);
        else exemptNegKarma += Math.abs(kVal);
      } else {
        if (qDef.category === "Positive" || kVal > 0) posQualityKarma += Math.max(0, kVal);
        else negQualityKarmaGranted += Math.abs(kVal);
      }
    }
    const netMetagenicKarma = metagenicPosKarma - metagenicNegKarma;

    // BLOCK1A_SPELLS_CF_INIT_KNOWLEDGE_KARMA: Restore Spells (5K), Complex Forms (4K), Initiation/Submersion & Knowledge Overflow (1K)
    let freeSpellsCount = 0;
    let freeCFCount = 0;
    if (!isKarmaGen && !isLifeModules) {
      const tRow = registry.getPriorityRow("Talent", state.priorities?.talent || "E", state.gameplayLevel || "Standard");
      const tList = tRow?.talents ? registry.ensureArray(tRow.talents.talent) : [];
      const tObj = tList.find(t => t.name === state.selectedTalent) || tList[0];
      freeSpellsCount = Number(tObj?.spells || 0);
      freeCFCount = Number(tObj?.cfp || 0);
    }
    // BLOCK2A_DEDICATED_AND_ORDEALS: Dedicated Spellslinger (+1 spell/Spellcasting rank) & Initiation/Submersion Ordeal/Group (-10%/-20%)
    const extraSpellsKarma = Math.max(0, (state.spells?.length || 0) - freeSpellsCount) * 5;
    const extraFormsKarma = Math.max(0, (state.complexForms?.length || 0) - freeCFCount) * 4;

    const initDisc = Math.max(0.7, 1.0 - (state.initOrdeal ? 0.1 : 0) - (state.initGroup ? 0.1 : 0) - (state.initSchooling ? 0.1 : 0));
    let initKarma = 0;
    for (let g = 1; g <= Math.max(0, Number(state.initiateGrade || 0)); g++) initKarma += Math.ceil((10 + g * 3) * initDisc);

    const subDisc = 1.0 - (state.subOrdeal ? 0.1 : 0) - (state.subGroup ? 0.1 : 0);
    let subKarma = 0;
    for (let g = 1; g <= Math.max(0, Number(state.submersionGrade || 0)); g++) subKarma += Math.ceil((10 + g * 3) * subDisc);

    const intNat = attrs.INT?.nat || 1;
    const logNat = attrs.LOG?.nat || 1;
    const crKm = Number(window.SR5CampaignRules?.getRules?.()?.extraKnowledgeMult || 0);
    const knowMult = crKm >= 2 ? crKm : (2 + Math.max(0, crKm));
    const freeKnowPts = (intNat + logNat) * knowMult;
    const knowPtsSpent = (state.knowledgeSkills || []).reduce((s, k) => s + (k.isNative ? 0 : Number(k.rating || 0)), 0);
        const careerKnowKarma = state.careerMode
      ? (state.knowledgeSkills || []).reduce((s, k) => {
          const cr = Math.max(0, Number(k.careerRanks || 0));
          const r = Math.max(0, Number(k.rating || 0));
          return (!k.isNative && cr > 0 && r > 0) ? (s + triangularKarmaCost(Math.max(0, r - cr), r, 1)) : s;
        }, 0)
      : 0;
    const knowledgeOverflowKarma = Math.max(0, knowPtsSpent - freeKnowPts);

    const lifeModulesKarmaCost = isLifeModules ? (lifeModData?.totalKarmaCost || 0) : 0;
    const karmaToNuyenSpent = Number(state.karmaToNuyen || 0);
    // BLOCK2C2_FRIENDS_IN_HIGH_PLACES + NO FUTURE (Massive Network / Networker)
    const hasFriendsHigh = (state.qualities || []).some(q => /friends in high places/i.test(q.name || ""));
    const hasMassiveNet = (state.qualities || []).some(q => /massive network/i.test(q.name || ""));
    const hasNetworker = (state.qualities || []).some(q => /^networker$/i.test(q.name || ""));
    const contactCost = (c) => {
      const raw = Number(c.connection || 1) + Number(c.loyalty || 1);
      if (hasMassiveNet) return Math.max(2, raw - 2);
      if (hasNetworker) return Math.max(1, raw - 1);
      return raw;
    };
    const highConnBudget = hasFriendsHigh ? ((attrs.CHA?.nat || 1) * 4) : 0;
    const highConnSpent = (state.contacts || []).reduce((s, c) => Number(c.connection || 1) >= 8 ? s + contactCost(c) : s, 0);
    const adjTotalContactSpent = (state.contacts || []).reduce((s, c) => s + contactCost(c), 0);
    const highConnOverflow = Math.max(0, highConnSpent - highConnBudget);
    const regContactSpent = Math.max(0, adjTotalContactSpent - highConnSpent);
    const contactOverflowKarma = Math.max(0, (regContactSpent + highConnOverflow) - freeContactPts);

    let martialArtsKarma = 0;
    for (const ma of (state.martialArts || [])) {
      martialArtsKarma += 7; // 7 Karma per Martial Art style (includes 1 free technique), +5 per extra technique
      const extraTechs = Math.max(0, (ma.techniques?.length || 1) - 1);
      martialArtsKarma += extraTechs * 5;
    }

    // NIVA1B_MYSTIC_PP_KARMA: Mystic Adept buys Power Points at 5 Karma per PP
    const isMystic = /mystic/i.test(state.selectedTalent || "");
    const mysticPPKarma = isMystic ? (Math.max(0, Number(state.mysticPowerPointsBought || 0)) * 5) : 0;
    const totalSpent = metatypeKarmaCost + attrKarmaCost + skillKarmaCost + posQualityKarma + exemptPosKarma + Math.max(0, netMetagenicKarma)
                     + lifeModulesKarmaCost + karmaToNuyenSpent + contactOverflowKarma + martialArtsKarma
                     + mysticPPKarma + extraSpellsKarma + extraFormsKarma + initKarma + subKarma + knowledgeOverflowKarma;
    const adjNegKarmaGranted = Math.max(0, negQualityKarmaGranted);
    const effectiveNegGrant = Math.min(qualityKarmaCap, adjNegKarmaGranted);
    const remainingKarma = startingKarma + effectiveNegGrant - totalSpent + Number(state.careerKarmaEarned || 0);

    return {
      metagenic: { budget: surgeBudget, pos: metagenicPosKarma, neg: metagenicNegKarma },
      buildMethod, startingKarma, metatypeKarmaCost, attrKarmaCost, skillKarmaCost,
      posQualityKarma, negQualityKarmaGranted, effectiveNegGrant, lifeModulesKarmaCost,
      karmaToNuyenSpent, contactOverflowKarma, martialArtsKarma, totalSpent, remainingKarma
    };
  }

  function calculateFreePools(attrs, mods) {
    const m = mods || {};
    const intNat = attrs.INT?.nat || 1;
    const logNat = attrs.LOG?.nat || 1;
    const chaNat = attrs.CHA?.nat || 1;
    const crKm = Number(window.SR5CampaignRules?.getRules?.()?.extraKnowledgeMult || 0);
    const knowMult = crKm >= 2 ? crKm : (2 + Math.max(0, crKm));
    return {
      knowledgePointsTotal: ((intNat + logNat) * knowMult) + (m.freeKnowledgePoints || 0),
      contactPointsTotal: chaNat * 3,
      nativeLanguageLimit: 1 + (m.nativeLanguageBonus || 0)
    };
  }

  // ETAPP_B3_AVAILABILITY_HELPERS
  function getAvailabilityCap(state) {
    if (state && state.careerMode) return null; // Unlimited in-game / Career Mode
    const crOv = window.SR5CampaignRules?.getRules?.()?.availCapOverride;
    if (crOv === "unlimited") return null;
    if (typeof crOv === "number" && crOv > 0) return crOv;
    if (state && state.gameplayLevel === "Street Level") return 10;
    if (state && state.gameplayLevel === "Prime Runner") return 15;
    return 12; // Standard Established Runner
  }

  function checkItemAvailability(item, state, opts = {}) {
    const av = window.SR5Formula.evalAvailability(item, {
      rating: opts.rating || 1,
      gradeAvailMod: opts.gradeAvailMod || 0
    });
    const cap = getAvailabilityCap(state);
    const reasons = [];

    // NIVA1A_GENEWARE_LOCK: Geneware / forcegrade items only allowed as Standard grade
    const isGeneOrFixed = (window.SR5Constants?.isGeneware(item)) || item.forcegrade === "Standard" || item.forcegrade === "None";
    if (isGeneOrFixed && opts.gradeName && String(opts.gradeName).toLowerCase() !== "standard") {
      reasons.push("Geneware / Fixed-grade ware cannot be bought as " + opts.gradeName + " (must be Standard)");
    }
    // BLOCK2C2_BANNED_AND_CYBERSNOB: Enforce <bannedgrades> and Cyber-snob quality grade bans
    if (opts.gradeName) {
      const gLow = String(opts.gradeName).toLowerCase();
      const bannedArr = item.bannedgrades?.grade ? window.SR5Registry.ensureArray(item.bannedgrades.grade) : [];
      if (bannedArr.some(bg => String(bg).toLowerCase() === gLow)) {
        reasons.push(`Grade '${opts.gradeName}' is banned on ${item.name}`);
      }
      const hasCyberSnob = (state?.qualities || []).some(q => /cyber-snob/i.test(q.name || ""));
      if (hasCyberSnob && ["standard", "used", "alphaware", "omegaware", "greyware"].some(b => gLow.startsWith(b))) {
        reasons.push(`Cyber-snob forbids ${opts.gradeName} (Betaware/Deltaware/Gammaware only)`);
      }
    }
    const hasRestrictedGearItem = (state?.qualities || []).some(q => /restricted gear/i.test(q.name || ""));
    if (state && !state.careerMode && opts.gradeName) {
      const gLow = String(opts.gradeName).toLowerCase();
      if (gLow.includes("delta")) {
        reasons.push("Deltaware is not allowed in Character Creation (In-Game / Career Mode only)");
      } else if (gLow.includes("beta") && state.gameplayLevel !== "Prime Runner" && !window.SR5CampaignRules?.getRules?.()?.houseRules?.allowBetaChargen) {
        reasons.push("Betaware requires Prime Runner or In-Game / Career Mode");
      } else if (gLow.includes("used") && av.value > 12 && !(hasRestrictedGearItem && av.value <= 24)) {
        reasons.push("Used-grade ware with Availability > 12 is not allowed in Character Creation (SR5 p. 451)");
      }
    }

    if (cap !== null && av.value > cap) {
      if (!(hasRestrictedGearItem && av.value <= 24)) {
        reasons.push(`Exceeds Chargen Avail Cap (${av.display} > Max ${cap} for ${state.gameplayLevel || 'Standard'}) -- In-Game Only`);
      }
    }

    const legalityLabel = av.legality === "F" ? "Forbidden" : (av.legality === "R" ? "Restricted" : "Legal");
    return { allowed: reasons.length === 0, reasons, avail: av, legalityLabel, cap };
  }

  function validateChargenLegality(state, sheet, registry) {
    const errors = [];
    const warnings = [];
    const b = sheet.budgets;
    const method = state.buildMethod || "priority";

    // 1. Priority / Sum-to-Ten validation
    // NIVA3_GAP_LIFEMOD_STAGES: Validate Run Faster 5-stage Life Modules structure
    if (method === "lifemodules" && !state.careerMode) {
      const stages = (sheet.lifeModulesResolved || []).map(m => String(m.stage || "").toLowerCase());
      const countStage = (kw) => stages.filter(s => s.includes(kw)).length;
      if (countStage("national") > 1) warnings.push("Life Modules: More than 1 Nationality module selected.");
      if (countStage("formative") > 1) warnings.push("Life Modules: More than 1 Formative Years module selected.");
      if (countStage("teen") > 1) warnings.push("Life Modules: More than 1 Teen Years module selected.");
      if (stages.length === 0) warnings.push("Life Modules build has no modules selected yet.");
    }
    if (method === "priority") {
      const vals = Object.values(state.priorities || {}).sort().join("");
      if (vals !== "ABCDE") errors.push("Standard Priority requires exactly one A, B, C, D, and E (switch to Sum-to-Ten for custom combinations).");
    } else if (method === "sum10") {
      if (sheet.sumToTenTotal !== 10) errors.push(`Sum-to-Ten total must equal 10 points (currently ${sheet.sumToTenTotal}/10).`);
    }

    // 2. Point & Budget checks (for Priority / Sum-to-Ten)
    if (method === "priority" || method === "sum10") {
      if (b.attrPoints.remaining < 0) errors.push(`Overspent Attribute Points (${b.attrPoints.remaining}).`);
      if (b.specialPoints.remaining < 0) errors.push(`Overspent Special Attribute Points (${b.specialPoints.remaining}).`);
      if (b.skillPoints.remaining < 0) errors.push(`Overspent Active Skill Points (${b.skillPoints.remaining}).`);
      if (b.skillGroupPoints.remaining < 0) errors.push(`Overspent Skill Group Points (${b.skillGroupPoints.remaining}).`);
    }

    // 3. Max 1 Physical/Mental Attribute at natural maximum during chargen
    const hasExceptional = (state.qualities || []).some(q => /exceptional attribute/i.test(q.name || ""));
    const maxAllowedAtCap = hasExceptional ? 2 : 1;
    if (!state.careerMode && b.maxedNaturalCount > maxAllowedAtCap) {
      errors.push(`Only ${maxAllowedAtCap} Physical/Mental attribute may be at racial natural maximum during character creation (currently ${b.maxedNaturalCount}).`);
    }

    // 4. Karma, Qualities & Nuyen limits
    if (b.karma.remainingKarma < 0) errors.push(`Negative Karma balance (${b.karma.remainingKarma} Karma).`);
    // BLOCK1A_STRICT_LEGALITY_RULES: Strict Pos Quality 25K, Point Buy 0 Carryover, No Chargen Initiation, Metatype Prio & Burnout
    const glCap = (state.gameplayLevel === "Street Level") ? 13 : ((state.gameplayLevel === "Prime Runner") ? 35 : 25);
    if (!state.careerMode && method !== "lifemodules" && b.karma.posQualityKarma > glCap) {
      errors.push(`Positive Qualities exceed ${glCap} Karma cap (${b.karma.posQualityKarma}/${glCap} Karma).`);
    }
    // BLOCK2B_SURGE_VALIDATOR
    const mgPool = b.karma.metagenic || { budget: 0, pos: 0, neg: 0 };
    if (!state.careerMode && (mgPool.pos > 0 || mgPool.neg > 0) && mgPool.budget === 0) {
      errors.push("Metagenic Qualities require a Changeling (Class I/II/III SURGE) Quality.");
    }
    if (!state.careerMode && mgPool.budget > 0 && (mgPool.pos > mgPool.budget || mgPool.neg > mgPool.budget)) {
      errors.push(`Metagenic Qualities exceed SURGE budget (${mgPool.pos} Pos / ${mgPool.neg} Neg vs ${mgPool.budget}K max).`);
    }
    // Prototype Transhuman & Martial Arts validation handled by V2 budget_validator.js
    if (!state.careerMode && b.karma.negQualityKarmaGranted > glCap) {
      warnings.push(`Negative Qualities exceed ${glCap} Karma grant cap (${b.karma.negQualityKarmaGranted}K; only +${glCap}K counted).`);
    }
    const maxCarryKarma = (method === "karma") ? 0 : 7;
    if (!state.careerMode && b.karma.remainingKarma > maxCarryKarma) {
      warnings.push(`Max ${maxCarryKarma} unspent Karma carries over after Chargen in ${method} mode (currently ${b.karma.remainingKarma}K left).`);
    }
    if (!state.careerMode && (Number(state.initiateGrade || 0) > 0 || Number(state.submersionGrade || 0) > 0)) {
      errors.push("Initiation and Submersion are only allowed in Career Mode (not during Character Creation).");
    }
    if ((method === "priority" || method === "sum10") && sheet.heritageMetatypeAllowed === false) {
      errors.push(`Metatype '${sheet.metatypeName}' is not available at Heritage Priority ${state.priorities?.heritage}.`);
    }
    if (sheet.burnedOut) {
      errors.push("Character has Burned Out (Essence loss reduced Magic/Resonance to 0).");
    }
    // BLOCK2A_SG_FA_VALIDATOR: Arts+Metamagics <= Initiate Grade, Echoes <= Submersion Grade, Mastery Cap (1) & Expanded Aspects
    const totInitChoices = (state.metamagics?.length || 0) + (state.arts?.length || 0);
    if (totInitChoices > Number(state.initiateGrade || 0)) {
      errors.push(`Metamagics + Arts (${totInitChoices}) exceed Initiate Grade (${state.initiateGrade || 0}).`);
    }
    if ((state.echoes?.length || 0) > Number(state.submersionGrade || 0)) {
      errors.push(`Echoes (${state.echoes.length}) exceed Submersion Grade (${state.submersionGrade || 0}).`);
    }
    const masteryCount = (state.qualities || []).filter(q => /dedicated spellslinger|dedicated conjurer|barehanded adept|alchemical armorer|blood necromancer|chain breaker/i.test(q.name || "")).length;
    if (masteryCount > 1) {
      errors.push(`Forbidden Arcana allows max 1 Mastery Quality per character (currently ${masteryCount}).`);
    }
    const hasBarehanded = (state.qualities || []).some(q => /barehanded adept/i.test(q.name || ""));
    if (hasBarehanded) {
      const isAdOrMystic = /adept/i.test(state.selectedTalent || "") || (state.qualities || []).some(q => /^(adept|mystic adept)$/i.test(q.name || ""));
      const unarmR = sheet.skillRatings?.["unarmed combat"] || Number(state.skills?.["Unarmed Combat"] || 0);
      if (!isAdOrMystic || unarmR < 6) {
        errors.push("Barehanded Adept requires Adept or Mystic Adept and Unarmed Combat >= 6 (Forbidden Arcana p. 33).");
      }
    }
    const talName = String(state.selectedTalent || "");
    if (/explorer|aware/i.test(talName) && ((state.spells?.length || 0) > 0 || (state.spirits?.length || 0) > 0)) {
      warnings.push(`${talName.split(" -")[0]} cannot cast Spells or summon Spirits.`);
    }
    // BLOCK2C2_RG_VALIDATOR_CHECKS: Ballistic Mask + Helmet conflict & Martial Arts Chargen cap
    const eqArmors = (state.armors || []).filter(a => a.equipped !== false);
    const hasMask = eqArmors.some(a => /ballistic mask/i.test(a.name || ""));
    const hasHelmet = eqArmors.some(a => /helmet/i.test(a.name || ""));
    if (hasMask && hasHelmet) {
      errors.push("Run & Gun p. 74: Cannot wear both a Ballistic Mask and a Helmet simultaneously.");
    }
    if (!state.careerMode && (state.martialArts?.length || 0) > 1) {
      errors.push(`Run & Gun p. 128: Max 1 Martial Art style allowed at Character Creation (currently ${state.martialArts.length}).`);
    }
    if (!state.careerMode) {
      const totTechs = (state.martialArts || []).reduce((s, ma) => s + (ma.techniques?.length || 0), 0);
      if (totTechs > 5) errors.push(`Run & Gun p. 128: Max 5 Martial Arts techniques at Chargen (currently ${totTechs}).`);
    }
    if (b.nuyen.remaining < 0) errors.push(`Negative Nuyen balance (${b.nuyen.remaining.toLocaleString()}¥).`);
    if (!state.careerMode && b.nuyen.remaining > 5000) warnings.push(`Only up to 5,000¥ carries over after character creation (currently ${b.nuyen.remaining.toLocaleString()}¥ unspent).`);
    // BLOCK1A_KNOWLEDGE_CAP_CHECK: Overflow costs 1 Karma/rank; Knowledge skills cap at 6 in Chargen
    if (!state.careerMode) {
      for (const k of (state.knowledgeSkills || [])) {
        if (!k.isNative && Number(k.rating || 0) > 6) {
          errors.push(`Knowledge Skill '${k.name}' exceeds Chargen Max Rating 6 (currently ${k.rating}).`);
        }
      }
    }
    if (sheet.essence <= 0) errors.push(`Essence is ${sheet.essence.toFixed(2)} (Character must retain > 0.00 Essence).`);
    // NIVA1A_CHARGEN_CHECKS: Karma-to-Nuyen Cap, Skill Group Breaking & Max Rating 6
    // BLOCK1B_BORN_RICH_AND_RESTRICTED: Born Rich raises K2N cap to 40
    if (!state.careerMode) {
      const hasBornRich = (state.qualities || []).some(q => /born rich/i.test(q.name || ""));
      const crK2N = Number(window.SR5CampaignRules?.getRules?.()?.k2nCapOverride || 0);
      const baseK2N = state.gameplayLevel === "Street Level" ? 5 : (state.gameplayLevel === "Prime Runner" ? 25 : 15);
      const maxK2N = crK2N > 0 ? crK2N : ((method === "priority" || method === "sum10") ? (hasBornRich ? Math.max(40, baseK2N) : baseK2N) : 200);
      if (Number(state.karmaToNuyen || 0) > maxK2N) {
        errors.push(`Karma-to-Nuyen exceeds ${maxK2N} Karma cap (${state.karmaToNuyen}/${maxK2N} Karma).`);
      }
      // NIVA1_POLISH_VALIDATOR: Target-specific Aptitude, Karma Group Break & Duplicate Free Talent Skills
      const maxSkCap = (method === "lifemodules") ? 7 : 6;
      const pickedTalSk = (state.talentFreeSkills || []).filter(Boolean).map(s => String(s).toLowerCase());
      if (new Set(pickedTalSk).size !== pickedTalSk.length) {
        errors.push("Free Priority Talent skills must be different skills (duplicate selected).");
      }
      for (const sk of (sheet.computedSkills || [])) {
        if (!window.SR5CampaignRules?.getRules?.()?.houseRules?.allowGroupBreakChargen && sk.grpRank > 0 && (sk.indivSpent > 0 || (sk.karmaRanks || 0) > 0 || sk.spec)) {
          errors.push(`Cannot break Skill Group '${sk.skillGroup}' in Chargen (remove individual points/spec on ${sk.name}).`);
        }
        if (sk.rating > maxSkCap) {
          const hasAptForSkill = (state.qualities || []).some(q => /aptitude/i.test(q.name || "") && String(q.selectedTarget || "").toLowerCase() === String(sk.name || "").toLowerCase());
          if (!(hasAptForSkill && sk.rating <= maxSkCap + 1)) {
            errors.push(`Skill ${sk.name} exceeds Chargen Max Rating ${maxSkCap} (currently ${sk.rating}; requires Aptitude [${sk.name}] for ${maxSkCap + 1}).`);
          }
        }
      }
    }

    // 5. Availability Cap at Chargen (Max 12, or 24 with Restricted Gear)
    if (!state.careerMode) {
      // BLOCK1B_RESTRICTED_GEAR_COUNT: Restricted Gear allows 1 item per quality rank up to Avail 24
      const baseCap = getAvailabilityCap(state) || 12;
      const rgQuality = (state.qualities || []).find(q => /restricted gear/i.test(q.name || ""));
      const rgSlots = rgQuality ? Number(rgQuality.rating || 1) : 0;
      let overCapCount = 0;
      const maxAvail = baseCap;
      for (const w of (state.weapons || [])) {
        const wDef = registry.getByName("weapons", "weapons", w.name || w.id);
        if (wDef) {
          const av = window.SR5Formula.evalAvailability(wDef, { rating: 1 });
          if (av.value > maxAvail) {
            overCapCount++;
            if (overCapCount > rgSlots || av.value > 24) warnings.push(`${w.name} exceeds Chargen Availability ${maxAvail} (Avail ${av.display}).`);
          }
        }
      }
      for (const aug of (state.augmentations || [])) {
        const dom = aug.type === "bioware" ? "bioware" : "cyberware";
        const col = aug.type === "bioware" ? "biowares" : "cyberwares";
        const aDef = registry.getByName(dom, col, aug.name || aug.id);
        const grade = registry.getGrade(aug.type, aug.grade);
        if (aDef) {
          const av = window.SR5Formula.evalAvailability(aDef, { rating: aug.rating || 1, gradeAvailMod: Number(grade.avail || 0) });
          if (av.value > maxAvail) {
            overCapCount++;
            if (overCapCount > rgSlots || av.value > 24) warnings.push(`${aug.name} exceeds Chargen Availability ${maxAvail} (Avail ${av.display}).`);
          }
        }
      }
      // Also enforce Restricted Gear & Availability Cap across Armor, Gear & Vehicles
      const extraDomains = [
        { list: state.armors, dom: "armor", col: "armors" },
        { list: state.gear, dom: "gear", col: "gears" },
        { list: state.vehicles, dom: "vehicles", col: "vehicles" }
      ];
      for (const ex of extraDomains) {
        for (const it of (ex.list || [])) {
          const def = registry.getById(it.id) || registry.getByName(ex.dom, ex.col, it.name || it.id);
          if (!def) continue;
          const av = window.SR5Formula.evalAvailability(def, { rating: it.rating || 1 });
          if (av.value > maxAvail) {
            overCapCount++;
            if (overCapCount > rgSlots || av.value > 24) warnings.push(`${it.name} exceeds Chargen Availability ${maxAvail} (Avail ${av.display}).`);
          }
        }
      }
      // Contact Creation Cap (SR5 p. 98): Connection + Loyalty <= 7 (unless Friends in High Places C8-12)
      const hasFriendsHighC = (state.qualities || []).some(q => /friends in high places/i.test(q.name || ""));
      for (const ct of (state.contacts || [])) {
        const cVal = Number(ct.connection || 1), lVal = Number(ct.loyalty || 1);
        if (cVal + lVal > 7 && !(hasFriendsHighC && cVal >= 8 && cVal <= 12)) {
          warnings.push(`Contact '${ct.name || "Unnamed"}' exceeds Chargen cap C+L <= 7 (currently C${cVal}+L${lVal}=${cVal + lVal}).`);
        }
      }
    }

      // Career Mode: block raising a Skill Group whose member skills were already individually raised/broken
  if (state.careerMode) {
    const brokenGroups = new Set(
      (sheet.computedSkills || [])
        .filter(sk => sk.skillGroup && (Number(sk.indivSpent || 0) > 0 || Number(sk.karmaRanks || 0) > 0 || sk.spec))
        .map(sk => String(sk.skillGroup).toLowerCase())
    );
    for (const [gName, gKRaw] of Object.entries(state.skillGroupKarma || {})) {
      if (Number(gKRaw || 0) > 0 && brokenGroups.has(String(gName).toLowerCase())) {
        errors.push(`Career Rule: Cannot raise broken Skill Group '${gName}' (individual skill ranks/specializations exist in this group).`);
      }
    }
  }

  // Aspected Magician lock: restrict spellcasting/summoning/enchanting skills to the aspected discipline
  const talLow = String(state.selectedTalent || "").toLowerCase();
  const hasAspectedQual = (state.qualities || []).some(q => /aspected magician/i.test(q.name || ""));
  if (talLow.includes("aspected") || hasAspectedQual) {
    const aspectSrc = `${state.selectedTalent || ""} ${(state.qualities || []).map(q => q.selectedTarget || q.name || "").join(" ")}`.toLowerCase();
    const isSorceryAspect = /sorcer|spellcasting|counterspelling|ritual/i.test(aspectSrc);
    const isConjuringAspect = /conjur|summoning|binding|banishing/i.test(aspectSrc);
    const isEnchantingAspect = /enchant|alchemy|artificing/i.test(aspectSrc);
    if (isSorceryAspect || isConjuringAspect || isEnchantingAspect) {
      const allowedGroup = isSorceryAspect ? new Set(["spellcasting", "counterspelling", "ritual spellcasting"])
        : (isConjuringAspect ? new Set(["summoning", "binding", "banishing"])
        : new Set(["alchemy", "artificing", "disenchanting"]));
      const allMagicSk = ["spellcasting", "counterspelling", "ritual spellcasting", "summoning", "binding", "banishing", "alchemy", "artificing", "disenchanting"];
      for (const mSk of allMagicSk) {
        if (!allowedGroup.has(mSk) && Number(sheet.skillRatings?.[mSk] || 0) > 0) {
          errors.push(`Aspected Magician lock: Skill '${mSk}' is outside your aspected discipline.`);
        }
      }
    }
  }

  // Chargen Used-grade ware with Avail > 12 hard error (SR5 p. 451)
  if (!state.careerMode) {
    const hasRG = (state.qualities || []).some(q => /restricted gear/i.test(q.name || ""));
    for (const aug of (state.augmentations || [])) {
      if (/used/i.test(String(aug?.grade || ""))) {
        const dom = aug.type === "bioware" ? "bioware" : "cyberware";
        const col = aug.type === "bioware" ? "biowares" : "cyberwares";
        const aDef = registry.getById(aug.id) || registry.getByName(dom, col, aug.name || aug.id);
        const gr = registry.getGrade(aug.type, aug.grade);
        if (aDef) {
          const av = window.SR5Formula.evalAvailability(aDef, { rating: aug.rating || 1, gradeAvailMod: Number(gr?.avail || 0) });
          if (av.value > 12 && !(hasRG && av.value <= 24)) {
            errors.push(`Used-grade '${aug.name}' has Availability ${av.display} (> 12) and is forbidden in Character Creation.`);
          }
        }
      }
    }
  }

  const hasDedSpVal = (state.qualities || []).some(q => /dedicated spellslinger/i.test(q.name || ""));
  if (hasDedSpVal) {
    const sumR = Number(sheet.skillRatings?.["summoning"] || 0);
    const binR = Number(sheet.skillRatings?.["binding"] || 0);
    if (sumR > 0 || binR > 0) {
      errors.push("Dedicated Spellslinger forfeits active use of Summoning and Binding skills (Forbidden Arcana p. 35).");
    }
  }

return {
      isLegal: errors.length === 0,
      errors,
      warnings
    };
  }

  return {
    PRIORITY_WEIGHTS,
    triangularKarmaCost,
    extractLifeModuleBonuses,
    evaluateKarmaBuild,
    calculateFreePools,
    getAvailabilityCap,
    checkItemAvailability,
    validateChargenLegality
  };
})();
