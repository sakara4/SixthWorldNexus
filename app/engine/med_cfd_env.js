/**
 * SIXTH WORLD NEXUS ENGINE - MEDICINE, CFD, NANOWARE, DRUG GRADES & EXTREME ENVIRONMENTS (NIVÅ 4B.2)
 * Pure SR5 rule helpers covering Bullets & Bandages, Stolen Souls / Lockdown (CFD),
 * Chrome Flesh (Nanohives & 4 Drug Grades), and Run & Gun (Extreme Environments).
 * Exposed globally on window.SR5MedCfdEnv. 100% Offline (file:///), zero DOM deps.
 */
window.SR5MedCfdEnv = (function() {

  const DOCWAGON_TIERS = {
    none:           { label: "No Contract",              annualCost: 0,      etaMins: null, htr: false, note: "No rapid medical extraction." },
    basic:          { label: "Basic (5,000¥/yr)",        annualCost: 5000,   etaMins: 20,   htr: false, note: "20 min ETA; standard ambulance, no HTR zones." },
    gold:           { label: "Gold (25,000¥/yr)",        annualCost: 25000,  etaMins: 10,   htr: true,  note: "10 min ETA; armed response & 2 free resuscitations." },
    platinum:       { label: "Platinum (50,000¥/yr)",    annualCost: 50000,  etaMins: 10,   htr: true,  note: "10 min ETA; full Trauma Team + armored VTOL." },
    super_platinum: { label: "Super-Platinum (100k¥/yr)",annualCost: 100000, etaMins: 5,    htr: true,  note: "5 min ETA; elite HTR med-extraction & priority ICU." }
  };

  const DRUG_GRADES = {
    street:   { label: "Street-Cooked",  costMult: 0.5, addThreshMod: 1,  resistMod: -1, note: "Cheap cut mix: +1 Addiction Threshold, -1 Crash resist." },
    standard: { label: "Standard",       costMult: 1.0, addThreshMod: 0,  resistMod: 0,  note: "Baseline SR5 street/commercial grade." },
    pharma:   { label: "Pharmaceutical", costMult: 2.0, addThreshMod: -1, resistMod: 1,  note: "Clean lab grade: -1 Addiction Threshold, +1 Crash resist." },
    medical:  { label: "Medical / Pure", costMult: 4.0, addThreshMod: -2, resistMod: 2,  note: "Hospital-pure: -2 Addiction Threshold, +2 Crash resist." }
  };

  const EXTREME_ENVIRONMENTS = {
    none:         { label: "Normal / Temperate",     fatigue: "None",            penalty: 0,  note: "Standard ambient conditions." },
    extreme_heat: { label: "Extreme Heat (>40°C)",   fatigue: "1S / hour",       penalty: -1, note: "Survival + WIL resist; Insulation/Cooling mitigates." },
    extreme_cold: { label: "Extreme Cold (<-20°C)",  fatigue: "1S / hour",       penalty: -2, note: "-1 AGI/REA after 2h without Cold Protection; frostbite risk." },
    radiation:    { label: "Radiation Zone",         fatigue: "2P-12P / hour",   penalty: -2, note: "BOD + Radiation Resist; radiation damage CANNOT be healed magically!" },
    underwater:   { label: "Underwater / Deep Dive", fatigue: "Pressure / 10m",  penalty: -2, note: "Swimming + STR; ballistic ranged weapons -2 DV/m; breath rules apply." },
    vacuum:       { label: "Vacuum / Space",         fatigue: "6P Decomp + 1S/T",penalty: -4, note: "Immediate 6P decompression, 1S/turn suffocation, -2 Zero-G without Free-Fall." }
  };

  function evaluateCfd(nv, attrs) {
    const vol = Math.max(0, Math.min(10, parseInt(nv, 10) || 0));
    const wil = Number(attrs?.WIL?.total || 1);
    const log = Number(attrs?.LOG?.total || 1);
    const resistPool = Math.max(0, wil + log);
    const threshold = vol > 0 ? Math.ceil(vol / 2) : 0;

    let stage = 0;
    let label = "Clean (No CFD Infection)";
    let mentalMod = 0;
    if (vol >= 10) {
      stage = 4; label = "Stage 4: Total Overwrite (Original Persona Lost)"; mentalMod = -4;
    } else if (vol >= 7) {
      stage = 3; label = "Stage 3: Severe Headcase (Frequent Fugues)"; mentalMod = -2;
    } else if (vol >= 4) {
      stage = 2; label = "Stage 2: Active Headcase (Override Risk)"; mentalMod = -1;
    } else if (vol >= 1) {
      stage = 1; label = "Stage 1: Early Fragmentation (Micro-Blackouts)"; mentalMod = 0;
    }

    return { nv: vol, stage, label, resistPool, threshold, mentalMod };
  }

  function evaluateNanowareDecay(nanoRating, hiveRating, weeksElapsed, isSoft = false) {
    const r = Math.max(0, Number(nanoRating || 0));
    const h = Math.max(0, Number(hiveRating || 0));
    const w = Math.max(0, Number(weeksElapsed || 0));
    if (r === 0 || h >= r) {
      return { effectiveRating: r, lost: 0, protectedByHive: h >= r && r > 0 };
    }
    const decayTicks = isSoft ? Math.floor(w / 4) : Math.floor(w);
    const lost = Math.min(r, decayTicks);
    return { effectiveRating: Math.max(0, r - lost), lost, protectedByHive: false };
  }

  function evaluateDrugInteraction(activeDrugsCount, gradeKey = "standard") {
    const cnt = Math.max(0, parseInt(activeDrugsCount, 10) || 0);
    const grade = DRUG_GRADES[gradeKey] || DRUG_GRADES.standard;
    if (cnt >= 3) {
      return { severity: "critical", label: `OVERDOSE RISK (${cnt} Active Drugs): Roll BOD+WIL vs Total Power; Physical Overflow risk!`, grade };
    }
    if (cnt === 2) {
      return { severity: "warn", label: "Drug Interaction (2 Active): +2 Addiction Threshold & +2S Crash damage!", grade };
    }
    return { severity: "ok", label: cnt === 1 ? "Single Active Dose (No Interaction)" : "No Active Drugs", grade };
  }

  function evaluateMedicalCare(opts) {
    const o = opts || {};
    const diagHits = Math.max(0, Number(o.diagHits || 0));
    const diagBonus = Math.min(3, diagHits);
    const underFirePen = o.careUnderFire ? -3 : 0;
    const tier = DOCWAGON_TIERS[o.docWagon] || DOCWAGON_TIERS.none;
    return {
      diagBonus,
      underFirePen,
      netCareMod: diagBonus + underFirePen,
      docWagon: tier
    };
  }

  return {
    DOCWAGON_TIERS,
    DRUG_GRADES,
    EXTREME_ENVIRONMENTS,
    evaluateCfd,
    evaluateNanowareDecay,
    evaluateDrugInteraction,
    evaluateMedicalCare
  };
})();