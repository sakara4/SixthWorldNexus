/**
 * Sixth World Nexus – Mottagarspecifik DTO-projektion (GM-sekretess, SECURITY_PROJECTION v4.0)
 *
 * Invarianter:
 *  1. Strikt allowlist-syntes från tomt objekt ({}) — aldrig CSS-döljning eller blocklist.
 *  2. Noll läckage: nekade fält förekommer aldrig som nyckel, null eller tom sträng.
 *  3. Djup immutabilitet: källobjektet muteras aldrig.
 *  4. Fail-closed: saknad access/knowledge behandlas ovillkorligen som gm_only + undiscovered.
 */

export const ACCESS_LEVELS = Object.freeze(["gm_only", "player_visible", "public"]);
export const KNOWLEDGE_STATES = Object.freeze([
  "undiscovered",
  "known_by_individual",
  "known_by_party"
]);

const VALID_RECIPIENT_ROLES = new Set(["gm", "party", "player"]);

const GM_ALLOWED_PURPOSES = new Set([
  "gm_workspace",
  "gm_prep_pack",
  "campaign_backup"
]);

const PLAYER_MISSION_ALLOWLIST = Object.freeze([
  "id",
  "title",
  "johnsonName",
  "paymentNuyen",
  "summary",
  "objectives",
  "locations",
  "clues",
  "contacts"
]);

const GM_MISSION_ALLOWLIST = Object.freeze([
  ...PLAYER_MISSION_ALLOWLIST,
  "gmNotes",
  "trueMotives",
  "betrayalTrigger",
  "hiddenThreats",
  "securityResponse"
]);

const PLAYER_NODE_ALLOWLIST = Object.freeze([
  "id",
  "label",
  "kind",
  "x",
  "y",
  "status",
  "description"
]);

const GM_NODE_ALLOWLIST = Object.freeze([
  ...PLAYER_NODE_ALLOWLIST,
  "gmSecret",
  "trapTrigger",
  "alertRating"
]);

/**
 * Avgör fail-closed om en post med given metadata får projiceras till mottagaren.
 */
export function canProject(meta, request) {
  if (!request || typeof request !== "object" || !request.recipient) {
    return false;
  }
  const role = request.recipient.role;
  const purpose = request.purpose ?? "";

  if (role === "gm" && GM_ALLOWED_PURPOSES.has(purpose)) {
    return true;
  }

  // Fail-closed: saknad klassificering => gm_only + undiscovered
  const access = meta?.access ?? "gm_only";
  const knowledge = meta?.knowledge ?? "undiscovered";

  if (access !== "player_visible" && access !== "public") {
    return false;
  }

  if (knowledge === "known_by_party") {
    return VALID_RECIPIENT_ROLES.has(role);
  }

  if (
    knowledge === "known_by_individual" &&
    role === "player" &&
    typeof request.recipient.playerId === "string" &&
    Array.isArray(meta?.knownBy) &&
    meta.knownBy.includes(request.recipient.playerId)
  ) {
    return true;
  }

  if (access === "public" && purpose === "public_lore") {
    return true;
  }

  return false;
}

function projectFieldValue(val, request) {
  if (val && typeof val === "object" && !Array.isArray(val) && "visibility" in val && "value" in val) {
    if (!canProject(val.visibility, request)) {
      return { allowed: false, value: undefined };
    }
    return {
      allowed: true,
      value: typeof val.value === "object" && val.value !== null ? structuredClone(val.value) : val.value
    };
  }
  return {
    allowed: true,
    value: typeof val === "object" && val !== null ? structuredClone(val) : val
  };
}

function projectRecordList(items, allowlist, request) {
  if (!Array.isArray(items)) return [];
  const projected = [];
  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    if (!canProject(item.visibility ?? item, request)) continue;
    const out = {};
    for (const key of allowlist) {
      if (Object.prototype.hasOwnProperty.call(item, key) && item[key] !== undefined) {
        // Kontrollera fältspecifik visibility-wrapper även inuti listposter
        const res = projectFieldValue(item[key], request);
        if (res.allowed) {
          out[key] = res.value;
        }
      }
    }
    projected.push(out);
  }
  return projected;
}

/**
 * Projicerar en GM-uppdragsbriefing till en ny, mottagarspecifik DTO via strikt allowlist.
 */
export function projectMissionBriefing(mission, request) {
  if (!mission || typeof mission !== "object") {
    return null;
  }
  const isGmFull =
    request?.recipient?.role === "gm" && GM_ALLOWED_PURPOSES.has(request?.purpose ?? "");

  if (!isGmFull && !canProject(mission.visibility ?? mission, request)) {
    return null;
  }

  const allowlist = isGmFull ? GM_MISSION_ALLOWLIST : PLAYER_MISSION_ALLOWLIST;
  const dto = {};

  for (const key of allowlist) {
    if (!Object.prototype.hasOwnProperty.call(mission, key) || mission[key] === undefined) {
      continue;
    }

    if (key === "clues" || key === "objectives" || key === "locations" || key === "contacts") {
      const listVal = projectFieldValue(mission[key], request);
      if (!listVal.allowed) {
        continue;
      }
      const itemAllowlist = isGmFull
        ? ["id", "title", "text", "description", "gmSecret", "status", "visibility"]
        : ["id", "title", "text", "description", "status"];
      dto[key] = projectRecordList(listVal.value, itemAllowlist, request);
      continue;
    }

    const fieldRes = projectFieldValue(mission[key], request);
    if (fieldRes.allowed) {
      dto[key] = fieldRes.value;
    }
  }

  return dto;
}

/**
 * Projicerar kart-/Host-noder för spelarvy eller SVG-export (noll läckage av dolda noder/fällor).
 */
export function projectMapNodes(nodes, request) {
  const isGmFull =
    request?.recipient?.role === "gm" && GM_ALLOWED_PURPOSES.has(request?.purpose ?? "");
  const allowlist = isGmFull ? GM_NODE_ALLOWLIST : PLAYER_NODE_ALLOWLIST;
  return projectRecordList(nodes, allowlist, request);
}
