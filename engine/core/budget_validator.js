/**
 * Sixth World Nexus – Capacity, Mount & Chargen/Career Budget Validator (Avsnitt 11.5)
 * Läser färdiga AnchorResult-kuvert och karaktärsdata utan att blanda resurs-
 * och skapanderegler in i anchor_resolver.js.
 */

const PRIORITY_LEVELS = new Set(["A", "B", "C", "D", "E"]);
const SUM_TO_TEN_WEIGHTS = Object.freeze({ A: 4, B: 3, C: 2, D: 1, E: 0 });
const CREATION_CATEGORIES = ["metatype", "attributes", "magicOrResonance", "skills", "resources"];

/**
 * Normaliserar ett föremålsnamn/id till en snake_case-nyckel:
 * "Foregrip (Ares)" -> "foregrip_ares", "Mil-Spec Helmet" -> "mil_spec_helmet".
 */
function normalizeItemKey(raw) {
  return String(raw ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

/**
 * Hela ord i en normaliserad nyckel: "mil_spec" finns i "mil_spec_helmet",
 * men "spec" matchar inte "specialist" och "sling" inte "slingshot".
 */
function hasKeyToken(key, token) {
  return `_${key}_`.includes(`_${token}_`);
}

/**
 * Föremålets nyckel: stabilt type-fält före fritext (name), sist id.
 * Finns en känd kanonisk nyckel som helt ord i namnet används den,
 * så att "Foregrip (Ares)" och "Foregrip" räknas som samma tillbehör.
 */
function itemKey(item, knownKeys = []) {
  const key = normalizeItemKey(item?.type ?? item?.name ?? item?.id);
  return knownKeys.find((k) => hasKeyToken(key, k)) ?? key;
}

/**
 * SR5 Core s. 64: Spelnivåer (Standard, Street-Level, Prime Runner).
 */
export const GAMEPLAY_LEVELS = Object.freeze({
  standard: Object.freeze({
    startingKarma: 25,
    maxAvailability: 12,
    maxDeviceRating: 6,
    maxKarmaToNuyen: 10,
    contactMultiplier: 3
  }),
  street: Object.freeze({
    startingKarma: 13,
    maxAvailability: 10,
    maxDeviceRating: 4,
    maxKarmaToNuyen: 5,
    contactMultiplier: 3
  }),
  prime: Object.freeze({
    startingKarma: 35,
    maxAvailability: 15,
    maxDeviceRating: 6,
    maxKarmaToNuyen: 25,
    contactMultiplier: 6
  })
});

/**
 * SR5 Core s. 65 (samt s. 64 för Street/Prime-resurser): Komplett Priority-tabell A–E.
 */
export const PRIORITY_TABLE = Object.freeze({
  metatype: Object.freeze({
    A: Object.freeze({ human: 9, elf: 8, dwarf: 7, ork: 7, troll: 5 }),
    B: Object.freeze({ human: 7, elf: 6, dwarf: 4, ork: 4, troll: 0 }),
    C: Object.freeze({ human: 5, elf: 3, dwarf: 1, ork: 0 }),
    D: Object.freeze({ human: 3, elf: 0 }),
    E: Object.freeze({ human: 1 })
  }),
  attributes: Object.freeze({ A: 24, B: 20, C: 16, D: 14, E: 12 }),
  magicOrResonance: Object.freeze({
    A: Object.freeze({
      magician: Object.freeze({ magic: 6, freeSkills: Object.freeze({ count: 2, rating: 5, kind: "magical" }), spells: 10 }),
      mystic_adept: Object.freeze({ magic: 6, freeSkills: Object.freeze({ count: 2, rating: 5, kind: "magical" }), spells: 10 }),
      technomancer: Object.freeze({ resonance: 6, freeSkills: Object.freeze({ count: 3, rating: 5, kind: "resonance_electronics_cracking" }), complexForms: 7 })
    }),
    B: Object.freeze({
      magician: Object.freeze({ magic: 4, freeSkills: Object.freeze({ count: 2, rating: 4, kind: "magical" }), spells: 7 }),
      mystic_adept: Object.freeze({ magic: 4, freeSkills: Object.freeze({ count: 2, rating: 4, kind: "magical" }), spells: 7 }),
      technomancer: Object.freeze({ resonance: 4, freeSkills: Object.freeze({ count: 3, rating: 4, kind: "resonance_electronics_cracking" }), complexForms: 4 }),
      adept: Object.freeze({ magic: 6, freeSkills: Object.freeze({ count: 1, rating: 4, kind: "active" }) }),
      aspected_magician: Object.freeze({ magic: 5, freeSkills: Object.freeze({ count: 1, rating: 4, kind: "magical_group" }) })
    }),
    C: Object.freeze({
      magician: Object.freeze({ magic: 3, spells: 5 }),
      mystic_adept: Object.freeze({ magic: 3, spells: 5 }),
      technomancer: Object.freeze({ resonance: 3, freeSkills: Object.freeze({ count: 3, rating: 2, kind: "resonance_electronics_cracking" }), complexForms: 3 }),
      adept: Object.freeze({ magic: 4, freeSkills: Object.freeze({ count: 1, rating: 2, kind: "active" }) }),
      aspected_magician: Object.freeze({ magic: 3, freeSkills: Object.freeze({ count: 1, rating: 2, kind: "magical_group" }) })
    }),
    D: Object.freeze({
      adept: Object.freeze({ magic: 2 }),
      aspected_magician: Object.freeze({ magic: 2 })
    }),
    E: Object.freeze({
      mundane: Object.freeze({})
    })
  }),
  skills: Object.freeze({
    A: Object.freeze({ skillPoints: 46, skillGroupPoints: 10 }),
    B: Object.freeze({ skillPoints: 36, skillGroupPoints: 5 }),
    C: Object.freeze({ skillPoints: 28, skillGroupPoints: 2 }),
    D: Object.freeze({ skillPoints: 22, skillGroupPoints: 0 }),
    E: Object.freeze({ skillPoints: 18, skillGroupPoints: 0 })
  }),
  resources: Object.freeze({
    standard: Object.freeze({ A: 450000, B: 275000, C: 140000, D: 50000, E: 6000 }),
    street: Object.freeze({ A: 75000, B: 50000, C: 25000, D: 15000, E: 6000 }),
    prime: Object.freeze({ A: 500000, B: 325000, C: 210000, D: 150000, E: 100000 })
  })
});

/**
 * Slår upp exakt SR5 Priority-budget för given prioriteringsrad, metatyp, magi/resonans-typ
 * och spelnivå (standard/street/prime). Fail-closed vid saknade fakta eller ogiltiga kombinationer.
 */
export function resolvePriorityAllocations(priorities, metatype, magicType, gameplayLevel = "standard") {
  const issues = [];
  const levelKey = String(gameplayLevel ?? "standard").trim().toLowerCase();
  const gameplayCaps = GAMEPLAY_LEVELS[levelKey];
  if (!gameplayCaps) {
    addIssue(issues, {
      code: "UNKNOWN_GAMEPLAY_LEVEL",
      path: "character.creation.gameplayLevel",
      message: `Okänd spelnivå "${String(gameplayLevel)}" (måste vara standard, street eller prime).`
    });
    return { valid: false, allocations: null, issues };
  }

  if (!priorities || typeof priorities !== "object") {
    addIssue(issues, {
      code: "MISSING_PRIORITIES",
      path: "character.creation.priorities",
      message: "Prioritetsobjekt saknas."
    });
    return { valid: false, allocations: null, issues };
  }

  for (const cat of CREATION_CATEGORIES) {
    const lvl = priorities[cat];
    if (!PRIORITY_LEVELS.has(lvl)) {
      addIssue(issues, {
        code: "INVALID_PRIORITY_LEVEL",
        path: `character.creation.priorities.${cat}`,
        message: `Ogiltig prioritetsnivå "${String(lvl)}" för kategori "${cat}".`
      });
    }
  }
  if (issues.length > 0) {
    return { valid: false, allocations: null, issues };
  }

  let hasMissingFact = false;
  const metaRaw = typeof metatype === "string" ? metatype.trim() : "";
  const metaRow = PRIORITY_TABLE.metatype[priorities.metatype];
  let specialAttributePoints = null;
  if (!metaRaw) {
    hasMissingFact = true;
    addIssue(issues, {
      code: "MISSING_CREATION_FACT",
      path: "character.metatype",
      message: "Metatyp saknas – kan inte beräkna prioritetsbudget utan explicit metatyp.",
      details: { factKey: "character.metatype" }
    });
  } else {
    const metaKey = metaRaw.toLowerCase();
    const isAiMeta = metaKey === "ai" || metaKey === "a.i." || metaKey === "metasapient_ai";
    specialAttributePoints = isAiMeta
      ? 0
      : (Object.prototype.hasOwnProperty.call(metaRow, metaKey)
        ? metaRow[metaKey]
        : null);

    if (!isAiMeta && specialAttributePoints === null) {
      addIssue(issues, {
        code: "PRIORITY_METATYPE_DISALLOWED",
        path: "character.creation.priorities.metatype",
        message: `Metatypen "${String(metatype)}" är inte tillåten på Priority ${priorities.metatype}.`,
        details: { metatype: metaKey, priority: priorities.metatype, allowed: Object.keys(metaRow) }
      });
    }
  }

  const magRaw = typeof magicType === "string" ? magicType.trim() : "";
  const magRow = PRIORITY_TABLE.magicOrResonance[priorities.magicOrResonance];
  let magicOrResonanceSpec = null;
  if (!magRaw) {
    hasMissingFact = true;
    addIssue(issues, {
      code: "MISSING_CREATION_FACT",
      path: "character.magicType",
      message: "Magi-/Resonanstyp saknas – kan inte beräkna prioritetsbudget utan explicit magicType.",
      details: { factKey: "character.magicType" }
    });
  } else {
    const magKey = magRaw.toLowerCase();
    magicOrResonanceSpec = Object.prototype.hasOwnProperty.call(magRow, magKey)
      ? magRow[magKey]
      : null;

    if (magicOrResonanceSpec === null) {
      addIssue(issues, {
        code: "PRIORITY_MAGIC_TYPE_DISALLOWED",
        path: "character.creation.priorities.magicOrResonance",
        message: `Magi-/Resonanstypen "${String(magicType)}" är inte tillåten på Priority ${priorities.magicOrResonance}.`,
        details: { magicType: magKey, priority: priorities.magicOrResonance, allowed: Object.keys(magRow) }
      });
    }
  }

  // Fail-closed: returnera aldrig ett gissat budgetobjekt när ett obligatoriskt faktum saknas.
  if (hasMissingFact) {
    return { valid: false, allocations: null, issues };
  }

  const skillRow = PRIORITY_TABLE.skills[priorities.skills];
  const allocations = {
    gameplayLevel: levelKey,
    gameplayCaps,
    specialAttributePoints,
    attributePoints: PRIORITY_TABLE.attributes[priorities.attributes],
    skillPoints: skillRow.skillPoints,
    skillGroupPoints: skillRow.skillGroupPoints,
    resourcesNuyen: PRIORITY_TABLE.resources[levelKey][priorities.resources],
    startingKarma: gameplayCaps.startingKarma,
    magicOrResonanceSpec
  };

  return {
    valid: issues.length === 0,
    allocations,
    issues
  };
}

export const SUM_TO_TEN_POINTS = Object.freeze({ A: 4, B: 3, C: 2, D: 1, E: 0 });
export const POINT_BUY_KARMA_BUDGET = Object.freeze({
  standard: 800,
  street: 400,
  prime: 1200
});

/**
 * Run Faster s. 62: Sum-to-Ten (A=4, B=3, C=2, D=1, E=0; totalsumma måste vara exakt 10).
 */
export function resolveSumToTenAllocations(priorities, metatype, magicType, gameplayLevel = "standard") {
  const base = resolvePriorityAllocations(priorities, metatype, magicType, gameplayLevel);
  const issues = [...base.issues];
  let totalPoints = 0;
  if (priorities && typeof priorities === "object") {
    for (const cat of CREATION_CATEGORIES) {
      totalPoints += SUM_TO_TEN_POINTS[priorities[cat]] ?? 0;
    }
    if (totalPoints !== 10) {
      addIssue(issues, {
        code: "SUM_TO_TEN_INVALID_TOTAL",
        path: "character.creation.priorities",
        message: `Sum-to-Ten kräver totalsumma 10 poäng (aktuell summa: ${totalPoints}).`,
        details: { totalPoints, required: 10 }
      });
    }
  }
  return {
    valid: issues.length === 0,
    totalPoints,
    allocations: base.allocations,
    issues
  };
}

/**
 * Run Faster s. 64: Point Buy Karma-budget (800 Standard, 400 Street, 1 200 Prime).
 */
export function resolvePointBuyBudget(gameplayLevel = "standard") {
  const levelKey = String(gameplayLevel ?? "standard").trim().toLowerCase();
  const startingKarma = POINT_BUY_KARMA_BUDGET[levelKey];
  if (!startingKarma) {
    return {
      valid: false,
      budget: null,
      issues: [{ code: "UNKNOWN_GAMEPLAY_LEVEL", message: `Okänd spelnivå "${String(gameplayLevel)}".` }]
    };
  }
  return {
    valid: true,
    budget: Object.freeze({
      gameplayLevel: levelKey,
      startingKarma,
      maxKarmaToNuyen: 200,
      nuyenPerKarma: 2000,
      maxResourcesNuyen: 400000
    }),
    issues: []
  };
}

/**
 * Beräknar exakt Karmakostnad enligt SR5 Core s. 107 (Character Improvement & Advancement Tables).
 */
export function calculateKarmaCost(kind, currentRating = 0, targetRating = 1) {
  const k = String(kind ?? "").trim().toLowerCase();
  if (k === "attribute") {
    return calculateAttributeKarmaCost(currentRating, targetRating, 5);
  }
  if (k === "active_skill") {
    return calculateAttributeKarmaCost(currentRating, targetRating, 2);
  }
  if (k === "skill_group") {
    return calculateAttributeKarmaCost(currentRating, targetRating, 5);
  }
  if (k === "knowledge_skill" || k === "language_skill") {
    return calculateAttributeKarmaCost(currentRating, targetRating, 1);
  }
  if (k === "specialization") {
    return 7;
  }
  if (k === "spell" || k === "ritual" || k === "preparation") {
    return 5;
  }
  if (k === "complex_form") {
    return 4;
  }
  if (k === "initiation" || k === "submersion") {
    if (!Number.isSafeInteger(targetRating) || targetRating < 1) {
      throw new RangeError(`targetRating (grad) måste vara ett heltal >= 1 (fick ${String(targetRating)}).`);
    }
    return 10 + targetRating * 3;
  }
  if (k === "positive_quality_career" || k === "remove_negative_quality") {
    if (!Number.isSafeInteger(targetRating) || targetRating < 1) {
      throw new RangeError(`Listad Karmakostnad måste vara ett heltal >= 1 (fick ${String(targetRating)}).`);
    }
    return targetRating * 2;
  }
  throw new RangeError(`Okänd förbättringstyp för Karmakostnad: "${String(kind)}".`);
}

function addIssue(issues, { code, severity = "error", entityId = null, path = null, message, details = null }) {
  issues.push({ code, severity, entityId, path, message, details });
}

function unwrapAnchor(anchorOrValue) {
  if (
    anchorOrValue &&
    typeof anchorOrValue === "object" &&
    Object.prototype.hasOwnProperty.call(anchorOrValue, "status")
  ) {
    return anchorOrValue;
  }
  if (typeof anchorOrValue === "number") {
    return { status: "ok", value: anchorOrValue, blockers: [] };
  }
  return null;
}

/**
 * Beräknar exakt Karmakostnad för att höja ett attribut strikt utifrån
 * NATURLIGT värde (aldrig förstärkt värde).
 * Standardmultiplikator i SR5 för attribut är 5 (Ny nivå × 5 per steg).
 */
export function calculateAttributeKarmaCost(naturalRating, targetRating, multiplier = 5) {
  if (!Number.isSafeInteger(naturalRating) || naturalRating < 0) {
    throw new RangeError(`naturalRating måste vara ett icke-negativt heltal (fick ${String(naturalRating)}).`);
  }
  if (!Number.isSafeInteger(targetRating) || targetRating < naturalRating) {
    throw new RangeError(
      `targetRating (${String(targetRating)}) måste vara ett heltal >= naturalRating (${naturalRating}).`
    );
  }
  if (!Number.isSafeInteger(multiplier) || multiplier <= 0) {
    throw new RangeError(`multiplier måste vara ett positivt heltal (fick ${String(multiplier)}).`);
  }

  let total = 0;
  for (let nextLevel = naturalRating + 1; nextLevel <= targetRating; nextLevel += 1) {
    total += nextLevel * multiplier;
  }
  return total;
}

/**
 * Validerar en begärd Karma-höjning av ett attribut mot naturalMax
 * och ignorerar alltid förstärkta (augmented) bonusar.
 */
export function validateAttributeAdvancement(attributeRecord, targetNaturalRating, availableKarma, multiplier = 5) {
  const issues = [];
  const natural = attributeRecord?.natural;
  const naturalMax = attributeRecord?.naturalMax;

  if (!Number.isSafeInteger(natural) || natural < 0 || !Number.isSafeInteger(naturalMax) || naturalMax < 0) {
    addIssue(issues, {
      code: "MISSING_NATURAL_ATTRIBUTE_DATA",
      message: "Attributet saknar giltigt icke-negativt heltal för natural eller naturalMax."
    });
    return { valid: false, karmaCost: null, issues };
  }

  if (!Number.isSafeInteger(targetNaturalRating) || targetNaturalRating <= natural) {
    addIssue(issues, {
      code: "INVALID_TARGET_RATING",
      message: `Målvärdet (${String(targetNaturalRating)}) måste vara högre än naturligt värde (${natural}).`
    });
    return { valid: false, karmaCost: null, issues };
  }

  if (targetNaturalRating > naturalMax) {
    addIssue(issues, {
      code: "EXCEEDS_NATURAL_MAX",
      message: `Målvärdet (${targetNaturalRating}) överskrider metatypens naturliga maxgräns (${naturalMax}).`,
      details: { natural, targetNaturalRating, naturalMax }
    });
  }

  const karmaCost = calculateAttributeKarmaCost(natural, targetNaturalRating, multiplier);
  if (typeof availableKarma === "number" && karmaCost > availableKarma) {
    addIssue(issues, {
      code: "INSUFFICIENT_KARMA",
      message: `Kräver ${karmaCost} Karma (baserat på naturligt värde ${natural} -> ${targetNaturalRating}), men endast ${availableKarma} finns tillgängligt.`,
      details: { karmaCost, availableKarma }
    });
  }

  return {
    valid: issues.every((i) => i.severity !== "error"),
    karmaCost,
    issues
  };
}

/**
 * Validerar kapacitet på cyberlimbs, rustningar och utbyggbara implantat.
 */
export function validateCapacities(character) {
  const issues = [];
  const collections = [
    ["cyberlimbs", character?.cyberlimbs],
    ["armor", character?.armor],
    ["armorItems", character?.armorItems],
    ["augmentations", character?.augmentations]
  ];

  for (const [colName, list] of collections) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (!item || typeof item.capacity !== "number") continue;
      const rawMods = item.installedMods ?? item.enhancements;
      const mods = Array.isArray(rawMods) ? rawMods : [];
      const used = mods.reduce((sum, m) => sum + (typeof m?.capacityCost === "number" ? m.capacityCost : 0), 0);

      if (used > item.capacity) {
        addIssue(issues, {
          code: "CAPACITY_EXCEEDED",
          entityId: item.id ?? null,
          path: `character.${colName}`,
          message: `"${item.name ?? item.id}" använder ${used} kapacitet men har max ${item.capacity}.`,
          details: { used, capacity: item.capacity }
        });
      }
    }
  }

  return issues;
}

/**
 * Validerar vapenfästen (Top, Under, Barrel m.fl.) mot tillåtna platser per vapen.
 */
export function validateWeaponMounts(character) {
  const issues = [];
  const weapons = Array.isArray(character?.weapons) ? character.weapons : [];

  for (const weapon of weapons) {
    if (!weapon || !Array.isArray(weapon.accessories)) continue;

    let slotLimits = null;
    if (Array.isArray(weapon.availableMounts)) {
      slotLimits = Object.create(null);
      for (const mountName of weapon.availableMounts) {
        slotLimits[mountName] = (slotLimits[mountName] ?? 0) + 1;
      }
    } else if (weapon.availableMounts && typeof weapon.availableMounts === "object") {
      slotLimits = Object.assign(Object.create(null), weapon.availableMounts);
    }

    const usedPerMount = Object.create(null);
    const seenAccessoryKeys = new Set();
    const rcKeysPresent = new Set();
    const RC_INCOMPATIBLE_PAIRS = [
      ["bipod", "foregrip"],
      ["bipod", "gyro_mount"],
      ["bipod", "sling"],
      ["bipod", "tripod"],
      ["bipod", "underbarrel_weight"],
      ["folding_stock", "hip_pad_bracing_system"],
      ["folding_stock", "shock_pad"],
      ["folding_stock", "sling"],
      ["foregrip", "gyro_mount"],
      ["foregrip", "sling"],
      ["foregrip", "tripod"],
      ["foregrip", "underbarrel_weight"],
      ["gyro_mount", "tripod"],
      ["gyro_mount", "sling"],
      ["gyro_mount", "underbarrel_weight"],
      ["hip_pad_bracing_system", "shock_pad"],
      ["hip_pad_bracing_system", "sling"],
      ["shock_pad", "sling"],
      ["sling", "tripod"],
      ["sling", "underbarrel_weight"],
      ["tripod", "underbarrel_weight"]
    ];
    const knownAccessoryKeys = [...new Set(RC_INCOMPATIBLE_PAIRS.flat())];
    for (const acc of weapon.accessories) {
      const accNorm = itemKey(acc, knownAccessoryKeys);
      if (accNorm) {
        if (seenAccessoryKeys.has(accNorm)) {
          addIssue(issues, {
            code: "WEAPON_DUPLICATE_ACCESSORY",
            entityId: weapon.id ?? null,
            path: `character.weapons.${weapon.id ?? "unknown"}.accessories`,
            message: `Tillbehöret/modifikationen "${acc.name ?? acc.id}" är installerad flera gånger på "${weapon.name ?? weapon.id}" och ger inte dubbel effekt (Run & Gun s. 57/59).`,
            details: { accessoryKey: accNorm }
          });
        }
        seenAccessoryKeys.add(accNorm);
        rcKeysPresent.add(accNorm);
      }

      const mount = acc?.mount;
      if (!mount || mount === "internal" || mount === "none") continue;

      if (slotLimits && !Object.prototype.hasOwnProperty.call(slotLimits, mount)) {
        addIssue(issues, {
          code: "UNSUPPORTED_WEAPON_MOUNT",
          entityId: weapon.id ?? null,
          path: `character.weapons.${weapon.id ?? "unknown"}.accessories`,
          message: `Vapnet "${weapon.name ?? weapon.id}" saknar fäste för "${mount}" (tillbehör: "${acc.name ?? acc.id}").`,
          details: { mount, accessoryId: acc.id ?? null }
        });
        continue;
      }

      usedPerMount[mount] = (usedPerMount[mount] ?? 0) + 1;
      const maxSlots = slotLimits ? slotLimits[mount] : 1;
      if (usedPerMount[mount] > maxSlots) {
        addIssue(issues, {
          code: "WEAPON_MOUNT_CONFLICT",
          entityId: weapon.id ?? null,
          path: `character.weapons.${weapon.id ?? "unknown"}.accessories`,
          message: `Fästet "${mount}" på "${weapon.name ?? weapon.id}" är överbelagt (${usedPerMount[mount]} / ${maxSlots}).`,
          details: { mount, used: usedPerMount[mount], maxSlots }
        });
      }
    }

    for (const [aKey, bKey] of RC_INCOMPATIBLE_PAIRS) {
      if (rcKeysPresent.has(aKey) && rcKeysPresent.has(bKey)) {
        addIssue(issues, {
          code: "INCOMPATIBLE_RECOIL_COMP_ACCESSORIES",
          entityId: weapon.id ?? null,
          path: `character.weapons.${weapon.id ?? "unknown"}.accessories`,
          message: `Rekylkompensationen "${aKey}" stackar inte med "${bKey}" på "${weapon.name ?? weapon.id}" (Run & Gun s. 59).`,
          details: { conflict: [aKey, bKey] }
        });
      }
    }
  }

  return issues;
}

/**
 * Validerar fordons-/drönar-Mod Points (Rigger 5.0) och programplatser på Matrix-enheter.
 */
export function validateModPointsAndPrograms(character) {
  const issues = [];

  for (const vehicle of Array.isArray(character?.vehicles) ? character.vehicles : []) {
    if (!vehicle || !Array.isArray(vehicle.modifications)) continue;
    const categoryCap =
      typeof vehicle.maxModPointsPerCategory === "number"
        ? vehicle.maxModPointsPerCategory
        : typeof vehicle.body === "number"
          ? vehicle.body
          : null;

    if (categoryCap === null) continue;

    const usedByCategory = Object.create(null);
    for (const mod of vehicle.modifications) {
      const cat = mod?.category ?? "general";
      const pts = typeof mod?.modPoints === "number" ? mod.modPoints : 0;
      usedByCategory[cat] = (usedByCategory[cat] ?? 0) + pts;
    }

    for (const [category, used] of Object.entries(usedByCategory)) {
      if (used > categoryCap) {
        addIssue(issues, {
          code: "VEHICLE_MOD_POINTS_EXCEEDED",
          entityId: vehicle.id ?? null,
          path: `character.vehicles.${vehicle.id ?? "unknown"}.modifications`,
          message: `Fordonet "${vehicle.name ?? vehicle.id}" överskrider Mod Points i kategori "${category}" (${used} / ${categoryCap}).`,
          details: { category, used, max: categoryCap }
        });
      }
    }
  }

  for (const device of Array.isArray(character?.matrixDevices) ? character.matrixDevices : []) {
    if (!device || typeof device.programSlots !== "number") continue;
    const activeCount = Array.isArray(device.activePrograms) ? device.activePrograms.length : 0;
    if (activeCount > device.programSlots) {
      addIssue(issues, {
        code: "PROGRAM_SLOTS_EXCEEDED",
        entityId: device.id ?? null,
        path: `character.matrixDevices.${device.id ?? "unknown"}.activePrograms`,
        message: `Enheten "${device.name ?? device.id}" kör ${activeCount} aktiva program men har bara ${device.programSlots} programplatser.`,
        details: { activeCount, programSlots: device.programSlots }
      });
    }
  }

  return issues;
}

/**
 * Validerar livscykelläge (chargen vs. career), Availability-tak, Essence-gräns
 * och karaktärsskapandemetod (Priority / Sum-to-Ten / Karma / Life Modules).
 */
export function validateLifecycle(character, computedSheet = null, options = {}) {
  const issues = [];
  const mode = options.lifecycleMode ?? character?.lifecycleMode ?? "career";
  if (mode !== "chargen" && mode !== "career") {
    throw new RangeError(`Ogiltigt livscykelläge: "${String(mode)}" (måste vara "chargen" eller "career").`);
  }

  // Kontrollera Essence-gräns från beräknat ark om tillgängligt (AI har Essence 0 enligt DT)
  const metaNormEss = String(character?.metatype ?? "").trim().toLowerCase();
  const isAiEss = character?.isAi === true || metaNormEss === "ai" || metaNormEss === "a.i." || metaNormEss === "metasapient_ai";
  const essEnv = unwrapAnchor(computedSheet?.anchors?.["ANC.ESS.REMAINING"]);
  if (essEnv && !isAiEss) {
    if (essEnv.status !== "ok") {
      addIssue(issues, {
        code: "UNRESOLVED_BUDGET_DEPENDENCY",
        severity: "warning",
        path: "anchors.ANC.ESS.REMAINING",
        message: `Kan inte definitivt validera Essence-gräns eftersom ANC.ESS.REMAINING har status "${essEnv.status}".`,
        details: { status: essEnv.status, blockers: essEnv.blockers ?? [] }
      });
    } else if (essEnv.value <= 0) {
      addIssue(issues, {
        code: "ESSENCE_DEPLETED",
        path: "anchors.ANC.ESS.REMAINING",
        message: "Återstående Essence är 0 eller lägre — karaktären är inte spelbar enligt standardregler.",
        details: { remainingScaled: essEnv.value }
      });
    }
  }

  if (mode !== "chargen") {
    return issues;
  }

  // 1. Chargen Availability-tak (standard 12, Street 10, Prime 15, med stöd för t.ex. Restricted Gear)
  const rawGameplayLevel = options.gameplayLevel ?? character?.creation?.gameplayLevel;
  const gameplayLevelKey = String(rawGameplayLevel ?? "standard").trim().toLowerCase();
  if (rawGameplayLevel !== undefined && rawGameplayLevel !== null && !GAMEPLAY_LEVELS[gameplayLevelKey]) {
    addIssue(issues, {
      code: "UNKNOWN_GAMEPLAY_LEVEL",
      path: "character.creation.gameplayLevel",
      message: `Okänd spelnivå "${String(rawGameplayLevel)}" (måste vara standard, street eller prime).`
    });
  }
  const gameplayDefaults = GAMEPLAY_LEVELS[gameplayLevelKey] ?? GAMEPLAY_LEVELS.standard;
  const maxAvailability =
    options.chargenMaxAvailability ?? character?.creation?.maxAvailability ?? gameplayDefaults.maxAvailability;
  const rawRestrictedIds = character?.creation?.restrictedGearItemIds;
  const exemptedIds = new Set(Array.isArray(rawRestrictedIds) ? rawRestrictedIds : []);

  const itemCollections = [
    "augmentations",
    "cyberlimbs",
    "weapons",
    "armor",
    "armorItems",
    "gear",
    "vehicles",
    "matrixDevices",
    "foci"
  ];

  for (const colName of itemCollections) {
    const list = character?.[colName];
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (!item || typeof item.availability !== "number") continue;
      if (exemptedIds.has(item.id) || item.ignoreChargenAvailability === true) continue;

      if (item.availability > maxAvailability) {
        addIssue(issues, {
          code: "CHARGEN_AVAILABILITY_EXCEEDED",
          entityId: item.id ?? null,
          path: `character.${colName}`,
          message: `"${item.name ?? item.id}" har Availability ${item.availability}, vilket överstiger chargen-taket ${maxAvailability}.`,
          details: { availability: item.availability, maxAvailability }
        });
      }
    }
  }

  // 2. Validering av skapandemetod (Priority / Sum-to-Ten / Karma / Life Modules)
  const creation = character?.creation;
  if (creation && typeof creation === "object") {
    if (creation.method === "priority" && creation.priorities) {
      const assigned = CREATION_CATEGORIES.map((c) => creation.priorities[c]);
      const seen = new Set();
      for (let i = 0; i < CREATION_CATEGORIES.length; i += 1) {
        const cat = CREATION_CATEGORIES[i];
        const lvl = assigned[i];
        if (!PRIORITY_LEVELS.has(lvl)) {
          addIssue(issues, {
            code: "INVALID_PRIORITY_LEVEL",
            path: `character.creation.priorities.${cat}`,
            message: `Ogiltig prioritetsnivå "${String(lvl)}" för kategori "${cat}".`
          });
        } else if (seen.has(lvl)) {
          addIssue(issues, {
            code: "DUPLICATE_PRIORITY",
            path: `character.creation.priorities.${cat}`,
            message: `Prioritetsnivå "${lvl}" är använd mer än en gång i Priority-systemet.`
          });
        }
        seen.add(lvl);
      }
    } else if (creation.method === "sum_to_ten" && creation.priorities) {
      const targetSum = creation.targetSum ?? 10;
      let sum = 0;
      let validLevels = true;
      for (const cat of CREATION_CATEGORIES) {
        const lvl = creation.priorities[cat];
        if (!PRIORITY_LEVELS.has(lvl)) {
          validLevels = false;
          addIssue(issues, {
            code: "INVALID_PRIORITY_LEVEL",
            path: `character.creation.priorities.${cat}`,
            message: `Ogiltig prioritetsnivå "${String(lvl)}" för kategori "${cat}".`
          });
        } else {
          sum += SUM_TO_TEN_WEIGHTS[lvl];
        }
      }
      if (validLevels && sum !== targetSum) {
        addIssue(issues, {
          code: "INVALID_SUM_TO_TEN",
          path: "character.creation.priorities",
          message: `Sum-to-Ten summerar till ${sum}, men måste vara exakt ${targetSum}.`,
          details: { sum, targetSum }
        });
      }
    }

    // Kontrollera Priority-tabellens metatyp-, magi/resonans- och poängbudgetar när de är angivna
    if ((creation.method === "priority" || creation.method === "sum_to_ten") && creation.priorities) {
      const hasInvalidPriority = issues.some((i) => i.code === "INVALID_PRIORITY_LEVEL");
      if (!hasInvalidPriority) {
        let alloc = null;
        if (character?.metatype) {
          const allocResult = resolvePriorityAllocations(
            creation.priorities,
            character.metatype,
            creation.magicType ?? character.magicType,
            options.gameplayLevel ?? creation.gameplayLevel ?? "standard"
          );
          issues.push(...allocResult.issues);
          alloc = allocResult.allocations;
        } else {
          // Fail-closed: saknad metatyp ger saknat faktum och får inte hoppa över övriga poängbudgetar
          addIssue(issues, {
            code: "MISSING_CREATION_FACT",
            path: "character.metatype",
            message: "Metatyp saknas – kan inte beräkna fullständig prioritetsbudget utan explicit metatyp.",
            details: { factKey: "character.metatype" }
          });
          const skillRow = PRIORITY_TABLE.skills[creation.priorities.skills];
          alloc = {
            attributePoints: PRIORITY_TABLE.attributes[creation.priorities.attributes],
            specialAttributePoints: null,
            skillPoints: skillRow.skillPoints,
            skillGroupPoints: skillRow.skillGroupPoints
          };
        }
        if (alloc) {
          if (
            typeof creation.attributePointsSpent === "number" &&
            creation.attributePointsSpent > alloc.attributePoints
          ) {
            addIssue(issues, {
              code: "PRIORITY_ATTRIBUTE_POINTS_EXCEEDED",
              path: "character.creation.attributePointsSpent",
              message: `Spenderade attributpoäng (${creation.attributePointsSpent}) överstiger Priority ${creation.priorities.attributes}-budgeten (${alloc.attributePoints}).`,
              details: { spent: creation.attributePointsSpent, budget: alloc.attributePoints }
            });
          }
          if (
            typeof creation.specialAttributePointsSpent === "number" &&
            typeof alloc.specialAttributePoints === "number" &&
            creation.specialAttributePointsSpent > alloc.specialAttributePoints
          ) {
            addIssue(issues, {
              code: "PRIORITY_SPECIAL_POINTS_EXCEEDED",
              path: "character.creation.specialAttributePointsSpent",
              message: `Spenderade Special Attribute-poäng (${creation.specialAttributePointsSpent}) överstiger Priority ${creation.priorities.metatype}-budgeten (${alloc.specialAttributePoints}).`,
              details: { spent: creation.specialAttributePointsSpent, budget: alloc.specialAttributePoints }
            });
          }
          if (
            typeof creation.skillPointsSpent === "number" &&
            creation.skillPointsSpent > alloc.skillPoints
          ) {
            addIssue(issues, {
              code: "PRIORITY_SKILL_POINTS_EXCEEDED",
              path: "character.creation.skillPointsSpent",
              message: `Spenderade färdighetspoäng (${creation.skillPointsSpent}) överstiger Priority ${creation.priorities.skills}-budgeten (${alloc.skillPoints}).`,
              details: { spent: creation.skillPointsSpent, budget: alloc.skillPoints }
            });
          }
          if (
            typeof creation.skillGroupPointsSpent === "number" &&
            creation.skillGroupPointsSpent > alloc.skillGroupPoints
          ) {
            addIssue(issues, {
              code: "PRIORITY_SKILL_GROUP_POINTS_EXCEEDED",
              path: "character.creation.skillGroupPointsSpent",
              message: `Spenderade färdighetsgruppspoäng (${creation.skillGroupPointsSpent}) överstiger Priority ${creation.priorities.skills}-budgeten (${alloc.skillGroupPoints}).`,
              details: { spent: creation.skillGroupPointsSpent, budget: alloc.skillGroupPoints }
            });
          }
        }
      }
    }

    if (creation.method === "point_buy" || creation.method === "karma") {
      const pbBudget = creation.karmaBudget ?? POINT_BUY_KARMA_BUDGET[gameplayLevelKey] ?? 800;
      if (typeof creation.karmaSpent === "number" && creation.karmaSpent > pbBudget) {
        addIssue(issues, {
          code: "KARMA_BUDGET_EXCEEDED",
          path: "character.creation.karmaSpent",
          message: `Point Buy: spenderad Karma (${creation.karmaSpent}) överstiger budgeten (${pbBudget}).`,
          details: { spent: creation.karmaSpent, budget: pbBudget }
        });
      }
    } else if (creation.method === "life_modules") {
      const lmBudget = creation.karmaBudget ?? 750;
      if (typeof creation.karmaSpent === "number" && creation.karmaSpent > lmBudget) {
        addIssue(issues, {
          code: "KARMA_BUDGET_EXCEEDED",
          path: "character.creation.karmaSpent",
          message: `Life Modules: spenderad Karma (${creation.karmaSpent}) överstiger budgeten (${lmBudget}).`,
          details: { spent: creation.karmaSpent, budget: lmBudget }
        });
      }
      // Run Faster s. 65 (L2242): Active skills max 7, Knowledge skills max 9 i Life Modules
      for (const sk of Array.isArray(character?.skills) ? character.skills : []) {
        if (!sk || typeof sk.rating !== "number") continue;
        const skillType = sk.category ?? sk.kind;
        const isKnowledge = skillType === "knowledge" || skillType === "language";
        const cap = isKnowledge ? 9 : 7;
        if (sk.rating > cap) {
          addIssue(issues, {
            code: "LIFE_MODULES_SKILL_CAP_EXCEEDED",
            entityId: sk.id ?? sk.name ?? null,
            path: `character.skills.${sk.id ?? sk.name ?? "unknown"}`,
            message: `Life Modules: färdigheten "${sk.name ?? sk.id}" (${sk.rating}) överstiger taket ${cap}.`,
            details: { rating: sk.rating, cap, isKnowledge }
          });
        }
      }
    } else if (
      typeof creation.karmaSpent === "number" &&
      typeof creation.karmaBudget === "number" &&
      creation.karmaSpent > creation.karmaBudget
    ) {
      addIssue(issues, {
        code: "KARMA_BUDGET_EXCEEDED",
        path: "character.creation.karmaSpent",
        message: `Spenderad Karma (${creation.karmaSpent}) överstiger budgeten (${creation.karmaBudget}).`,
        details: { spent: creation.karmaSpent, budget: creation.karmaBudget }
      });
    }

    if (
      typeof creation.nuyenSpent === "number" &&
      typeof creation.nuyenBudget === "number" &&
      creation.nuyenSpent > creation.nuyenBudget
    ) {
      addIssue(issues, {
        code: "NUYEN_BUDGET_EXCEEDED",
        path: "character.creation.nuyenSpent",
        message: `Spenderade Nuyen (${creation.nuyenSpent}) överstiger budgeten (${creation.nuyenBudget}).`,
        details: { spent: creation.nuyenSpent, budget: creation.nuyenBudget }
      });
    }
  }

  // Run Faster s. 117 (L4156-4162): Changeling / SURGE-balans
  const surge = character?.surge;
  if (surge && typeof surge === "object") {
    const posMeta = typeof surge.positiveMetagenicKarma === "number" ? surge.positiveMetagenicKarma : null;
    const negMeta = typeof surge.negativeMetagenicKarma === "number" ? surge.negativeMetagenicKarma : null;
    if (surge.class === 1 && posMeta !== null && posMeta > 30) {
      addIssue(issues, {
        code: "SURGE_CLASS1_CAP_EXCEEDED",
        path: "character.surge.positiveMetagenicKarma",
        message: `SURGE Class I: positiva metageniska kvaliteter (${posMeta} Karma) överstiger maxgränsen 30 Karma.`,
        details: { positiveMetagenicKarma: posMeta, max: 30 }
      });
    }
    if (posMeta !== null && negMeta !== null) {
      const diff = posMeta - negMeta;
      if (diff < 0 || diff > 1) {
        addIssue(issues, {
          code: "SURGE_METAGENIC_IMBALANCE",
          path: "character.surge",
          message: `SURGE-balans bruten: positiva metageniska (${posMeta}) minus negativa (${negMeta}) = ${diff}, måste vara 0 eller +1 (Run Faster s. 117).`,
          details: { positiveMetagenicKarma: posMeta, negativeMetagenicKarma: negMeta, diff }
        });
      }
    }
  }

  return issues;
}

/**
 * Samlad valideringsingång för hela karaktären.
 */
export const METATYPE_ATTRIBUTES = Object.freeze({
  // SR5 Core s. 66
  human: {
    body: [1, 6], agility: [1, 6], reaction: [1, 6], strength: [1, 6],
    willpower: [1, 6], logic: [1, 6], intuition: [1, 6], charisma: [1, 6], edge: [2, 7]
  },
  elf: {
    body: [1, 6], agility: [2, 7], reaction: [1, 6], strength: [1, 6],
    willpower: [1, 6], logic: [1, 6], intuition: [1, 6], charisma: [3, 8], edge: [1, 6]
  },
  dwarf: {
    body: [3, 8], agility: [1, 6], reaction: [1, 5], strength: [3, 8],
    willpower: [2, 7], logic: [1, 6], intuition: [1, 6], charisma: [1, 6], edge: [1, 6]
  },
  ork: {
    body: [4, 9], agility: [1, 6], reaction: [1, 6], strength: [3, 8],
    willpower: [1, 6], logic: [1, 5], intuition: [1, 6], charisma: [1, 5], edge: [1, 6]
  },
  troll: {
    body: [5, 10], agility: [1, 5], reaction: [1, 6], strength: [5, 10],
    willpower: [1, 6], logic: [1, 5], intuition: [1, 5], charisma: [1, 4], edge: [1, 6]
  },
  // Run Faster: Metavariants (L4206-4231)
  gnome: {
    body: [1, 4], agility: [2, 7], reaction: [1, 6], strength: [1, 4],
    willpower: [2, 7], logic: [2, 7], intuition: [1, 6], charisma: [1, 6], edge: [1, 6]
  },
  hanuman: {
    body: [1, 6], agility: [2, 7], reaction: [1, 6], strength: [2, 7],
    willpower: [1, 6], logic: [1, 5], intuition: [2, 7], charisma: [1, 5], edge: [1, 6]
  },
  koborokuru: {
    body: [2, 7], agility: [1, 6], reaction: [1, 6], strength: [2, 7],
    willpower: [2, 7], logic: [1, 6], intuition: [1, 6], charisma: [1, 6], edge: [1, 6]
  },
  menehune: {
    body: [2, 7], agility: [2, 7], reaction: [1, 5], strength: [2, 7],
    willpower: [1, 6], logic: [1, 6], intuition: [1, 6], charisma: [1, 6], edge: [1, 6]
  },
  dryad: {
    body: [1, 6], agility: [2, 7], reaction: [1, 6], strength: [1, 5],
    willpower: [1, 6], logic: [1, 6], intuition: [1, 6], charisma: [3, 8], edge: [1, 6]
  },
  nocturna: {
    body: [1, 5], agility: [3, 8], reaction: [1, 6], strength: [1, 6],
    willpower: [1, 6], logic: [1, 6], intuition: [1, 6], charisma: [2, 7], edge: [1, 6]
  },
  wakyambi: {
    body: [1, 6], agility: [2, 7], reaction: [1, 6], strength: [1, 6],
    willpower: [1, 6], logic: [1, 5], intuition: [2, 7], charisma: [1, 6], edge: [2, 7]
  },
  xapiri_thepe: {
    body: [1, 6], agility: [2, 7], reaction: [1, 6], strength: [1, 6],
    willpower: [1, 6], logic: [1, 5], intuition: [1, 6], charisma: [2, 7], edge: [1, 6]
  },
  nartaki: {
    body: [1, 6], agility: [1, 6], reaction: [1, 6], strength: [1, 6],
    willpower: [1, 6], logic: [1, 6], intuition: [1, 6], charisma: [1, 6], edge: [1, 6]
  },
  hobgoblin: {
    body: [1, 6], agility: [1, 6], reaction: [1, 6], strength: [2, 7],
    willpower: [1, 6], logic: [1, 5], intuition: [1, 6], charisma: [2, 7], edge: [1, 6]
  },
  ogre: {
    body: [4, 9], agility: [1, 6], reaction: [1, 5], strength: [3, 8],
    willpower: [2, 7], logic: [1, 5], intuition: [1, 6], charisma: [1, 4], edge: [1, 6]
  },
  oni: {
    body: [3, 8], agility: [2, 7], reaction: [1, 6], strength: [2, 7],
    willpower: [1, 6], logic: [1, 5], intuition: [1, 6], charisma: [2, 7], edge: [1, 6]
  },
  satyr: {
    body: [2, 7], agility: [1, 6], reaction: [2, 7], strength: [2, 7],
    willpower: [1, 6], logic: [1, 6], intuition: [1, 6], charisma: [1, 5], edge: [1, 6]
  },
  cyclopean: {
    body: [5, 10], agility: [1, 5], reaction: [1, 6], strength: [6, 11],
    willpower: [1, 6], logic: [1, 4], intuition: [1, 5], charisma: [1, 4], edge: [1, 6]
  },
  fomorian: {
    body: [4, 9], agility: [1, 5], reaction: [1, 6], strength: [5, 10],
    willpower: [1, 5], logic: [1, 4], intuition: [1, 4], charisma: [1, 5], edge: [1, 6]
  },
  giant: {
    body: [5, 10], agility: [1, 5], reaction: [1, 5], strength: [5, 10],
    willpower: [1, 6], logic: [1, 5], intuition: [1, 5], charisma: [1, 5], edge: [1, 6]
  },
  minotaur: {
    body: [6, 11], agility: [1, 5], reaction: [1, 6], strength: [5, 10],
    willpower: [1, 6], logic: [1, 5], intuition: [1, 6], charisma: [1, 4], edge: [1, 6]
  },
  // Run Faster: Metasapients (L4239)
  centaur: {
    body: [3, 8], agility: [1, 6], reaction: [1, 6], strength: [3, 8],
    willpower: [1, 6], logic: [1, 6], intuition: [1, 5], charisma: [1, 5], edge: [1, 5], naturalMagic: 1
  },
  naga: {
    body: [3, 8], agility: [1, 4], reaction: [2, 7], strength: [4, 9],
    willpower: [2, 7], logic: [1, 6], intuition: [1, 6], charisma: [2, 7], edge: [1, 5], naturalMagic: 1
  },
  pixie: {
    body: [1, 2], agility: [3, 8], reaction: [3, 8], strength: [1, 2],
    willpower: [3, 8], logic: [2, 7], intuition: [2, 7], charisma: [3, 8], edge: [2, 7], naturalMagic: 1
  },
  sasquatch: {
    body: [6, 11], agility: [1, 6], reaction: [1, 6], strength: [5, 10],
    willpower: [1, 6], logic: [1, 6], intuition: [1, 6], charisma: [1, 6], edge: [1, 6], naturalMagic: 1
  },
  // Run Faster: Shapeshifters (L4152 & L4245, Edge alltid 1-4)
  shifter_bovine: {
    body: [3, 8], agility: [1, 4], reaction: [1, 4], strength: [4, 9],
    willpower: [1, 6], logic: [1, 5], intuition: [1, 6], charisma: [1, 5], edge: [1, 4], naturalMagic: 1
  },
  shifter_canine: {
    body: [1, 5], agility: [1, 6], reaction: [2, 7], strength: [1, 5],
    willpower: [2, 7], logic: [1, 5], intuition: [2, 7], charisma: [1, 5], edge: [1, 4], naturalMagic: 1
  },
  shifter_equine: {
    body: [4, 9], agility: [1, 4], reaction: [1, 6], strength: [5, 10],
    willpower: [1, 6], logic: [1, 6], intuition: [1, 6], charisma: [1, 5], edge: [1, 4], naturalMagic: 1
  },
  shifter_falconine: {
    body: [1, 4], agility: [2, 7], reaction: [3, 8], strength: [1, 4],
    willpower: [1, 6], logic: [1, 5], intuition: [2, 7], charisma: [1, 5], edge: [1, 4], naturalMagic: 1
  },
  shifter_leonine: {
    body: [3, 8], agility: [1, 6], reaction: [2, 7], strength: [4, 9],
    willpower: [1, 5], logic: [1, 4], intuition: [2, 7], charisma: [1, 4], edge: [1, 4], naturalMagic: 1
  },
  shifter_lupine: {
    body: [1, 6], agility: [2, 7], reaction: [1, 6], strength: [1, 6],
    willpower: [1, 6], logic: [1, 5], intuition: [2, 7], charisma: [1, 5], edge: [1, 4], naturalMagic: 1
  },
  shifter_pantherine: {
    body: [2, 7], agility: [2, 7], reaction: [2, 7], strength: [1, 6],
    willpower: [1, 6], logic: [1, 5], intuition: [3, 8], charisma: [1, 5], edge: [1, 4], naturalMagic: 1
  },
  shifter_tigrine: {
    body: [3, 8], agility: [2, 7], reaction: [2, 7], strength: [3, 8],
    willpower: [1, 5], logic: [1, 4], intuition: [3, 8], charisma: [1, 4], edge: [1, 4], naturalMagic: 1
  },
  shifter_ursine: {
    body: [6, 11], agility: [1, 5], reaction: [1, 5], strength: [7, 12],
    willpower: [1, 5], logic: [1, 5], intuition: [1, 6], charisma: [1, 5], edge: [1, 4], naturalMagic: 1
  },
  shifter_vulpine: {
    body: [1, 4], agility: [2, 7], reaction: [1, 6], strength: [1, 4],
    willpower: [1, 6], logic: [1, 5], intuition: [2, 7], charisma: [1, 5], edge: [1, 4], naturalMagic: 1
  }
});

/**
 * Run Faster s. 153 (L5744-5766): Infected Metatype Attribute Table.
 */
export const INFECTED_METATYPE_ATTRIBUTES = Object.freeze({
  bandersnatch: { body: [6, 12], agility: [1, 6], reaction: [2, 7], strength: [5, 12], willpower: [1, 8], logic: [1, 5], intuition: [1, 8], charisma: [1, 4], edge: [1, 6] },
  banshee: { body: [1, 7], agility: [2, 7], reaction: [1, 8], strength: [1, 7], willpower: [1, 7], logic: [1, 6], intuition: [1, 7], charisma: [1, 9], edge: [1, 6] },
  dzoo_noo_qua: { body: [5, 12], agility: [1, 5], reaction: [1, 8], strength: [5, 12], willpower: [1, 7], logic: [1, 5], intuition: [1, 7], charisma: [1, 4], edge: [1, 6] },
  fomoraig: { body: [5, 13], agility: [1, 5], reaction: [1, 7], strength: [5, 13], willpower: [1, 4], logic: [1, 4], intuition: [1, 6], charisma: [1, 4], edge: [1, 6] },
  ghoul_dwarf: { body: [3, 12], agility: [1, 6], reaction: [1, 7], strength: [3, 11], willpower: [2, 9], logic: [1, 5], intuition: [1, 7], charisma: [1, 4], edge: [1, 6] },
  ghoul_elf: { body: [1, 10], agility: [2, 7], reaction: [1, 8], strength: [1, 9], willpower: [1, 8], logic: [1, 5], intuition: [1, 7], charisma: [1, 6], edge: [1, 6] },
  ghoul_human: { body: [1, 10], agility: [1, 6], reaction: [1, 8], strength: [1, 9], willpower: [1, 8], logic: [1, 5], intuition: [1, 7], charisma: [1, 4], edge: [2, 7] },
  ghoul_ork: { body: [4, 13], agility: [1, 6], reaction: [1, 8], strength: [3, 11], willpower: [1, 8], logic: [1, 4], intuition: [1, 7], charisma: [1, 3], edge: [1, 6] },
  ghoul_sasquatch: { body: [6, 15], agility: [1, 6], reaction: [1, 9], strength: [5, 13], willpower: [1, 8], logic: [1, 5], intuition: [3, 9], charisma: [1, 4], edge: [1, 6] },
  ghoul_troll: { body: [5, 14], agility: [1, 5], reaction: [1, 8], strength: [5, 13], willpower: [1, 8], logic: [1, 4], intuition: [1, 6], charisma: [1, 2], edge: [1, 6] },
  gnawer: { body: [3, 9], agility: [1, 6], reaction: [1, 7], strength: [3, 10], willpower: [2, 8], logic: [1, 5], intuition: [1, 8], charisma: [1, 5], edge: [1, 6] },
  goblin: { body: [3, 9], agility: [1, 6], reaction: [1, 7], strength: [3, 9], willpower: [2, 8], logic: [1, 4], intuition: [1, 8], charisma: [1, 5], edge: [1, 6] },
  grendel: { body: [4, 11], agility: [1, 6], reaction: [1, 7], strength: [3, 11], willpower: [1, 7], logic: [1, 4], intuition: [1, 7], charisma: [1, 4], edge: [1, 6] },
  harvester: { body: [1, 8], agility: [2, 7], reaction: [1, 9], strength: [1, 9], willpower: [1, 7], logic: [1, 4], intuition: [1, 8], charisma: [1, 4], edge: [1, 6] },
  loup_garou: { body: [1, 7], agility: [1, 6], reaction: [1, 8], strength: [1, 10], willpower: [1, 7], logic: [1, 5], intuition: [1, 8], charisma: [1, 4], edge: [1, 6] },
  mutaqua: { body: [5, 12], agility: [1, 6], reaction: [1, 8], strength: [5, 13], willpower: [1, 8], logic: [1, 5], intuition: [1, 7], charisma: [1, 4], edge: [1, 6] },
  nosferatu: { body: [1, 7], agility: [1, 7], reaction: [1, 7], strength: [1, 7], willpower: [1, 8], logic: [1, 8], intuition: [1, 8], charisma: [1, 8], edge: [2, 7] },
  vampire: { body: [1, 7], agility: [1, 6], reaction: [1, 8], strength: [1, 7], willpower: [1, 7], logic: [1, 6], intuition: [1, 7], charisma: [1, 8], edge: [2, 7] },
  wendigo: { body: [4, 11], agility: [1, 6], reaction: [1, 8], strength: [3, 9], willpower: [1, 7], logic: [1, 6], intuition: [1, 7], charisma: [1, 7], edge: [1, 6] }
});

const PHYSICAL_MENTAL_KEYS = [
  "body", "agility", "reaction", "strength",
  "willpower", "logic", "intuition", "charisma"
];

/**
 * Validerar metatypens attributgränser, +4 augmentation-tak och SR5 Core s. 66-regeln:
 * Högst 1 fysiskt eller mentalt attribut får ligga på sitt naturliga max vid chargen
 * (Edge, Magic och Resonance räknas inte in i denna begränsning).
 */
export function validateMetatypeAndAttributes(character, options = {}) {
  const issues = [];
  const mode = options.lifecycleMode ?? character?.lifecycleMode ?? "career";
  const rawMetatype = typeof character?.metatype === "string" ? character.metatype.trim() : "";
  const rawMetaKey = rawMetatype.toLowerCase().replace(/[\s-]+/g, "_");
  const metaKey = rawMetaKey === "cyclops" ? "cyclopean" : rawMetaKey;
  const isAiMetaCap = character?.isAi === true || metaKey === "ai" || metaKey === "a.i." || metaKey === "metasapient_ai";
  if (isAiMetaCap) {
    return issues;
  }
  const infectedKey = character?.infectedForm
    ? String(character.infectedForm).trim().toLowerCase().replace(/[\s-]+/g, "_")
    : null;

  if (infectedKey && !INFECTED_METATYPE_ATTRIBUTES[infectedKey]) {
    addIssue(issues, {
      code: "UNKNOWN_INFECTED_FORM",
      path: "character.infectedForm",
      message: `Okänd Infected-form "${String(character.infectedForm)}".`
    });
    return issues;
  }

  const metaTable = (infectedKey && INFECTED_METATYPE_ATTRIBUTES[infectedKey])
    ? INFECTED_METATYPE_ATTRIBUTES[infectedKey]
    : (metaKey ? (METATYPE_ATTRIBUTES[metaKey] ?? null) : null);

  if (rawMetatype && !metaTable) {
    addIssue(issues, {
      code: "UNKNOWN_METATYPE",
      path: "character.metatype",
      message: `Okänd metatyp "${String(character.metatype)}".`
    });
    return issues;
  }

  const attrs = character?.attributes;
  if (!attrs || typeof attrs !== "object") {
    return issues;
  }

  const entityTypeNorm = String(character?.entityType ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  const isNonMetatypeEntity =
    entityTypeNorm === "ai" ||
    entityTypeNorm === "e_ghost" ||
    entityTypeNorm === "metasapient_ai" ||
    entityTypeNorm === "agent" ||
    entityTypeNorm === "pilot" ||
    character?.isAi === true;

  const maxedPhysicalOrMental = [];
  let emittedMissingMeta = false;

  for (const attrName of [...PHYSICAL_MENTAL_KEYS, "edge"]) {
    const rec = attrs[attrName];
    if (!rec || typeof rec !== "object") continue;

    const bounds = metaTable ? metaTable[attrName] : null;
    const minNat = rec.naturalMin ?? (bounds ? bounds[0] : null);
    const maxNat = rec.naturalMax ?? (bounds ? bounds[1] : null);

    if (typeof rec.natural === "number") {
      if (minNat === null || maxNat === null) {
        if (!isNonMetatypeEntity && !emittedMissingMeta) {
          emittedMissingMeta = true;
          addIssue(issues, {
            code: "MISSING_CREATION_FACT",
            path: "character.metatype",
            message: "Metatyp saknas – kan inte validera attributgränser utan metatyp (fail-closed).",
            details: { factKey: "character.metatype" }
          });
        }
      } else {
        if (rec.natural < minNat) {
          addIssue(issues, {
            code: "ATTRIBUTE_BELOW_METATYPE_MIN",
            path: `character.attributes.${attrName}.natural`,
            message: `Attributet "${attrName}" (${rec.natural}) ligger under metatypens minimum (${minNat}).`,
            details: { attribute: attrName, natural: rec.natural, minNat }
          });
        }
        if (rec.natural > maxNat) {
          addIssue(issues, {
            code: "ATTRIBUTE_EXCEEDS_NATURAL_MAX",
            path: `character.attributes.${attrName}.natural`,
            message: `Attributet "${attrName}" (${rec.natural}) överstiger naturligt max (${maxNat}).`,
            details: { attribute: attrName, natural: rec.natural, maxNat }
          });
        }
        if (PHYSICAL_MENTAL_KEYS.includes(attrName) && rec.natural === maxNat) {
          maxedPhysicalOrMental.push(attrName);
        }
      }
    }

    if (typeof rec.augBonus === "number" && rec.augBonus > 4) {
      addIssue(issues, {
        code: "AUGMENTATION_BONUS_CAP_EXCEEDED",
        path: `character.attributes.${attrName}.augBonus`,
        message: `Förstärkningsbonusen på "${attrName}" (+${rec.augBonus}) överstiger SR5-taket på +4.`,
        details: { attribute: attrName, augBonus: rec.augBonus, maxBonus: 4 }
      });
    }
  }

  if (mode === "chargen" && maxedPhysicalOrMental.length > 1) {
    addIssue(issues, {
      code: "CHARGEN_MULTIPLE_MAX_ATTRIBUTES",
      path: "character.attributes",
      message: `Vid karaktärsskapande får högst 1 fysiskt eller mentalt attribut ligga på naturligt max (hittade ${maxedPhysicalOrMental.length}: ${maxedPhysicalOrMental.join(", ")}).`,
      details: { maxedAttributes: maxedPhysicalOrMental }
    });
  }

  return issues;
}
/**
 * Validerar statiska SR5 Core chargen-tak (Skiva 5.9a):
 * - Device Rating <= 6 (s. 94/419)
 * - Qualities <= 25 positiva / 25 negativa Karma (s. 71)
 * - Kontakter: Connection 1-6, Loyalty 1-6 och Connection + Loyalty <= 7 (s. 98)
 * - Karma-till-Nuyen-konvertering <= 10 Karma (s. 98)
 * - Carryover till spelstart: <= 7 Karma och <= 5 000 Nuyen (s. 98)
 */
export function validateChargenCaps(character, options = {}) {
  const issues = [];
  const mode = options.lifecycleMode ?? character?.lifecycleMode ?? "career";
  if (mode !== "chargen") {
    return issues;
  }

  const creation = character?.creation ?? {};
  const rawGameplayLevel = options.gameplayLevel ?? creation.gameplayLevel;
  const gameplayLevelKey = String(rawGameplayLevel ?? "standard")
    .trim()
    .toLowerCase();
  if (rawGameplayLevel !== undefined && rawGameplayLevel !== null && !GAMEPLAY_LEVELS[gameplayLevelKey]) {
    addIssue(issues, {
      code: "UNKNOWN_GAMEPLAY_LEVEL",
      path: "character.creation.gameplayLevel",
      message: `Okänd spelnivå "${String(rawGameplayLevel)}" (måste vara standard, street eller prime).`
    });
  }
  const gameplayDefaults = GAMEPLAY_LEVELS[gameplayLevelKey] ?? GAMEPLAY_LEVELS.standard;

  // 1. Device Rating-tak (standard 6, Street 4, Prime 6)
  const maxDeviceRating =
    options.chargenMaxDeviceRating ?? creation.maxDeviceRating ?? gameplayDefaults.maxDeviceRating;
  const rawRestrictedIds = creation.restrictedGearItemIds;
  const exemptedIds = new Set(Array.isArray(rawRestrictedIds) ? rawRestrictedIds : []);
  const itemCollections = [
    "augmentations",
    "cyberlimbs",
    "weapons",
    "armor",
    "armorItems",
    "gear",
    "vehicles",
    "matrixDevices",
    "foci"
  ];

  for (const colName of itemCollections) {
    const list = character?.[colName];
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (!item || typeof item.deviceRating !== "number") continue;
      if (exemptedIds.has(item.id) || item.ignoreChargenDeviceRating === true) continue;
      if (item.deviceRating > maxDeviceRating) {
        addIssue(issues, {
          code: "CHARGEN_DEVICE_RATING_EXCEEDED",
          entityId: item.id ?? null,
          path: `character.${colName}`,
          message: `"${item.name ?? item.id}" har Device Rating ${item.deviceRating}, vilket överstiger chargen-taket ${maxDeviceRating}.`,
          details: { deviceRating: item.deviceRating, maxDeviceRating }
        });
      }
    }
  }

  // 2. Qualities-tak (25 positiva / 25 negativa Karma)
  const maxPositiveQualities = options.chargenMaxPositiveQualitiesKarma ?? creation.maxPositiveQualitiesKarma ?? 25;
  const maxNegativeQualities = options.chargenMaxNegativeQualitiesKarma ?? creation.maxNegativeQualitiesKarma ?? 25;

  let posKarma = typeof creation.positiveQualitiesKarma === "number" ? creation.positiveQualitiesKarma : null;
  let negKarma = typeof creation.negativeQualitiesKarma === "number" ? creation.negativeQualitiesKarma : null;

  if (Array.isArray(character?.qualities)) {
    if (posKarma === null) {
      // Run Faster s. 151 (L5659): Infected-kvaliteter räknas INTE mot 25-Karma-taket för positiva kvaliteter
      posKarma = character.qualities
        .filter(
          (q) =>
            q?.type === "positive" &&
            typeof q.karma === "number" &&
            q.category !== "infected" &&
            q.exemptFromPositiveLimit !== true
        )
        .reduce((sum, q) => sum + Math.abs(q.karma), 0);
    }
    if (negKarma === null) {
      negKarma = character.qualities
        .filter((q) => q?.type === "negative" && typeof q.karma === "number")
        .reduce((sum, q) => sum + Math.abs(q.karma), 0);
    }
  }

  if (typeof posKarma === "number" && posKarma > maxPositiveQualities) {
    addIssue(issues, {
      code: "CHARGEN_POSITIVE_QUALITIES_EXCEEDED",
      path: "character.qualities",
      message: `Positiva Qualities (${posKarma} Karma) överstiger chargen-taket (${maxPositiveQualities} Karma).`,
      details: { karma: posKarma, maxKarma: maxPositiveQualities }
    });
  }

  if (typeof negKarma === "number" && negKarma > maxNegativeQualities) {
    addIssue(issues, {
      code: "CHARGEN_NEGATIVE_QUALITIES_EXCEEDED",
      path: "character.qualities",
      message: `Negativa Qualities (${negKarma} Karma) överstiger chargen-taket (${maxNegativeQualities} Karma).`,
      details: { karma: negKarma, maxKarma: maxNegativeQualities }
    });
  }

  // 3. Kontakter (Connection 1-6, Loyalty 1-6, Connection + Loyalty <= 7)
  const maxContactTotal = options.chargenMaxContactTotal ?? creation.maxContactTotal ?? 7;
  for (const contact of Array.isArray(character?.contacts) ? character.contacts : []) {
    if (!contact || typeof contact !== "object") continue;
    const conn = contact.connection;
    const loy = contact.loyalty;
    if (typeof conn === "number" && (conn < 1 || conn > 6)) {
      addIssue(issues, {
        code: "CHARGEN_CONTACT_RATING_OUT_OF_RANGE",
        entityId: contact.id ?? null,
        path: `character.contacts.${contact.id ?? "unknown"}.connection`,
        message: `Kontakten "${contact.name ?? contact.id}" har Connection ${conn} (måste vara 1–6 vid chargen).`,
        details: { field: "connection", value: conn, min: 1, max: 6 }
      });
    }
    if (typeof loy === "number" && (loy < 1 || loy > 6)) {
      addIssue(issues, {
        code: "CHARGEN_CONTACT_RATING_OUT_OF_RANGE",
        entityId: contact.id ?? null,
        path: `character.contacts.${contact.id ?? "unknown"}.loyalty`,
        message: `Kontakten "${contact.name ?? contact.id}" har Loyalty ${loy} (måste vara 1–6 vid chargen).`,
        details: { field: "loyalty", value: loy, min: 1, max: 6 }
      });
    }
    if (typeof conn === "number" && typeof loy === "number" && conn + loy > maxContactTotal) {
      addIssue(issues, {
        code: "CHARGEN_CONTACT_CAP_EXCEEDED",
        entityId: contact.id ?? null,
        path: `character.contacts.${contact.id ?? "unknown"}`,
        message: `Kontakten "${contact.name ?? contact.id}" har Connection+Loyalty = ${conn + loy}, vilket överstiger chargen-taket ${maxContactTotal}.`,
        details: { connection: conn, loyalty: loy, total: conn + loy, maxContactTotal }
      });
    }
  }

  // 4. Karma-till-Nuyen-konvertering (standard 10, Street 5, Prime 25; Born Rich 40 per RF s. 166; Point Buy max 200 per RF L2194)
  const isPointBuy = creation.method === "point_buy" || creation.method === "karma";
  const hasBornRich =
    Array.isArray(character?.qualities) &&
    character.qualities.some((q) => String(q?.name ?? q?.id ?? "").toLowerCase().includes("born rich"));
  const defaultKarmaToNuyenCap = isPointBuy ? 200 : hasBornRich ? Math.max(40, gameplayDefaults.maxKarmaToNuyen) : gameplayDefaults.maxKarmaToNuyen;
  const maxKarmaToNuyen =
    options.chargenMaxKarmaToNuyen ??
    creation.maxKarmaToNuyen ??
    defaultKarmaToNuyenCap;
  if (typeof creation.karmaToNuyenSpent === "number" && creation.karmaToNuyenSpent > maxKarmaToNuyen) {
    addIssue(issues, {
      code: "CHARGEN_KARMA_TO_NUYEN_EXCEEDED",
      path: "character.creation.karmaToNuyenSpent",
      message: `Karma konverterad till Nuyen (${creation.karmaToNuyenSpent}) överstiger chargen-taket (${maxKarmaToNuyen} Karma).`,
      details: { karmaToNuyenSpent: creation.karmaToNuyenSpent, maxKarmaToNuyen }
    });
  }

  // 5. Carryover till spelstart (standard/Life Modules max 7 Karma, Point Buy 0 Karma per Run Faster L2218; max 5 000 Nuyen)
  const maxKarmaCarryover =
    options.chargenMaxKarmaCarryover ?? creation.maxKarmaCarryover ?? (isPointBuy ? 0 : 7);
  if (typeof creation.karmaCarryover === "number" && creation.karmaCarryover > maxKarmaCarryover) {
    addIssue(issues, {
      code: "CHARGEN_KARMA_CARRYOVER_EXCEEDED",
      path: "character.creation.karmaCarryover",
      message: `Sparad Karma till spelstart (${creation.karmaCarryover}) överstiger taket (${maxKarmaCarryover} Karma).`,
      details: { karmaCarryover: creation.karmaCarryover, maxKarmaCarryover }
    });
  }

  const maxNuyenCarryover = options.chargenMaxNuyenCarryover ?? creation.maxNuyenCarryover ?? 5000;
  if (typeof creation.nuyenCarryover === "number" && creation.nuyenCarryover > maxNuyenCarryover) {
    addIssue(issues, {
      code: "CHARGEN_NUYEN_CARRYOVER_EXCEEDED",
      path: "character.creation.nuyenCarryover",
      message: `Sparade Nuyen till spelstart (${creation.nuyenCarryover}) överstiger taket (${maxNuyenCarryover} Nuyen).`,
      details: { nuyenCarryover: creation.nuyenCarryover, maxNuyenCarryover }
    });
  }

  return issues;
}

/**
 * Validerar 4D-kompatibilitet / samexistensspärrar mellan augmenteringar och kvaliteter
 * (SR5 Core + Chrome Flesh: initiativ-augs, ben-/hud-genetech, dermal armor, control rig,
 * environmental microadaptations, leder och motstridiga kvaliteter).
 */
export function validateCompatibility4D(character, options = {}) {
  const issues = [];
  if (!character || typeof character !== "object") return issues;

  const lifecycleMode4D = String(
    options.lifecycleMode ?? character.lifecycleMode ?? character.mode ?? "career"
  )
    .trim()
    .toLowerCase();
  const gameplayLevel4D = normalizeItemKey(
    options.gameplayLevel ?? character.creation?.gameplayLevel ?? character.gameplayLevel ?? "standard"
  );

  const rawQualList = Array.isArray(character.qualities)
    ? character.qualities
    : Array.isArray(character.qualities?.list)
      ? character.qualities.list
      : Array.isArray(character.qualityList)
        ? character.qualityList
        : [];

  const tokens = new Set();
  const normTokens = new Set();
  const addToken = (raw) => {
    if (typeof raw !== "string" || !raw.trim()) return;
    const base = raw
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, "_");
    tokens.add(base);
    const norm = normalizeItemKey(raw);
    if (norm) normTokens.add(norm);
  };

  for (const aug of Array.isArray(character.augmentations) ? character.augmentations : []) {
    if (!aug || typeof aug !== "object") continue;
    addToken(aug.id);
    addToken(aug.code);
    addToken(aug.name);
    for (const tag of Array.isArray(aug.tags) ? aug.tags : []) addToken(tag);
  }
  for (const q of rawQualList) {
    if (typeof q === "string") {
      addToken(q);
      continue;
    }
    if (!q || typeof q !== "object") continue;
    addToken(q.id);
    addToken(q.code);
    addToken(q.name);
  }
  for (const inst of Array.isArray(character.boundInstances) ? character.boundInstances : []) {
    if (!inst || typeof inst !== "object") continue;
    if (inst.liveState?.enabled === false) continue;
    addToken(inst.ruleId);
    addToken(inst.itemCode);
  }

  const hasAny = (patterns) => {
    for (const t of tokens) {
      for (const p of patterns) {
        if (t.includes(p)) return true;
      }
    }
    return false;
  };
  const hasExact = (patterns) => patterns.some((p) => normTokens.has(p) || tokens.has(p));

  // 1. Initiativ-/Reaction-augs inkompatibilitet (CF p. 104, 142, 198 + SR5 p. 455/461)
  const initSources = [];
  if (hasAny(["move_by_wire", "mbw_rea", "mbw_init"]) || (character.chromeFlesh?.moveByWireRating ?? 0) > 0) {
    initSources.push("move_by_wire");
  }
  if (hasAny(["boosted_reflexes"]) || character.chromeFlesh?.hasBoostedReflexes === true) {
    initSources.push("boosted_reflexes");
  }
  if (hasAny(["synaptic_acceleration", "synaptic_accel"]) || character.chromeFlesh?.hasSynapticAcceleration === true) {
    initSources.push("synaptic_acceleration");
  }
  if (hasAny(["wired_reflexes"]) || (character.initiativeAugs?.wiredReflexes?.rating ?? 0) > 0) {
    initSources.push("wired_reflexes");
  }
  if (hasAny(["synaptic_booster"]) || (character.initiativeAugs?.synapticBooster?.rating ?? 0) > 0) {
    initSources.push("synaptic_booster");
  }
  if (hasAny(["reaction_enhancers"]) || (character.initiativeAugs?.reactionEnhancers?.rating ?? 0) > 0) {
    initSources.push("reaction_enhancers");
  }
  if (hasAny(["lightning_reflexes"])) {
    initSources.push("lightning_reflexes");
  }

  // Move-by-Wire, Boosted Reflexes, Synaptic Acceleration, Synaptic Booster och Lightning Reflexes (RF s. 168) får aldrig kombineras med andra Init/REA-augs
  const exclusiveInitAugs = ["move_by_wire", "boosted_reflexes", "synaptic_acceleration", "synaptic_booster", "lightning_reflexes"];
  const foundExclusiveInit = initSources.filter((s) => exclusiveInitAugs.includes(s));
  if (foundExclusiveInit.length > 0 && initSources.length > 1) {
    addIssue(issues, {
      code: "INCOMPATIBLE_INITIATIVE_AUGS",
      path: "character.augmentations",
      message: `Inkompatibla initiativ-/reaktionsförstärkningar kombinerade: ${initSources.join(", ")}.`,
      details: { sources: initSources }
    });
  }

  // 2. Benförstärkning mot Skeletal Pneumaticity / Microgravity Adaptation (CF p. 197, 200)
  const hasBoneAug = hasAny(["bone_lacing", "bone_density", "bone_aug"]);
  const boneConflictGenes = [];
  if (hasAny(["skeletal_pneumaticity"]) || character.cfSlice2?.hasSkeletalPneumaticity === true) boneConflictGenes.push("skeletal_pneumaticity");
  if (hasAny(["microgravity_adaptation"])) boneConflictGenes.push("microgravity_adaptation");
  if (hasBoneAug && boneConflictGenes.length > 0) {
    addIssue(issues, {
      code: "INCOMPATIBLE_BONE_GENETECH",
      path: "character.augmentations",
      message: `Genetech (${boneConflictGenes.join(", ")}) saknar effekt tillsammans med benförstärkningar (CF s. 197/200).`,
      details: { boneConflictGenes }
    });
  }

  // 3. Hudförstärkning mot Solus (CF p. 197)
  const hasSolus = hasAny(["solus"]) || character.cfSlice2?.hasSolus === true;
  const hasSkinAug = hasAny(["orthoskin", "dermal_plating", "smartskin", "skin_toner", "chameleon_skin", "skin_aug"]);
  if (hasSolus && hasSkinAug) {
    addIssue(issues, {
      code: "INCOMPATIBLE_SKIN_GENETECH",
      path: "character.augmentations",
      message: "Solus genetech är inkompatibel med hudförstärkningar (CF s. 197).",
      details: { genetech: "solus" }
    });
  }

  // 4. Smartskin mot dermal armor / orthoskin (CF p. 186)
  const hasSmartskin = hasAny(["smartskin"]) || (character.cfSlice2?.smartskinRating ?? 0) > 0;
  const hasOtherDermalArmor = hasAny(["dermal_plating", "orthoskin", "dermal_sheathing"]);
  if (hasSmartskin && hasOtherDermalArmor) {
    addIssue(issues, {
      code: "INCOMPATIBLE_DERMAL_ARMOR",
      path: "character.augmentations",
      message: "Smartskin är inkompatibel med all annan dermal armor och orthoskin (CF s. 186).",
      details: { conflict: ["smartskin", "dermal_armor_or_orthoskin"] }
    });
  }

  // 5. Control Rig Booster (nanoware) mot Control Rig Optimization (genetech) (CF p. 180, 202)
  const hasCrb = hasAny(["control_rig_booster"]) || (character.cfSlice2?.controlRigBoosterRating ?? 0) > 0;
  const hasCro = hasAny(["control_rig_optimization", "control_rig_opt"]) || character.cfSlice2?.hasControlRigOpt === true;
  if (hasCrb && hasCro) {
    addIssue(issues, {
      code: "INCOMPATIBLE_CONTROL_RIG_ENHANCERS",
      path: "character.augmentations",
      message: "Control Rig Booster (nanoware) kan inte kombineras med Control Rig Optimization (genetech) (CF s. 180/202).",
      details: { conflict: ["control_rig_booster", "control_rig_optimization"] }
    });
  }

  // 6. Högst 1 Environmental Microadaptation (CF p. 199)
  const microAdaptations = [
    "cold_adaptation",
    "cryo_tolerance",
    "heat_adaptation",
    "low_oxygen_adaptation",
    "microgravity_adaptation",
    "pollution_tolerance",
    "radiation_tolerance"
  ].filter((m) => hasAny([m]));
  if (microAdaptations.length > 1) {
    addIssue(issues, {
      code: "INCOMPATIBLE_MICROADAPTATION_LIMIT",
      path: "character.augmentations",
      message: `En karaktär får ha högst 1 Environmental Microadaptation (hittade ${microAdaptations.length}: ${microAdaptations.join(", ")}) (CF s. 199).`,
      details: { microAdaptations }
    });
  }

  // 7. Uncanny Healer mot Quick Healer (CF p. 72)
  if (hasAny(["uncanny_healer"]) && hasAny(["quick_healer"])) {
    addIssue(issues, {
      code: "INCOMPATIBLE_QUALITIES",
      path: "character.qualities",
      message: "Uncanny Healer kan inte kombineras med Quick Healer (CF s. 72).",
      details: { conflict: ["uncanny_healer", "quick_healer"] }
    });
  }

  // 8. Superhuman Psychosis mot Code of Honor (CF p. 75)
  if (hasAny(["superhuman_psychosis"]) && hasAny(["code_of_honor"])) {
    addIssue(issues, {
      code: "INCOMPATIBLE_QUALITIES",
      path: "character.qualities",
      message: "Superhuman Psychosis kan inte kombineras med någon Code of Honor-kvalitet (CF s. 75).",
      details: { conflict: ["superhuman_psychosis", "code_of_honor"] }
    });
  }

  // 9. Smart Articulation mot Enhanced Articulation / Cyberlimbs (CF p. 105)
  const hasSmartArtic = hasAny(["smart_articulation"]);
  const hasEnhancedArticOrLimbs =
    hasAny(["enhanced_articulation"]) || (Array.isArray(character.cyberlimbs) && character.cyberlimbs.length > 0);
  if (hasSmartArtic && hasEnhancedArticOrLimbs) {
    addIssue(issues, {
      code: "INCOMPATIBLE_JOINT_AUGS",
      path: "character.augmentations",
      message: "Smart Articulation är inkompatibel med Enhanced Articulation och cyberlimbs (CF s. 105).",
      details: { conflict: ["smart_articulation", "enhanced_articulation_or_cyberlimbs"] }
    });
  }

  // --- Run Faster Slice 1: Metageniska kvaliteter, Metasapients, Shapeshifters & Infected ---

  // 10. Arcane Arrester mot Magic Resistance (RF L4555)
  if (hasAny(["arcane_arrester"]) && hasAny(["magic_resistance"])) {
    addIssue(issues, {
      code: "INCOMPATIBLE_QUALITIES",
      path: "character.qualities",
      message: "Arcane Arrester kan inte kombineras med Magic Resistance (Run Faster s. 126).",
      details: { conflict: ["arcane_arrester", "magic_resistance"] }
    });
  }

  // 11. Balance Receptor mot cyberears / balance augmenter (RF L4559)
  if (hasAny(["balance_receptor"]) && hasAny(["cyberear", "balance_augmenter"])) {
    addIssue(issues, {
      code: "INCOMPATIBLE_METAGENIC_AUG",
      path: "character.augmentations",
      message: "Balance Receptor är inkompatibel med cyberears och balance augmenter (Run Faster s. 126).",
      details: { conflict: ["balance_receptor", "cyberears_or_balance_augmenter"] }
    });
  }

  // 12. Broadened Auditory Spectrum mot earware (RF L4599)
  if (
    hasAny(["broadened_auditory_spectrum", "broadened_auditory"]) &&
    (hasAny(["cyberear", "earware", "audio_enhancement"]) || hasExact(["damper", "sound_damper"]))
  ) {
    addIssue(issues, {
      code: "INCOMPATIBLE_METAGENIC_AUG",
      path: "character.augmentations",
      message: "Broadened Auditory Spectrum är inkompatibel med all earware (Run Faster s. 127).",
      details: { conflict: ["broadened_auditory_spectrum", "earware"] }
    });
  }

  // 13. Celerity mot ben-/muskel-augs och Satyr Legs (RF L4619)
  const hasLegCyberlimb =
    Array.isArray(character.cyberlimbs) &&
    character.cyberlimbs.some((cl) => {
      if (!cl || typeof cl !== "object") return false;
      const slot = String(cl.slot ?? "").trim().toLowerCase();
      if (slot) return slot.startsWith("leg") || slot === "foot";
      const k = normalizeItemKey(cl.name ?? cl.type ?? cl.id);
      return k.includes("leg") || k.includes("foot");
    });
  const hasLegMuscleAug =
    hasAny(["muscle_replacement", "muscle_toner", "muscle_augmentation", "satyr_legs"]) ||
    hasLegCyberlimb;
  if (hasAny(["celerity"]) && hasLegMuscleAug) {
    addIssue(issues, {
      code: "INCOMPATIBLE_METAGENIC_AUG",
      path: "character.augmentations",
      message: "Celerity kan inte kombineras med ben-/muskel-augs eller Satyr Legs (Run Faster s. 127).",
      details: { conflict: ["celerity", "leg_or_muscle_system_or_satyr_legs"] }
    });
  }

  // 14. Natural Venom mot Corrosive Spit (RF L4803)
  if (hasAny(["natural_venom"]) && hasAny(["corrosive_spit"])) {
    addIssue(issues, {
      code: "INCOMPATIBLE_QUALITIES",
      path: "character.qualities",
      message: "Natural Venom är inkompatibel med Corrosive Spit (Run Faster s. 132).",
      details: { conflict: ["natural_venom", "corrosive_spit"] }
    });
  }

  // 15. Photometabolism mot Nocturnal / hud- & hårmodifikationer (RF L4817)
  if (hasAny(["photometabolism"]) && (hasAny(["nocturnal"]) || hasSkinAug)) {
    addIssue(issues, {
      code: "INCOMPATIBLE_METAGENIC_AUG",
      path: "character.qualities",
      message: "Photometabolism är inkompatibel med Nocturnal och hud-/hårmodifikationer (Run Faster s. 132).",
      details: { conflict: ["photometabolism", "nocturnal_or_skin_hair_mod"] }
    });
  }

  // 16. Third Eye mot Cyclopean Eye (RF L5059)
  if (hasAny(["third_eye"]) && hasAny(["cyclopean_eye"])) {
    addIssue(issues, {
      code: "INCOMPATIBLE_QUALITIES",
      path: "character.qualities",
      message: "Third Eye är inkompatibel med Cyclopean Eye (Run Faster s. 139).",
      details: { conflict: ["third_eye", "cyclopean_eye"] }
    });
  }

  // 17. Vestigial Tail mot Functional Tail / svans-augs (RF L5071)
  if (hasAny(["vestigial_tail"]) && hasAny(["functional_tail", "balance_tail", "cyber_tail", "bioware_tail"])) {
    addIssue(issues, {
      code: "INCOMPATIBLE_QUALITIES",
      path: "character.qualities",
      message: "Vestigial Tail är inkompatibel med Functional Tail samt cyber-/bioware-svansar (Run Faster s. 139).",
      details: { conflict: ["vestigial_tail", "functional_or_aug_tail"] }
    });
  }

  // 18. Infected (HMHVV) mot Technomancer/Resonance (RF L6033) & Magic Resistance (RF L6001)
  const isInfected =
    Boolean(character.infectedForm) ||
    hasExact([
      "bandersnatch", "banshee", "dzoo_noo_qua", "fomoraig", "ghoul",
      "gnawer", "goblin", "grendel", "harvester", "loup_garou",
      "mutaqua", "nosferatu", "vampire", "wendigo"
    ]);
  const resEffOrNat =
    character.attributes?.resonance?.effective ??
    character.attributes?.resonance?.natural ??
    character.attributes?.resonance?.purchased;
  const isTechnomancer =
    String(character.creation?.magicType ?? character.magicType ?? "").toLowerCase() === "technomancer" ||
    hasAny(["technomancer"]) ||
    (typeof character.resonance === "number" && character.resonance > 0) ||
    (typeof resEffOrNat === "number" && resEffOrNat > 0);
  if (isInfected && isTechnomancer) {
    addIssue(issues, {
      code: "INCOMPATIBLE_INFECTED_RESONANCE",
      path: "character.infectedForm",
      message: "Infected-karaktärer (HMHVV) kan inte vara Technomancers eller ha Resonance (Run Faster s. 160).",
      details: { conflict: ["infected", "technomancer_resonance"] }
    });
  }
  if (isInfected && hasAny(["magic_resistance"])) {
    addIssue(issues, {
      code: "INCOMPATIBLE_QUALITIES",
      path: "character.qualities",
      message: "Infected-karaktärer kan inte ha kvaliteten Magic Resistance (Run Faster s. 160).",
      details: { conflict: ["infected", "magic_resistance"] }
    });
  }

  // 19. Infected med Regeneration accepterar enbart deltaware-augmenteringar (RF L5709)
  const hasRegeneration = hasAny(["regeneration"]) || character.hasRegeneration === true;
  if (isInfected && hasRegeneration && Array.isArray(character.augmentations)) {
    const nonDelta = character.augmentations.filter(
      (a) => a && typeof a === "object" && String(a.grade ?? "standard").toLowerCase() !== "delta" && String(a.grade ?? "").toLowerCase() !== "deltaware"
    );
    if (nonDelta.length > 0) {
      addIssue(issues, {
        code: "INFECTED_REGENERATION_NON_DELTAWARE",
        path: "character.augmentations",
        message: "Infected med Regeneration kan endast acceptera deltaware-augmenteringar (Run Faster s. 152).",
        details: { rejectedIds: nonDelta.map((a) => a.id ?? a.name ?? "unknown") }
      });
    }
  }

  // 20. Metasapients och Shapeshifters med naturlig Magic kan inte ha Resonance/Technomancer (RF L4134)
  const metaKeyNorm = String(character.metatype ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (METATYPE_ATTRIBUTES[metaKeyNorm]?.naturalMagic && isTechnomancer) {
    addIssue(issues, {
      code: "INCOMPATIBLE_NATURAL_MAGIC_RESONANCE",
      path: "character.metatype",
      message: `Metatypen "${character.metatype}" har naturlig Magic 1 och kan inte välja Resonance/Technomancer (Run Faster s. 117).`,
      details: { metatype: metaKeyNorm }
    });
  }

  // --- Run Faster Slice 2: Kvalitetsinkompatibiliteter (s. 168-181) ---

  // 21. Hawk Eye / Night Vision / Blind mot cybereyes/ögon-augs (RF s. 168, 169, 174)
  const hasEyeAug = hasAny(["cybereye", "retinal_duplication", "vision_enhancement", "low_light_vision_aug"]);
  const eyeQualityConflicts = ["hawk_eye", "night_vision", "blind"].filter((q) =>
    q === "blind" ? hasExact(["blind"]) : hasAny([q])
  );
  if (hasEyeAug && eyeQualityConflicts.length > 0) {
    addIssue(issues, {
      code: "INCOMPATIBLE_EYE_QUALITY_AUG",
      path: "character.qualities",
      message: `Ögonkvalitet (${eyeQualityConflicts.join(", ")}) är inkompatibel med cybereyes/ögonförstärkningar (Run Faster s. 168/169/174).`,
      details: { qualities: eyeQualityConflicts }
    });
  }

  // 22. Records on File mot Erased (RF s. 181)
  if (hasAny(["records_on_file"]) && hasAny(["erased"])) {
    addIssue(issues, {
      code: "INCOMPATIBLE_QUALITIES",
      path: "character.qualities",
      message: "Records on File kan inte kombineras med Erased (Run Faster s. 181).",
      details: { conflict: ["records_on_file", "erased"] }
    });
  }

  // 23. Reduced (Sight) mot Blind & Reduced (Hearing) mot Deaf (RF s. 181)
  if (hasAny(["reduced_sight", "reduced_(sight)"]) && hasExact(["blind"])) {
    addIssue(issues, {
      code: "INCOMPATIBLE_QUALITIES",
      path: "character.qualities",
      message: "Reduced (Sight) kan inte kombineras med Blind (Run Faster s. 181).",
      details: { conflict: ["reduced_sight", "blind"] }
    });
  }
  if (hasAny(["reduced_hearing", "reduced_(hearing)"]) && hasExact(["deaf"])) {
    addIssue(issues, {
      code: "INCOMPATIBLE_QUALITIES",
      path: "character.qualities",
      message: "Reduced (Hearing) kan inte kombineras med Deaf (Run Faster s. 181).",
      details: { conflict: ["reduced_hearing", "deaf"] }
    });
  }

  // --- Run & Gun 4D-kontroller: Rustningslager, kampsport & miljöfördelar (s. 72–185) ---

  // 24. Exklusiva rustningar (Mil-Spec, Desert Suit, Polar Survival Suit, Spacesuit) kan ej bäras med annan rustning (RG s. 72/79/83)
  const wornArmors = (Array.isArray(character.armor) ? character.armor : [])
    .filter((a) => a && a.worn !== false)
    .map((a) => {
      const key = itemKey(a);
      return { raw: a, key, isHelmet: hasKeyToken(key, "helmet") };
    });
  const isMilSpec = (k) => hasKeyToken(k, "mil_spec") || hasKeyToken(k, "milspec");
  const exclusiveArmorTypes = [
    { match: isMilSpec, allowHelmet: true, label: "Hardened Mil-Spec Battle Armor (RG s. 72)" },
    { match: (k) => hasKeyToken(k, "desert_suit"), allowHelmet: false, label: "Desert Suit (RG s. 79)" },
    { match: (k) => hasKeyToken(k, "polar_survival_suit"), allowHelmet: false, label: "Polar Survival Suit (RG s. 79)" },
    { match: (k) => hasKeyToken(k, "spacesuit") || hasKeyToken(k, "space_suit"), allowHelmet: false, label: "Spacesuit (RG s. 83)" }
  ];
  for (const ex of exclusiveArmorTypes) {
    // En tillåten hjälm (t.ex. Mil-Spec Helmet) är aldrig själva den exklusiva rustningen,
    // annars blir resultatet beroende av listans ordning.
    const isAllowedHelmet = (a) => ex.allowHelmet && a.isHelmet;
    const exItem = wornArmors.find((a) => !isAllowedHelmet(a) && ex.match(a.key));
    if (exItem) {
      const others = wornArmors.filter((a) => a !== exItem && !isAllowedHelmet(a) && a.raw.paidByEssence !== true);
      if (others.length > 0) {
        addIssue(issues, {
          code: "INCOMPATIBLE_ARMOR_LAYERING",
          path: "character.armor",
          message: `${ex.label} kan inte bäras tillsammans med annan rustning (${others.map((o) => o.raw.name ?? o.key).join(", ")}).`,
          details: { exclusive: exItem.key, conflicting: others.map((o) => o.key) }
        });
      }
    }
  }

  // 25. AAS Arms/Legs/Vitals Kits mot Full-Body Armor / Armor Vest / Armor Jacket (RG s. 75)
  const hasFullBodyArmor = wornArmors.some(
    (a) =>
      !a.isHelmet &&
      (hasKeyToken(a.key, "full_body") || hasKeyToken(a.key, "fullbody") || isMilSpec(a.key) || hasKeyToken(a.key, "security_armor"))
  );
  const hasVestOrJacket = wornArmors.some((a) => hasKeyToken(a.key, "armor_vest") || hasKeyToken(a.key, "armor_jacket"));
  if (hasFullBodyArmor && wornArmors.some((a) => hasKeyToken(a.key, "arms_kit") || hasKeyToken(a.key, "legs_kit"))) {
    addIssue(issues, {
      code: "INCOMPATIBLE_ARMOR_LAYERING",
      path: "character.armor",
      message: "AAS Arms/Legs Kit kan inte kombineras med helkroppsrustning (Run & Gun s. 75).",
      details: { conflict: ["aas_arms_or_legs_kit", "full_body_armor"] }
    });
  }
  if ((hasFullBodyArmor || hasVestOrJacket) && wornArmors.some((a) => hasKeyToken(a.key, "vitals_kit"))) {
    addIssue(issues, {
      code: "INCOMPATIBLE_ARMOR_LAYERING",
      path: "character.armor",
      message: "AAS Vitals Kit kan inte kombineras med helkroppsrustning, Armor Vest eller Armor Jacket (Run & Gun s. 75).",
      details: { conflict: ["aas_vitals_kit", "full_body_vest_or_jacket"] }
    });
  }

  // 26. Radiation Sponge mot Radiation Resistant (RG s. 185)
  if (hasAny(["radiation_sponge"]) && hasAny(["radiation_resistant", "radiation_resistance"])) {
    addIssue(issues, {
      code: "INCOMPATIBLE_QUALITIES",
      path: "character.qualities",
      message: "Radiation Resistant är inkompatibel med Radiation Sponge (Run & Gun s. 185).",
      details: { conflict: ["radiation_resistant", "radiation_sponge"] }
    });
  }

  // 27. Kampsport (Run & Gun s. 136–151): chargen-tak (max 1 stil, max 5 tekniker), Carromeleg endast för alver, Adept-överlapp & Two-Weapon Reach <= 1
  const martialArts = character.martialArts;
  if (martialArts && typeof martialArts === "object") {
    const styles = Array.isArray(martialArts.styles) ? martialArts.styles : [];
    const techniques = Array.isArray(martialArts.techniques) ? martialArts.techniques : [];
    const normList = (arr) => arr.map((x) => normalizeItemKey(typeof x === "string" ? x : (x?.name ?? x?.id)));
    const normStyles = normList(styles);
    const normTechs = normList(techniques);

    if (lifecycleMode4D === "chargen") {
      if (normStyles.length > 1) {
        addIssue(issues, {
          code: "CHARGEN_MARTIAL_ART_STYLE_LIMIT",
          path: "character.martialArts.styles",
          message: `Vid chargen får högst 1 kampsportsstil väljas (hittade ${normStyles.length}) (Run & Gun s. 136).`,
          details: { count: normStyles.length, max: 1 }
        });
      }
      if (normTechs.length > 5) {
        addIssue(issues, {
          code: "CHARGEN_MARTIAL_ART_TECHNIQUE_LIMIT",
          path: "character.martialArts.techniques",
          message: `Vid chargen får högst 5 kampsportstekniker väljas totalt (hittade ${normTechs.length}) (Run & Gun s. 136).`,
          details: { count: normTechs.length, max: 5 }
        });
      }
    }

    const isElf = metaKeyNorm === "elf" || metaKeyNorm === "dryad" || metaKeyNorm === "nocturna" || metaKeyNorm === "wakyambi" || metaKeyNorm === "xapiri_thepe";
    if (normStyles.some((s) => s.includes("carromeleg")) && !isElf) {
      addIssue(issues, {
        code: "MARTIAL_ART_METATYPE_RESTRICTION",
        path: "character.martialArts.styles",
        message: `Kampsportsstilen Carromeleg lärs endast ut till alver (metatyp: "${character.metatype ?? "okänd"}") (Run & Gun s. 138).`,
        details: { style: "carromeleg", metatype: metaKeyNorm }
      });
    }

    // Adept Power / Martial Art overlap (RG s. 146)
    const adeptPowers = normList(Array.isArray(character.adeptPowers) ? character.adeptPowers : []);
    const overlaps = [
      { power: "light_body", tech: "rolling_cloud" },
      { power: "light_body", tech: "leaping_mantis" },
      { power: "wall_running", tech: "monkey_climb" }
    ];
    for (const ov of overlaps) {
      if (adeptPowers.includes(ov.power) && normTechs.includes(ov.tech)) {
        addIssue(issues, {
          code: "ADEPT_MARTIAL_ART_OVERLAP",
          severity: "warning",
          path: "character.martialArts.techniques",
          message: `Adeptkraften "${ov.power}" överlappar och ersätter kampsportstekniken "${ov.tech}" när kraften är aktiv (Run & Gun s. 146).`,
          details: ov
        });
      }
    }

    // Two-Weapon-Style Attack kräver Reach <= 1 per vapen (RG s. 151)
    if (normTechs.some((t) => t.includes("two_weapon_style_attack")) && Array.isArray(martialArts.twoWeaponReachValues)) {
      const invalidReach = martialArts.twoWeaponReachValues.filter((r) => typeof r === "number" && r > 1);
      if (invalidReach.length > 0) {
        addIssue(issues, {
          code: "MARTIAL_ART_WEAPON_REACH_EXCEEDED",
          path: "character.martialArts.twoWeaponReachValues",
          message: "Two-Weapon-Style Attack kräver att båda vapnen har Reach 0 eller 1 (Run & Gun s. 151).",
          details: { invalidReach }
        });
      }
    }
  }

  // --- Street Grimoire 4D-kontroller: Adept Ways, Spirits, Toxic/Blood Magic, Adept vs. Kampsport & Alchemy (s. 87–247) ---
  const normSgList = (arr) =>
    (Array.isArray(arr) ? arr : []).map((x) =>
      String(typeof x === "string" ? x : (x?.name ?? x?.id ?? "")).trim().toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "")
    );
  const sgAdeptPowers = normSgList(character.adeptPowers);
  const sgMaTechs = normSgList(character.martialArts?.techniques);
  const sgQualities = normSgList(rawQualList);
  const sgMagic = character.magic && typeof character.magic === "object" ? character.magic : {};

  // 28. Adept Way-exklusivitet: högst 1 Adept Way åt gången (SG s. 199)
  const adeptWays = [
    "athletes_way", "the_athletes_way", "artists_way", "the_artists_way",
    "beasts_way", "the_beasts_way", "burnouts_way", "the_burnouts_way",
    "invisible_way", "the_invisible_way", "magicians_way", "the_magicians_way",
    "speakers_way", "the_speakers_way", "spiritual_way", "the_spiritual_way",
    "warriors_way", "the_warriors_way"
  ];
  const matchedWays = new Set();
  for (const w of adeptWays) {
    if (sgQualities.includes(w) || hasAny([w])) matchedWays.add(w.replace(/^the_/, ""));
  }
  if (Array.isArray(sgMagic.adeptWays)) {
    for (const w of normSgList(sgMagic.adeptWays)) matchedWays.add(w.replace(/^the_/, ""));
  }
  if (matchedWays.size > 1) {
    addIssue(issues, {
      code: "INCOMPATIBLE_ADEPT_WAYS",
      path: "character.qualities",
      message: `En Adept får bara följa högst 1 Adept Way åt gången (hittade: ${[...matchedWays].join(", ")}) (Street Grimoire s. 199).`,
      details: { ways: [...matchedWays] }
    });
  }

  // 29. Burnout's Way: ej vid chargen & kräver minst 2 förlorad Magic (SG s. 201)
  if (matchedWays.has("burnouts_way")) {
    const magicLost = typeof sgMagic.magicLost === "number" ? sgMagic.magicLost : 0;
    if (lifecycleMode4D === "chargen" || magicLost < 2) {
      addIssue(issues, {
        code: "BURNOUTS_WAY_REQUIREMENT_NOT_MET",
        path: "character.magic",
        message: "The Burnout's Way kan inte väljas vid chargen och kräver att karaktären har förlorat minst 2 poäng Magic (Street Grimoire s. 201).",
        details: { lifecycleMode: lifecycleMode4D, magicLost, minMagicLost: 2 }
      });
    }
  }

  // 30. Magician's Way: Improved Reflexes får ej väljas för Way-rabatt (SG s. 203)
  if (matchedWays.has("magicians_way")) {
    const discounted = normSgList(sgMagic.wayDiscountedPowers);
    if (discounted.some((p) => p.includes("improved_reflexes"))) {
      addIssue(issues, {
        code: "INCOMPATIBLE_WAY_DISCOUNT_POWER",
        path: "character.magic.wayDiscountedPowers",
        message: "The Magician's Way får inte applicera Way-rabatt på adeptkraften Improved Reflexes (Street Grimoire s. 203).",
        details: { way: "magicians_way", forbiddenPower: "improved_reflexes" }
      });
    }
  }

  // 31. Fettered Spirit / Ally Spirit 1-at-a-time-exklusivitet (SG s. 213)
  const fetteredCount = typeof sgMagic.fetteredSpiritsCount === "number" ? sgMagic.fetteredSpiritsCount : 0;
  const allySpiritsCount =
    typeof sgMagic.allySpiritsCount === "number"
      ? sgMagic.allySpiritsCount
      : (sgMagic.hasAllySpirit === true ? 1 : 0);
  if (fetteredCount + allySpiritsCount > 1) {
    addIssue(issues, {
      code: "FETTERED_SPIRIT_LIMIT_EXCEEDED",
      path: "character.magic",
      message: "En magiker får högst ha 1 Fettered Spirit åt gången, och en Ally Spirit räknas som en Fettered Spirit (Street Grimoire s. 213).",
      details: { fetteredCount, allySpiritsCount, hasAllySpirit: allySpiritsCount > 0 }
    });
  }

  // 32. Ally Spirit & Free Spirit får aldrig ha Conjuring-färdigheter (SG s. 225, 229)
  const entityTypeNorm = String(character.entityType ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (entityTypeNorm === "ally_spirit" || entityTypeNorm === "free_spirit") {
    const conjuringSkills = ["summoning", "binding", "banishing", "conjuring"];
    const charSkills = normSgList(character.skills);
    const forbidden = charSkills.filter((s) => conjuringSkills.some((c) => s.includes(c)));
    if (forbidden.length > 0) {
      addIssue(issues, {
        code: "SPIRIT_CONJURING_SKILL_FORBIDDEN",
        path: "character.skills",
        message: `Ally Spirits och Free Spirits får aldrig inneha färdigheter ur Conjuring-gruppen (${forbidden.join(", ")}) (Street Grimoire s. 225/229).`,
        details: { entityType: entityTypeNorm, forbiddenSkills: forbidden }
      });
    }
  }

  // 33. Toxic-only besvärjelser/krafter/metamagier kräver en Toxic-tradition (SG s. 87)
  const traditionNorm = String(sgMagic.tradition ?? "").trim().toLowerCase();
  const isToxicTradition = traditionNorm.startsWith("toxic");
  if (sgMagic.usesToxicOnlyMagic === true && !isToxicTradition) {
    addIssue(issues, {
      code: "TOXIC_TRADITION_REQUIRED",
      path: "character.magic.tradition",
      message: `Toxic-exklusiva besvärjelser, krafter eller metamagier kräver en Toxic-tradition (nuvarande: "${sgMagic.tradition ?? "ingen"}") (Street Grimoire s. 87).`,
      details: { tradition: sgMagic.tradition ?? null }
    });
  }

  // 34. Blood Magic Athame kräver metamagin Sacrifice (SG s. 91)
  const hasAthame = hasAny(["athame", "blood_athame"]) || sgMagic.hasAthame === true;
  const hasSacrifice =
    hasExact(["sacrifice"]) ||
    sgMagic.metamagic?.sacrifice === true ||
    normSgList(sgMagic.metamagics).includes("sacrifice");
  if (hasAthame && !hasSacrifice) {
    addIssue(issues, {
      code: "BLOOD_MAGIC_SACRIFICE_REQUIRED",
      path: "character.magic",
      message: "En Blood Magic Athame kräver metamagin Sacrifice (Street Grimoire s. 91).",
      details: { requiredMetamagic: "sacrifice" }
    });
  }

  // 35. Adept Power mot Martial Arts-exklusivitet (SG s. 188, 191, 193)
  const sgAdeptMaConflicts = [
    { power: "counterstrike", techs: ["counterstrike", "opposing_force"], page: 188 },
    { power: "inertia_strike", techs: ["imposing_stone"], page: 191 },
    { power: "riposte", techs: ["riposte", "yielding_force"], page: 193 }
  ];
  for (const c of sgAdeptMaConflicts) {
    if (sgAdeptPowers.includes(c.power)) {
      const hit = c.techs.filter((t) => sgMaTechs.includes(t));
      if (hit.length > 0) {
        addIssue(issues, {
          code: "INCOMPATIBLE_ADEPT_MARTIAL_ART",
          path: "character.martialArts.techniques",
          message: `Adeptkraften "${c.power}" kan inte kombineras med kampsportstekniken "${hit.join(", ")}" (Street Grimoire s. ${c.page}).`,
          details: { power: c.power, techniques: hit }
        });
      }
    }
  }

  // 36. Elemental Strike + Penetrating Strike får ej kombineras samtidigt (SG s. 193)
  if (sgAdeptPowers.includes("elemental_strike") && sgAdeptPowers.includes("penetrating_strike")) {
    addIssue(issues, {
      code: "INCOMPATIBLE_ADEPT_POWERS",
      path: "character.adeptPowers",
      message: "Adeptkrafterna Elemental Strike och Penetrating Strike kan inte användas samtidigt (Street Grimoire s. 193).",
      details: { conflict: ["elemental_strike", "penetrating_strike"] }
    });
  }

  // 37. Mystic Cuffs verkningslösa med cyberarms (SG s. 242) & Magical Compounds förbjudna vid chargen (SG s. 247)
  const hasCyberarm =
    (Array.isArray(character.cyberlimbs) &&
      character.cyberlimbs.some((cl) => {
        if (!cl || typeof cl !== "object") return false;
        const slot = String(cl.slot ?? "").trim().toLowerCase();
        if (slot) return slot.startsWith("arm") || slot === "hand";
        const k = normalizeItemKey(cl.name ?? cl.type ?? cl.id);
        return k.includes("cyberarm") || k.includes("lower_arm") || k.includes("cyberhand");
      })) ||
    hasAny(["cyberarm", "full_cyberarm", "lower_cyberarm"]);
  if (sgMagic.wearingMysticCuffs === true && hasCyberarm) {
    addIssue(issues, {
      code: "MYSTIC_CUFFS_INEFFECTIVE_CYBERARM",
      severity: "warning",
      path: "character.magic.wearingMysticCuffs",
      message: "Mystic Cuffs har ingen effekt på karaktärer med en eller flera cyberarms (Street Grimoire s. 242).",
      details: { restraint: "mystic_cuffs" }
    });
  }
  if (lifecycleMode4D === "chargen" && Array.isArray(sgMagic.magicalCompounds) && sgMagic.magicalCompounds.length > 0) {
    addIssue(issues, {
      code: "CHARGEN_MAGICAL_COMPOUND_FORBIDDEN",
      path: "character.magic.magicalCompounds",
      message: "Startkaraktärer vid chargen får inte lära sig formler för Magical Compounds (Street Grimoire s. 247).",
      details: { count: sgMagic.magicalCompounds.length }
    });
  }

  // --- Data Trails 4D-kontroller: Matrix-kvaliteter, Commlink/Deck-moddar, Foundations & A.I. (s. 60–190) ---
  const dtMatrix = character.matrix && typeof character.matrix === "object" ? character.matrix : {};
  const isAiCharacter =
    entityTypeNorm === "ai" ||
    entityTypeNorm === "e_ghost" ||
    entityTypeNorm === "metasapient_ai" ||
    metaKeyNorm === "ai" ||
    metaKeyNorm === "e_ghost" ||
    metaKeyNorm === "metasapient_ai" ||
    character.isAi === true;
  const hackingSkillObj = (Array.isArray(character.skills) ? character.skills : []).find(
    (s) => String(s?.name ?? s?.id ?? "").trim().toLowerCase() === "hacking"
  );
  const hackingRating = typeof hackingSkillObj?.rating === "number" ? hackingSkillObj.rating : 0;

  // 38. Decaying Dissonance kräver Technomancer (DT s. 60)
  if ((sgQualities.includes("decaying_dissonance") || hasAny(["decaying_dissonance"])) && !isTechnomancer) {
    addIssue(issues, {
      code: "DECAYING_DISSONANCE_TECHNOMANCER_ONLY",
      path: "character.qualities",
      message: "Kvaliteten Decaying Dissonance kan endast väljas av Technomancers (Data Trails s. 60).",
      details: { quality: "decaying_dissonance" }
    });
  }

  // 39. Wanted by GOD förbjuder Technomancer och kräver Hacking >= 3 (DT s. 62)
  if (sgQualities.includes("wanted_by_god") || hasAny(["wanted_by_god"])) {
    if (isTechnomancer || hackingRating < 3) {
      addIssue(issues, {
        code: "WANTED_BY_GOD_REQUIREMENT_NOT_MET",
        path: "character.qualities",
        message: "Wanted by GOD kräver minst Hacking 3 och får inte väljas av Technomancers (Data Trails s. 62).",
        details: { isTechnomancer, hackingRating, minHacking: 3 }
      });
    }
  }

  // 40. Commlink max 1 dongle åt gången & standardenhet max 1 Odd Mod (DT s. 78, 84)
  if (Array.isArray(dtMatrix.commlinkDongles) && dtMatrix.commlinkDongles.length > 1) {
    addIssue(issues, {
      code: "DEVICE_DONGLE_OR_MOD_LIMIT_EXCEEDED",
      path: "character.matrix.commlinkDongles",
      message: `En commlink kan bara använda högst 1 dongle åt gången (hittade ${dtMatrix.commlinkDongles.length}) (Data Trails s. 78).`,
      details: { count: dtMatrix.commlinkDongles.length, max: 1 }
    });
  }

  // 41. A.I. karaktärsskapande: ej Life Modules, ingen Magic/Resonance, Depth <= 6 vid chargen, Edge <= Depth (DT s. 177–179)
  if (isAiCharacter) {
    if (character.creation?.method === "life_modules") {
      addIssue(issues, {
        code: "AI_LIFE_MODULES_FORBIDDEN",
        path: "character.creation.method",
        message: "A.I.-karaktärer kan inte skapas med Life Modules-systemet (Data Trails s. 177).",
        details: { method: "life_modules" }
      });
    }
    const aiHasMagicOrRes =
      isTechnomancer ||
      (typeof character.attributes?.magic?.purchased === "number" && character.attributes.magic.purchased > 0) ||
      (typeof character.attributes?.magic?.natural === "number" && character.attributes.magic.natural > 0) ||
      (typeof character.attributes?.resonance?.purchased === "number" && character.attributes.resonance.purchased > 0) ||
      (typeof character.attributes?.resonance?.natural === "number" && character.attributes.resonance.natural > 0) ||
      (typeof character.attributes?.resonance?.effective === "number" && character.attributes.resonance.effective > 0);
    if (aiHasMagicOrRes) {
      addIssue(issues, {
        code: "AI_MAGIC_RESONANCE_FORBIDDEN",
        path: "character.attributes",
        message: "A.I.-karaktärer får aldrig ha attributen Magic eller Resonance (Data Trails s. 178).",
        details: { entityType: "ai" }
      });
    }
    const aiDepth = typeof dtMatrix.depth === "number" ? dtMatrix.depth : (typeof character.attributes?.depth?.natural === "number" ? character.attributes.depth.natural : null);
    if (lifecycleMode4D === "chargen" && aiDepth !== null && aiDepth > 6) {
      addIssue(issues, {
        code: "AI_CHARGEN_DEPTH_CAP_EXCEEDED",
        path: "character.matrix.depth",
        message: `En A.I. kan ha högst Depth 6 vid chargen (hittade ${aiDepth}) (Data Trails s. 178).`,
        details: { depth: aiDepth, max: 6 }
      });
    }
    const aiEdge = typeof character.attributes?.edge?.natural === "number" ? character.attributes.edge.natural : null;
    if (aiDepth !== null && aiEdge !== null && aiEdge > aiDepth) {
      addIssue(issues, {
        code: "AI_EDGE_EXCEEDS_DEPTH",
        path: "character.attributes.edge",
        message: `En A.I.:s Edge (${aiEdge}) får inte överstiga dess Depth (${aiDepth}) (Data Trails s. 178).`,
        details: { edge: aiEdge, depth: aiDepth }
      });
    }

    // 42. A.I. kan ej välja Exceptional Attribute (måste använda Exceptional Entity) (DT s. 179)
    if (sgQualities.some((q) => q.startsWith("exceptional_attribute")) || hasAny(["exceptional_attribute"])) {
      addIssue(issues, {
        code: "INCOMPATIBLE_AI_QUALITY",
        path: "character.qualities",
        message: "A.I.-karaktärer kan inte välja Exceptional Attribute (använd Exceptional Entity) (Data Trails s. 179).",
        details: { forbiddenQuality: "exceptional_attribute" }
      });
    }

    // 43. A.I. med Fragmentation vid chargen börjar på Essence 5 (får ej höjas till 6 vid chargen) (DT s. 183)
    const hasFragmentation = sgQualities.includes("fragmentation") || hasAny(["fragmentation"]);
    const essScaled = typeof character.essence?.baseScaled === "number" ? character.essence.baseScaled : null;
    if (lifecycleMode4D === "chargen" && hasFragmentation && essScaled !== null && essScaled > 50000) {
      addIssue(issues, {
        code: "AI_FRAGMENTATION_CHARGEN_ESSENCE",
        path: "character.essence.baseScaled",
        message: "En A.I. med Fragmentation vid chargen startar med Essence 5 och får inte höjas till 6 under chargen (Data Trails s. 183).",
        details: { baseScaled: essScaled, maxBaseScaled: 50000 }
      });
    }
  }

  // 44. Advanced Programs: endast A.I./E-Ghost och aldrig på commlinks (DT s. 190)
  if (Array.isArray(dtMatrix.advancedPrograms) && dtMatrix.advancedPrograms.length > 0) {
    if (!isAiCharacter || String(dtMatrix.hostDeviceType ?? "").toLowerCase() === "commlink") {
      addIssue(issues, {
        code: "AI_ADVANCED_PROGRAM_RESTRICTION",
        path: "character.matrix.advancedPrograms",
        message: "Advanced Programs är endast tillgängliga för A.I./e-ghosts och kan inte köras på commlinks (Data Trails s. 190).",
        details: { isAiCharacter, hostDeviceType: dtMatrix.hostDeviceType ?? null }
      });
    }
  }

  // 45. Foundations: Agents och Pilot-program får ej gå in i Foundations (DT s. 137)
  if (dtMatrix.enteringFoundation === true && (entityTypeNorm === "agent" || entityTypeNorm === "pilot")) {
    addIssue(issues, {
      code: "FOUNDATION_AGENT_PILOT_FORBIDDEN",
      path: "character.matrix.enteringFoundation",
      message: "Agents och Pilot-program kan inte gå in i en Hosts Foundation (Data Trails s. 137).",
      details: { entityType: entityTypeNorm }
    });
  }

  // --- Rigger 5.0 (4D-inkompatibilitet, Mod Points, Mod Slots & fordonsbegränsningar) ---
  const r5Drones = Array.isArray(character.drones) ? character.drones : [];
  for (const drone of r5Drones) {
    if (!drone || typeof drone !== "object") continue;
    const dId = drone.id ?? drone.name ?? "drone";
    const baseBody = typeof drone.baseBody === "number" ? drone.baseBody : (typeof drone.body === "number" ? drone.body : null);
    const currentBody = typeof drone.body === "number" ? drone.body : baseBody;

    // 46. Drone Mod Points: förbrukade MP får ej överstiga Body + downgradeBonus (max 1) + immobile (+2) + bodyDowngradeNet (+1/steg) (R5 s. 112-115)
    if (baseBody !== null && typeof drone.modPointsSpent === "number") {
      const downgradeBonus = drone.hasDowngrade ? 1 : 0;
      const immobileBonus = drone.immobile ? 2 : 0;
      const bodyReduced = baseBody !== null && currentBody !== null && currentBody < baseBody ? baseBody - currentBody : 0;
      const maxMp = baseBody + downgradeBonus + immobileBonus + bodyReduced;
      if (drone.modPointsSpent > maxMp) {
        addIssue(issues, {
          code: "DRONE_MOD_POINTS_EXCEEDED",
          entityId: dId,
          path: `character.drones.${dId}.modPointsSpent`,
          message: `Drönaren "${dId}" har spenderat ${drone.modPointsSpent} Mod Points (max ${maxMp}) (Rigger 5.0 s. 112).`,
          details: { spent: drone.modPointsSpent, maxMp }
        });
      }
    }

    // 47. Drone Attribute Max (2x startvärde), Body får aldrig uppgraderas och aldrig sänkas under hälften (R5 s. 112-113)
    if (baseBody !== null && currentBody !== null) {
      if (currentBody > baseBody) {
        addIssue(issues, {
          code: "DRONE_BODY_UPGRADE_FORBIDDEN",
          entityId: dId,
          path: `character.drones.${dId}.body`,
          message: `Drönaren "${dId}": Body kan aldrig uppgraderas (${baseBody} -> ${currentBody}) (Rigger 5.0 s. 112).`,
          details: { baseBody, body: currentBody }
        });
      }
      const minBody = Math.ceil(baseBody / 2);
      if (currentBody < minBody) {
        addIssue(issues, {
          code: "DRONE_BODY_DOWNGRADE_LIMIT_EXCEEDED",
          entityId: dId,
          path: `character.drones.${dId}.body`,
          message: `Drönaren "${dId}": Body (${currentBody}) får inte sänkas under hälften av startvärdet (${minBody}) (Rigger 5.0 s. 113).`,
          details: { baseBody, body: currentBody, minBody }
        });
      }
    }
    if (drone.upgradedAttributes && typeof drone.upgradedAttributes === "object") {
      for (const [attr, vals] of Object.entries(drone.upgradedAttributes)) {
        if (!vals || typeof vals.base !== "number" || typeof vals.current !== "number") continue;
        const maxVal = vals.base * 2;
        if (vals.current > maxVal) {
          addIssue(issues, {
            code: "DRONE_ATTR_CAP_EXCEEDED",
            entityId: dId,
            path: `character.drones.${dId}.upgradedAttributes.${attr}`,
            message: `Drönaren "${dId}": attributet ${attr} (${vals.current}) får inte överstiga 2x startvärdet (${maxVal}) (Rigger 5.0 s. 112).`,
            details: { attr, base: vals.base, current: vals.current, maxVal }
          });
        }
      }
    }

    // 48. Drone Armor Overweight Immobilization: Handling < 1 eller Speed/Accel < 0 immobiliserar drönaren (R5 s. 113)
    if (currentBody !== null && typeof drone.armor === "number" && !drone.immobile) {
      const excessArmor = Math.max(0, drone.armor - currentBody * 3);
      const handlSpeedPen = Math.floor(excessArmor / 3);
      const accelPen = Math.floor(excessArmor / 6);
      const effHandl = typeof drone.handling === "number" ? drone.handling - handlSpeedPen : null;
      const effSpeed = typeof drone.speed === "number" ? drone.speed - handlSpeedPen : null;
      const effAccel = typeof drone.acceleration === "number" ? drone.acceleration - accelPen : null;
      if ((effHandl !== null && effHandl < 1) || (effSpeed !== null && effSpeed < 0) || (effAccel !== null && effAccel < 0)) {
        addIssue(issues, {
          code: "DRONE_ARMOR_IMMOBILIZED",
          entityId: dId,
          path: `character.drones.${dId}.armor`,
          message: `Drönaren "${dId}" har för tung rustning (${drone.armor}) och kan inte längre röra sig (Rigger 5.0 s. 113).`,
          details: { armor: drone.armor, effHandl, effSpeed, effAccel }
        });
      }
    }

    // 49. Drone Local Autosoft Rating Cap: lokal autosoft får ej överstiga drönarens Pilot Rating (R5 s. 116)
    if (typeof drone.pilot === "number" && Array.isArray(drone.localAutosofts)) {
      for (const asoft of drone.localAutosofts) {
        if (asoft && typeof asoft.rating === "number" && asoft.rating > drone.pilot) {
          addIssue(issues, {
            code: "DRONE_AUTOSOFT_EXCEEDS_PILOT",
            entityId: dId,
            path: `character.drones.${dId}.localAutosofts`,
            message: `Drönaren "${dId}" (Pilot ${drone.pilot}) kan inte köra lokal autosoft "${asoft.name ?? "autosoft"}" med Rating ${asoft.rating} (Rigger 5.0 s. 116).`,
            details: { pilot: drone.pilot, autosoftRating: asoft.rating }
          });
        }
      }
    }
  }

  const r5Vehicles = Array.isArray(character.vehicles) ? character.vehicles : [];
  for (const veh of r5Vehicles) {
    if (!veh || typeof veh !== "object") continue;
    const vId = veh.id ?? veh.name ?? "vehicle";
    const vBody = typeof veh.body === "number" ? veh.body : null;

    // 50. Vehicle Modification Slots per Category: max Body slots per kategori (R5 s. 142)
    if (vBody !== null && veh.modSlotsSpent && typeof veh.modSlotsSpent === "object") {
      for (const [cat, spent] of Object.entries(veh.modSlotsSpent)) {
        if (typeof spent === "number" && spent > vBody) {
          addIssue(issues, {
            code: "VEHICLE_MOD_SLOTS_EXCEEDED",
            entityId: vId,
            path: `character.vehicles.${vId}.modSlotsSpent.${cat}`,
            message: `Fordonet "${vId}" överskrider Modification Slots i kategorin "${cat}" (${spent} > Body ${vBody}) (Rigger 5.0 s. 142).`,
            details: { category: cat, spent, maxSlots: vBody }
          });
        }
      }
    }

    // 51. Vehicle Armor Mixing & Max Cap: ej blanda Standard och Concealed, max tillagd armor = Body (R5 s. 152)
    if (veh.standardArmorAdded > 0 && veh.concealedArmorAdded > 0) {
      addIssue(issues, {
        code: "VEHICLE_ARMOR_MIXED_TYPES",
        entityId: vId,
        path: `character.vehicles.${vId}.armor`,
        message: `Fordonet "${vId}" får inte blanda Standard och Concealed Armor-modifikationer (Rigger 5.0 s. 152).`,
        details: { standardArmorAdded: veh.standardArmorAdded, concealedArmorAdded: veh.concealedArmorAdded }
      });
    }
    const totalAddedArmor = (veh.standardArmorAdded ?? 0) + (veh.concealedArmorAdded ?? 0);
    if (vBody !== null && totalAddedArmor > vBody) {
      addIssue(issues, {
        code: "VEHICLE_ARMOR_CAP_EXCEEDED",
        entityId: vId,
        path: `character.vehicles.${vId}.armor`,
        message: `Fordonet "${vId}" har lagt till ${totalAddedArmor} rustning, vilket överstiger maxgränsen Body (${vBody}) (Rigger 5.0 s. 152).`,
        details: { totalAddedArmor, maxAddedArmor: vBody }
      });
    }

    // 52. Missile Defense System (MDS): kräver Sensor >= 5 och minst 1 Full-Auto/Laser-vapen i fjärrstyrt turret-fäste (R5 s. 154)
    if (veh.hasMissileDefenseSystem === true) {
      const sensorOk = typeof veh.sensor === "number" && veh.sensor >= 5;
      const weaponOk = veh.hasRemoteTurretFullAutoOrLaser === true;
      if (!sensorOk || !weaponOk) {
        addIssue(issues, {
          code: "VEHICLE_MDS_PREREQUISITE_NOT_MET",
          entityId: vId,
          path: `character.vehicles.${vId}.hasMissileDefenseSystem`,
          message: `Missile Defense System på "${vId}" kräver Sensor >= 5 och minst ett Full-Auto- eller Laser-vapen på ett fjärrstyrt turret-fäste (Rigger 5.0 s. 154).`,
          details: { sensor: veh.sensor ?? null, hasRemoteTurretFullAutoOrLaser: Boolean(veh.hasRemoteTurretFullAutoOrLaser) }
        });
      }
    }

    // 53. Gecko Tips Body Cap: ej möjligt på fordon med Body >= 7 (R5 s. 147, 151)
    if (veh.hasGeckoTips === true && vBody !== null && vBody >= 7) {
      addIssue(issues, {
        code: "VEHICLE_GECKO_TIPS_BODY_EXCEEDED",
        entityId: vId,
        path: `character.vehicles.${vId}.hasGeckoTips`,
        message: `Gecko Tips kan inte installeras på fordonet "${vId}" med Body ${vBody} (max Body 6) (Rigger 5.0 s. 151).`,
        details: { body: vBody, maxBody: 6 }
      });
    }

    // 54a. Electromagnetic Shielding: kräver slutet fordon (ej öppet fordon som motorcykel) (R5 s. 160)
    if (veh.hasEmShielding === true && veh.isOpenVehicle === true) {
      addIssue(issues, {
        code: "VEHICLE_EM_SHIELDING_OPEN_FORBIDDEN",
        entityId: vId,
        path: `character.vehicles.${vId}.hasEmShielding`,
        message: `Electromagnetic Shielding kräver ett slutet fordon och fungerar inte på öppna fordon som "${vId}" (Rigger 5.0 s. 160).`,
        details: { isOpenVehicle: true }
      });
    }
  }

  // 54b. Dealer Connection: max 4 gånger (en per fordonsklass) (R5 s. 28)
  const dealerCount = sgQualities.filter((q) => q.startsWith("dealer_connection")).length;
  if (dealerCount > 4) {
    addIssue(issues, {
      code: "DEALER_CONNECTION_CAP_EXCEEDED",
      path: "character.qualities",
      message: `Dealer Connection får tas högst 4 gånger (en per fordonsklass), hittade ${dealerCount} (Rigger 5.0 s. 28).`,
      details: { count: dealerCount, max: 4 }
    });
  }

  // --- Hard Targets 4D-kontroller (#55–#62) ---
  const normName = normalizeItemKey;
  // 55. No Masters (Lifestyle Quality): ej Corporate/Limited Corporate SIN och ej Corporate Owned (Hard Targets s. 174)
  const lifestyle = character?.lifestyle;
  if (lifestyle && typeof lifestyle === "object") {
    const lifeQuals = Array.isArray(lifestyle.qualities) ? lifestyle.qualities.map(normName) : [];
    const lifeOpts = Array.isArray(lifestyle.options) ? lifestyle.options.map(normName) : [];
    const hasNoMasters = lifeQuals.includes("no_masters") || lifeOpts.includes("no_masters");
    if (hasNoMasters) {
      const hasCorpSin = sgQualities.some((q) => q.includes("corporate_sin") || q.includes("corporate_limited_sin"));
      if (hasCorpSin) {
        addIssue(issues, {
          code: "HT_NO_MASTERS_CORP_SIN_CONFLICT",
          path: "character.lifestyle.qualities",
          message: `No Masters kan inte kombineras med Corporate SIN eller Limited Corporate SIN (Hard Targets s. 174).`,
          details: {}
        });
      }
      if (lifeOpts.includes("corporate_owned") || lifeQuals.includes("corporate_owned")) {
        addIssue(issues, {
          code: "HT_NO_MASTERS_CORP_OWNED_CONFLICT",
          path: "character.lifestyle.options",
          message: `No Masters kan inte kombineras med Corporate Owned (Hard Targets s. 174).`,
          details: {}
        });
      }
    }

    // 56. Dug a Hole: enbart för Bolt Hole-livsstil (Hard Targets s. 174)
    if (lifeQuals.includes("dug_a_hole") && normName(lifestyle.tier) !== "bolt_hole") {
      addIssue(issues, {
        code: "HT_DUG_A_HOLE_REQUIRES_BOLT_HOLE",
        path: "character.lifestyle.qualities",
        message: `Livsstilskvaliteten Dug a Hole får enbart användas för Bolt Hole (Hard Targets s. 174).`,
        details: { tier: lifestyle.tier ?? null }
      });
    }

    // 57. Household Gremlins: livsstilen måste ha C&N >= Gremlins-nivån (Hard Targets s. 174)
    if (typeof lifestyle.householdGremlinsLevel === "number" && lifestyle.householdGremlinsLevel > 0) {
      const cn = typeof lifestyle.comfortsAndNecessities === "number" ? lifestyle.comfortsAndNecessities : null;
      if (cn !== null && cn < lifestyle.householdGremlinsLevel) {
        addIssue(issues, {
          code: "HT_HOUSEHOLD_GREMLINS_EXCEEDS_CN",
          path: "character.lifestyle.householdGremlinsLevel",
          message: `Household Gremlins (nivå ${lifestyle.householdGremlinsLevel}) kräver minst lika hög Comforts & Necessities (${cn}) (Hard Targets s. 174).`,
          details: { level: lifestyle.householdGremlinsLevel, comfortsAndNecessities: cn }
        });
      }
    }
  }

  // 58–61. Hard Targets vapenmodifikationer & bågar (Hard Targets s. 180–181, 200)
  const htWeapons = Array.isArray(character?.weapons) ? character.weapons : [];
  const complexElectronicMods = new Set([
    "smartlink", "smartgun_system", "chameleon_coating", "holographic_sight",
    "electronic_firing", "underbarrel_laser", "laser_sight"
  ]);
  const sawedOffAllowedClasses = new Set([
    "heavy_pistol", "assault_rifle", "shotgun", "sniper_rifle", "sporting_rifle", "longarm"
  ]);
  for (const w of htWeapons) {
    if (!w || typeof w !== "object") continue;
    const wId = w.id ?? w.name ?? "weapon";
    const mods = Array.isArray(w.mods) ? w.mods.map(normName) : [];

    // 58. Ceramic/Plasteel Components ej kompatibel med komplex elektronik (Hard Targets s. 180)
    if (mods.includes("ceramic_plasteel_components") || mods.includes("ceramic_components")) {
      const conflicting = mods.filter((m) => complexElectronicMods.has(m));
      if (conflicting.length > 0 || w.hasSmartgun === true) {
        addIssue(issues, {
          code: "HT_CERAMIC_COMPONENTS_ELECTRONICS_CONFLICT",
          entityId: wId,
          path: `character.weapons.${wId}.mods`,
          message: `Ceramic/Plasteel Components på "${wId}" är inkompatibel med komplex elektronik (t.ex. smartlink, chameleon coating) (Hard Targets s. 180).`,
          details: { conflicting, hasSmartgun: Boolean(w.hasSmartgun) }
        });
      }
    }

    // 59. Sawed Off/Shortbarrel: inga pip-modifikationer och endast Heavy Pistols, Assault Rifles, Longarms (Hard Targets s. 181)
    if (mods.includes("sawed_off") || mods.includes("shortbarrel")) {
      if (w.hasBarrelMod === true || mods.some((m) => m === "silencer" || m === "sound_suppressor" || m === "longbarrel" || m === "gas_vent")) {
        addIssue(issues, {
          code: "HT_SAWED_OFF_BARREL_MOD_CONFLICT",
          entityId: wId,
          path: `character.weapons.${wId}.mods`,
          message: `Sawed Off/Shortbarrel på "${wId}" eliminerar möjligheten att montera pip-modifikationer (Hard Targets s. 181).`,
          details: {}
        });
      }
      if (w.weaponClass && !sawedOffAllowedClasses.has(normName(w.weaponClass))) {
        addIssue(issues, {
          code: "HT_SAWED_OFF_INVALID_CLASS",
          entityId: wId,
          path: `character.weapons.${wId}.weaponClass`,
          message: `Sawed Off/Shortbarrel får inte användas på vapenklassen "${w.weaponClass}" (endast Heavy Pistols, Assault Rifles och Longarms) (Hard Targets s. 181).`,
          details: { weaponClass: w.weaponClass }
        });
      }
    }

    // 60. Stock Removal: ej med kolv-modifikationer som Shock Pad (Hard Targets s. 181)
    if (mods.includes("stock_removal") && (w.hasStockMod === true || mods.includes("shock_pad"))) {
      addIssue(issues, {
        code: "HT_STOCK_REMOVAL_MOD_CONFLICT",
        entityId: wId,
        path: `character.weapons.${wId}.mods`,
        message: `Stock Removal på "${wId}" är inkompatibel med kolv-modifikationer som Shock Pad (Hard Targets s. 181).`,
        details: {}
      });
    }

    // 61. Trigger Removal: kräver Smartgun-system (Hard Targets s. 181)
    if (mods.includes("trigger_removal") && w.hasSmartgun !== true && !mods.includes("smartgun_system") && !mods.includes("smartlink")) {
      addIssue(issues, {
        code: "HT_TRIGGER_REMOVAL_REQUIRES_SMARTGUN",
        entityId: wId,
        path: `character.weapons.${wId}.mods`,
        message: `Trigger Removal på "${wId}" kräver ett Smartgun-system (Hard Targets s. 181).`,
        details: {}
      });
    }

    // 62a. Traditional Bow: kan inte montera Smartlink (Hard Targets s. 200)
    if (normName(w.bowType) === "traditional" && (w.hasSmartgun === true || mods.includes("smartlink") || mods.includes("smartgun_system"))) {
      addIssue(issues, {
        code: "HT_TRADITIONAL_BOW_SMARTLINK_FORBIDDEN",
        entityId: wId,
        path: `character.weapons.${wId}.mods`,
        message: `Traditionell båge "${wId}" kan inte montera Smartlink (Hard Targets s. 200).`,
        details: {}
      });
    }
  }

  // 62b. Ruthenium Polymer Cloak: har ingen kapacitet för ytterligare rustningsmodifikationer (Hard Targets s. 185)
  const htArmors = Array.isArray(character?.armor)
    ? character.armor
    : (Array.isArray(character?.armors) ? character.armors : []);
  for (const ar of htArmors) {
    if (!ar || typeof ar !== "object") continue;
    const arName = normName(ar.name ?? ar.id);
    const arMods = Array.isArray(ar.mods)
      ? ar.mods
      : (Array.isArray(ar.installedMods) ? ar.installedMods : []);
    if (arName.includes("ruthenium_polymer_cloak") && arMods.length > 0) {
      addIssue(issues, {
        code: "HT_RP_CLOAK_MODS_FORBIDDEN",
        entityId: ar.id ?? ar.name ?? "armor",
        path: `character.armor.${ar.id ?? ar.name}.mods`,
        message: `Ruthenium Polymer Cloak har ingen kapacitet för ytterligare rustningsmodifikationer (Hard Targets s. 185).`,
        details: { modCount: arMods.length }
      });
    }
  }

  // 62c. Adept Spell: får bara tas en gång (Hard Targets s. 192)
  const htPowers = Array.isArray(character?.adeptPowers) ? character.adeptPowers : [];
  const adeptSpellCount = htPowers.filter((p) => normName(p?.name ?? p?.id ?? p) === "adept_spell").length;
  if (adeptSpellCount > 1) {
    addIssue(issues, {
      code: "HT_ADEPT_SPELL_ONCE_ONLY",
      path: "character.adeptPowers",
      message: `Adept Spell får bara tas en gång, hittade ${adeptSpellCount} (Hard Targets s. 192).`,
      details: { count: adeptSpellCount, max: 1 }
    });
  }

  // 62d. Santería-magiker får inte frammana Petro-loa (Hard Targets s. 161)
  if (normName(character?.magic?.tradition) === "santeria" && normName(character?.magic?.summonedLoaAspect) === "petro") {
    addIssue(issues, {
      code: "HT_SANTERIA_PETRO_LOA_FORBIDDEN",
      path: "character.magic.summonedLoaAspect",
      message: `Santería-magiker kan enbart frammana loa markerade som "both" eller "Rada", aldrig Petro (Hard Targets s. 161).`,
      details: { tradition: character.magic.tradition, summonedLoaAspect: character.magic.summonedLoaAspect }
    });
  }

  // --- Cutting Aces (Våg C) 4D-kontroller (#63–#70) ---
  // 63. Voidblack Coating: inkompatibel med yttre beläggningar som ruthenium polymer coating, electrochromic coating och pulse weave (Cutting Aces s. 175)
  const voidblackIncompatibleMods = new Set([
    "ruthenium_polymer_coating",
    "electrochromic_coating",
    "pulse_weave"
  ]);
  for (const ar of htArmors) {
    if (!ar || typeof ar !== "object") continue;
    const rawMods = Array.isArray(ar.mods)
      ? ar.mods
      : (Array.isArray(ar.installedMods) ? ar.installedMods.map((m) => m?.name ?? m?.id ?? m) : []);
    const arMods = rawMods.map(normName);
    if (arMods.includes("voidblack_coating")) {
      const conflicting = arMods.filter((m) => voidblackIncompatibleMods.has(m));
      if (conflicting.length > 0) {
        addIssue(issues, {
          code: "CA_VOIDBLACK_EXTERNAL_MOD_CONFLICT",
          entityId: ar.id ?? ar.name ?? "armor",
          path: `character.armor.${ar.id ?? ar.name}.mods`,
          message: `Voidblack Coating är inkompatibel med andra yttre beläggningar (${conflicting.join(", ")}) (Cutting Aces s. 175).`,
          details: { conflicting }
        });
      }
    }
  }

  const caQualList = Array.isArray(character?.qualities?.list)
    ? character.qualities.list.map(normName)
    : (Array.isArray(character?.qualities) ? character.qualities.map((q) => normName(q?.name ?? q?.id ?? q)) : []);
  const caQualSet = new Set(caQualList);

  // 64. Mnemonic Vault kräver Memory Palace (Cutting Aces s. 195)
  if (caQualSet.has("mnemonic_vault") && !caQualSet.has("memory_palace")) {
    addIssue(issues, {
      code: "CA_MNEMONIC_VAULT_REQUIRES_MEMORY_PALACE",
      path: "character.qualities",
      message: `Mnemonic Vault kräver förkunskapskvaliteten Memory Palace (Cutting Aces s. 195).`,
      details: {}
    });
  }

  // 65. Social Appearance Anxiety (SAA): rating 1–3 (Cutting Aces s. 197)
  const saaRating = character?.qualities?.socialAppearanceAnxietyRating;
  if (typeof saaRating === "number" && (saaRating < 0 || saaRating > 3)) {
    addIssue(issues, {
      code: "CA_SAA_RATING_OUT_OF_RANGE",
      path: "character.qualities.socialAppearanceAnxietyRating",
      message: `Social Appearance Anxiety får ha högst Rating 3, fick ${saaRating} (Cutting Aces s. 197).`,
      details: { rating: saaRating, max: 3 }
    });
  }

  // 66. Osmosis Adept Power: kräver Mimic och max nivå 6 (Cutting Aces s. 198)
  const hasMimic = htPowers.some((p) => normName(p?.name ?? p?.id ?? p) === "mimic");
  const osmosisPower = htPowers.find((p) => normName(p?.name ?? p?.id ?? p) === "osmosis");
  if (osmosisPower) {
    if (!hasMimic) {
      addIssue(issues, {
        code: "CA_OSMOSIS_REQUIRES_MIMIC",
        path: "character.adeptPowers",
        message: `Adeptkraften Osmosis kräver förkunskapskraften Mimic (Cutting Aces s. 198).`,
        details: {}
      });
    }
    const osLevel = osmosisPower?.level ?? osmosisPower?.rating ?? 1;
    if (typeof osLevel === "number" && osLevel > 6) {
      addIssue(issues, {
        code: "CA_OSMOSIS_LEVEL_EXCEEDS_MAX",
        path: "character.adeptPowers",
        message: `Adeptkraften Osmosis kan högst ha nivå 6, fick ${osLevel} (Cutting Aces s. 198).`,
        details: { level: osLevel, max: 6 }
      });
    }
  }

  // 67. Disheveled: aldrig positiva sociala tärnings- eller gränsbonusar från kläder (Cutting Aces s. 196)
  if (caQualSet.has("disheveled") && Number(character?.qualities?.clothingSocialBonus ?? 0) > 0) {
    addIssue(issues, {
      code: "CA_DISHEVELED_FORBIDS_CLOTHING_SOCIAL_BONUS",
      path: "character.qualities.clothingSocialBonus",
      message: `Disheveled förbjuder positiva sociala tärnings- eller gränsbonusar från kläder (Cutting Aces s. 196).`,
      details: { clothingSocialBonus: character.qualities.clothingSocialBonus }
    });
  }

  // 68. Faction Reputation: får aldrig spenderas under 0, samt högst +1 Contact Connection per månad (Cutting Aces s. 208)
  const facRep = character?.factionReputation;
  if (facRep && typeof facRep === "object") {
    const score = Number(facRep.currentScore ?? 0);
    const spend = Number(facRep.plannedExpenditure ?? 0);
    if (spend > 0 && score - spend < 0) {
      addIssue(issues, {
        code: "CA_FACTION_REP_EXPENDITURE_BELOW_ZERO",
        path: "character.factionReputation.plannedExpenditure",
        message: `Faction Reputation får inte spenderas om det för totalen under 0 (${score} - ${spend} < 0) (Cutting Aces s. 208).`,
        details: { currentScore: score, plannedExpenditure: spend }
      });
    }
    if (facRep.connectionIncreaseThisMonth === true && facRep.requestingConnectionIncrease === true) {
      addIssue(issues, {
        code: "CA_FACTION_CONTACT_CONNECTION_ONCE_PER_MONTH",
        path: "character.factionReputation.requestingConnectionIncrease",
        message: `En kontakts Connection Rating får höjas via Faction Reputation högst en gång per månad (Cutting Aces s. 208).`,
        details: {}
      });
    }
  }

  // 69. Peer Tutoring: kräver färdighetsnivå 1–3 (Cutting Aces s. 201)
  const peerRank = character?.socialManeuvers?.peerTutoringSkillRank;
  if (typeof peerRank === "number" && (peerRank < 1 || peerRank > 3)) {
    addIssue(issues, {
      code: "CA_PEER_TUTORING_RANK_OUT_OF_RANGE",
      path: "character.socialManeuvers.peerTutoringSkillRank",
      message: `Peer Tutoring kräver färdighetsnivå mellan 1 och 3, fick ${peerRank} (Cutting Aces s. 201).`,
      details: { rank: peerRank, min: 1, max: 3 }
    });
  }

  // 70. Bug Promotional Pen: max kapacitet [2] för sensorer och max Rating 2 (Cutting Aces s. 178)
  const caGear = Array.isArray(character?.gear) ? character.gear : [];
  for (const g of caGear) {
    if (!g || typeof g !== "object") continue;
    if (normName(g.type ?? g.name ?? g.id) === "bug_promotional_pen") {
      const capUsed = Number(g.sensorCapacityUsed ?? 0);
      const maxR = Number(g.maxSensorRating ?? 0);
      if (capUsed > 2 || maxR > 2) {
        addIssue(issues, {
          code: "CA_BUG_PEN_SENSOR_LIMIT_EXCEEDED",
          entityId: g.id ?? "bug_promotional_pen",
          path: `character.gear.${g.id ?? "bug_promotional_pen"}`,
          message: `Bug Promotional Pen rymmer högst [2] kapacitet och max Rating 2 för sensorer (Cutting Aces s. 178).`,
          details: { sensorCapacityUsed: capUsed, maxSensorRating: maxR, maxCap: 2, maxRating: 2 }
        });
      }
    }
  }

  // --- FORBIDDEN ARCANA 4D-KONTROLLER (#71–#78) ---
  const faMagic = character?.magic ?? {};
  const faFocused = normName(faMagic.focusedAwakened ?? "");
  const faSkills = Array.isArray(character?.skills) ? character.skills : [];
  const faSkillNames = new Set(faSkills.filter((s) => Number(s?.rating ?? 0) > 0).map((s) => normName(s?.name ?? s?.id)));
  const faSkillGroups = new Set(faSkills.filter((s) => Number(s?.rating ?? 0) > 0).map((s) => normName(s?.group)));
  const faMetamagics = new Set((Array.isArray(faMagic.metamagics) ? faMagic.metamagics : []).map((m) => normName(typeof m === "string" ? m : m?.name ?? m?.id)));

  // 71. Elementalist: får inte ta färdigheter ur Enchanting-gruppen och kan inte astralt projicera (Forbidden Arcana s. 40)
  if (faFocused === "elementalist") {
    const hasEnchanting = faSkillGroups.has("enchanting") || faSkillNames.has("alchemy") || faSkillNames.has("artificing") || faSkillNames.has("disenchanting");
    if (hasEnchanting || faMagic.canAstrallyProject === true) {
      addIssue(issues, {
        code: "FA_ELEMENTALIST_FORBIDS_ENCHANTING_OR_PROJECTION",
        path: "character.magic.focusedAwakened",
        message: "Focused Awakened (Elementalist) får inte ta färdigheter i Enchanting-gruppen eller astralt projicera (Forbidden Arcana s. 40).",
        details: { hasEnchanting, canAstrallyProject: Boolean(faMagic.canAstrallyProject) }
      });
    }
  }

  // 72. Hedge Witch/Wizard: får inte ta Conjuring-gruppen och kan inte astralt projicera (Forbidden Arcana s. 40)
  if (faFocused === "hedge_wizard" || faFocused === "hedge_witch") {
    const hasConjuring = faSkillGroups.has("conjuring") || faSkillNames.has("summoning") || faSkillNames.has("binding") || faSkillNames.has("banishing");
    if (hasConjuring || faMagic.canAstrallyProject === true) {
      addIssue(issues, {
        code: "FA_HEDGE_WIZARD_FORBIDS_CONJURING_OR_PROJECTION",
        path: "character.magic.focusedAwakened",
        message: "Focused Awakened (Hedge Witch/Wizard) får inte ta Conjuring-gruppen eller astralt projicera (Forbidden Arcana s. 40).",
        details: { hasConjuring, canAstrallyProject: Boolean(faMagic.canAstrallyProject) }
      });
    }
  }

  // 73. Null Wizard: får inte använda Alchemy, Artificing, Binding, Ritual Spellcasting eller Spellcasting, och inte astralt projicera (Forbidden Arcana s. 40)
  if (faFocused === "null_wizard") {
    const forbiddenNull = ["alchemy", "artificing", "binding", "ritual_spellcasting", "spellcasting"].filter((s) => faSkillNames.has(s));
    if (forbiddenNull.length > 0 || faMagic.canAstrallyProject === true) {
      addIssue(issues, {
        code: "FA_NULL_WIZARD_FORBIDS_CREATION_SKILLS",
        path: "character.magic.focusedAwakened",
        message: "Null Wizard får inte använda Alchemy, Artificing, Binding, Ritual Spellcasting eller Spellcasting, och kan inte astralt projicera (Forbidden Arcana s. 40).",
        details: { forbiddenSkills: forbiddenNull, canAstrallyProject: Boolean(faMagic.canAstrallyProject) }
      });
    }
  }

  // 74. Mastery-kvaliteter som kräver avstående från aktiva färdigheter: Dedicated Conjurer, Dedicated Spellslinger, Chain Breaker (FA s. 31, 33)
  if (caQualSet.has("dedicated_conjurer") && faSkillNames.has("spellcasting")) {
    addIssue(issues, {
      code: "FA_DEDICATED_CONJURER_FORBIDS_SPELLCASTING",
      path: "character.qualities",
      message: "Dedicated Conjurer måste avstå från Spellcasting som aktiv färdighet (Forbidden Arcana s. 33).",
      details: {}
    });
  }
  if (caQualSet.has("dedicated_spellslinger") && (faSkillNames.has("summoning") || faSkillNames.has("binding"))) {
    addIssue(issues, {
      code: "FA_DEDICATED_SPELLSLINGER_FORBIDS_CONJURING",
      path: "character.qualities",
      message: "Dedicated Spellslinger måste avstå från Summoning och Binding som aktiva färdigheter (Forbidden Arcana s. 33).",
      details: {}
    });
  }
  if (caQualSet.has("chain_breaker") && faSkillNames.has("binding")) {
    addIssue(issues, {
      code: "FA_CHAIN_BREAKER_FORBIDS_BINDING",
      path: "character.qualities",
      message: "Chain Breaker måste avstå från Binding som aktiv färdighet (Forbidden Arcana s. 31).",
      details: {}
    });
  }

  // 75. Metamagiska förkrav: Astralnaut -> Improved Astral Form, Tarot Summoning -> Tarot-tradition, Predator Feast -> Cannibalize (FA s. 41–42, 125)
  if (faMetamagics.has("astralnaut") && !faMetamagics.has("improved_astral_form")) {
    addIssue(issues, {
      code: "FA_ASTRALNAUT_REQUIRES_IMPROVED_ASTRAL_FORM",
      path: "character.magic.metamagics",
      message: "Metamagin Astralnaut kräver Improved Astral Form (Forbidden Arcana s. 41).",
      details: {}
    });
  }
  if (faMetamagics.has("tarot_summoning") && normName(faMagic.tradition) !== "tarot") {
    addIssue(issues, {
      code: "FA_TAROT_SUMMONING_REQUIRES_TAROT_TRADITION",
      path: "character.magic.metamagics",
      message: "Metamagin Tarot Summoning kan enbart användas av magiker i Tarot-traditionen (Forbidden Arcana s. 42).",
      details: { tradition: faMagic.tradition ?? null }
    });
  }
  if (faMetamagics.has("predator_feast") && !faMetamagics.has("cannibalize")) {
    addIssue(issues, {
      code: "FA_PREDATOR_FEAST_REQUIRES_CANNIBALIZE",
      path: "character.magic.metamagics",
      message: "Metamagin Predator Feast kräver Cannibalize (Forbidden Arcana s. 125).",
      details: {}
    });
  }

  // 76. Crystal Spine: +2 Initiativ stackar inte med någon annan initiativförstärkning (FA s. 128)
  if (caQualSet.has("crystal_spine")) {
    const ia = character?.initiativeAugs ?? {};
    const hasOtherInit =
      Number(ia?.wiredReflexes?.rating ?? 0) > 0 ||
      Number(ia?.reactionEnhancers?.rating ?? 0) > 0 ||
      Number(ia?.synapticBooster?.rating ?? 0) > 0 ||
      Number(ia?.externalDiceBonus ?? 0) > 0;
    if (hasOtherInit) {
      addIssue(issues, {
        code: "FA_CRYSTAL_SPINE_INITIATIVE_NO_STACK",
        path: "character.qualities",
        message: "Crystal Spines +2 initiativbonus stackar inte med andra magiska, kemiska eller mundana initiativförstärkningar (Forbidden Arcana s. 128).",
        details: {}
      });
    }
  }

  // 77. Blood Crystal-mastery förkrav: Crystalline Blade kräver Crystal Limb (Arm) + Crystalline Claws; Crystalline Grace kräver Crystal Limb (Both Legs) (FA s. 128)
  if (caQualSet.has("crystalline_blade") && (!caQualSet.has("crystal_limb_arm") || !caQualSet.has("crystalline_claws"))) {
    addIssue(issues, {
      code: "FA_CRYSTAL_BLADE_REQUIRES_ARM_AND_CLAWS",
      path: "character.qualities",
      message: "Crystalline Blade kräver både Crystal Limb (Arm) och Crystalline Claws (Forbidden Arcana s. 128).",
      details: {}
    });
  }
  if (caQualSet.has("crystalline_grace") && !caQualSet.has("crystal_limb_both_legs")) {
    addIssue(issues, {
      code: "FA_CRYSTAL_GRACE_REQUIRES_BOTH_LEGS",
      path: "character.qualities",
      message: "Crystalline Grace kräver Crystal Limb (Both Legs) (Forbidden Arcana s. 128).",
      details: {}
    });
  }

  // 78. Vault of Ages: max Rating 5 (Forbidden Arcana s. 190)
  for (const g of caGear) {
    if (!g || typeof g !== "object") continue;
    if (normName(g.type ?? g.name ?? g.id) === "vault_of_ages") {
      const r = Number(g.rating ?? 0);
      if (r > 5) {
        addIssue(issues, {
          code: "FA_VAULT_OF_AGES_MAX_RATING",
          entityId: g.id ?? "vault_of_ages",
          path: `character.gear.${g.id ?? "vault_of_ages"}`,
          message: `Vault of Ages har max Rating 5, fick ${r} (Forbidden Arcana s. 190).`,
          details: { rating: r, max: 5 }
        });
      }
    }
  }

  // === Kill Code 4D-kontroller (#79–#86) ===
  const kcMatrix = character.matrix ?? {};

  // 79. Technomancer Streams: en technomancer får högst följa 1 Stream samtidigt (Kill Code s. 89, 132)
  const kcStreams = Array.isArray(kcMatrix.streams) ? kcMatrix.streams.filter(Boolean) : [];
  if (kcStreams.length > 1) {
    addIssue(issues, {
      code: "KC_MULTIPLE_STREAMS_FORBIDDEN",
      path: "character.matrix.streams",
      message: `En technomancer kan bara följa en Stream samtidigt, fick ${kcStreams.length} (Kill Code s. 89, 132).`,
      details: { streams: kcStreams }
    });
  }

  // 80. Lone Wolf inkompatibel med Team Player (Kill Code s. 96–97)
  if (caQualSet.has("lone_wolf") && caQualSet.has("team_player")) {
    addIssue(issues, {
      code: "KC_LONE_WOLF_TEAM_PLAYER_INCOMPATIBLE",
      path: "character.qualities",
      message: "Lone Wolf och Team Player är ömsesidigt inkompatibla (Kill Code s. 96–97).",
      details: {}
    });
  }

  // 81. Trust Data, Not Lore inkompatibel med Trust Lore, Not Data (Kill Code s. 97)
  if (caQualSet.has("trust_data_not_lore") && caQualSet.has("trust_lore_not_data")) {
    addIssue(issues, {
      code: "KC_TRUST_DATA_LORE_INCOMPATIBLE",
      path: "character.qualities",
      message: "Trust Data, Not Lore och Trust Lore, Not Data är ömsesidigt inkompatibla (Kill Code s. 97).",
      details: {}
    });
  }

  // 82. On the Wagon / Wired User / Addicted / Codeblock krockar och förkrav (Kill Code s. 99)
  if (
    caQualSet.has("on_the_wagon") &&
    (caQualSet.has("addicted") || caQualSet.has("codeblock") || caQualSet.has("wired_user"))
  ) {
    addIssue(issues, {
      code: "KC_ON_THE_WAGON_CONFLICT",
      path: "character.qualities",
      message: "On the Wagon är inkompatibel med Addicted, Codeblock och Wired User (Kill Code s. 99).",
      details: {}
    });
  }
  if (caQualSet.has("wired_user") && !caQualSet.has("addicted")) {
    addIssue(issues, {
      code: "KC_WIRED_USER_REQUIRES_ADDICTED",
      path: "character.qualities",
      message: "Wired User kräver kvaliteten Addicted (Kill Code s. 99).",
      details: {}
    });
  }

  // 83. Escaped Custody kräver Records on File (Kill Code s. 98)
  if (caQualSet.has("escaped_custody") && !caQualSet.has("records_on_file")) {
    addIssue(issues, {
      code: "KC_ESCAPED_CUSTODY_REQUIRES_RECORDS_ON_FILE",
      path: "character.qualities",
      message: "Escaped Custody kräver Records on File (Kill Code s. 98).",
      details: {}
    });
  }

  // 84. Reverberant får endast tas av icke-Emerged karaktärer (Kill Code s. 96)
  const kcResEff = Number(character.attributes?.resonance?.effective ?? character.attributes?.resonance?.natural ?? 0);
  if (caQualSet.has("reverberant") && kcResEff > 0) {
    addIssue(issues, {
      code: "KC_REVERBERANT_FORBIDS_EMERGED",
      path: "character.qualities",
      message: "Reverberant får endast tas av icke-Emerged karaktärer (Kill Code s. 96).",
      details: { resonance: kcResEff }
    });
  }

  // 85. Co-Pilot MK I och MK II är inkompatibla (Kill Code s. 70) + PI-Tac max 1 Tactical Program Dongle (s. 72)
  const kcTacApps = new Set(
    (Array.isArray(kcMatrix.tacApps) ? kcMatrix.tacApps : []).map((t) => normName(typeof t === "string" ? t : t?.name ?? t?.id))
  );
  if (kcTacApps.has("co_pilot_mk_i") && kcTacApps.has("co_pilot_mk_ii")) {
    addIssue(issues, {
      code: "KC_COPILOT_MKI_MKII_INCOMPATIBLE",
      path: "character.matrix.tacApps",
      message: "Co-Pilot MK I och Co-Pilot MK II är ömsesidigt inkompatibla (Kill Code s. 70).",
      details: {}
    });
  }
  if (Number(kcMatrix.piTacDongles ?? 0) > 1) {
    addIssue(issues, {
      code: "KC_PITAC_MAX_ONE_DONGLE",
      path: "character.matrix.piTacDongles",
      message: `En PI-Tac kan bara acceptera 1 Tactical Program Dongle, fick ${kcMatrix.piTacDongles} (Kill Code s. 72).`,
      details: { count: Number(kcMatrix.piTacDongles), max: 1 }
    });
  }

  // 86. Kill Code max-rating & Echo max-rank (Datajack Plus 3, MOS 4, Douser/Faceless 10, Fuzzy Grenade 20; Neural Synergy/Will of Resonance 3)
  const kcGearCaps = {
    datajack_plus: 3,
    mos: 4,
    douser: 10,
    faceless: 10,
    fuzzy_grenade: 20
  };
  for (const g of [...caGear, ...(Array.isArray(character?.augmentations) ? character.augmentations : [])]) {
    if (!g || typeof g !== "object") continue;
    const gKey = normName(g.type ?? g.name ?? g.id);
    if (kcGearCaps[gKey] !== undefined) {
      const r = Number(g.rating ?? 0);
      if (r > kcGearCaps[gKey]) {
        addIssue(issues, {
          code: "KC_GEAR_MAX_RATING_EXCEEDED",
          entityId: g.id ?? gKey,
          path: `character.gear.${g.id ?? gKey}`,
          message: `${gKey} har max Rating ${kcGearCaps[gKey]}, fick ${r} (Kill Code).`,
          details: { type: gKey, rating: r, max: kcGearCaps[gKey] }
        });
      }
    }
  }
  const kcEchoList = Array.isArray(kcMatrix.echoes) ? kcMatrix.echoes : [];
  for (const e of kcEchoList) {
    if (!e || typeof e !== "object") continue;
    const eKey = normName(e.name ?? e.id);
    if (eKey === "neural_synergy" || eKey === "will_of_the_resonance") {
      const r = Number(e.rating ?? e.ranks ?? 0);
      if (r > 3) {
        addIssue(issues, {
          code: "KC_ECHO_MAX_RANKS_EXCEEDED",
          path: `character.matrix.echoes.${eKey}`,
          message: `Echo ${e.name ?? eKey} får tas högst 3 gånger, fick ${r} (Kill Code s. 100–101).`,
          details: { echo: eKey, ranks: r, max: 3 }
        });
      }
    }
  }

  // --- Street Lethal 4D-kontroller (#87–#94) ---
  const slWeapons = Array.isArray(character?.weapons) ? character.weapons : [];
  const slRedDotForbidden = new Set(["smartlink", "smartgun", "laser_sight", "holographic_sight", "vision_magnification", "imaging_scope"]);
  const slNoModWeapons = new Set(["browning_ghost", "browning_phantom", "cavalier_flash"]);
  for (const w of slWeapons) {
    if (!w || typeof w !== "object") continue;
    const wId = w.id ?? w.name ?? "weapon";
    const wKey = normName(w.name ?? w.id);
    const accList = [
      ...(Array.isArray(w.accessories) ? w.accessories : []),
      ...(Array.isArray(w.modifications) ? w.modifications : [])
    ].map((x) => normName(typeof x === "string" ? x : (x?.name ?? x?.id)));
    const accSet = new Set(accList);

    // 87. Red Dot Sight oförenlig med smartlink, laser sight, holographic sight och vision magnification (SL s. 51)
    if (accSet.has("red_dot_sight") || accSet.has("red_dot_sights")) {
      const clash = accList.find((a) => slRedDotForbidden.has(a));
      if (clash) {
        addIssue(issues, {
          code: "SL_RED_DOT_SIGHT_INCOMPATIBLE",
          entityId: wId,
          path: `character.weapons.${wId}.accessories`,
          message: `Red Dot Sight är inte kompatibel med ${clash} (Street Lethal s. 51).`,
          details: { weapon: wId, conflictAccessory: clash }
        });
      }
    }

    // 88. Narcoject Dazzler som vapentillbehör kräver vapen med Concealability Modifier >= +4 (SL s. 51)
    if (accSet.has("narcoject_dazzler") || accSet.has("dazzler")) {
      const conc = Number(w.concealability ?? w.concealabilityModifier ?? 0);
      if (conc < 4) {
        addIssue(issues, {
          code: "SL_DAZZLER_MIN_CONCEAL_PLUS_4",
          entityId: wId,
          path: `character.weapons.${wId}.accessories`,
          message: `Toppmonterad Narcoject Dazzler kräver vapen med Concealability >= +4, fick ${conc} (Street Lethal s. 51).`,
          details: { weapon: wId, concealability: conc, minRequired: 4 }
        });
      }
    }

    // 89. Browning Ghost / Phantom / Cavalier Flash tar inga moddar; Nemesis Arms Praetorian tar inga piptillbehör (SL s. 30, 32, 36, 38)
    if (slNoModWeapons.has(wKey) && accList.length > 0) {
      addIssue(issues, {
        code: "SL_WEAPON_NO_MODS_OR_BARREL",
        entityId: wId,
        path: `character.weapons.${wId}.modifications`,
        message: `${w.name ?? wKey} kan inte ta några ytterligare modifikationer eller tillbehör (Street Lethal).`,
        details: { weapon: wKey, modifications: accList }
      });
    }
    if (wKey === "nemesis_arms_praetorian") {
      const barrelAcc = Array.isArray(w.barrelAccessories) ? w.barrelAccessories : [];
      if (barrelAcc.length > 0) {
        addIssue(issues, {
          code: "SL_WEAPON_NO_MODS_OR_BARREL",
          entityId: wId,
          path: `character.weapons.${wId}.barrelAccessories`,
          message: `Nemesis Arms Praetorian har permanent bajonett och kan inte ta piptillbehör (Street Lethal s. 36).`,
          details: { weapon: wKey, barrelAccessories: barrelAcc }
        });
      }
    }
  }

  // 90 & 91. Bug Stomper Armor (endast hjälm) & FAB-ulous Armor (fristående, ej integrerbar) (SL s. 71, 128)
  const slArmors = Array.isArray(character?.armor) ? character.armor : [];
  for (const a of slArmors) {
    if (!a || typeof a !== "object") continue;
    const aId = a.id ?? a.name ?? "armor";
    const aKey = normName(a.name ?? a.id);
    if (aKey === "bug_stomper" || aKey === "ares_bug_stomper" || aKey === "ares_arms_bug_stomper_custom") {
      const others = (Array.isArray(a.combinedWith) ? a.combinedWith : [])
        .map((x) => normName(typeof x === "string" ? x : (x?.name ?? x?.id)))
        .filter((x) => x && x !== "helmet");
      if (others.length > 0) {
        addIssue(issues, {
          code: "SL_BUG_STOMPER_NO_OTHER_ARMOR",
          entityId: aId,
          path: `character.armor.${aId}`,
          message: `Bug Stomper-rustning får inte kombineras med annan rustning utöver hjälm (${others.join(", ")}) (Street Lethal s. 128).`,
          details: { armor: aId, forbiddenCombined: others }
        });
      }
    }
    if (aKey === "fab_ulous_armor" || aKey === "fabulous_armor") {
      const integrated = (Array.isArray(a.integratedWith) ? a.integratedWith : []).filter(Boolean);
      if (integrated.length > 0) {
        addIssue(issues, {
          code: "SL_FAB_ARMOR_STANDALONE",
          entityId: aId,
          path: `character.armor.${aId}`,
          message: `FAB-ulous Armor är ett fristående system och kan inte integreras med andra rustningar/moddar (Street Lethal s. 71).`,
          details: { armor: aId, integratedWith: integrated }
        });
      }
    }
  }

  // 92. No Man Left Behind och Every Man For Himself är ömsesidigt uteslutande (SL s. 185)
  if (caQualSet.has("no_man_left_behind") && caQualSet.has("every_man_for_himself")) {
    addIssue(issues, {
      code: "SL_NO_MAN_EVERY_MAN_INCOMPATIBLE",
      path: "character.qualities",
      message: "No Man Left Behind och Every Man For Himself är motstridiga och kan inte kombineras (Street Lethal s. 185).",
      details: { qualities: ["no_man_left_behind", "every_man_for_himself"] }
    });
  }

  // 93. Battle Hardened & Thousand-Yard Stare max 3 nivåer (SL s. 185)
  const slQualRaw = rawQualList;
  for (const q of slQualRaw) {
    if (!q || typeof q !== "object") continue;
    const qKey = normName(q.name ?? q.id);
    if (qKey === "battle_hardened" || qKey === "thousand_yard_stare") {
      const r = Number(q.rating ?? q.ranks ?? 0);
      if (r > 3) {
        addIssue(issues, {
          code: "SL_QUALITY_MAX_RANKS_EXCEEDED",
          path: `character.qualities.${qKey}`,
          message: `Kvaliteten ${q.name ?? qKey} får tas högst 3 gånger, fick ${r} (Street Lethal s. 185).`,
          details: { quality: qKey, ranks: r, max: 3 }
        });
      }
    }
  }

  // 94. Mixed-Unit Tactics kräver minst 1 i Small Unit Tactics (Knowledge) OCH 1 i Leadership (Active) (SL s. 188)
  const slKnow = character?.skills?.knowledge ?? {};
  const slAct = character?.skills?.active ?? {};
  const mutRank = Number(slKnow.mixed_unit_tactics ?? slKnow["Mixed Unit Tactics"] ?? 0);
  if (mutRank > 0) {
    const sutRank = Number(slKnow.small_unit_tactics ?? slKnow["Small Unit Tactics"] ?? 0);
    const leadRank = Number(slAct.leadership ?? slAct.Leadership ?? 0);
    if (sutRank < 1 || leadRank < 1) {
      addIssue(issues, {
        code: "SL_MIXED_UNIT_TACTICS_PREREQ",
        path: "character.skills.knowledge.mixed_unit_tactics",
        message: "Mixed Unit Tactics kräver minst 1 grad i Small Unit Tactics (Knowledge) och 1 grad i Leadership (Active) (Street Lethal s. 188).",
        details: { mixedUnitTactics: mutRank, smallUnitTactics: sutRank, leadership: leadRank }
      });
    }
  }

  // --- Better Than Bad 4D-kontroller (#95–#102) ---
  // 95. Grey Mana Integration Rating 4–6 kräver rustning med Chemical Seal (BTB s. 167)
  for (const a of slArmors) {
    if (!a || typeof a !== "object") continue;
    const aId = a.id ?? a.name ?? "armor";
    const mods = Array.isArray(a.modifications) ? a.modifications : [];
    for (const m of mods) {
      if (!m || typeof m !== "object") continue;
      const mKey = normName(m.name ?? m.id);
      if (mKey === "grey_mana_integration" || mKey === "grey_mana") {
        const r = Number(m.rating ?? 0);
        if (r >= 4 && !a.chemicalSeal) {
          addIssue(issues, {
            code: "BTB_GREY_MANA_R4_REQUIRES_CHEM_SEAL",
            entityId: aId,
            path: `character.armor.${aId}.modifications`,
            message: `Grey Mana Integration Rating ${r} (4–6) kräver rustning med Chemical Seal (Better Than Bad s. 167).`,
            details: { armor: aId, rating: r }
          });
        }
      }
    }
  }

  // 96. Grey Mana Tattoos max Rating 3 (BTB s. 167)
  for (const g of caGear) {
    if (!g || typeof g !== "object") continue;
    const gKey = normName(g.type ?? g.name ?? g.id);
    if (gKey === "grey_mana_tattoo" || gKey === "grey_mana_tattoos") {
      const r = Number(g.rating ?? 0);
      if (r > 3) {
        addIssue(issues, {
          code: "BTB_GREY_MANA_TATTOO_MAX_3",
          entityId: g.id ?? gKey,
          path: `character.gear.${g.id ?? gKey}`,
          message: `Grey Mana Tattoos finns endast i Rating 1–3, fick ${r} (Better Than Bad s. 167).`,
          details: { rating: r, max: 3 }
        });
      }
    }
  }

  // 97. GreyWare endast för cyberware (ej bioware/geneware/genetech/nanoware/cybersuites/bundles/cyberdecks/commlinks) (BTB s. 169)
  const btbForbiddenGreyware = new Set([
    "bioware", "geneware", "genetech", "nanoware", "critter_cyberware", "genetic_restoration",
    "cybersuite", "cybersuites", "augmentation_bundle", "nanocybernetics", "cyberdeck", "commlink"
  ]);
  const btbAugs = Array.isArray(character?.augmentations) ? character.augmentations : [];
  for (const aug of btbAugs) {
    if (!aug || typeof aug !== "object") continue;
    const gNorm = normName(aug.grade);
    if (gNorm === "greyware" || gNorm === "grey") {
      const cat = normName(aug.category ?? aug.type);
      if (btbForbiddenGreyware.has(cat)) {
        addIssue(issues, {
          code: "BTB_GREYWARE_FORBIDDEN_CATEGORIES",
          entityId: aug.id ?? aug.name ?? "aug",
          path: `character.augmentations.${aug.id ?? aug.name ?? "aug"}`,
          message: `GreyWare gäller endast cyberware, ej ${cat} (Better Than Bad s. 169).`,
          details: { augmentation: aug.name ?? aug.id, category: cat }
        });
      }
    }
  }

  // 98 & 99 & 102. Adept Powers: Mystic Aptitude (max 3, ej med Attribute Boost/Supernatural Prowess), State of Purity (Essence 6), Elemental Attunement förkrav (BTB s. 170, 172)
  const btbPowers = [
    ...(Array.isArray(character?.magic?.adeptPowers) ? character.magic.adeptPowers : []),
    ...(Array.isArray(character?.adeptPowers) ? character.adeptPowers : [])
  ];
  const btbPowerMap = new Map();
  for (const p of btbPowers) {
    if (!p) continue;
    const pKey = normName(typeof p === "string" ? p : (p.name ?? p.id));
    if (pKey) btbPowerMap.set(pKey, typeof p === "object" ? Number(p.rating ?? p.ranks ?? 1) : 1);
  }
  if (btbPowerMap.has("mystic_aptitude")) {
    const maRank = btbPowerMap.get("mystic_aptitude");
    if (maRank > 3 || btbPowerMap.has("attribute_boost") || btbPowerMap.has("supernatural_prowess")) {
      addIssue(issues, {
        code: "BTB_MYSTIC_APTITUDE_INCOMPATIBLE_OR_MAX",
        path: "character.magic.adeptPowers.mystic_aptitude",
        message: "Mystic Aptitude har max Rank 3 och stackar inte med Attribute Boost eller Supernatural Prowess (Better Than Bad s. 170).",
        details: { rank: maRank, hasAttributeBoost: btbPowerMap.has("attribute_boost"), hasSupernaturalProwess: btbPowerMap.has("supernatural_prowess") }
      });
    }
  }
  if (btbPowerMap.has("state_of_purity")) {
    const essEnv = options.computedSheet?.anchors?.["ANC.ESS.REMAINING"];
    const essRem =
      essEnv?.status === "ok" && typeof essEnv.value === "number"
        ? essEnv.value
        : (character?.essence?.remainingScaled ?? character?.essence?.baseScaled);
    if (typeof essRem === "number" && essRem < 60000) {
      addIssue(issues, {
        code: "BTB_STATE_OF_PURITY_REQUIRES_ESSENCE_6",
        path: "character.magic.adeptPowers.state_of_purity",
        message: `State of Purity kräver Essence 6 (60000 skalat), fick ${essRem} (Better Than Bad s. 170).`,
        details: { essenceRemainingScaled: essRem, required: 60000 }
      });
    }
  }
  if (caQualSet.has("elemental_attunement")) {
    if (!btbPowerMap.has("killing_hands") || !btbPowerMap.has("elemental_strike") || !btbPowerMap.has("elemental_body")) {
      addIssue(issues, {
        code: "BTB_ELEMENTAL_ATTUNEMENT_PREREQS",
        path: "character.qualities.elemental_attunement",
        message: "Elemental Attunement kräver Adept Powers Killing Hands, Elemental Strike och Elemental Body (Better Than Bad s. 172).",
        details: { killingHands: btbPowerMap.has("killing_hands"), elementalStrike: btbPowerMap.has("elemental_strike"), elementalBody: btbPowerMap.has("elemental_body") }
      });
    }
  }

  // 100. Special Modifications (max 2, eller 3 med Prototype Materials) & Prototype Materials kräver Mundane (BTB s. 171)
  const btbMagic = Number(character?.attributes?.magic?.natural ?? character?.attributes?.magic?.effective ?? character?.attributes?.magic?.purchased ?? 0);
  const btbRes = Number(character?.attributes?.resonance?.natural ?? character?.attributes?.resonance?.effective ?? character?.attributes?.resonance?.purchased ?? 0);
  const btbMagicType = normName(character?.magicType ?? character?.creation?.magicType ?? "");
  const btbIsAwakenedType = Boolean(btbMagicType) && btbMagicType !== "mundane";
  const btbIsMundane = btbMagic === 0 && btbRes === 0 && !btbIsAwakenedType;
  const hasProtoMat = caQualSet.has("prototype_materials");
  for (const q of slQualRaw) {
    const qKey = normName(typeof q === "string" ? q : (q?.name ?? q?.id));
    if (qKey === "special_modifications") {
      const r = typeof q === "object" ? Number(q.rating ?? q.ranks ?? 1) : 1;
      const maxR = hasProtoMat ? 3 : 2;
      if (!btbIsMundane || r > maxR) {
        addIssue(issues, {
          code: "BTB_MUNDANE_ONLY_QUALITY",
          path: "character.qualities.special_modifications",
          message: `Special Modifications kräver Mundane och max Rank ${maxR}, fick Rank ${r} (Better Than Bad s. 171).`,
          details: { isMundane: btbIsMundane, rank: r, maxRank: maxR }
        });
      }
    }
    if (qKey === "prototype_materials" && !btbIsMundane) {
      addIssue(issues, {
        code: "BTB_MUNDANE_ONLY_QUALITY",
        path: "character.qualities.prototype_materials",
        message: "Prototype Materials kräver en Mundane karaktär (Better Than Bad s. 171).",
        details: { isMundane: btbIsMundane }
      });
    }
  }

  // 101. Hair Trigger / Hi-Rez kräver Technomancer; Resonant Discordance kräver Submersion Grade >= 1 (BTB s. 171–172)
  const btbSubGrade = Number(kcMatrix.submersionGrade ?? 0);
  if ((caQualSet.has("hair_trigger") || caQualSet.has("hi_rez")) && btbRes <= 0) {
    addIssue(issues, {
      code: "BTB_TECHNOMANCER_PREREQ_QUALITY",
      path: "character.qualities",
      message: "Hair Trigger och Hi-Rez kräver en Technomancer (Resonance > 0) (Better Than Bad s. 171).",
      details: { resonance: btbRes }
    });
  }
  if (caQualSet.has("resonant_discordance") && (btbRes <= 0 || btbSubGrade < 1)) {
    addIssue(issues, {
      code: "BTB_TECHNOMANCER_PREREQ_QUALITY",
      path: "character.qualities.resonant_discordance",
      message: "Resonant Discordance kräver Technomancer med minst Submersion Grade 1 (Better Than Bad s. 172).",
      details: { resonance: btbRes, submersionGrade: btbSubGrade }
    });
  }

  // --- Bullets & Bandages 4D-kontroller (#103–#110) ---
  // 103. Gifted Healer får endast tas en gång (Bullets & Bandages s. 11)
  let bbGiftedHealerCount = 0;
  for (const q of slQualRaw) {
    const qKey = normName(typeof q === "string" ? q : (q?.name ?? q?.id));
    if (qKey === "gifted_healer") {
      const r = typeof q === "object" ? Number(q.rating ?? q.ranks ?? 1) : 1;
      bbGiftedHealerCount += r;
    }
    // 104. Aged får endast tas vid chargen och omfattar 1–3 årtionden (50+, 60+, 70+; B&B s. 11)
    if (qKey === "aged" && typeof q === "object") {
      const dec = Number(q.decades ?? q.rating ?? 1);
      if (q.addedInPlay === true || dec < 1 || dec > 3) {
        addIssue(issues, {
          code: "BB_AGED_CHARGEN_AND_MAX_DECADES",
          path: "character.qualities.aged",
          message: `Aged får endast tas vid chargen och med 1–3 årtionden (50–70+), fick decades=${dec}, addedInPlay=${Boolean(q.addedInPlay)} (Bullets & Bandages s. 11).`,
          details: { decades: dec, addedInPlay: Boolean(q.addedInPlay) }
        });
      }
    }
    // 105. Pregnant (för Karma-bonus) får endast tas vid chargen (B&B s. 12)
    if (qKey === "pregnant" && typeof q === "object" && q.addedInPlay === true) {
      addIssue(issues, {
        code: "BB_PREGNANT_CHARGEN_ONLY",
        path: "character.qualities.pregnant",
        message: "Kvaliteten Pregnant får endast väljas vid karaktärsskapande för Karma-bonus (Bullets & Bandages s. 12).",
        details: { addedInPlay: true }
      });
    }
  }
  if (bbGiftedHealerCount > 1) {
    addIssue(issues, {
      code: "BB_GIFTED_HEALER_ONCE_ONLY",
      path: "character.qualities.gifted_healer",
      message: `Gifted Healer får endast tas en gång, fick ${bbGiftedHealerCount} (Bullets & Bandages s. 11).`,
      details: { count: bbGiftedHealerCount }
    });
  }

  // 106. Diagnosis Test med Biomonitor (+1) är ej kompatibel med användning av Medkit (B&B s. 15)
  const bbBiotech = character?.biotech ?? {};
  if (bbBiotech.diagnosisUsesBiomonitor === true && bbBiotech.diagnosisUsesMedkit === true) {
    addIssue(issues, {
      code: "BB_DIAGNOSIS_BIOMONITOR_MEDKIT_INCOMPATIBLE",
      path: "character.biotech",
      message: "Biomonitor-bonus (+1) på Diagnosis Test är inte kompatibel med användning av medkit (Bullets & Bandages s. 15).",
      details: { diagnosisUsesBiomonitor: true, diagnosisUsesMedkit: true }
    });
  }

  // 107. Medkit Upgrade: endast medkits med ursprunglig Rating <= 4 kan uppgraderas; Autodocs kan ej uppgraderas så (B&B s. 19)
  const bbMedkits = Array.isArray(bbBiotech.medkits) ? bbBiotech.medkits : [];
  for (const mk of bbMedkits) {
    if (mk?.upgraded === true) {
      const origR = Number(mk.originalRating ?? mk.rating ?? 0);
      if (mk.isAutodoc === true || origR > 4) {
        addIssue(issues, {
          code: "BB_MEDKIT_UPGRADE_MAX_RATING_4_NO_AUTODOC",
          path: `character.biotech.medkits.${mk.id ?? "medkit"}`,
          message: `Endast medkits med Rating <= 4 (ej autodocs) kan uppgraderas med +2 Rating, fick originalRating=${origR}, isAutodoc=${Boolean(mk.isAutodoc)} (Bullets & Bandages s. 19).`,
          details: { originalRating: origR, isAutodoc: Boolean(mk.isAutodoc) }
        });
      }
    }
  }

  // 108. Transmit Damage (Adept Power) kräver Killing Hands (B&B s. 22)
  if (btbPowerMap.has("transmit_damage") && !btbPowerMap.has("killing_hands")) {
    addIssue(issues, {
      code: "BB_TRANSMIT_DAMAGE_REQUIRES_KILLING_HANDS",
      path: "character.magic.adeptPowers.transmit_damage",
      message: "Adept Power Transmit Damage kräver Killing Hands (Bullets & Bandages s. 22).",
      details: { killingHands: false }
    });
  }

  // 109. Pneumatic Anti-Shock Garment (PAG) kräver anslutning till en biomonitor (B&B s. 22)
  for (const arm of slArmors) {
    const aKey = normName(arm?.name ?? arm?.id);
    if (aKey.includes("pneumatic_anti_shock") || aKey === "pag_suit") {
      if (arm?.subscribedBiomonitor === false) {
        addIssue(issues, {
          code: "BB_PAG_REQUIRES_BIOMONITOR",
          path: `character.armor.${arm.id ?? "pag"}`,
          message: "Pneumatic Anti-Shock Garment (PAG) kräver prenumeration/anslutning till en biomonitor (Bullets & Bandages s. 22).",
          details: { subscribedBiomonitor: false }
        });
      }
    }
  }

  // 110. Cryo och HemoSynth kräver en Vasotech Rapid Infuser (B&B s. 19 & 22)
  const bbInfusionDrugs = Array.isArray(bbBiotech.activeInfusionDrugs) ? bbBiotech.activeInfusionDrugs : [];
  const hasRapidInfuser = caGear.some((g) => normName(g?.name ?? g?.type ?? g?.id).includes("rapid_infuser"));
  if (bbInfusionDrugs.some((d) => ["cryo", "hemosynth"].includes(normName(d))) && !hasRapidInfuser) {
    addIssue(issues, {
      code: "BB_INFUSION_DRUG_REQUIRES_RAPID_INFUSER",
      path: "character.biotech.activeInfusionDrugs",
      message: "Infusionspreparaten Cryo och HemoSynth kräver en Vasotech Rapid Infuser (Bullets & Bandages s. 19, 22).",
      details: { activeInfusionDrugs: bbInfusionDrugs, hasRapidInfuser }
    });
  }

  // --- Gun H(e)aven 3 (Våg D 2/6) 4D-inkompatibiliteter (#111–#116) ---
  const GH3_VINTAGE_WEAPONS = new Set([
    "sbd_44",
    "springfield_2003",
    "m1_garand",
    "springfield_model_1855",
    "springfield_model_1855_reproduction",
    "winchester_model_2067"
  ]);
  const GH3_ELECTRONIC_MOD_TOKENS = [
    "smartlink",
    "smartgun",
    "laser_sight",
    "imaging_scope",
    "imaging_sight",
    "electronic_firing",
    "powered_slide_mount",
    "diagnostic",
    "wireless"
  ];
  const GH3_MODERN_FEED_TOKENS = [
    "speed_loader",
    "clip",
    "magazine",
    "drum",
    "belt",
    "caseless"
  ];

  for (const w of slWeapons) {
    const wKey = normName(w?.name ?? w?.id);
    const wId = w?.id ?? (wKey || "weapon");
    const traits = new Set((Array.isArray(w?.traits) ? w.traits : []).map((t) => normName(t)));
    const accList = (Array.isArray(w?.accessories) ? w.accessories : [])
      .concat(Array.isArray(w?.modifications) ? w.modifications : [])
      .map((a) => normName(typeof a === "string" ? a : a?.name ?? a?.id));

    // 111. Vintage-vapen är inte kompatibla med modern elektronik (GH3 s. 5)
    const isVintage = traits.has("vintage") || GH3_VINTAGE_WEAPONS.has(wKey);
    if (isVintage) {
      const illegalElec = accList.filter((a) => GH3_ELECTRONIC_MOD_TOKENS.some((tok) => a.includes(tok)));
      if (illegalElec.length > 0 || w?.hasSmartgun === true || w?.hasLaserSight === true) {
        addIssue(issues, {
          code: "GH3_VINTAGE_NO_MODERN_ELECTRONICS",
          path: `character.weapons.${wId}`,
          message: `Vintage-vapen (${w?.name ?? wId}) är inte kompatibla med modern elektronik (Gun H(e)aven 3 s. 5).`,
          details: { illegalElectronics: illegalElec }
        });
      }
    }

    // 112. Cap & Ball-vapen handladdas med separat krut, kula och tändhatt — ej moderna laddare/magasin/caseless (GH3 s. 5)
    const isCapAndBall = traits.has("cap_and_ball") || normName(w?.ammoFeed) === "cb" || wKey.includes("1855");
    if (isCapAndBall) {
      const badLoader = accList.filter((a) => GH3_MODERN_FEED_TOKENS.some((tok) => a.includes(tok)));
      const badAmmo = normName(w?.ammoType).includes("caseless");
      if (badLoader.length > 0 || badAmmo) {
        addIssue(issues, {
          code: "GH3_CAP_AND_BALL_NO_MODERN_AMMO_OR_LOADER",
          path: `character.weapons.${wId}`,
          message: `Cap & Ball-vapen (${w?.name ?? wId}) handladdas med separat krut/kula/tändhatt och kan inte använda snabbladdare, magasin eller hylslös ammunition (Gun H(e)aven 3 s. 5).`,
          details: { badLoader, ammoType: w?.ammoType ?? null }
        });
      }
    }

    // 113 & 114. Eldkastare: svepande attack max 3 mål inom 4 m och minst 2 ammo; kräver Exotic Ranged Weapons: Flamethrowers (GH3 s. 5)
    const isFlamethrower = normName(w?.weaponClass ?? w?.category) === "flamethrower" || wKey.includes("incinerator");
    if (isFlamethrower) {
      if (w?.flamethrowerFan && typeof w.flamethrowerFan === "object") {
        const targets = Number(w.flamethrowerFan.targets ?? 0);
        const maxSpacing = Number(w.flamethrowerFan.maxSpacingMeters ?? 0);
        const ammoRem = w.flamethrowerFan.ammoRemaining !== undefined ? Number(w.flamethrowerFan.ammoRemaining) : 2;
        if (targets > 3 || maxSpacing > 4 || ammoRem < 2) {
          addIssue(issues, {
            code: "GH3_FLAMETHROWER_FAN_LIMITS",
            path: `character.weapons.${wId}.flamethrowerFan`,
            message: `Svepande eldkastarattack får träffa högst 3 mål inom 4 m från varandra och kräver minst 2 enheter ammunition (fick targets=${targets}, maxSpacing=${maxSpacing}m, ammo=${ammoRem}) (Gun H(e)aven 3 s. 5).`,
            details: { targets, maxSpacingMeters: maxSpacing, ammoRemaining: ammoRem }
          });
        }
      }
      if (w?.usedSkill !== undefined) {
        const sk = normName(w.usedSkill);
        if (!sk.includes("exotic") || !sk.includes("flamethrower")) {
          addIssue(issues, {
            code: "GH3_FLAMETHROWER_REQUIRES_EXOTIC_SKILL",
            path: `character.weapons.${wId}.usedSkill`,
            message: `Eldkastare kräver färdigheten Exotic Ranged Weapons: Flamethrowers, fick "${w.usedSkill}" (Gun H(e)aven 3 s. 5).`,
            details: { usedSkill: w.usedSkill }
          });
        }
      }
    }

    // 115. Colt Agent Special (Light Pistol) använder Heavy Pistol-ammunition (GH3 s. 9)
    if (wKey.includes("agent_special") && w?.loadedAmmoClass !== undefined) {
      if (normName(w.loadedAmmoClass) !== "heavy_pistol") {
        addIssue(issues, {
          code: "GH3_AGENT_SPECIAL_REQUIRES_HEAVY_PISTOL_AMMO",
          path: `character.weapons.${wId}.loadedAmmoClass`,
          message: `Colt Agent Special använder Heavy Pistol-ammunition, fick "${w.loadedAmmoClass}" (Gun H(e)aven 3 s. 9).`,
          details: { loadedAmmoClass: w.loadedAmmoClass }
        });
      }
    }

    // 116. Winchester Model 2067 (Sporting Rifle) använder Heavy Pistol-ammunition (GH3 s. 39)
    if ((wKey.includes("model_2067") || wKey === "winchester_2067") && w?.loadedAmmoClass !== undefined) {
      if (normName(w.loadedAmmoClass) !== "heavy_pistol") {
        addIssue(issues, {
          code: "GH3_MODEL_2067_REQUIRES_HEAVY_PISTOL_AMMO",
          path: `character.weapons.${wId}.loadedAmmoClass`,
          message: `Winchester Model 2067 använder Heavy Pistol-ammunition, fick "${w.loadedAmmoClass}" (Gun H(e)aven 3 s. 39).`,
          details: { loadedAmmoClass: w.loadedAmmoClass }
        });
      }
    }
  }

  // --- Assassin's Primer (Våg D Bonus 1/3) 4D-inkompatibiliteter (#117–#119) ---
  const AP_UNIQUE_QUALITIES = new Set([
    "deus_vult",
    "my_country_right_or_wrong",
    "out_for_myself",
    "strive_for_perfection",
    "consummate_professional"
  ]);
  const apNormQual = (s) => normName(s).replace(/^_+|_+$/g, "");
  const apQualSet = new Set(
    slQualRaw.map((q) => apNormQual(typeof q === "string" ? q : q?.name ?? q?.id)).filter(Boolean)
  );
  const apCombat = character?.combat && typeof character.combat === "object" ? character.combat : {};

  // 117. Deus Vult! / My Country, Right or Wrong: misslyckat Willpower-slag låser sårfördelen resten av striden (AP s. 22–23)
  if (
    (apQualSet.has("deus_vult") || apQualSet.has("my_country_right_or_wrong")) &&
    apCombat.creedWoundIgnoreFailedThisCombat === true &&
    apCombat.creedWoundIgnoreActive === true
  ) {
    addIssue(issues, {
      code: "AP_WOUND_IGNORE_LOCKED_AFTER_FAIL",
      path: "character.combat.creedWoundIgnoreActive",
      message: "Efter ett misslyckat Willpower-slag träder alla såravdrag i kraft och Deus Vult! / My Country-fördelen kan inte användas igen förrän nästa strid (Assassin's Primer s. 22–23).",
      details: { creedWoundIgnoreFailedThisCombat: true }
    });
  }

  // 118. Strive for Perfection: måste alltid använda Called Shots utom vid täckeld (AP s. 23)
  if (apQualSet.has("strive_for_perfection") && apCombat.attackDeclared && typeof apCombat.attackDeclared === "object") {
    if (apCombat.attackDeclared.isCalledShot === false && apCombat.attackDeclared.isCoveringFire !== true) {
      addIssue(issues, {
        code: "AP_STRIVE_FOR_PERFECTION_REQUIRES_CALLED_SHOT",
        path: "character.combat.attackDeclared",
        message: "Strive for Perfection kräver att karaktären använder Called Shots utom vid täckeld/suppressive fire (Assassin's Primer s. 23).",
        details: { attackDeclared: apCombat.attackDeclared }
      });
    }
  }

  // 119. Assassin's Creed-kvaliteter kan bara väljas en gång per kvalitet (AP s. 22–23)
  const apQualCounts = new Map();
  for (const q of slQualRaw) {
    const qk = apNormQual(typeof q === "string" ? q : q?.name ?? q?.id);
    if (!AP_UNIQUE_QUALITIES.has(qk)) continue;
    const cnt = typeof q === "object" && q?.count !== undefined ? Number(q.count) : 1;
    apQualCounts.set(qk, (apQualCounts.get(qk) ?? 0) + cnt);
  }
  for (const [qk, total] of apQualCounts.entries()) {
    if (total > 1) {
      addIssue(issues, {
        code: "AP_QUALITY_UNIQUE_INSTANCE",
        path: `character.qualities.${qk}`,
        message: `Assassin's Primer-kvaliteten "${qk}" kan bara väljas en gång, fick ${total} (Assassin's Primer s. 22–23).`,
        details: { quality: qk, count: total }
      });
    }
  }

  // --- Aetherology (Våg D Bonus 2/3) 4D-inkompatibiliteter (#120–#124) ---
  const aeMagic = character?.magic && typeof character.magic === "object" ? character.magic : {};

  // 120. Spirit Skill-kraft får inte ge Matrix-färdigheter eller Conjuring/Enchanting/Resonance-grupper (Aetherology s. 36)
  if (aeMagic.spiritPowerSkill && typeof aeMagic.spiritPowerSkill === "object") {
    const grp = normName(aeMagic.spiritPowerSkill.skillGroup);
    if (
      aeMagic.spiritPowerSkill.isMatrixRelated === true ||
      ["conjuring", "enchanting", "resonance", "cracking", "electronics"].includes(grp)
    ) {
      addIssue(issues, {
        code: "AE_SKILL_POWER_FORBIDDEN_GROUPS",
        path: "character.magic.spiritPowerSkill",
        message: `Andekraften Skill får inte ge Matrix-färdigheter eller grupperna Conjuring, Enchanting eller Resonance (Aetherology s. 36).`,
        details: aeMagic.spiritPowerSkill
      });
    }
  }

  // 121. Transfer Energy: får bara höja matchande attribut och inte attribut mottagaren saknar (t.ex. Force för metahumaner) (Aetherology s. 36)
  if (aeMagic.transferEnergy && typeof aeMagic.transferEnergy === "object") {
    const drained = normName(aeMagic.transferEnergy.drainedType);
    const target = normName(aeMagic.transferEnergy.targetAttribute);
    const isMeta = aeMagic.transferEnergy.recipientIsMetahuman === true;
    if ((drained && target && drained !== target) || (isMeta && drained === "force")) {
      addIssue(issues, {
        code: "AE_TRANSFER_ENERGY_INVALID_ATTRIBUTE",
        path: "character.magic.transferEnergy",
        message: `Transfer Energy kan bara höja motsvarande attribut (och metahumaner kan inte använda Force-energi), fick drained="${drained}" -> target="${target}" (Aetherology s. 36).`,
        details: aeMagic.transferEnergy
      });
    }
  }

  // 122. Shift-kraften stöter automatiskt bort icke-deltaware-implantat (Aetherology s. 36)
  if (aeMagic.shiftPower?.active === true && aeMagic.shiftPower?.hasNonDeltawareImplants === true) {
    addIssue(issues, {
      code: "AE_SHIFT_REJECTS_NON_DELTAWARE",
      path: "character.magic.shiftPower",
      message: "Shift-kraften behåller enbart rent interna deltaware-implantat; övriga implantat stöts automatiskt bort (Aetherology s. 36).",
      details: { hasNonDeltawareImplants: true }
    });
  }

  // 123. Gremlin i astral form får bara använda mana-krafter och bara bebo mekaniska föremål (Aetherology s. 34)
  if (aeMagic.gremlin && typeof aeMagic.gremlin === "object") {
    const badPower = aeMagic.gremlin.inAstralForm === true && normName(aeMagic.gremlin.usedPowerType) === "physical";
    const badTarget = aeMagic.gremlin.inhabitTargetType !== undefined && normName(aeMagic.gremlin.inhabitTargetType) !== "inanimate_mechanical";
    if (badPower || badTarget) {
      addIssue(issues, {
        code: "AE_GREMLIN_ASTRAL_MANA_ONLY",
        path: "character.magic.gremlin",
        message: "Gremlin i astral form kan bara använda mana-baserade krafter och kan enbart besätta/bebo mekaniska föremål (Aetherology s. 34).",
        details: aeMagic.gremlin
      });
    }
  }

  // 124. Astrala fenomen: Background Count -24..24, Void Force 13..20, Maya Cloud 14..16, Foveae 7..12 (Aetherology s. 28–30)
  if (aeMagic.astralPhenomena && typeof aeMagic.astralPhenomena === "object") {
    const ph = aeMagic.astralPhenomena;
    const badBgc = ph.backgroundCount !== undefined && (Number(ph.backgroundCount) < -24 || Number(ph.backgroundCount) > 24);
    const badVoid = ph.voidForce !== undefined && (Number(ph.voidForce) < 13 || Number(ph.voidForce) > 20);
    const badMaya = ph.mayaCloudForce !== undefined && (Number(ph.mayaCloudForce) < 14 || Number(ph.mayaCloudForce) > 16);
    const badFov = ph.foveaeForce !== undefined && (Number(ph.foveaeForce) < 7 || Number(ph.foveaeForce) > 12);
    if (badBgc || badVoid || badMaya || badFov) {
      addIssue(issues, {
        code: "AE_BACKGROUND_COUNT_RANGE",
        path: "character.magic.astralPhenomena",
        message: "Astrala fenomen utanför regelintervall: Background Count (-24..24), Void (13..20), Maya Cloud (14..16), Foveae (7..12) (Aetherology s. 28–30).",
        details: ph
      });
    }
  }

  // --- Complete Trog (Våg D Bonus 3/3) 4D-inkompatibiliteter (#125–#130) ---
  const ctMeta = normName(character?.metatype);
  const ctIsTroll = ["troll", "cyclops", "cyclopean", "fomorian", "giant", "minotaur"].includes(ctMeta);
  const ctIsOrk = ["ork", "hobgoblin", "ogre", "oni", "satyr"].includes(ctMeta);
  const ctIsTrog = ctIsTroll || ctIsOrk;
  const ctAugs = Array.isArray(character?.augmentations) ? character.augmentations : [];
  const ctHasImplantedCommlinkOrDeck = ctAugs.some((a) => {
    const n = normName(a?.name ?? a?.id);
    return n.includes("commlink") || n.includes("cyberdeck") || n.includes("implanted_deck");
  });

  // 125. Antenna Grill fungerar bara på betar (ork/troll) och kräver implanterad commlink eller cyberdeck (Complete Trog s. 192)
  for (const aug of ctAugs) {
    const aKey = normName(aug?.name ?? aug?.id);
    if (aKey.includes("antenna_grill")) {
      if (!ctIsTrog || !ctHasImplantedCommlinkOrDeck) {
        addIssue(issues, {
          code: "CT_ANTENNA_GRILL_REQUIRES_TUSKS_AND_IMPLANT",
          path: `character.augmentations.${aug.id ?? "antenna_grill"}`,
          message: "Antenna Grill fungerar bara på betar (ork/troll) och kräver en implanterad commlink eller cyberdeck (Complete Trog s. 192).",
          details: { metatype: character?.metatype ?? null, hasImplantedCommlinkOrDeck: ctHasImplantedCommlinkOrDeck }
        });
      }
    }
    // 126. Troll Roarer är endast för troll och Rating 1–12 (Complete Trog s. 194)
    if (aKey.includes("troll_roarer")) {
      const r = Number(aug?.rating ?? 1);
      if (!ctIsTroll || r < 1 || r > 12) {
        addIssue(issues, {
          code: "CT_TROLL_ROARER_TROLL_ONLY_AND_RATING",
          path: `character.augmentations.${aug.id ?? "troll_roarer"}`,
          message: `Troll Roarer är endast för troll och har Rating 1–12, fick metatype="${character?.metatype}", rating=${r} (Complete Trog s. 194).`,
          details: { metatype: character?.metatype ?? null, rating: r }
        });
      }
    }
  }

  // 127. Delicate Fingers är enbart tillgänglig för troll (inkl. trollvarianter) (Complete Trog s. 194)
  if (apQualSet.has("delicate_fingers") && !ctIsTroll) {
    addIssue(issues, {
      code: "CT_DELICATE_FINGERS_TROLL_ONLY",
      path: "character.qualities.delicate_fingers",
      message: `Kvaliteten Delicate Fingers är enbart tillgänglig för troll (inkl. trollvarianter), fick metatype="${character?.metatype}" (Complete Trog s. 194).`,
      details: { metatype: character?.metatype ?? null }
    });
  }

  // 128. Human Lifespan kan bara tas vid chargen och ersätter en orks livslängd (Complete Trog s. 22, 194)
  if (apQualSet.has("human_lifespan")) {
    const hlObj = slQualRaw.find(
      (q) => q && typeof q === "object" && apNormQual(q.name ?? q.id) === "human_lifespan"
    );
    const addedInPlay =
      hlObj?.addedInPlay === true || character?.creation?.addedHumanLifespanInPlay === true;
    if (!ctIsOrk || (lifecycleMode4D !== "chargen" && addedInPlay)) {
      addIssue(issues, {
        code: "CT_HUMAN_LIFESPAN_CHARGEN_AND_ORK_ONLY",
        path: "character.qualities.human_lifespan",
        message: `Human Lifespan kan bara tas vid karaktärsskapande av orker, fick mode="${lifecycleMode4D}", metatype="${character?.metatype}" (Complete Trog s. 22, 194).`,
        details: { lifecycleMode: lifecycleMode4D, metatype: character?.metatype ?? null, addedInPlay }
      });
    }
  }

  // 129. Trog Leader och Trog Networker är enbart tillgängliga för orker och troll (inkl. varianter) (Complete Trog s. 195)
  if ((apQualSet.has("trog_leader") || apQualSet.has("trog_networker")) && !ctIsTrog) {
    addIssue(issues, {
      code: "CT_TROG_LEADER_NETWORKER_TROG_ONLY",
      path: "character.qualities",
      message: `Trog Leader och Trog Networker är enbart tillgängliga för orker och troll (inkl. varianter), fick metatype="${character?.metatype}" (Complete Trog s. 195).`,
      details: { metatype: character?.metatype ?? null }
    });
  }

  // 130. Rockblood Signature Armored Shirt ger +1 Etiquette/Intimidate enbart för troll (Complete Trog s. 194)
  for (const arm of slArmors) {
    const aKey = normName(arm?.name ?? arm?.id);
    if (aKey.includes("rockblood_signature") && arm?.socialBonusActive === true && !ctIsTroll) {
      addIssue(issues, {
        code: "CT_ROCKBLOOD_SHIRT_TROLL_ONLY",
        path: `character.armor.${arm.id ?? "rockblood_shirt"}`,
        message: `Rockblood Signature Armored Shirt ger +1 på Etiquette/Intimidate enbart när bäraren är ett troll, fick metatype="${character?.metatype}" (Complete Trog s. 194).`,
        details: { metatype: character?.metatype ?? null }
      });
    }
  }

  // --- Stolen Souls (Våg D 3/6) 4D-kontroller (#131–#136) ---
  const ssMeta = normName(character?.metatype);
  const ssIsDwarf = ssMeta.includes("dwarf") || ssMeta.includes("gnome") || ssMeta.includes("hanuman") || ssMeta.includes("koborokuru") || ssMeta.includes("menehune");

  // 131. Chloroform har ingen verkan på dvärgar p.g.a. naturlig immunitet (Stolen Souls s. 208, 215)
  const ssDrugs = Array.isArray(character?.activeDrugs) ? character.activeDrugs : [];
  for (const drug of ssDrugs) {
    const dKey = normName(drug?.name ?? drug?.id);
    if (dKey.includes("chloroform") && drug?.active !== false && ssIsDwarf) {
      addIssue(issues, {
        code: "SS_CHLOROFORM_DWARF_IMMUNITY",
        path: `character.activeDrugs.${drug.id ?? "chloroform"}`,
        message: `Dvärgar har naturlig immunitet mot Chloroform och påverkas inte av drogen, fick metatype="${character?.metatype}" (Stolen Souls s. 208, 215).`,
        details: { metatype: character?.metatype ?? null }
      });
    }
  }

  // 132. Liquid Nutrients kräver Medicine-färdigheten; får ej defaulta till First Aid (Stolen Souls s. 216)
  if (character?.extractionContext?.administeringLiquidNutrients === true && character?.extractionContext?.usingFirstAidDefault === true) {
    addIssue(issues, {
      code: "SS_LIQUID_NUTRIENTS_NO_FIRST_AID_DEFAULT",
      path: "character.extractionContext.usingFirstAidDefault",
      message: "Liquid Nutrients kräver färdigheten Medicine och karaktärer får inte defaulta till First Aid (Stolen Souls s. 216).",
      details: { usingFirstAidDefault: true }
    });
  }

  // 133–135. Extraktions-adeptkrafter (Stolen Souls s. 218–219)
  const ssAdeptPowers = Array.isArray(character?.adeptPowers) ? character.adeptPowers : [];
  for (const pw of ssAdeptPowers) {
    const pKey = normName(pw?.name ?? pw?.id);
    // 133. Commanding Voice har ingen effekt vid teknisk förstärkning/sändning
    if (pKey.includes("commanding_voice") && pw?.amplifiedByTech === true) {
      addIssue(issues, {
        code: "SS_COMMANDING_VOICE_NO_TECH_AMPLIFICATION",
        path: `character.adeptPowers.${pw.id ?? "commanding_voice"}`,
        message: "Commanding Voice har ingen effekt när rösten förstärks eller sänds via tekniska hjälpmedel (Stolen Souls s. 218).",
        details: { amplifiedByTech: true }
      });
    }
    // 134. Nerve Strike fungerar inte mot mål utan nervsystem (andar, drönare)
    if (pKey.includes("nerve_strike")) {
      const targetCat = normName(pw?.targetCategory);
      if (targetCat === "spirit" || targetCat === "drone" || targetCat === "no_nervous_system") {
        addIssue(issues, {
          code: "SS_NERVE_STRIKE_IMMUNE_TARGET",
          path: `character.adeptPowers.${pw.id ?? "nerve_strike"}`,
          message: `Mål utan fungerande nervsystem (andar, drönare) är immuna mot Nerve Strike, fick targetCategory="${pw?.targetCategory}" (Stolen Souls s. 219).`,
          details: { targetCategory: pw?.targetCategory ?? null }
        });
      }
    }
    // 135. Mimic har max Rating 6
    if (pKey === "mimic" || pKey.startsWith("mimic_")) {
      const r = Number(pw?.rating ?? 1);
      if (r > 6 || r < 1) {
        addIssue(issues, {
          code: "SS_MIMIC_MAX_RATING_6",
          path: `character.adeptPowers.${pw.id ?? "mimic"}`,
          message: `Adeptkraften Mimic har max Rating 6, fick rating=${r} (Stolen Souls s. 218–219).`,
          details: { rating: r, maxRating: 6 }
        });
      }
    }
  }

  // 136. Head Case Advantages är enbart tillgängliga för CFD-personligheten, ej bas-subjektet (Stolen Souls s. 225)
  if (character?.cfd?.activeAdvantage && character?.cfd?.headCasePersonalityInControl !== true) {
    addIssue(issues, {
      code: "SS_HEAD_CASE_ADVANTAGES_CFD_ONLY",
      path: "character.cfd.activeAdvantage",
      message: `Head Case Advantages (${character.cfd.activeAdvantage}) är enbart tillgängliga för CFD-personligheten, inte för bas-subjektet (Stolen Souls s. 225).`,
      details: { activeAdvantage: character.cfd.activeAdvantage, headCasePersonalityInControl: Boolean(character?.cfd?.headCasePersonalityInControl) }
    });
  }

  // --- Howling Shadows (Våg D 4/6) 4D-kontroller (#137–#144) ---
  const hsCritter = character?.critter ?? null;
  const hsQualRaw = Array.isArray(character?.qualities) ? character.qualities : slQualRaw;
  const hsQualSet = new Set(
    hsQualRaw.map((q) => apNormQual(typeof q === "string" ? q : q?.name ?? q?.id)).filter(Boolean)
  );

  // 137. Technocritters kan inte submerga (Resonance <= Essence) och kan inte frammana sprites (Howling Shadows s. 151)
  if (hsCritter?.isTechnocritter === true) {
    const subGrade = Number(hsCritter?.submersionGrade ?? 0);
    if (subGrade > 0 || hsCritter?.summoningSprite === true) {
      addIssue(issues, {
        code: "HS_TECHNOCRITTER_NO_SUBMERSION_OR_SPRITES",
        path: "character.critter",
        message: "Technocritters kan inte submerga (Resonance kan aldrig överstiga Essence) och frammanar inte sprites (Howling Shadows s. 151).",
        details: { submersionGrade: subGrade, summoningSprite: Boolean(hsCritter?.summoningSprite) }
      });
    }
  }

  // 138. Drake vars Magic sjunker till 0 förlorar permanent alla drake-förmågor (Howling Shadows s. 202)
  if (hsQualSet.has("drake")) {
    const magEff = character?.attributes?.magic?.effective;
    if (magEff !== undefined && Number(magEff) <= 0) {
      addIssue(issues, {
        code: "HS_DRAKE_MAGIC_ZERO_LOSS",
        path: "character.attributes.magic.effective",
        message: `Om en drakes Magic sjunker till 0 förlorar karaktären permanent alla drake-förmågor, fick Magic=${magEff} (Howling Shadows s. 202).`,
        details: { magicEffective: Number(magEff) }
      });
    }
  }

  // 139. Latent Dracomorphosis är inkompatibel med Infected, Changeling och Drake (Howling Shadows s. 203)
  if (hsQualSet.has("latent_dracomorphosis")) {
    const hasConflict = hsQualSet.has("drake")
      || [...hsQualSet].some((q) => q.includes("infected") || q.includes("changeling") || q.includes("hmhvv"));
    if (hasConflict) {
      addIssue(issues, {
        code: "HS_LATENT_DRACOMORPHOSIS_INCOMPATIBLE",
        path: "character.qualities.latent_dracomorphosis",
        message: "Latent Dracomorphosis kan inte kombineras med Infected-, Changeling- eller Drake-kvaliteter (Howling Shadows s. 203).",
        details: { qualities: [...hsQualSet] }
      });
    }
  }

  // 140. Artspecifika Drake Optional Powers (Howling Shadows s. 204–205)
  if (character?.drake?.species && Array.isArray(character?.drake?.optionalPowers)) {
    const sp = normName(character.drake.species);
    for (const op of character.drake.optionalPowers) {
      const pKey = normName(typeof op === "string" ? op : (op?.name ?? op?.id));
      const invalid =
        (pKey === "adaptive_coloration" && !sp.includes("sea")) ||
        (pKey === "heavy_scales" && !sp.includes("western")) ||
        (pKey === "magical_flight" && !sp.includes("eastern")) ||
        (pKey === "tail_stinger" && !sp.includes("feathered")) ||
        (pKey === "flight" && sp.includes("sea"));
      if (invalid) {
        addIssue(issues, {
          code: "HS_DRAKE_SPECIES_EXCLUSIVE_POWERS",
          path: `character.drake.optionalPowers.${pKey}`,
          message: `Drake Optional Power "${pKey}" är inte tillåten för drake-arten "${character.drake.species}" (Howling Shadows s. 204–205).`,
          details: { species: character.drake.species, power: pKey }
        });
      }
    }
  }

  // 141–142. Chimeric modifications: max 6 modifikationer samt Thicker Hide ej med Hardened Armor (Howling Shadows s. 210, 213)
  const hsChimMods = Array.isArray(hsCritter?.chimericModifications) ? hsCritter.chimericModifications : [];
  if (hsChimMods.length > 6) {
    addIssue(issues, {
      code: "HS_CHIMERIC_MAX_6_MODIFICATIONS",
      path: "character.critter.chimericModifications",
      message: `En chimeric critter kan högst ha 6 chimeric modifications, fick ${hsChimMods.length} (Howling Shadows s. 210).`,
      details: { count: hsChimMods.length, max: 6 }
    });
  }
  if (hsCritter?.hasHardenedArmor === true && hsChimMods.some((m) => normName(typeof m === "string" ? m : m?.name) === "thicker_hide")) {
    addIssue(issues, {
      code: "HS_CHIMERIC_THICKER_HIDE_NO_HARDENED_ARMOR",
      path: "character.critter.chimericModifications",
      message: "Thicker Hide kan inte användas för att förstärka varelser med Hardened Armor (Howling Shadows s. 213).",
      details: { hasHardenedArmor: true }
    });
  }

  // 143. Ghost Hounds kan aldrig modifieras med chimeric eller warform-genetik och förlorar magisinne vid Essence-förlust (Howling Shadows s. 234)
  if (hsCritter?.isGhostHound === true && (hsCritter?.isChimeric === true || hsCritter?.isWarform === true || Number(hsCritter?.essenceLost ?? 0) > 0)) {
    addIssue(issues, {
      code: "HS_GHOST_HOUND_NO_GENEMOD_OR_ESSENCE_LOSS",
      path: "character.critter",
      message: "Ghost Hounds kan aldrig modifieras med chimeric- eller warform-genetik och all Essence-förlust förstör deras magisinne (Howling Shadows s. 234).",
      details: { isChimeric: Boolean(hsCritter?.isChimeric), isWarform: Boolean(hsCritter?.isWarform), essenceLost: Number(hsCritter?.essenceLost ?? 0) }
    });
  }

  // 144. Precarious Physiology: chimeric critters avvisar all bioware (Howling Shadows s. 235)
  const hsWeaknesses = Array.isArray(hsCritter?.weaknesses) ? hsCritter.weaknesses.map((w) => normName(typeof w === "string" ? w : w?.name)) : [];
  if (hsWeaknesses.includes("precarious_physiology")) {
    const augs = Array.isArray(character?.augmentations) ? character.augmentations : [];
    const bioAug = augs.find((a) => normName(a?.category ?? a?.type).includes("bio"));
    if (bioAug) {
      addIssue(issues, {
        code: "HS_PRECARIOUS_PHYSIOLOGY_NO_BIOWARE",
        path: `character.augmentations.${bioAug.id ?? "bioware"}`,
        message: `Varelser med Precarious Physiology stöter bort all bioware, hittade "${bioAug.name ?? bioAug.id}" (Howling Shadows s. 235).`,
        details: { augmentation: bioAug.name ?? bioAug.id ?? null }
      });
    }
  }

  // --- SR5 Core Errata (02/09/2014) 4D-kontroller (#145–#149) ---
  const err14Skills = Array.isArray(character?.skills) ? character.skills : [];
  const err14Awakened = normName(character?.awakenedType ?? character?.magicType ?? character?.creation?.magicType);
  const err14MagicSkills = new Set([
    "alchemy", "artificing", "assensing", "astral_combat", "banishing",
    "binding", "counterspelling", "disenchanting", "ritual_spellcasting", "spellcasting", "summoning"
  ]);

  // 145. Herding och Lockpicking är borttagna och existerar inte som färdigheter i SR5 (Errata 02/09/2014 s. 1 -> SR5 s. 90)
  for (const sk of err14Skills) {
    const sKey = normName(typeof sk === "string" ? sk : (sk?.name ?? sk?.id));
    if (sKey === "herding" || sKey === "lockpicking") {
      addIssue(issues, {
        code: "ERR14_INVALID_REMOVED_AGILITY_SKILLS",
        path: `character.skills.${sKey}`,
        message: `Färdigheten "${sk?.name ?? sk}" har tagits bort via officiell errata och är inte en färdighet i SR5 (SR5 Errata 02/09/2014 s. 1 -> s. 90).`,
        details: { skill: sKey }
      });
    }
    // 146. Magispecifika färdigheter kräver Adept, Aspected Magician, Magician eller Mystic Adept (Official Errata s. 142)
    if (err14MagicSkills.has(sKey) && err14Awakened && !["adept", "aspected_magician", "magician", "mystic_adept"].includes(err14Awakened)) {
      addIssue(issues, {
        code: "ERR14_MAGICAL_SKILLS_AWAKENED_TYPE",
        path: `character.skills.${sKey}`,
        message: `Magispecifika färdigheter (${sKey}) kräver Adept, Aspected Magician, Magician eller Mystic Adept, fick awakenedType="${character?.awakenedType ?? character?.magicType}" (Official SR5 Errata s. 142).`,
        details: { skill: sKey, awakenedType: err14Awakened }
      });
    }
  }

  // 147. Gratis Power Point vid Magic-höjning gäller enbart Adepts, inte Mystic Adepts (Errata 02/09/2014 s. 3 -> SR5 s. 279)
  if (err14Awakened === "mystic_adept" && character?.magicProgression?.claimedFreePpOnMagicIncrease === true) {
    addIssue(issues, {
      code: "ERR14_MYSTIC_ADEPT_NO_FREE_PP_ON_MAGIC_INC",
      path: "character.magicProgression.claimedFreePpOnMagicIncrease",
      message: "Mystic Adepts får inte en gratis Power Point när de höjer sitt Magic-attribut (gäller endast Adepts; SR5 Errata 02/09/2014 s. 3 -> s. 279).",
      details: { awakenedType: err14Awakened }
    });
  }

  // 148. Mystic Adept Power Points vid chargen kostar 5 Karma per Power Point, ej 2 Karma (Errata 02/09/2014 s. 1 -> SR5 s. 71)
  if (err14Awakened === "mystic_adept" && character?.chargenMysticAdeptPp) {
    const pp = Number(character.chargenMysticAdeptPp.purchasedPp ?? 0);
    const paid = Number(character.chargenMysticAdeptPp.karmaPaid ?? 0);
    if (pp > 0 && paid < pp * 5) {
      addIssue(issues, {
        code: "ERR14_MYSTIC_ADEPT_PP_KARMA_5",
        path: "character.chargenMysticAdeptPp",
        message: `Mystic Adepts måste betala 5 Karma per full Power Point (krävs ${pp * 5} Karma för ${pp} PP, fick ${paid}; SR5 Errata 02/09/2014 s. 1 -> s. 71).`,
        details: { purchasedPp: pp, karmaPaid: paid, requiredKarma: pp * 5 }
      });
    }
  }

  // 149. Monocle har Capacity 1–4 (Errata 02/09/2014 s. 4 -> SR5 s. 444)
  for (const g of caGear) {
    const gKey = normName(g?.name ?? g?.id);
    if (gKey.includes("monocle") && g?.capacity !== undefined) {
      const cap = Number(g.capacity);
      if (cap < 1 || cap > 4) {
        addIssue(issues, {
          code: "ERR14_MONOCLE_CAPACITY_1_TO_4",
          path: `character.gear.${g.id ?? "monocle"}`,
          message: `Monocle har Capacity 1–4 enligt officiell errata, fick capacity=${cap} (SR5 Errata 02/09/2014 s. 4 -> s. 444).`,
          details: { capacity: cap, min: 1, max: 4 }
        });
      }
    }
  }

  // --- Run & Gun Errata (09/23/2014) + Street Grimoire Errata (09/24/2014) 4D-kontroller (#150–#154) ---
  for (const wep of slWeapons) {
    const wCat = normName(wep?.weaponClass ?? wep?.category ?? wep?.type);
    const accs = Array.isArray(wep?.accessories) ? wep.accessories : [];
    const hasForegrip = accs.some((a) => normName(a?.name ?? a?.id).includes("foregrip"));
    // 150. Foregrip får ej monteras på Pistols eller Hold-outs (RG Errata 09/23/2014 s. 1 -> s. 52)
    const isPistolOrHoldout =
      (wCat.includes("pistol") && !wCat.includes("machine_pistol")) ||
      wCat.includes("hold_out") ||
      wCat.includes("holdout");
    if (hasForegrip && isPistolOrHoldout) {
      addIssue(issues, {
        code: "RG_ERR14_FOREGRIP_NO_PISTOLS_HOLDOUTS",
        path: `character.weapons.${wep.id ?? "weapon"}`,
        message: `Foregrip får inte monteras på Pistols eller Hold-outs, fick category="${wep?.weaponClass ?? wep?.category}" (Run & Gun Errata 09/23/2014 s. 1 -> s. 52).`,
        details: { category: wep?.weaponClass ?? wep?.category ?? null }
      });
    }
    // 151. RC-givande tillbehör får ej användas samtidigt som Sling (RG Errata 09/23/2014 s. 1 -> s. 53)
    const isSlingAcc = (a) => hasKeyToken(normName(a?.name ?? a?.id), "sling");
    const slingInUse = accs.some((a) => isSlingAcc(a) && a?.inUse !== false);
    const hasRcItem = accs.some((a) => !isSlingAcc(a) && Number(a?.rc ?? 0) > 0);
    if (slingInUse && hasRcItem) {
      addIssue(issues, {
        code: "RG_ERR14_SLING_NO_RC_ITEMS",
        path: `character.weapons.${wep.id ?? "weapon"}`,
        message: "Rekylkompenserande tillbehör får inte användas samtidigt som en Sling är i bruk (Run & Gun Errata 09/23/2014 s. 1 -> s. 53).",
        details: { slingInUse: true, hasRcItem: true }
      });
    }
  }

  // 152. Responsive Interface Gear kräver 4 Capacity i rustning och 2 i hjälm (RG Errata 09/23/2014 s. 2 -> s. 86)
  for (const arm of slArmors) {
    const mods = Array.isArray(arm?.mods) ? arm.mods : [];
    const isHelmet = normName(arm?.name ?? arm?.category).includes("helmet");
    for (const m of mods) {
      if (normName(m?.name ?? m?.id).includes("responsive_interface_gear") && m?.capacityAllocated !== undefined) {
        const reqCap = isHelmet ? 2 : 4;
        if (Number(m.capacityAllocated) < reqCap) {
          addIssue(issues, {
            code: "RG_ERR14_RIG_CAPACITY_4_2",
            path: `character.armor.${arm.id ?? "armor"}`,
            message: `Responsive Interface Gear kräver ${reqCap} Capacity-platser (${isHelmet ? "hjälm" : "rustning"}), fick ${m.capacityAllocated} (Run & Gun Errata 09/23/2014 s. 2 -> s. 86).`,
            details: { requiredCapacity: reqCap, capacityAllocated: Number(m.capacityAllocated) }
          });
        }
      }
    }
  }

  // 153–154. Street Grimoire Errata 09/24/2014: Authoritative Tone max 3 & Living Focus Force <= Magic
  for (const pw of btbPowers) {
    const pKey = normName(typeof pw === "string" ? pw : (pw?.name ?? pw?.id));
    if (pKey.includes("authoritative_tone") && Number(pw?.rating ?? 1) > 3) {
      addIssue(issues, {
        code: "SG_ERR14_AUTHORITATIVE_TONE_MAX_3",
        path: `character.adeptPowers.${pw.id ?? "authoritative_tone"}`,
        message: `Authoritative Tone har max Rating 3, fick rating=${pw.rating} (Street Grimoire Errata 09/24/2014 s. 4 -> s. 170).`,
        details: { rating: Number(pw.rating), maxRating: 3 }
      });
    }
    if (pKey.includes("living_focus") && pw?.sustainedSpellForce !== undefined) {
      const magEff =
        character?.attributes?.magic?.effective ??
        character?.attributes?.magic?.natural ??
        character?.attributes?.magic?.purchased;
      if (typeof magEff === "number" && Number(pw.sustainedSpellForce) > magEff) {
        addIssue(issues, {
          code: "SG_ERR14_LIVING_FOCUS_FORCE_CAP",
          path: `character.adeptPowers.${pw.id ?? "living_focus"}`,
          message: `Living Focus kan inte upprätthålla en besvärjelse med högre Force (${pw.sustainedSpellForce}) än adeptens Magic (${magEff}) (Street Grimoire Errata 09/24/2014 s. 4 -> s. 185).`,
          details: { sustainedSpellForce: Number(pw.sustainedSpellForce), magicEffective: magEff }
        });
      }
    }
  }

  // --- Official SR5 Core Errata Thread 4D-kontroller (#155–#156) ---
  // 155. Used är en unik grade och kan inte kombineras med alphaware/betaware/deltaware (Official Errata s. 451)
  const errOffAugs = Array.isArray(character?.augmentations) ? character.augmentations : [];
  for (const aug of errOffAugs) {
    const g = normName(aug?.grade);
    const hasUsed = hasKeyToken(g, "used");
    const hasOtherGrade =
      hasKeyToken(g, "alpha") || g.includes("alphaware") ||
      hasKeyToken(g, "beta") || g.includes("betaware") ||
      hasKeyToken(g, "delta") || g.includes("deltaware");
    if (hasUsed && hasOtherGrade) {
      addIssue(issues, {
        code: "ERR_OFF_NO_USED_COMBINED_GRADE",
        path: `character.augmentations.${aug.id ?? "aug"}`,
        message: `Used är en unik implantatgrade och kan inte kombineras med andra grader (t.ex. "used alphaware"), fick grade="${aug?.grade}" (Official SR5 Errata s. 451).`,
        details: { grade: aug?.grade ?? null }
      });
    }
  }

  // 156. Kan inte initiera eller submerga vid standard chargen (tillåtet i Prime Runner) (Official Errata s. 64, 98)
  if (lifecycleMode4D === "chargen" && gameplayLevel4D !== "prime") {
    const initGrade = Number(character?.magic?.initiateGrade ?? 0);
    const subGrade = Number(character?.matrix?.submersionGrade ?? 0);
    if (initGrade > 0 || subGrade > 0) {
      addIssue(issues, {
        code: "ERR_OFF_NO_INITIATE_SUBMERGE_STANDARD_CHARGEN",
        path: "character.creation",
        message: `Karaktärer får inte spendera Karma för att initiera (${initGrade}) eller submerga (${subGrade}) vid standard-chargen (tillåtet i Prime Runner; Official SR5 Errata s. 64, 98).`,
        details: { initiateGrade: initGrade, submersionGrade: subGrade, gameplayLevel: gameplayLevel4D }
      });
    }
  }

  return issues;
}

export function validateCharacterBudgets(characterState, computedSheet = null, options = {}) {
  const character = characterState?.character ?? characterState;
  const mode = options.lifecycleMode ?? character?.lifecycleMode ?? "career";

  const issues = [
    ...validateMetatypeAndAttributes(character, { ...options, lifecycleMode: mode }),
    ...validateCapacities(character),
    ...validateWeaponMounts(character),
    ...validateModPointsAndPrograms(character),
    ...validateCompatibility4D(character, { ...options, lifecycleMode: mode, computedSheet }),
    ...validateLifecycle(character, computedSheet, { ...options, lifecycleMode: mode }),
    ...validateChargenCaps(character, { ...options, lifecycleMode: mode })
  ];

  return {
    valid: issues.every((i) => i.severity !== "error"),
    mode,
    issues
  };
}