/**
 * SIXTH WORLD NEXUS ENGINE - RULE CONSTANTS & PATTERNS (window.SR5Constants)
 * Centralized, read-only SR5 pricing tables, skill groupings, and quality/archetype
 * regex matchers extracted from engine/character_calculator.js.
 * Loaded before engine/character_calculator.js via classic <script> tag.
 */
window.SR5Constants = (function() {
  const CORE_ATTRS = ["BOD", "AGI", "REA", "STR", "WIL", "LOG", "INT", "CHA"];
  const MEAT_PHYSICAL_ATTRS = ["BOD", "AGI", "REA", "STR"];

  const AMMO_PRICES_PER_10 = {
    "Regular Ammo": 20,
    "Gel Rounds": 25,
    "Tracker Rounds": 150,
    "Flechette Rounds": 65,
    "Hollow Points": 70,
    "Explosive Rounds": 80,
    "Stick-n-Shock": 80,
    "APDS": 120,
    "EX-Explosive": 120,
    "Capsule Rounds": 5
  };

  const REAGENT_PRICE_PER_DRAM = 20;
  const FAKE_LICENSE_PRICE_PER_RATING = 200;
  const KARMA_TO_NUYEN_RATE = 2000;

  const CYBERLIMB_COSTS = {
    CUSTOM_ATTR_PER_POINT: 5000,
    ENHANCED_ATTR_PER_POINT: 6500,
    ENHANCED_ARMOR_PER_POINT: 3000
  };

  const PROTOTYPE_TRANSHUMAN_FREE_BIO_MILLI = 1000;
  const BIOCOMPATIBILITY_ESS_MULT = 0.9;

  const CYBERLIMB_FULL_BODY_SKILLS = [
    "Sneaking",
    "Gymnastics",
    "Running",
    "Swimming",
    "Climbing",
    "Escape Artist",
    "Free-Fall",
    "Palming",
    "Disguise",
    "Unarmed Combat"
  ];

  const PATTERNS = {
    AWAKENED_QUALITIES: /^(magician|mystic adept|adept|aspected magician|aware|explorer|apprentice|enchanter)$/,
    TECHNOMANCER_QUALITY: /^technomancer$/,
    AI_NAME: /a\.i\./i,
    SHAPESHIFTER: /shapeshifter/i,
    REDLINER: /redliner/i,
    LUCKY: /^lucky$/i,
    BIOCOMPATIBILITY: /biocompatibility/i,
    BIOWARE_TARGET: /bio/i,
    PROTOTYPE_TRANSHUMAN: /prototype transhuman/i,
    TRUST_FUND: /trust fund/i,
    LIFESTYLE_LOW: /low/i,
    LIFESTYLE_MEDIUM: /medium/i,
    LIFESTYLE_HIGH: /high/i,
    CONTROL_RIG: /control rig/i,
    ADEPT_TALENT: /adept/i,
    MYSTIC_ADEPT_TALENT: /mystic/i
  };

  function hasQuality(state, pattern) {
    return (state.qualities || []).some(q => pattern.test(q.name || ""));
  }

  function findQuality(state, pattern) {
    return (state.qualities || []).find(q => pattern.test(q.name || ""));
  }

  function isCyberlimbFullBodySkill(skillName) {
    return CYBERLIMB_FULL_BODY_SKILLS.includes(skillName);
  }

  function isGeneware(item) {
    if (!item || typeof item !== "object") return false;
    if ("isgeneware" in item && item.isgeneware !== false) return true;
    return /geneware|genetic|transgenics/i.test(item.category || "");
  }

  return {
    CORE_ATTRS,
    MEAT_PHYSICAL_ATTRS,
    AMMO_PRICES_PER_10,
    REAGENT_PRICE_PER_DRAM,
    FAKE_LICENSE_PRICE_PER_RATING,
    KARMA_TO_NUYEN_RATE,
    CYBERLIMB_COSTS,
    PROTOTYPE_TRANSHUMAN_FREE_BIO_MILLI,
    BIOCOMPATIBILITY_ESS_MULT,
    CYBERLIMB_FULL_BODY_SKILLS,
    PATTERNS,
    hasQuality,
    findQuality,
    isCyberlimbFullBodySkill,
    isGeneware
  };
})();
