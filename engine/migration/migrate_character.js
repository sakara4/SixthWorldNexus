/**
 * Sixth World Nexus – Character Schema Migration Pipeline (Etapp 1 / Fas 1.3)
 * Ren, idempotent migrering till kanoniskt v1-schema (schemaVersion: 1) utan sidoeffekter.
 * Stöder både äldre Pilot-objekt (v0) och importerade karaktärer från original-appen / .chum5.
 */

import { toScaledInt } from "../core/fixed_point.js";

export const CURRENT_SCHEMA_VERSION = 1;

const VALID_ACTIVE_MODES = new Set([
  "physical",
  "ar",
  "vr_cold",
  "vr_hot",
  "astral",
  "jumped_in"
]);

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function normalizeGrade(rawGrade) {
  if (rawGrade === undefined || rawGrade === null || String(rawGrade).trim() === "") {
    return null;
  }
  const g = String(rawGrade).trim().toLowerCase();
  const hasUsed = /\bused\b/.test(g);
  const hasAlpha = /\balpha(?:ware)?\b/.test(g);
  const hasBeta = /\bbeta(?:ware)?\b/.test(g);
  const hasDelta = /\bdelta(?:ware)?\b/.test(g);
  if (hasUsed && hasAlpha) return "used_alpha";
  if (hasUsed && hasBeta) return "used_beta";
  if (hasUsed && hasDelta) return "used_delta";
  if (hasAlpha || g.startsWith("alpha")) return "alpha";
  if (hasBeta || g.startsWith("beta")) return "beta";
  if (hasDelta || g.startsWith("delta")) return "delta";
  if (hasUsed || g.startsWith("used")) return "used";
  if (g.startsWith("grey") || g.startsWith("gray")) return "grey";
  if (/\bstandard\b/.test(g)) return "standard";
  return g;
}

function normalizeAugType(rawType, name = "") {
  const t = String(rawType ?? "").trim().toLowerCase();
  const n = String(name ?? "").toLowerCase();
  // Använd ordgräns för narco så att "Narcoject Injector" (cyberware) inte gissas till genetech
  if (t === "genetech" || t === "geneware" || /\b(adapsin|narco|revitalization)\b/.test(n)) {
    return "genetech";
  }
  if (t.includes("bio")) return "bioware";
  if (t.includes("nano")) return "nanoware";
  if (t.includes("cyber")) return "cyberware";
  if (t === "") return null;
  return t;
}

function resolveBaseEssenceScaled(aug) {
  if (typeof aug.baseEssenceCost === "number" && Number.isFinite(aug.baseEssenceCost)) {
    return Number.isSafeInteger(aug.baseEssenceCost)
      ? aug.baseEssenceCost
      : toScaledInt(aug.baseEssenceCost, 10000);
  }
  if (typeof aug.ess === "number" && Number.isFinite(aug.ess)) {
    return toScaledInt(aug.ess, 10000);
  }
  if (typeof aug.essence === "number" && Number.isFinite(aug.essence)) {
    return toScaledInt(aug.essence, 10000);
  }
  return null;
}

function normalizeVitality(rawVitality, legacyDamage) {
  const v = isPlainObject(rawVitality) ? rawVitality : {};
  const dmg = isPlainObject(legacyDamage) ? legacyDamage : {};
  return {
    physical: v.physical ?? dmg.physical ?? 0,
    maxPhysical: v.maxPhysical ?? 10,
    physicalOverflow: v.physicalOverflow ?? 0,
    maxOverflow: v.maxOverflow ?? 3,
    stun: v.stun ?? dmg.stun ?? 0,
    maxStun: v.maxStun ?? 10,
    stunOverflowRemainder: v.stunOverflowRemainder ?? 0,
    matrix: v.matrix ?? dmg.matrix ?? 0,
    maxMatrix: v.maxMatrix ?? 0
  };
}

function migrateLegacyOrV0ToV1(input) {
  const isWrapped = isPlainObject(input.character);
  const srcChar = isWrapped ? input.character : input;
  const cloneChar = structuredClone(srcChar);

  const augmentations = (Array.isArray(cloneChar.augmentations) ? cloneChar.augmentations : []).map(
    (aug, idx) => {
      const a = isPlainObject(aug) ? aug : {};
      const type = normalizeAugType(a.type, a.name);
      return {
        ...a,
        id: a.id ?? `aug_${idx + 1}`,
        name: a.name ?? `Augmentation ${idx + 1}`,
        type,
        grade: normalizeGrade(a.grade),
        baseEssenceCost: resolveBaseEssenceScaled(a),
        installOrder: a.installOrder !== undefined ? a.installOrder : null
      };
    }
  );

  // Kontrollera om Adapsin finns antingen i genetech eller i augmentations[]
  const adapsinAug = augmentations.find((a) => /adapsin/i.test(a.name ?? ""));
  const existingAdapsin = cloneChar.genetech?.adapsin;
  const adapsinPresent = Boolean(existingAdapsin?.present ?? adapsinAug);
  const adapsinOrder = existingAdapsin?.installOrder ?? adapsinAug?.installOrder ?? null;

  const boundInstances = Array.isArray(cloneChar.boundInstances)
    ? cloneChar.boundInstances.map((b) => ({ ...b }))
    : [];

  // Konvertera eventuell Biocompatibility från äldre qualities[] till boundInstances[]
  const hasBiocompInstance = boundInstances.some(
    (b) => b?.ruleId === "RUL-ESS-CF-BIOCOMPATIBILITY"
  );
  if (!hasBiocompInstance && Array.isArray(cloneChar.qualities)) {
    const bioQ = cloneChar.qualities.find((q) => /biocompatibility/i.test(q?.name ?? ""));
    if (bioQ) {
      const extraText = String(bioQ.extra ?? bioQ.selectedTarget ?? "cyberware");
      const targetCategory = /bio/i.test(extraText) ? "bioware" : "cyberware";
      boundInstances.push({
        instanceId: bioQ.instanceId ?? "INST-BIOCOMP-MIGRATED-1",
        ruleId: "RUL-ESS-CF-BIOCOMPATIBILITY",
        params: { targetCategory },
        liveState: { enabled: true }
      });
    }
  }

  const essence = isPlainObject(cloneChar.essence) ? { ...cloneChar.essence } : {};
  essence.baseScaled = essence.baseScaled ?? 60000;

  const magic = isPlainObject(cloneChar.magic) ? { ...cloneChar.magic } : {};
  magic.initiateGrade = magic.initiateGrade ?? cloneChar.initiateGrade ?? 0;

  const vitality = normalizeVitality(cloneChar.vitality, cloneChar.damage);
  const lifecycleMode =
    cloneChar.lifecycleMode === "chargen" || cloneChar.lifecycleMode === "career"
      ? cloneChar.lifecycleMode
      : cloneChar.careerMode === false
        ? "chargen"
        : "career";

  const activeMode = VALID_ACTIVE_MODES.has(input.activeMode)
    ? input.activeMode
    : VALID_ACTIVE_MODES.has(cloneChar.activeMode)
      ? cloneChar.activeMode
      : "physical";

  cloneChar.id = cloneChar.id ?? input.id ?? "char_migrated";
  cloneChar.name = cloneChar.name ?? "Unnamed Runner";
  cloneChar.lifecycleMode = lifecycleMode;
  cloneChar.essence = essence;
  cloneChar.magic = magic;
  cloneChar.genetech = {
    ...(isPlainObject(cloneChar.genetech) ? cloneChar.genetech : {}),
    adapsin: {
      present: adapsinPresent,
      installOrder: adapsinOrder
    }
  };
  cloneChar.vitality = vitality;
  cloneChar.boundInstances = boundInstances;
  cloneChar.augmentations = augmentations;

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    profileId: input.profileId ?? "PROF-PILOT-MULTIPLICATIVE",
    activeMode,
    links: isPlainObject(input.links)
      ? { activeVehicleId: input.links.activeVehicleId ?? null, masterDeviceId: input.links.masterDeviceId ?? null }
      : { activeVehicleId: null, masterDeviceId: null },
    character: cloneChar
  };
}

/**
 * Migrerar valfritt karaktärsobjekt eller .chum5-importerat state deterministiskt
 * och idempotent till CURRENT_SCHEMA_VERSION (1). Muterar aldrig indata.
 */
export function migrateCharacter(rawData) {
  if (!isPlainObject(rawData)) {
    throw new TypeError("migrateCharacter kräver ett giltigt objekt.");
  }

  if (
    rawData.schemaVersion !== undefined &&
    rawData.schemaVersion !== null &&
    !Number.isSafeInteger(rawData.schemaVersion)
  ) {
    throw new RangeError(`Ogiltig schemaVersion: "${String(rawData.schemaVersion)}" (måste vara ett heltal).`);
  }
  const version = Number.isSafeInteger(rawData.schemaVersion) ? rawData.schemaVersion : 0;
  if (version > CURRENT_SCHEMA_VERSION) {
    throw new RangeError(
      `Okänd framtida schemaVersion ${version} (högsta stödda: ${CURRENT_SCHEMA_VERSION}).`
    );
  }

  let current = structuredClone(rawData);
  if (version <= 1) {
    current = migrateLegacyOrV0ToV1(current);
  }

  return current;
}

export function migrateCharacters(list) {
  if (!Array.isArray(list)) {
    throw new TypeError("migrateCharacters kräver en array.");
  }
  return list.map((item) => migrateCharacter(item));
}