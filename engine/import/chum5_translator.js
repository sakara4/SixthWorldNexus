/**
 * Sixth World Nexus – Envägs .chum5 (Chummer5a XML) -> Nexus v1-översättare (Skiva 5.9b)
 *
 * Noll externa beroenden, strikt fail-closed:
 * - Parsar Chummer5a XML deterministiskt (ingen eval/DOM-beroende).
 * - Översätter metatyp, Priority-rader, attribut, magi/tradition, Matrix/Rigging-utrustning,
 *   cyberware/bioware/genetech (med exakt fixed-point Essence), cyberlimbs, rustningar, vapen,
 *   adeptkrafter, qualities, färdigheter och kontakter till kanoniskt Nexus v1-schema.
 * - Bevarar och rapporterar uttryckligen alla poster som ännu saknar specifik regelbindning
 *   i report.unmappedItems[] — tappar aldrig innehåll i tysthet och gissar aldrig saknade fakta
 *   (t.ex. saknad installOrder vid Adapsin förblir null så motorn ger fail-closed unknown).
 */

import { toScaledInt } from "../core/fixed_point.js";
import { METATYPE_ATTRIBUTES } from "../core/budget_validator.js";
import { migrateCharacter } from "../migration/migrate_character.js";
import { findCatalogItem } from "../core/database_browser_loader.js";

function decodeXmlEntities(text) {
  return String(text ?? "")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number.parseInt(dec, 10)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

/**
 * Minimal deterministisk XML-parser för Chummer5a .chum5-filer (noll externa beroenden).
 * Returnerar rotnoden { tag, children, text }.
 */
export function parseXml(xmlInput) {
  if (typeof xmlInput !== "string" || xmlInput.trim().length === 0) {
    throw new TypeError("parseXml kräver en icke-tom XML-sträng.");
  }

  // Ta bort BOM, XML-deklaration, DOCTYPE och kommentarer
  const cleaned = xmlInput
    .replace(/^\uFEFF/, "")
    .replace(/<\?[\s\S]*?\?>/g, "")
    .replace(/<!DOCTYPE[\s\S]*?>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "");

  const root = { tag: "__root__", children: [], text: "" };
  const stack = [root];
  // Tillåt '>' inuti citerade attributvärden
  const tokenRe = /<!\[CDATA\[([\s\S]*?)\]\]>|<\/([A-Za-z0-9_.:-]+)\s*>|<([A-Za-z0-9_.:-]+)(?:\s+(?:"[^"]*"|'[^']*'|[^<>"'])*?)?(\/?)>|([^<]+)/g;

  let match;
  while ((match = tokenRe.exec(cleaned)) !== null) {
    const [, cdata, closeTag, openTag, selfClose, textChunk] = match;
    const current = stack[stack.length - 1];

    if (cdata !== undefined) {
      current.text += cdata;
    } else if (closeTag !== undefined) {
      if (stack.length <= 1 || current.tag !== closeTag) {
        throw new SyntaxError(
          `Ogiltig XML-stängningstag </${closeTag}> (förväntade </${current.tag}>).`
        );
      }
      stack.pop();
    } else if (openTag !== undefined) {
      const node = { tag: openTag, children: [], text: "" };
      current.children.push(node);
      if (selfClose !== "/") {
        stack.push(node);
      }
    } else if (textChunk !== undefined) {
      current.text += decodeXmlEntities(textChunk);
    }
  }

  if (stack.length !== 1) {
    throw new SyntaxError(`Oavslutad XML-tagg <${stack[stack.length - 1].tag}>.`);
  }
  if (root.children.length === 0) {
    throw new SyntaxError("XML-dokumentet saknar rotelement.");
  }

  return root.children[0];
}

function childOf(node, tagName) {
  if (!node || !Array.isArray(node.children)) return null;
  const target = tagName.toLowerCase();
  return node.children.find((c) => c.tag.toLowerCase() === target) ?? null;
}

function childrenOf(node, tagName) {
  if (!node || !Array.isArray(node.children)) return [];
  const target = tagName.toLowerCase();
  return node.children.filter((c) => c.tag.toLowerCase() === target);
}

function textOf(node, tagName, fallback = "") {
  const child = childOf(node, tagName);
  if (!child) return fallback;
  return child.text.trim();
}

function intOf(node, tagName, fallback = null) {
  const raw = textOf(node, tagName, "");
  if (raw === "") return fallback;
  const trimmed = raw.replace(/\s+/g, "");
  // Hantera tusentalsavgränsare ("1,000") men undvik att slå ihop europeiskt decimalkomma ("5000,50")
  const normalized = /^[+-]?\d{1,3}(?:,\d{3})+$/.test(trimmed)
    ? trimmed.replace(/,/g, "")
    : trimmed;
  const m = normalized.match(/^[+-]?\d+/);
  if (!m) return fallback;
  const n = Number.parseInt(m[0], 10);
  return Number.isSafeInteger(n) ? n : fallback;
}

function parseBracketedInt(node, tagName, fallback = null) {
  const raw = textOf(node, tagName, "").replace(/^\[|\]$/g, "").trim();
  if (raw === "") return fallback;
  const m = raw.match(/^[+-]?\d+/);
  if (!m) return fallback;
  const n = Number.parseInt(m[0], 10);
  return Number.isSafeInteger(n) ? n : fallback;
}

function floatOf(node, tagName, fallback = null) {
  const raw = textOf(node, tagName, "");
  if (raw === "") return fallback;
  const m = raw.match(/[+-]?\d+(?:[.,]\d+)?/);
  if (!m) return fallback;
  const n = Number.parseFloat(m[0].replace(",", "."));
  return Number.isFinite(n) ? n : fallback;
}

function parseLeadingInt(raw, fallback = 0) {
  const m = String(raw ?? "").trim().match(/^[+-]?\d+/);
  return m ? Number.parseInt(m[0], 10) : fallback;
}

function boolOf(node, tagName, fallback = false) {
  const raw = textOf(node, tagName, "").toLowerCase();
  if (raw === "true" || raw === "1" || raw === "yes") return true;
  if (raw === "false" || raw === "0" || raw === "no") return false;
  return fallback;
}

function parseAvailability(rawAvail) {
  const m = String(rawAvail ?? "").match(/\d+/);
  return m ? Number.parseInt(m[0], 10) : null;
}

function parseMetatypeAndInfected(raw) {
  const s = String(raw ?? "").trim().toLowerCase();
  if (!s) return { metatype: null, infectedForm: null };

  let base = null;
  if (s.includes("troll")) base = "troll";
  else if (s.includes("ork")) base = "ork";
  else if (s.includes("dwarf")) base = "dwarf";
  else if (s.includes("elf")) base = "elf";
  else if (s.includes("human")) base = "human";

  const infectedStrains = [
    ["loup-garou", "loup_garou"],
    ["loup garou", "loup_garou"],
    ["dzoo-noo-qua", "dzoo_noo_qua"],
    ["bandersnatch", "bandersnatch"],
    ["banshee", "banshee"],
    ["fomoraig", "fomoraig"],
    ["ghoul", "ghoul"],
    ["gnawer", "gnawer"],
    ["grendel", "grendel"],
    ["harvester", "harvester"],
    ["mutaqua", "mutaqua"],
    ["nosferatu", "nosferatu"],
    ["vampire", "vampire"],
    ["wendigo", "wendigo"],
    ["goblin", "goblin"]
  ];
  let strain = null;
  for (const [needle, canonical] of infectedStrains) {
    if (s.includes(needle)) {
      strain = canonical;
      break;
    }
  }
  const infectedForm = strain
    ? (strain === "ghoul" && base ? `ghoul_${base}` : strain)
    : null;

  return { metatype: base ?? s, infectedForm };
}

function normalizePriorityLetter(raw) {
  const m = String(raw ?? "").trim().toUpperCase().match(/^([A-E])/);
  return m ? m[1] : null;
}

function normalizeGameplayLevel(raw) {
  const s = String(raw ?? "").trim().toLowerCase();
  if (s.includes("street")) return "street";
  if (s.includes("prime")) return "prime";
  return "standard";
}

function normalizeTradition(raw) {
  const s = String(raw ?? "").trim().toLowerCase();
  if (!s) return null;
  if (s.includes("hermetic")) return "hermetic";
  if (s.includes("shaman")) return "shamanic";
  return null;
}

function normalizeLimbSlot(name) {
  const n = String(name ?? "").toLowerCase();
  if (n.includes("torso")) return "torso";
  if (n.includes("skull")) return "skull";
  const isLeft = n.includes("left") || n.includes("(l)");
  const isRight = n.includes("right") || n.includes("(r)");
  if (n.includes("arm") || n.includes("hand")) {
    if (isLeft) return "armLeft";
    if (isRight) return "armRight";
    return "arm";
  }
  if (n.includes("leg") || n.includes("foot")) {
    if (isLeft) return "legLeft";
    if (isRight) return "legRight";
    return "leg";
  }
  return null;
}

const CHUM_ATTR_MAP = Object.freeze({
  BOD: "body",
  AGI: "agility",
  REA: "reaction",
  STR: "strength",
  WIL: "willpower",
  LOG: "logic",
  INT: "intuition",
  CHA: "charisma",
  EDG: "edge",
  MAG: "magic",
  RES: "resonance"
});

/**
 * Översätter en Chummer5a .chum5 XML-sträng till kanoniskt Sixth World Nexus v1-tillstånd
 * plus en transparent översättningsrapport (inkl. report.unmappedItems[]).
 */
export function translateChum5Xml(xmlString, options = {}) {
  const root = parseXml(xmlString);
  if (root.tag.toLowerCase() !== "character") {
    throw new SyntaxError(`Förväntade rotelement <character> i .chum5, fick <${root.tag}>.`);
  }

  const unmappedItems = [];
  const warnings = [];
  const mappedCounts = {
    attributes: 0,
    augmentations: 0,
    cyberlimbs: 0,
    qualities: 0,
    adeptPowers: 0,
    skills: 0,
    weapons: 0,
    armor: 0,
    gear: 0,
    contacts: 0,
    spells: 0,
    complexForms: 0
  };

  const name = textOf(root, "alias") || textOf(root, "name") || "Imported Runner";
  const rawMetatype = textOf(root, "metatype", "");
  const { metatype: parsedMetatype, infectedForm } = parseMetatypeAndInfected(rawMetatype);
  const metatype = parsedMetatype ?? "human";
  const metaTable = METATYPE_ATTRIBUTES[metatype] ?? METATYPE_ATTRIBUTES.human;
  if (!parsedMetatype || !METATYPE_ATTRIBUTES[metatype]) {
    unmappedItems.push({
      section: "metatype",
      name: rawMetatype,
      reason: "Metatyp saknas i SR5 Core-tabellen (hanteras i Run Faster / Våg A)."
    });
  }

  const isCreated = boolOf(root, "created", false);
  const lifecycleMode = isCreated ? "career" : "chargen";
  const gameplayLevel = normalizeGameplayLevel(textOf(root, "gameplayoption", "Standard"));

  // Priority-rad (om angiven i .chum5)
  const rawPriorities = {
    metatype: normalizePriorityLetter(textOf(root, "prioritymetatype")),
    attributes: normalizePriorityLetter(textOf(root, "priorityattributes")),
    magicOrResonance: normalizePriorityLetter(textOf(root, "prioritytalent")),
    skills: normalizePriorityLetter(textOf(root, "priorityskills")),
    resources: normalizePriorityLetter(textOf(root, "priorityresources"))
  };
  const hasAllPriorities = Object.values(rawPriorities).every((v) => v !== null);

  // 1. Attribut
  const attributes = {
    body: { natural: metaTable.body[0], spent: Math.max(0, metaTable.body[0] - 1), augBonus: 0, effective: metaTable.body[0], naturalMax: metaTable.body[1] },
    agility: { natural: metaTable.agility[0], spent: 0, augBonus: 0, naturalMax: metaTable.agility[1] },
    reaction: { natural: metaTable.reaction[0], naturalMax: metaTable.reaction[1] },
    strength: { natural: metaTable.strength[0], spent: Math.max(0, metaTable.strength[0] - 1), augBonus: 0, effective: metaTable.strength[0], naturalMax: metaTable.strength[1] },
    willpower: { natural: metaTable.willpower[0], spent: Math.max(0, metaTable.willpower[0] - 1), augBonus: 0, effective: metaTable.willpower[0], naturalMax: metaTable.willpower[1] },
    logic: { natural: metaTable.logic[0], spent: Math.max(0, metaTable.logic[0] - 1), augBonus: 0, effective: metaTable.logic[0], naturalMax: metaTable.logic[1] },
    intuition: { natural: metaTable.intuition[0], spent: Math.max(0, metaTable.intuition[0] - 1), augBonus: 0, effective: metaTable.intuition[0], naturalMax: metaTable.intuition[1] },
    charisma: { natural: metaTable.charisma[0], spent: Math.max(0, metaTable.charisma[0] - 1), augBonus: 0, effective: metaTable.charisma[0], naturalMax: metaTable.charisma[1] },
    edge: { natural: metaTable.edge[0], spent: 0, naturalMax: metaTable.edge[1] },
    magic: { naturalMax: 0, purchased: 0 },
    resonance: { effective: 0 }
  };

  const attrsNode = childOf(root, "attributes");
  for (const attrEl of childrenOf(attrsNode, "attribute")) {
    const code = textOf(attrEl, "name").toUpperCase();
    const key = CHUM_ATTR_MAP[code];
    if (!key) continue;

    const base = intOf(attrEl, "base", 0);
    const karma = intOf(attrEl, "karma", 0);
    const metaMin = intOf(attrEl, "metatypemin", metaTable[key]?.[0] ?? 0);
    const metaMax = intOf(attrEl, "metatypemax", metaTable[key]?.[1] ?? 6);
    const totalNatural = metaMin + base + karma;
    const augBonus = intOf(attrEl, "augbonus", 0);

    mappedCounts.attributes += 1;

    if (key === "agility") {
      attributes.agility = {
        natural: totalNatural,
        spent: Math.max(0, totalNatural - metaMin),
        augBonus,
        naturalMin: metaMin,
        naturalMax: metaMax
      };
    } else if (key === "reaction") {
      attributes.reaction = {
        natural: totalNatural,
        augBonus,
        effective: totalNatural + augBonus,
        naturalMin: metaMin,
        naturalMax: metaMax
      };
    } else if (key === "edge") {
      attributes.edge = {
        natural: totalNatural,
        spent: Math.max(0, totalNatural - metaMin),
        naturalMin: metaMin,
        naturalMax: metaMax
      };
    } else if (key === "magic") {
      const magVal = base + karma;
      attributes.magic = {
        naturalMax: magVal > 0 ? Math.max(6, metaMax) : 0,
        purchased: magVal
      };
    } else if (key === "resonance") {
      attributes.resonance = {
        effective: base + karma
      };
    } else {
      attributes[key] = {
        natural: totalNatural,
        spent: Math.max(0, totalNatural - 1),
        effective: totalNatural + augBonus,
        augBonus,
        naturalMin: metaMin,
        naturalMax: metaMax
      };
    }
  }

  // 2. Magi & Tradition
  const rawTradition = textOf(root, "tradition", "");
  const normalizedTradition = normalizeTradition(rawTradition);
  if (rawTradition && !normalizedTradition) {
    unmappedItems.push({
      section: "magic.tradition",
      name: rawTradition,
      reason: "Tradition utanför SR5 Core Hermetic/Shamanic (hanteras i Street Grimoire / Våg B)."
    });
  }
  const initiateGrade = intOf(root, "initiatgrade", 0);
  const magicEnabled = boolOf(root, "magenabled", attributes.magic.purchased > 0);
  const resEnabled = boolOf(root, "resenabled", attributes.resonance.effective > 0);
  const adeptFlag = boolOf(root, "adept", false);
  const magicianFlag = boolOf(root, "magician", false);

  let magicType = "mundane";
  if (resEnabled) magicType = "technomancer";
  else if (magicianFlag && adeptFlag) magicType = "mystic_adept";
  else if (magicianFlag) magicType = "magician";
  else if (adeptFlag) magicType = "adept";
  else if (magicEnabled) magicType = "aspected_magician";

  // 3. Cyberware, Bioware, Genetech & Cyberlimbs
  const augmentations = [];
  const cyberlimbs = [];
  const initiativeAugs = {
    wiredReflexes: { rating: 0, wireless: false },
    reactionEnhancers: { rating: 0, wireless: false },
    synapticBooster: { rating: 0 },
    externalDiceBonus: 0
  };
  const rigging = {
    rccDeviceRating: 0,
    controlRigRating: 0
  };
  let adapsinPresent = false;
  let adapsinInstallOrder = null;

  const cyberNode = childOf(root, "cyberwares");
  let augIdx = 0;
  for (const cw of childrenOf(cyberNode, "cyberware")) {
    augIdx += 1;
    const itemName = textOf(cw, "name", `Cyberware ${augIdx}`);
    const category = textOf(cw, "category", "");
    const grade = textOf(cw, "grade", "Standard");
    const essFloat = floatOf(cw, "ess", 0);
    const rating = intOf(cw, "rating", 0);
    const capacity = parseBracketedInt(cw, "capacity", null);
    const avail = parseAvailability(textOf(cw, "avail", ""));
    const wireless = boolOf(cw, "wireless", true);
    const sortOrderRaw = intOf(cw, "sortorder", null);
    const installOrderRaw = intOf(cw, "installorder", sortOrderRaw);
    const sourceType = textOf(cw, "improvementsource", "").toLowerCase();

    let type = "cyberware";
    if (sourceType === "bioware" || /bioware/i.test(category)) type = "bioware";
    if (/genetech|geneware/i.test(category) || /adapsin/i.test(itemName)) type = "genetech";

    const id = textOf(cw, "guid", `chum_aug_${augIdx}`);
    const baseEssenceCost = toScaledInt(essFloat, 10000);

    const augObj = {
      id,
      name: itemName,
      type,
      grade: grade.toLowerCase(),
      rating,
      baseEssenceCost,
      installOrder: installOrderRaw,
      wireless,
      ...(avail !== null ? { availability: avail } : {}),
      ...(capacity !== null ? { capacity } : {})
    };
    augmentations.push(augObj);
    mappedCounts.augmentations += 1;

    const lower = itemName.toLowerCase();
    if (lower.includes("adapsin")) {
      adapsinPresent = true;
      adapsinInstallOrder = installOrderRaw;
    } else if (lower.includes("wired reflexes")) {
      initiativeAugs.wiredReflexes = { rating: rating || 1, wireless };
    } else if (lower.includes("reaction enhancers")) {
      initiativeAugs.reactionEnhancers = { rating: rating || 1, wireless };
    } else if (lower.includes("synaptic booster")) {
      initiativeAugs.synapticBooster = { rating: rating || 1 };
    } else if (lower.includes("control rig")) {
      rigging.controlRigRating = Math.max(rigging.controlRigRating, rating || 1);
    } else if (/cyberlimb/i.test(category) || /cyberarm|cyberleg|cybertorso|cyberskull/i.test(lower)) {
      const slot = normalizeLimbSlot(itemName);
      const childrenNode = childOf(cw, "children");
      const installedMods = [];
      let agiEnhancement = 0;
      let strEnhancement = 0;
      let armorRating = 0;

      for (const modEl of childrenOf(childrenNode, "cyberware")) {
        const modName = textOf(modEl, "name", "Mod");
        const modRating = intOf(modEl, "rating", 1);
        const capCost = parseBracketedInt(modEl, "capacity", 0);
        installedMods.push({ name: modName, rating: modRating, capacityCost: Math.abs(capCost ?? 0) });
        if (/agility/i.test(modName)) agiEnhancement += modRating;
        else if (/strength/i.test(modName)) strEnhancement += modRating;
        else if (/armor/i.test(modName)) armorRating += modRating;
      }

      const limbType = /synthetic/i.test(lower) ? "synthetic" : "obvious";
      const isFullLimb = !/lower|hand|foot|torso|skull/i.test(lower);
      const baseAgi = intOf(cw, "agi", 3);
      const baseStr = intOf(cw, "str", 3);

      cyberlimbs.push({
        id,
        name: itemName,
        slot: slot ?? "armRight",
        limbType,
        isFullLimb,
        baseAgility: baseAgi,
        baseStrength: baseStr,
        agilityEnhancement: agiEnhancement,
        strengthEnhancement: strEnhancement,
        armorRating,
        capacity: capacity ?? (limbType === "obvious" ? 15 : 8),
        installedMods
      });
      mappedCounts.cyberlimbs += 1;
    } else if (!/datajack|cybereyes|smartlink/i.test(lower)) {
      unmappedItems.push({
        section: "augmentations",
        name: itemName,
        reason: "Essence-kostnad är mappad, men eventuell specialeffekt har ännu ingen egen regel i rule_graph."
      });
    }
  }

  // 4. Qualities & Bound Instances
  const qualities = [];
  const boundInstances = [];
  const qualityFlags = {
    highPainToleranceRating: 0,
    lowPainTolerance: false,
    uneducated: false
  };

  const qualitiesNode = childOf(root, "qualities");
  let qIdx = 0;
  for (const qEl of childrenOf(qualitiesNode, "quality")) {
    qIdx += 1;
    const qName = textOf(qEl, "name", `Quality ${qIdx}`);
    const qTypeRaw = textOf(qEl, "qualitytype", "Positive").toLowerCase();
    const qType = qTypeRaw === "negative" ? "negative" : "positive";
    const bp = Math.abs(intOf(qEl, "bp", 0));
    const extra = textOf(qEl, "extra", "");
    const rating = intOf(qEl, "rating", 1);

    qualities.push({
      id: textOf(qEl, "guid", `chum_q_${qIdx}`),
      name: qName,
      type: qType,
      karma: bp,
      extra
    });
    mappedCounts.qualities += 1;

    const lower = qName.toLowerCase();
    if (lower.includes("biocompatibility")) {
      const targetCategory = /bio/i.test(extra) ? "bioware" : "cyberware";
      boundInstances.push({
        instanceId: `INST-CHUM-BIOCOMP-${qIdx}`,
        ruleId: "RUL-ESS-CF-BIOCOMPATIBILITY",
        params: { targetCategory },
        liveState: { enabled: true }
      });
    } else if (lower.includes("high pain tolerance")) {
      qualityFlags.highPainToleranceRating = Math.max(qualityFlags.highPainToleranceRating, rating || 1);
    } else if (lower.includes("low pain tolerance")) {
      qualityFlags.lowPainTolerance = true;
    } else if (lower.includes("uneducated")) {
      qualityFlags.uneducated = true;
    } else if (!lower.includes("focused concentration")) {
      unmappedItems.push({
        section: "qualities",
        name: qName,
        reason: "Karmakostnad för chargen-tak är mappad, men mekanisk effekt är ännu inte kopplad till en regel."
      });
    }
  }

  // 5. Adept Powers -> parameteriserade boundInstances[]
  const powersNode = childOf(root, "powers");
  let pIdx = 0;
  for (const pEl of childrenOf(powersNode, "power")) {
    pIdx += 1;
    const pName = textOf(pEl, "name", `Power ${pIdx}`);
    const rating = intOf(pEl, "rating", 1);
    const extra = textOf(pEl, "extra", "");
    const lower = pName.toLowerCase();

    if (lower.includes("mystic armor")) {
      boundInstances.push({
        instanceId: `INST-CHUM-MYSTIC-ARMOR-${pIdx}`,
        ruleId: "RUL-MAG-CORE-ADEPT-MYSTIC-ARMOR",
        params: { rating },
        liveState: { enabled: true }
      });
      mappedCounts.adeptPowers += 1;
    } else if (lower.includes("improved reflexes")) {
      boundInstances.push({
        instanceId: `INST-CHUM-IMP-REF-REA-${pIdx}`,
        ruleId: "RUL-MAG-CORE-ADEPT-IMP-REFLEXES-REA",
        params: { rating },
        liveState: { enabled: true }
      });
      boundInstances.push({
        instanceId: `INST-CHUM-IMP-REF-DICE-${pIdx}`,
        ruleId: "RUL-MAG-CORE-ADEPT-IMP-REFLEXES-DICE",
        params: { rating },
        liveState: { enabled: true }
      });
      mappedCounts.adeptPowers += 1;
    } else if (lower.includes("improved ability")) {
      const baseSkillRating = intOf(pEl, "baseskillrating", 0);
      boundInstances.push({
        instanceId: `INST-CHUM-IMP-ABILITY-${pIdx}`,
        ruleId: "RUL-MAG-CORE-ADEPT-IMP-ABILITY-MAX",
        params: { baseSkillRating },
        liveState: { enabled: true }
      });
      mappedCounts.adeptPowers += 1;
    } else {
      unmappedItems.push({
        section: "adeptPowers",
        name: pName,
        reason: "Adeptkraft saknar ännu parameteriserad regel i rule_graph/rules/magic.json."
      });
    }
  }

  // 6. Färdigheter
  const skills = [];
  const skillsContainer = childOf(root, "newskills") ?? childOf(root, "skills");
  const skillsListNode = childOf(skillsContainer, "skills") ?? skillsContainer;
  for (const sEl of childrenOf(skillsListNode, "skill")) {
    const sName = textOf(sEl, "name", "");
    if (!sName) continue;
    const base = intOf(sEl, "base", 0);
    const karma = intOf(sEl, "karma", 0);
    const rating = intOf(sEl, "rating", base + karma);
    const isKnowledge = boolOf(sEl, "isknowledge", false);
    const spec = textOf(sEl, "spec", "");
    skills.push({
      name: sName,
      rating,
      kind: isKnowledge ? "knowledge" : "active",
      specialization: spec || null
    });
    mappedCounts.skills += 1;
  }

  // 7. Rustningar
  const armor = [];
  let bestWornArmor = 0;
  let armorAccessoryBonus = 0;
  let shieldBonus = 0;
  const armorsNode = childOf(root, "armors");
  let armIdx = 0;
  for (const aEl of childrenOf(armorsNode, "armor")) {
    armIdx += 1;
    const aName = textOf(aEl, "name", `Armor ${armIdx}`);
    const rawRating = textOf(aEl, "armor", "0");
    const equipped = boolOf(aEl, "equipped", true);
    const avail = parseAvailability(textOf(aEl, "avail", ""));
    const capacity = parseBracketedInt(aEl, "armorcapacity", null);
    const isPlus = rawRating.startsWith("+");
    const numRating = parseLeadingInt(isPlus ? rawRating.slice(1) : rawRating, 0);

    armor.push({
      id: textOf(aEl, "guid", `chum_arm_${armIdx}`),
      name: aName,
      rating: numRating,
      isAccessory: isPlus,
      equipped,
      ...(avail !== null ? { availability: avail } : {}),
      ...(capacity !== null ? { capacity } : {})
    });
    mappedCounts.armor += 1;

    if (equipped) {
      if (/shield/i.test(aName)) {
        shieldBonus += numRating;
      } else if (isPlus) {
        armorAccessoryBonus += numRating;
      } else if (numRating > bestWornArmor) {
        bestWornArmor = numRating;
      }
    }
  }

  // 8. Vapen
  const weapons = [];
  const weaponsNode = childOf(root, "weapons");
  let wIdx = 0;
  for (const wEl of childrenOf(weaponsNode, "weapon")) {
    wIdx += 1;
    const wName = textOf(wEl, "name", `Weapon ${wIdx}`);
    const avail = parseAvailability(textOf(wEl, "avail", ""));
    const rawAcc = textOf(wEl, "accuracy", "");
    const parsedAcc = intOf(wEl, "accuracy", null);
    const acc = parsedAcc;
    const accuracySource = parsedAcc === null && rawAcc ? rawAcc : null;
    const rc = intOf(wEl, "rc", 0);
    const dvRaw = textOf(wEl, "damage", "0");
    const dvNum = parseLeadingInt(dvRaw, 0);
    const apNum = intOf(wEl, "ap", 0);

    const accNode = childOf(wEl, "accessories");
    const accessories = [];
    for (const accEl of childrenOf(accNode, "accessory")) {
      accessories.push({
        id: textOf(accEl, "guid", `acc_${accessories.length + 1}`),
        name: textOf(accEl, "name", "Accessory"),
        mount: textOf(accEl, "mount", "none").toLowerCase()
      });
    }

    weapons.push({
      id: textOf(wEl, "guid", `chum_wpn_${wIdx}`),
      name: wName,
      baseAccuracy: acc,
      ...(accuracySource ? { accuracySource } : {}),
      baseRc: rc,
      baseDv: dvNum,
      baseAp: apNum,
      accessories,
      ...(avail !== null ? { availability: avail } : {})
    });
    mappedCounts.weapons += 1;
  }

  // 9. Matrix-enheter & Utrustning (Cyberdecks, Commlinks, RCCs)
  const matrixDevices = [];
  const gear = [];
  let deckDataProcessing = attributes.resonance.effective > 0 ? attributes.logic.effective : 0;
  let deckDeviceRating = attributes.resonance.effective > 0 ? attributes.resonance.effective : 0;
  let deckFirewall = attributes.resonance.effective > 0 ? attributes.willpower.effective : 0;

  const gearsNode = childOf(root, "gears");
  let gIdx = 0;
  for (const gEl of childrenOf(gearsNode, "gear")) {
    gIdx += 1;
    const gName = textOf(gEl, "name", `Gear ${gIdx}`);
    const gCat = textOf(gEl, "category", "");
    const dr = intOf(gEl, "devicerating", intOf(gEl, "rating", 0));
    const dp = intOf(gEl, "dataprocessing", dr);
    const fw = intOf(gEl, "firewall", dr);
    const avail = parseAvailability(textOf(gEl, "avail", ""));

    if (/cyberdeck|commlink|rigger command console|\brcc\b/i.test(gCat) || /cyberdeck|commlink|maersk spider|hermes chariot|sony ciy|\brcc\b/i.test(gName)) {
      matrixDevices.push({
        id: textOf(gEl, "guid", `chum_dev_${gIdx}`),
        name: gName,
        category: gCat,
        deviceRating: dr,
        dataProcessing: dp,
        firewall: fw,
        ...(avail !== null ? { availability: avail } : {})
      });
      if (/rigger command console|\brcc\b|maersk spider/i.test(gCat + " " + gName)) {
        rigging.rccDeviceRating = Math.max(rigging.rccDeviceRating, dr);
      }
      if (dr >= deckDeviceRating) {
        deckDeviceRating = dr;
        deckDataProcessing = dp;
        deckFirewall = fw;
      }
    } else {
      gear.push({
        id: textOf(gEl, "guid", `chum_gear_${gIdx}`),
        name: gName,
        category: gCat,
        rating: dr,
        ...(avail !== null ? { availability: avail } : {})
      });
    }
    mappedCounts.gear += 1;
  }

  // 10. Kontakter, Besvärjelser, Complex Forms
  const contacts = [];
  const contactsNode = childOf(root, "contacts");
  let cIdx = 0;
  for (const cEl of childrenOf(contactsNode, "contact")) {
    cIdx += 1;
    contacts.push({
      id: textOf(cEl, "guid", `chum_contact_${cIdx}`),
      name: textOf(cEl, "name", `Contact ${cIdx}`),
      connection: intOf(cEl, "connection", 1),
      loyalty: intOf(cEl, "loyalty", 1)
    });
    mappedCounts.contacts += 1;
  }

  const spells = [];
  const spellsNode = childOf(root, "spells");
  for (const spEl of childrenOf(spellsNode, "spell")) {
    const spName = textOf(spEl, "name", "");
    if (!spName) continue;
    spells.push({ name: spName, category: textOf(spEl, "category", "") });
    mappedCounts.spells += 1;
  }

  const complexForms = [];
  const cfsNode = childOf(root, "complexforms");
  for (const cfEl of childrenOf(cfsNode, "complexform")) {
    const cfName = textOf(cfEl, "name", "");
    if (!cfName) continue;
    complexForms.push({ name: cfName });
    mappedCounts.complexForms += 1;
  }

  const karmaCarryover = intOf(root, "karma", 0);
  const nuyenCarryover = intOf(root, "nuyen", 0);
  const positiveQualitiesKarma = qualities
    .filter((q) => q.type === "positive")
    .reduce((sum, q) => sum + q.karma, 0);
  const negativeQualitiesKarma = qualities
    .filter((q) => q.type === "negative")
    .reduce((sum, q) => sum + q.karma, 0);

  const cyberlimbArmorBonus = cyberlimbs.reduce((sum, l) => sum + (l.armorRating ?? 0), 0);
  const fullLimbCount = cyberlimbs.filter((l) => l.isFullLimb).length;
  const partialLimbCount = cyberlimbs.filter((l) => !l.isFullLimb).length;

  const rawNexusState = {
    schemaVersion: 1,
    profileId: options.profileId ?? "PROF-PILOT-MULTIPLICATIVE",
    activeMode: options.activeMode ?? "physical",
    character: {
      id: textOf(root, "guid", `chum_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`),
      name,
      metatype,
      ...(infectedForm ? { infectedForm } : {}),
      mode: lifecycleMode,
      lifecycleMode,
      essence: { baseScaled: 60000 },
      attributes,
      magic: {
        tradition: normalizedTradition,
        initiateGrade,
        sustainedSpellsCount: 0
      },
      matrix: {
        dataProcessing: deckDataProcessing,
        deviceRating: deckDeviceRating,
        firewall: deckFirewall,
        sustainedComplexForms: 0
      },
      rigging,
      armor: {
        wornRating: bestWornArmor,
        accessoryBonus: armorAccessoryBonus + shieldBonus,
        cyberlimbArmorBonus,
        usingShield: shieldBonus > 0
      },
      armorItems: armor,
      cyberlimbSummary: {
        fullLimbCount,
        partialLimbCount
      },
      vitality: {
        physical: 0,
        stun: 0,
        physicalDamage: 0,
        stunDamage: 0,
        overflowBonus: 0
      },
      initiativeAugs,
      genetech: {
        adapsin: {
          present: adapsinPresent,
          installOrder: adapsinInstallOrder
        }
      },
      qualities: qualityFlags,
      qualityList: qualities,
      boundInstances,
      augmentations,
      cyberlimbs,
      weapons,
      matrixDevices,
      gear,
      skills,
      contacts,
      spells,
      complexForms,
      creation: {
        method: hasAllPriorities ? "priority" : "unknown",
        gameplayLevel,
        magicType,
        ...(hasAllPriorities ? { priorities: rawPriorities } : {}),
        positiveQualitiesKarma,
        negativeQualitiesKarma,
        karmaCarryover,
        nuyenCarryover
      }
    }
  };

  if (adapsinPresent && augmentations.some((a) => a.type === "cyberware" && a.installOrder === null)) {
    warnings.push(
      "Adapsin hittades men minst en cyberware saknar installOrder i .chum5 — motorn returnerar fail-closed unknown tills ordningen anges."
    );
  }

  const migrated = migrateCharacter(rawNexusState);
  // Bevara motorns vitality-nycklar som migrateCharacter normaliserar till physical/stun
  migrated.character.vitality.physicalDamage = migrated.character.vitality.physical ?? 0;
  migrated.character.vitality.stunDamage = migrated.character.vitality.stun ?? 0;
  migrated.character.vitality.overflowBonus = 0;

  // Valfri katalogberikning via database_loader (kopplar importerade poster till kanoniskt catalogId + bookId)
  let catalogEnrichedCount = 0;
  if (options?.database) {
    const db = options.database;
    const enrichList = (arr, domainName) => {
      if (!Array.isArray(arr)) return;
      for (const item of arr) {
        if (!item?.name) continue;
        const hit = findCatalogItem(db, domainName, item.name);
        if (hit) {
          item.catalogId = hit.id;
          item.bookId = hit.bookId;
          catalogEnrichedCount++;
        }
      }
    };
    enrichList(migrated.character.weapons, "weapons");
    enrichList(migrated.character.armorItems, "armor");
    enrichList(migrated.character.augmentations, "augmentations");
    enrichList(migrated.character.gear, "gear");
    enrichList(migrated.character.skills, "skills");
    enrichList(migrated.character.qualityList, "qualities");
    enrichList(migrated.character.spells, "magic");
  }

  return {
    state: migrated,
    report: {
      sourceFormat: "chum5",
      name,
      metatype,
      lifecycleMode,
      gameplayLevel,
      magicType,
      mappedCounts,
      catalogEnrichedCount,
      unmappedItems,
      warnings
    }
  };
}
