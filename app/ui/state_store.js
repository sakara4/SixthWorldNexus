/**
 * SIXTH WORLD NEXUS STEP 1 UTILITIES: SAFE HTML ESCAPING & SCROLL/FOCUS PRESERVATION
 * Exposed globally on window for file:/// compatibility without ES modules.
 */
window.escHtml = function escHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
};

window.fmtXmlText = function fmtXmlText(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/LimitCondition_Visible/g, "When Visible")
    .replace(/LimitCondition_Skillwires/g, "With Skillwires")
    .replace(/LimitCondition_/g, "")
    .replace(/\{([A-Z]{3})\}/g, "$1");
};


window.escAttr = function escAttr(str) {
  return window.escHtml(str).replace(/\\/g, "\\\\");
};

window.SR5DomPreserve = (function() {
  let lastContextKey = null;

  function isTextSelectionSupported(el) {
    if (!el) return false;
    if (el.tagName === "TEXTAREA") return true;
    if (el.tagName !== "INPUT") return false;
    const t = String(el.type || "text").toLowerCase();
    return t === "text" || t === "search" || t === "url" || t === "tel" || t === "password";
  }

  function capture(root, contextKey) {
    if (!root) return null;
    const sameContext = (lastContextKey !== null && lastContextKey === contextKey);
    lastContextKey = contextKey;

    if (!sameContext) {
      return { sameContext: false };
    }

    const scrollX = window.scrollX || 0;
    const scrollY = window.scrollY || 0;
    const innerScrolls = Array.from(root.querySelectorAll(".overflow-y-auto")).map(el => ({
      id: el.id || null,
      top: el.scrollTop || 0,
      left: el.scrollLeft || 0
    }));

    let focusInfo = null;
    const active = document.activeElement;
    if (active && root.contains(active) && ["INPUT", "TEXTAREA", "SELECT"].includes(active.tagName)) {
      const sameTagList = Array.from(root.querySelectorAll(active.tagName));
      let selStart = null, selEnd = null;
      if (isTextSelectionSupported(active)) {
        try {
          selStart = active.selectionStart;
          selEnd = active.selectionEnd;
        } catch (e) { console.warn("SR5DomPreserve selection warning:", e); }
      }
      focusInfo = {
        id: active.id || null,
        tag: active.tagName,
        type: active.type || null,
        placeholder: active.getAttribute("placeholder") || null,
        oninput: active.getAttribute("oninput") || null,
        onchange: active.getAttribute("onchange") || null,
        ordinal: sameTagList.indexOf(active),
        selStart,
        selEnd
      };
    }

    return { sameContext: true, scrollX, scrollY, innerScrolls, focusInfo };
  }

  function restore(root, snap) {
    if (!root || !snap || !snap.sameContext) return;

    const newScrollables = Array.from(root.querySelectorAll(".overflow-y-auto"));
    snap.innerScrolls.forEach((s, idx) => {
      const target = (s.id && document.getElementById(s.id)) || newScrollables[idx];
      if (target) {
        target.scrollTop = s.top;
        target.scrollLeft = s.left;
      }
    });

    if (snap.focusInfo) {
      const f = snap.focusInfo;
      let target = f.id ? document.getElementById(f.id) : null;
      if (!target) {
        const candidates = Array.from(root.querySelectorAll(f.tag));
        target = candidates.find(el =>
          (f.oninput && el.getAttribute("oninput") === f.oninput) ||
          (f.onchange && el.getAttribute("onchange") === f.onchange && (!f.placeholder || el.getAttribute("placeholder") === f.placeholder))
        );
        if (!target && f.ordinal >= 0 && candidates[f.ordinal]) {
          const cand = candidates[f.ordinal];
          if (!f.type || cand.type === f.type) target = cand;
        }
      }
      if (target && typeof target.focus === "function") {
        try {
          target.focus({ preventScroll: true });
        } catch (_) {
          target.focus();
        }
        if (f.selStart !== null && isTextSelectionSupported(target)) {
          try {
            target.setSelectionRange(f.selStart, f.selEnd ?? f.selStart);
          } catch (e) { console.warn("SR5DomPreserve focus warning:", e); }
        }
      }
    }

    window.scrollTo(snap.scrollX, snap.scrollY);
    window.requestAnimationFrame(() => window.scrollTo(snap.scrollX, snap.scrollY));
  }

  return { capture, restore };
})();

/**
 * SIXTH WORLD NEXUS STEP 2 UTILITIES: CHARACTER SCHEMA VERSIONING & MIGRATION
 */
window.SR5Schema = (function() {
  const CURRENT_SCHEMA_VERSION = 4;

  function isPlainObj(v) {
    return v !== null && typeof v === "object" && !Array.isArray(v);
  }

  function migrateCharacterState(raw) {
    if (!isPlainObj(raw)) return raw;
    const c = raw;

    if (!c.uid) c.uid = "runner_" + Date.now();
    if (typeof c.name !== "string") c.name = "Unnamed Runner";
    if (typeof c.handle !== "string") c.handle = c.name;
    if (!c.buildMethod) c.buildMethod = "priority";
    if (!c.gameplayLevel) c.gameplayLevel = "Standard";
    if (typeof c.careerMode !== "boolean") c.careerMode = false;
    if (typeof c.autoLogCareer !== "boolean") c.autoLogCareer = true;
    if (typeof c.edgePushActive !== "boolean") c.edgePushActive = false;
    if (typeof c.edgeBlitzActive !== "boolean") c.edgeBlitzActive = false;
    if (!c.metatype) c.metatype = "Human";
    if (!c.selectedTalent) c.selectedTalent = "Mundane";
    if (!c.tradition) c.tradition = "Hermetic";
    if (c.karmaToNuyen === undefined) c.karmaToNuyen = 0;
    if (c.essenceHole === undefined) c.essenceHole = 0;
    if (c.reagents === undefined) c.reagents = 0;
    if (c.initiateGrade === undefined) c.initiateGrade = 0;
    if (c.submersionGrade === undefined) c.submersionGrade = 0;
    if (c.sustainedSpellsCount === undefined) c.sustainedSpellsCount = 0;
    if (c.sustainedComplexFormsCount === undefined) c.sustainedComplexFormsCount = 0;
    if (c.selectedForce === undefined) c.selectedForce = 6;
    if (c.selectedComplexFormLevel === undefined) c.selectedComplexFormLevel = 6;
    if (c.matrixNoise === undefined) c.matrixNoise = 0;
    if (!c.vrMode) c.vrMode = "ar";
    if (!c.riggerMode) c.riggerMode = "jumped_in";
    if (!c.shapeshifterForm) c.shapeshifterForm = "metahuman";

    if (!isPlainObj(c.priorities)) {
      c.priorities = { heritage: "D", attributes: "B", talent: "E", skills: "C", resources: "A" };
    } else {
      c.priorities.heritage = c.priorities.heritage || "D";
      c.priorities.attributes = c.priorities.attributes || "B";
      c.priorities.talent = c.priorities.talent || "E";
      c.priorities.skills = c.priorities.skills || "C";
      c.priorities.resources = c.priorities.resources || "A";
    }

    const mapFields = [
      "attrSpent", "attrKarmaSpent", "specSpent", "specKarmaSpent",
      "skillGroups", "skillGroupKarma", "skills", "skillKarma",
      "skillSpecs", "skillSpecKarma", "ammoStockpile"
    ];
    for (const mf of mapFields) {
      if (!isPlainObj(c[mf])) c[mf] = {};
    }

    if (!isPlainObj(c.damage)) {
      c.damage = { physical: 0, stun: 0, matrix: 0 };
    } else {
      c.damage.physical = Number(c.damage.physical || 0);
      c.damage.stun = Number(c.damage.stun || 0);
      c.damage.matrix = Number(c.damage.matrix || 0);
    }

    if (!isPlainObj(c.rccConfig)) c.rccConfig = { deviceRating: 5, noiseReduction: 3 };
    if (!isPlainObj(c.bio)) c.bio = { age: "", gender: "", height: "", weight: "", notes: "" };
    if (!isPlainObj(c.activeModules)) {
      c.activeModules = { combat: true, matrix: false, magic: false, rigger: false, social: true, gear: false };
    } else if (typeof c.activeModules.gear !== "boolean") {
      c.activeModules.gear = false;
    }

    const arrayFields = [
      "disabledBooks", "talentFreeSkills", "knowledgeSkills", "qualities",
      "lifeModules", "martialArts", "augmentations", "weapons", "armors",
      "gear", "drugs", "programs", "spells", "powers", "foci", "spirits",
      "arts", "metamagics", "complexForms", "echoes", "sprites",
      "critterPowers", "vehicles", "contacts", "careerLedger", "matrixMarks",
      "pinnedSkills", "moduleOrder", "loadouts"
    ];
    for (const af of arrayFields) {
      if (!Array.isArray(c[af])) c[af] = [];
    }

    if (!Array.isArray(c.lifestyles) || c.lifestyles.length === 0) {
      if (isPlainObj(c.lifestyle)) {
        c.lifestyles = [{
          name: c.lifestyle.name || "Low",
          months: Math.max(1, Number(c.lifestyle.months || 1)),
          qualities: Array.isArray(c.lifestyle.qualities) ? c.lifestyle.qualities : [],
          ...(c.lifestyle.comforts !== undefined ? { comforts: c.lifestyle.comforts } : {}),
          ...(c.lifestyle.neighborhood !== undefined ? { neighborhood: c.lifestyle.neighborhood } : {}),
          ...(c.lifestyle.security !== undefined ? { security: c.lifestyle.security } : {})
        }];
      } else {
        c.lifestyles = [{ name: "Low", months: 1, qualities: [] }];
      }
    } else {
      c.lifestyles = c.lifestyles.map(lf => ({
        name: lf?.name || "Low",
        months: Math.max(1, Number(lf?.months || 1)),
        qualities: Array.isArray(lf?.qualities) ? lf.qualities : [],
        ...(lf?.comforts !== undefined ? { comforts: lf.comforts } : {}),
        ...(lf?.neighborhood !== undefined ? { neighborhood: lf.neighborhood } : {}),
        ...(lf?.security !== undefined ? { security: lf.security } : {})
      }));
    }
    c.lifestyle = c.lifestyles[0];

    for (const w of c.weapons) { if (w && !Array.isArray(w.accessories)) w.accessories = []; }
    for (const ar of c.armors) { if (ar && !Array.isArray(ar.mods)) ar.mods = []; }
    for (const aug of c.augmentations) { if (aug && !Array.isArray(aug.children)) aug.children = []; }
    for (const g of c.gear) {
      if (!g) continue;
      if (!Array.isArray(g.children)) g.children = [];
      if (/fake sin/i.test(g.name || "") && !Array.isArray(g.licenses)) g.licenses = [];
    }
    for (const v of c.vehicles) { if (v && !Array.isArray(v.mods)) v.mods = []; }
    for (const ma of c.martialArts) { if (ma && !Array.isArray(ma.techniques)) ma.techniques = []; }

    // v3/v4 fields: Special Forms, Loadouts, Calendar & Workspace Order
    if (!isPlainObj(c.specialForms)) c.specialForms = {};
    if (typeof c.activeLoadoutLabel !== "string") c.activeLoadoutLabel = "Loadouts";
    if (c.calendarDate === undefined) c.calendarDate = null;

    c.schemaVersion = CURRENT_SCHEMA_VERSION;
    return c;
  }

  function migrateCampaignBackup(raw) {
    if (!isPlainObj(raw)) return raw;
    const out = { ...raw };
    if (isPlainObj(out.roster)) {
      Object.keys(out.roster).forEach(uid => {
        out.roster[uid] = migrateCharacterState(out.roster[uid]);
      });
    }
    if (isPlainObj(out.character)) {
      out.character = migrateCharacterState(out.character);
    }
    out.schemaVersion = CURRENT_SCHEMA_VERSION;
    return out;
  }

  function migrateLocalStorage() {
    try {
      const META_KEY = "swn_storage_schema_v1";
      const LEGACY_META_KEY = "swn_storage_schema_v";
      const prevVer = parseInt(localStorage.getItem(META_KEY) || localStorage.getItem(LEGACY_META_KEY) || "0", 10) || 0;
      if (prevVer >= CURRENT_SCHEMA_VERSION) {
        if (!localStorage.getItem(META_KEY)) localStorage.setItem(META_KEY, String(prevVer));
        return prevVer;
      }

      // Normalize Missions (add v4 linkedLocationId / linkedHostId / customEntries / drawShapes)
      const misRaw = localStorage.getItem("chummernext_gm_missions_v1");
      if (misRaw) {
        const list = JSON.parse(misRaw);
        if (Array.isArray(list)) {
          list.forEach(m => {
            if (!m || typeof m !== "object") return;
            if (!Array.isArray(m.drawShapes)) m.drawShapes = [];
            if (!Array.isArray(m.customEntries)) m.customEntries = [];
            if (m.linkedLocationId === undefined) m.linkedLocationId = "";
            if (m.linkedHostId === undefined) m.linkedHostId = "";
          });
          localStorage.setItem("chummernext_gm_missions_v1", JSON.stringify(list));
        }
      }

      localStorage.setItem(META_KEY, String(CURRENT_SCHEMA_VERSION));
      return CURRENT_SCHEMA_VERSION;
    } catch (_) {
      return CURRENT_SCHEMA_VERSION;
    }
  }

  return { CURRENT_SCHEMA_VERSION, migrateCharacterState, migrateCampaignBackup, migrateLocalStorage };
})();

/**
 * SIXTH WORLD NEXUS UI - MODULE 1: REACTIVE STATE STORE & MULTI-CHARACTER ROSTER (v2)
 */
window.AppStore = (function() {
  const STORAGE_KEY = "chummernext_save_v1";
  const ROSTER_KEY  = "chummernext_roster_v1";
  const SESSION_KEY = "swn_session_v1";
  const MAX_HISTORY = 40;
  let undoStack = [];
  let redoStack = [];
  let hasSavedSession = false;

  function createBlankCharacter() {
    return {
      uid: "runner_" + Date.now(),
      name: "New Runner // Blank",
      handle: "NewRunner",
      buildMethod: "priority",
      gameplayLevel: "Standard",
      careerMode: false,
      metatype: "Human",
      priorities: { heritage: "D", attributes: "B", talent: "E", skills: "C", resources: "A" },
      selectedTalent: "Mundane",
      tradition: "Hermetic",
      attrSpent: { BOD: 0, AGI: 0, REA: 0, STR: 0, WIL: 0, LOG: 0, INT: 0, CHA: 0 },
      specSpent: { EDG: 0, MAG: 0, RES: 0 },
      skillGroups: {},
      skills: {},
      skillSpecs: {},
      knowledgeSkills: [{ name: "English (Native)", category: "Language", isNative: true, rating: 0 }],
      qualities: [],
      lifeModules: [],
      martialArts: [],
      augmentations: [],
      weapons: [],
      armors: [],
      gear: [],
      spells: [],
      powers: [],
      complexForms: [],
      vehicles: [],
      contacts: [],
      lifestyle: { name: "Low", months: 1 },
      damage: { physical: 0, stun: 0, matrix: 0 },
      activeModules: { combat: true, matrix: false, magic: false, rigger: false, social: true }
    };
  }

  const ARCHETYPE_PRESETS = {
    samurai: {
      uid: "preset_samurai", name: "Razor // Chrome Street Samurai", handle: "Razor", buildMethod: "priority", gameplayLevel: "Standard",
      metatype: "Ork", priorities: { resources: "A", attributes: "B", heritage: "C", skills: "D", talent: "E" },
      selectedTalent: "Mundane", tradition: "Hermetic",
      attrSpent: { BOD: 2, AGI: 5, REA: 4, STR: 3, WIL: 2, LOG: 1, INT: 3, CHA: 0 },
      specSpent: { EDG: 0, MAG: 0, RES: 0 }, skillGroups: {},
      skills: { Automatics: 6, Blades: 4, Pistols: 3, Sneaking: 4, Perception: 4 },
      skillSpecs: { Automatics: "Assault Rifles" },
      knowledgeSkills: [{ name: "Seattle Street Gangs", category: "Street", rating: 4 }, { name: "Security Procedures", category: "Professional", rating: 4 }],
      qualities: [{ name: "Ambidextrous", rating: 1 }, { name: "High Pain Tolerance", rating: 1 }],
      lifeModules: [], martialArts: [],
      augmentations: [
        { name: "Wired Reflexes", rating: 2, type: "cyberware", grade: "Alphaware", wireless: true },
        { name: "Muscle Toner", rating: 2, type: "bioware", grade: "Standard", wireless: false },
        { name: "Smartlink", rating: 1, type: "cyberware", grade: "Standard", wireless: true },
        { name: "Orthoskin", rating: 2, type: "bioware", grade: "Standard", wireless: false }
      ],
      weapons: [{ name: "Ares Alpha", ammoType: "APDS", wireless: true }, { name: "Ares Predator V", ammoType: "Regular Ammo", wireless: true }, { name: "Katana", ammoType: "Regular Ammo", wireless: false }],
      armors: [{ name: "Armor Jacket", rating: 1, equipped: true }, { name: "Helmet", rating: 1, equipped: true }],
      gear: [{ name: "Fake SIN", rating: 4, qty: 1 }, { name: "Medkit", rating: 6, qty: 1 }],
      spells: [], powers: [], complexForms: [], vehicles: [{ name: "Suzuki Mirage (Racing Bike)", damage: 0 }],
      contacts: [{ name: "Fixer Jin", role: "Fixer", connection: 4, loyalty: 3 }],
      lifestyle: { name: "Medium", months: 1 }, damage: { physical: 0, stun: 0, matrix: 0 },
      activeModules: { combat: true, matrix: false, magic: false, rigger: false, social: true }
    },
    decker: {
      uid: "preset_decker", name: "ZeroCool // Matrix Combat Decker", handle: "ZeroCool", buildMethod: "sum10", gameplayLevel: "Standard",
      metatype: "Human", priorities: { resources: "A", skills: "B", attributes: "C", heritage: "D", talent: "E" },
      selectedTalent: "Mundane", tradition: "Hermetic",
      attrSpent: { BOD: 2, AGI: 2, REA: 2, STR: 0, WIL: 3, LOG: 4, INT: 3, CHA: 0 },
      specSpent: { EDG: 3, MAG: 0, RES: 0 }, skillGroups: { Electronics: 5 },
      skills: { Hacking: 6, Cybercombat: 6, "Electronic Warfare": 6, Pistols: 4, Sneaking: 4, Perception: 4 },
      skillSpecs: { Hacking: "Hosts" },
      knowledgeSkills: [{ name: "Matrix Hosts", category: "Professional", rating: 5 }],
      qualities: [{ name: "Analytical Mind", rating: 1 }, { name: "Codeslinger", rating: 1 }],
      lifeModules: [], martialArts: [],
      augmentations: [
        { name: "Cerebral Booster", rating: 2, type: "bioware", grade: "Standard", wireless: false },
        { name: "Datajack", rating: 1, type: "cyberware", grade: "Standard", wireless: true },
        { name: "Smartlink", rating: 1, type: "cyberware", grade: "Standard", wireless: true }
      ],
      weapons: [{ name: "Ares Predator V", ammoType: "Stick-n-Shock", wireless: true }],
      armors: [{ name: "Actioneer Business Clothes", rating: 1, equipped: true }],
      gear: [{ name: "Fake SIN", rating: 4, qty: 1 }],
      cyberdeck: { active: true, model: "Renraku Tsurugi (DR 3)", assignment: { attack: 6, sleaze: 5, dataProc: 4, firewall: 3, deviceRating: 3 }, overwatchScore: 0 },
      vrMode: "hotsim", spells: [], powers: [], complexForms: [], vehicles: [],
      contacts: [{ name: "Deckmeister", role: "Decker Fence", connection: 4, loyalty: 2 }],
      lifestyle: { name: "Medium", months: 1 }, damage: { physical: 0, stun: 0, matrix: 0 },
      activeModules: { combat: true, matrix: true, magic: false, rigger: false, social: true }
    },
    mage: {
      uid: "preset_mage", name: "Merlin // Hermetic Combat Mage", handle: "Merlin", buildMethod: "priority", gameplayLevel: "Standard",
      metatype: "Elf", priorities: { talent: "A", attributes: "B", skills: "C", heritage: "D", resources: "E" },
      selectedTalent: "Magician - 6 Magic/10 Spells", tradition: "Hermetic",
      attrSpent: { BOD: 2, AGI: 2, REA: 3, STR: 0, WIL: 4, LOG: 5, INT: 4, CHA: 0 },
      specSpent: { EDG: 0, MAG: 0, RES: 0 }, skillGroups: { Conjuring: 2 },
      skills: { Spellcasting: 6, Counterspelling: 5, Assensing: 5, Perception: 4, Pistols: 3, Sneaking: 4 },
      skillSpecs: { Spellcasting: "Combat" },
      knowledgeSkills: [{ name: "Magical Theory", category: "Academic", rating: 5 }],
      qualities: [{ name: "Focused Concentration", rating: 2 }], lifeModules: [], martialArts: [], augmentations: [],
      weapons: [{ name: "Ares Light Fire 75", ammoType: "Regular Ammo", wireless: true }],
      armors: [{ name: "Armor Jacket", rating: 1, equipped: true }], gear: [{ name: "Fake SIN", rating: 3, qty: 1 }],
      selectedForce: 6, sustainedSpellsCount: 0, karmaToNuyen: 3,
      spells: [{ name: "Manabolt" }, { name: "Lightning Bolt" }, { name: "Ball Lightning" }, { name: "Heal" }, { name: "Improved Invisibility" }, { name: "Increase Reflexes" }, { name: "Physical Barrier" }],
      powers: [], complexForms: [], vehicles: [], contacts: [{ name: "Talismonger Eve", role: "Talismonger", connection: 4, loyalty: 3 }],
      lifestyle: { name: "Low", months: 1 }, damage: { physical: 0, stun: 0, matrix: 0 },
      activeModules: { combat: true, matrix: false, magic: true, rigger: false, social: true }
    },
    rigger: {
      uid: "preset_rigger", name: "Valkyrie // Tactical Drone Rigger", handle: "Valkyrie", buildMethod: "priority", gameplayLevel: "Standard",
      metatype: "Dwarf", priorities: { resources: "A", skills: "B", heritage: "C", attributes: "D", talent: "E" },
      selectedTalent: "Mundane", tradition: "Hermetic",
      attrSpent: { BOD: 0, AGI: 2, REA: 3, STR: 0, WIL: 1, LOG: 4, INT: 4, CHA: 0 },
      specSpent: { EDG: 1, MAG: 0, RES: 0 }, skillGroups: { Engineering: 5 },
      skills: { Gunnery: 6, "Pilot Aircraft": 6, "Pilot Ground Craft": 6, "Electronic Warfare": 5, Perception: 5, Automatics: 4 },
      skillSpecs: { Gunnery: "Ballistic" },
      knowledgeSkills: [{ name: "Drone Models", category: "Professional", rating: 5 }],
      qualities: [{ name: "Gearhead", rating: 1 }], lifeModules: [], martialArts: [],
      augmentations: [
        { name: "Control Rig", rating: 2, type: "cyberware", grade: "Alphaware", wireless: true },
        { name: "Cerebral Booster", rating: 2, type: "bioware", grade: "Standard", wireless: false },
        { name: "Smartlink", rating: 1, type: "cyberware", grade: "Standard", wireless: true }
      ],
      weapons: [{ name: "Ares Alpha", ammoType: "Regular Ammo", wireless: true }],
      armors: [{ name: "Armor Jacket", rating: 1, equipped: true }], gear: [{ name: "Fake SIN", rating: 4, qty: 1 }],
      riggerMode: "jumped_in",
      vehicles: [
        { name: "MCT-Nissan Roto-Drone", damage: 0, targetingAutosoft: 6, maneuverAutosoft: 6 },
        { name: "Steel Lynx Combat Drone", damage: 0, targetingAutosoft: 6, maneuverAutosoft: 6 },
        { name: "MCT Fly-Spy", damage: 0, targetingAutosoft: 0, maneuverAutosoft: 6 }
      ],
      spells: [], powers: [], complexForms: [], contacts: [{ name: "Chop-Shop Charlie", role: "Mechanic", connection: 4, loyalty: 3 }],
      lifestyle: { name: "Medium", months: 1 }, damage: { physical: 0, stun: 0, matrix: 0 },
      activeModules: { combat: true, matrix: false, magic: false, rigger: true, social: true }
    }
  };

  let currentView = "builder", builderTab = "heritage";
  let character = JSON.parse(JSON.stringify(ARCHETYPE_PRESETS.samurai));
  let roster = {};
  let listeners = [];

  function subscribe(fn) { listeners.push(fn); }

  function saveRoster() {
    if (!character.uid) character.uid = "runner_" + Date.now();
    roster[character.uid] = JSON.parse(JSON.stringify(character));
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(character));
      localStorage.setItem(ROSTER_KEY, JSON.stringify(roster));
      if (window.SR5Toast?.updateSaveStatus) window.SR5Toast.updateSaveStatus();
    } catch (e) {
      console.warn("AppStore saveRoster warning:", e);
      window.SR5Toast?.error("Local storage quota reached! Export a Campaign Backup immediately.");
    }
  }

  function notify() {
    saveRoster();
    const computed = window.SR5Calculator.compute(character);
    for (const fn of listeners) fn(character, computed, currentView, builderTab);
  }

  function init() {
    try {
      const savedRoster = localStorage.getItem(ROSTER_KEY);
      if (savedRoster) roster = JSON.parse(savedRoster) || {};
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const p = JSON.parse(saved);
        if (p && p.metatype) character = p;
      }
    } catch (e) { console.warn("AppStore init warning:", e); }
    try {
      const rawSess = localStorage.getItem(SESSION_KEY);
      if (rawSess) {
        const sess = JSON.parse(rawSess);
        if (sess && sess.view) { currentView = sess.view; hasSavedSession = true; }
        if (sess && sess.builderTab) builderTab = sess.builderTab;
      }
    } catch (_) {}
    if (window.SR5Schema?.migrateLocalStorage) window.SR5Schema.migrateLocalStorage();
    Object.keys(roster).forEach(k => { roster[k] = window.SR5Schema.migrateCharacterState(roster[k]); });
    if (character) character = window.SR5Schema.migrateCharacterState(character);
    undoStack = [];
    redoStack = [];
    notify();
  }

  function newBlankRunner() {
    character = window.SR5Schema.migrateCharacterState(createBlankCharacter());
    currentView = "builder";
    builderTab = "heritage";
    notify();
  }

  function loadArchetype(key) {
    if (ARCHETYPE_PRESETS[key]) {
      character = window.SR5Schema.migrateCharacterState(JSON.parse(JSON.stringify(ARCHETYPE_PRESETS[key])));
      notify();
    }
  }

  function loadFromRoster(uid) {
    if (roster[uid]) {
      character = window.SR5Schema.migrateCharacterState(JSON.parse(JSON.stringify(roster[uid])));
      notify();
    }
  }

  function deleteFromRoster(uid) {
    if (Object.keys(roster).length <= 1) return;
    delete roster[uid];
    if (character.uid === uid) {
      const nextUid = Object.keys(roster)[0];
      character = window.SR5Schema.migrateCharacterState(JSON.parse(JSON.stringify(roster[nextUid])));
    }
    notify();
  }

  function deleteWithConfirm(uid) {
    const targetUid = uid || character.uid;
    if (Object.keys(roster).length <= 1) {
      window.SR5Toast?.warn("Cannot delete the last remaining runner in the roster. Use Reset instead.");
      return;
    }
    const targetName = roster[targetUid]?.name || character.name || "this runner";
    const backupRunner = roster[targetUid] ? JSON.parse(JSON.stringify(roster[targetUid])) : null;
    const runDelete = () => {
      deleteFromRoster(targetUid);
      window.SR5Toast?.show(`Deleted "${targetName}" from roster.`, {
        type: "warning",
        duration: 6000,
        actionLabel: "Undo",
        onAction: () => {
          if (backupRunner) {
            roster[backupRunner.uid] = backupRunner;
            loadFromRoster(backupRunner.uid);
            window.SR5Toast?.success(`Restored "${targetName}".`);
          }
        }
      });
    };
    if (window.SR5BuilderModals?.openConfirmModal) {
      window.SR5BuilderModals.openConfirmModal({
        title: "Delete Runner",
        subtitle: "ROSTER MANAGEMENT",
        message: `Delete "${targetName}" from your local roster?`,
        confirmLabel: "Delete",
        danger: true,
        onConfirm: runDelete
      });
    } else if (confirm(`Delete "${targetName}" from roster?`)) {
      runDelete();
    }
  }

  function resetWholeCharacter() {
    const nm = character.name || "this runner";
    const runReset = () => {
      pushHistory(JSON.stringify(character));
      const keepUid = character.uid;
      character = window.SR5Schema.migrateCharacterState(createBlankCharacter());
      character.uid = keepUid;
      notify();
      window.SR5Toast?.show(`Reset "${nm}" to blank.`, { type: "info", actionLabel: "Undo", onAction: () => undo() });
    };
    if (window.SR5BuilderModals?.openConfirmModal) {
      window.SR5BuilderModals.openConfirmModal({
        title: "Reset Character",
        subtitle: "CHARACTER BUILDER",
        message: `Reset "${nm}" back to a blank character? You can undo with Ctrl+Z.`,
        confirmLabel: "Reset",
        danger: true,
        onConfirm: runReset
      });
    } else if (confirm(`Reset "${nm}" back to a blank character?`)) {
      runReset();
    }
  }

  function resetSection(section, label) {
    const sec = section || builderTab;
    const disp = label || sec;
    const doReset = () => {
      _applyResetSection(sec);
      window.SR5Toast?.show(`Reset "${disp}" section.`, { type: "info", actionLabel: "Undo", onAction: () => undo() });
    };
    if (window.SR5BuilderModals?.openConfirmModal) {
      window.SR5BuilderModals.openConfirmModal({
        title: `Reset ${disp}`,
        subtitle: "BUILDER SECTION",
        message: `Clear all entries in "${disp}"? You can undo with Ctrl+Z.`,
        confirmLabel: "Reset",
        danger: true,
        onConfirm: doReset
      });
    } else if (confirm(`Reset all entries in "${disp}"?`)) {
      doReset();
    }
  }

  function _applyResetSection(sec) {
    update(c => {
      if (sec === "heritage") {
        c.metatype = "Human";
        c.priorities = { heritage: "D", attributes: "B", talent: "E", skills: "C", resources: "A" };
        c.selectedTalent = "Mundane";
        c.tradition = "Hermetic";
        c.mentorSpirit = null;
        c.paragon = null;
        c.shapeshifterForm = "metahuman";
        c.qualities = [];
        c.lifeModules = [];
      } else if (sec === "attributes") {
        c.attrSpent = { BOD: 0, AGI: 0, REA: 0, STR: 0, WIL: 0, LOG: 0, INT: 0, CHA: 0 };
        c.attrKarmaSpent = {};
        c.specSpent = { EDG: 0, MAG: 0, RES: 0 };
        c.specKarmaSpent = {};
      } else if (sec === "skills") {
        c.skills = {};
        c.skillKarma = {};
        c.skillGroups = {};
        c.skillGroupKarma = {};
        c.skillSpecs = {};
        c.skillSpecKarma = {};
        c.talentFreeSkills = [];
        c.knowledgeSkills = [{ name: "English (Native)", category: "Language", isNative: true, rating: 0 }];
        c.martialArts = [];
      } else if (sec === "augs") {
        c.augmentations = [];
        c.essenceHole = 0;
      } else if (sec === "gear") {
        c.weapons = [];
        c.armors = [];
        c.gear = [];
        c.drugs = [];
        c.ammoStockpile = {};
        c.contacts = [];
        c.lifestyles = [{ name: "Low", months: 1, qualities: [] }];
        c.lifestyle = c.lifestyles[0];
      } else if (sec === "magic_vehicles") {
        c.spells = [];
        c.powers = [];
        c.foci = [];
        c.spirits = [];
        c.arts = [];
        c.metamagics = [];
        c.initiateGrade = 0;
        c.complexForms = [];
        c.echoes = [];
        c.sprites = [];
        c.submersionGrade = 0;
        c.programs = [];
        c.matrixMarks = [];
        c.cyberdeck = undefined;
        c.vehicles = [];
        c.reagents = 0;
      } else if (sec === "career") {
        c.careerLedger = [];
        c.careerNuyenEarned = 0;
        c.karmaToNuyen = 0;
        c.bonusStreetCred = 0;
        c.notoriety = 0;
        c.publicAwareness = 0;
      } else if (sec === "priorities") {
        c.priorities = { heritage: "D", attributes: "B", talent: "E", skills: "C", resources: "A" };
        c.karmaToNuyen = 0;
      } else if (sec === "lifeModules") {
        c.lifeModules = [];
      } else if (sec === "qualities") {
        c.qualities = [];
      } else if (sec === "martialArts") {
        c.martialArts = [];
      } else if (sec === "skillGroups") {
        c.skillGroups = {};
        c.skillGroupKarma = {};
      } else if (sec === "knowledge") {
        c.knowledgeSkills = [{ name: "English (Native)", category: "Language", isNative: true, rating: 0 }];
      } else if (sec === "weapons") {
        c.weapons = [];
      } else if (sec === "ammo") {
        c.ammoStockpile = {};
      } else if (sec === "armor") {
        c.armors = [];
      } else if (sec === "contacts") {
        c.contacts = [];
      } else if (sec === "lifestyles") {
        c.lifestyles = [{ name: "Low", months: 1, qualities: [] }];
        c.lifestyle = c.lifestyles[0];
      } else if (sec === "magic") {
        c.spells = []; c.powers = []; c.foci = []; c.spirits = []; c.arts = []; c.metamagics = []; c.initiateGrade = 0; c.mentorSpirit = null;
      } else if (sec === "vehicles") {
        c.vehicles = [];
      } else if (sec === "bio") {
        c.bio = { age: "", gender: "", height: "", weight: "", notes: "" };
        c.bonusStreetCred = 0; c.notoriety = 0; c.publicAwareness = 0;
      } else if (sec === "ledger") {
        c.careerLedger = [];
      }
    });
  }


  function importJsonFile(fileInput) {
    const file = fileInput.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const rawText = String(e.target.result || "").trim();
        let charObj = null;
        if (file.name.toLowerCase().endsWith(".chum5") || file.name.toLowerCase().endsWith(".xml") || rawText.startsWith("<")) {
          charObj = window.SR5Chum5Importer.parseXml(rawText);
        } else {
          const parsed = JSON.parse(rawText);
          charObj = parsed.character || parsed;
        }
        if (charObj && charObj.metatype) {
          if (!charObj.uid) charObj.uid = "import_" + Date.now();
          charObj = window.SR5Schema.migrateCharacterState(charObj);
          character = charObj;
          notify();
        }
      } catch (err) {
        console.error("Could not import character file:", err.message);
      }
      fileInput.value = "";
    };
    reader.readAsText(file);
  }

  function snapshotAutoLogState(c) {
    try {
      const sh = window.SR5Calculator.compute(c);
      const countMap = {};
      ["weapons", "armors", "gear", "augmentations", "vehicles", "drugs", "spells", "powers", "complexForms", "qualities", "martialArts", "foci"].forEach(k => {
        countMap[k] = (c[k] || []).map(x => x?.name || String(x || ""));
      });
      return {
        ok: true,
        nuyen: sh.budgets.nuyen.spent,
        karma: sh.budgets.karma.totalSpent,
        counts: countMap
      };
    } catch (e) { console.warn("AppStore snapshot warning:", e); return { ok: false }; }
  }

  function detectAutoLogReason(prev, nextC, nDiff, kDiff) {
    for (const [k, prevList] of Object.entries(prev.counts || {})) {
      const curList = (nextC[k] || []).map(x => x?.name || String(x || ""));
      if (curList.length > prevList.length) {
        const added = curList.find((nm, i) => prevList[i] !== nm) || curList[curList.length - 1];
        return `Purchased ${added}`;
      }
      if (curList.length < prevList.length) {
        const rem = prevList.find((nm, i) => curList[i] !== nm) || prevList[prevList.length - 1];
        return `Removed ${rem}`;
      }
    }
    if (kDiff !== 0) return kDiff > 0 ? "Career Karma Advancement" : "Career Karma Refund";
    if (nDiff !== 0) return nDiff > 0 ? "Career Equipment / Upgrade" : "Career Nuyen Adjustment";
    return "Career Update";
  }

  function pushHistory(prevJson) {
    if (!prevJson) return;
    const curJson = JSON.stringify(character);
    if (curJson === prevJson) return;
    undoStack.push(prevJson);
    if (undoStack.length > MAX_HISTORY) undoStack.shift();
    redoStack = [];
  }

  function undo() {
    if (!undoStack.length) return false;
    redoStack.push(JSON.stringify(character));
    character = window.SR5Schema.migrateCharacterState(JSON.parse(undoStack.pop()));
    notify();
    return true;
  }

  function redo() {
    if (!redoStack.length) return false;
    undoStack.push(JSON.stringify(character));
    character = window.SR5Schema.migrateCharacterState(JSON.parse(redoStack.pop()));
    notify();
    return true;
  }

  function cloneCharacter(uid) {
    const src = (uid && roster[uid]) ? roster[uid] : character;
    if (!src) return;
    const copy = window.SR5Schema.migrateCharacterState(JSON.parse(JSON.stringify(src)));
    copy.uid = "runner_" + Date.now();
    copy.name = (copy.name || "Unnamed Runner") + " (Copy)";
    character = copy;
    undoStack = [];
    redoStack = [];
    notify();
  }

  function saveSession() {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify({ view: currentView, builderTab }));
    } catch (_) {}
  }

  function update(mutatorFn) {
    if (!character) return;
    const prevSnapJson = JSON.stringify(character);
    const shouldAutoLog = Boolean(character.careerMode && character.autoLogCareer !== false && window.SR5Calculator);
    const prev = shouldAutoLog ? snapshotAutoLogState(character) : null;

    mutatorFn(character);
    pushHistory(prevSnapJson);

    if (shouldAutoLog && prev && prev.ok && character.careerMode && character.autoLogCareer !== false) {
      try {
        const nextSh = window.SR5Calculator.compute(character);
        const nDiff = nextSh.budgets.nuyen.spent - prev.nuyen;
        const kDiff = nextSh.budgets.karma.totalSpent - prev.karma;
        if (nDiff !== 0 || kDiff !== 0) {
          character.careerLedger = character.careerLedger || [];
          character.careerLedger.unshift({
            date: new Date().toISOString().slice(0, 10),
            note: detectAutoLogReason(prev, character, nDiff, kDiff),
            karma: 0,
            nuyen: 0,
            displayKarma: -kDiff,
            displayNuyen: -nDiff,
            autoLogged: true
          });
        }
      } catch (e) { console.warn("AppStore autoLog warning:", e); }
    }

    notify();
  }

  function setView(v) { currentView = v; saveSession(); notify(); }
  function setBuilderTab(t) { builderTab = t; saveSession(); notify(); }

  function exportJson() {
    const computed = window.SR5Calculator.compute(character);
    const blob = new Blob([JSON.stringify({ format: "SixthWorldNexus.v4", schemaVersion: window.SR5Schema.CURRENT_SCHEMA_VERSION, character, computed }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${(character.name || "runner").toLowerCase().replace(/[^a-z0-9]+/g, "_")}.swn.json`;
    a.click();
  }

  return {
    subscribe, init, newBlankRunner, loadArchetype, loadFromRoster, deleteFromRoster,
    cloneCharacter, undo, redo,
    canUndo() { return undoStack.length > 0; },
    canRedo() { return redoStack.length > 0; },
    hasSavedSession() { return hasSavedSession; },
    deleteWithConfirm, resetWholeCharacter, resetSection,
    importJsonFile,
    CURRENT_SCHEMA_VERSION: window.SR5Schema.CURRENT_SCHEMA_VERSION,
    migrateCharacterState: window.SR5Schema.migrateCharacterState, update, setView, setBuilderTab, exportJson,
    getState() { return character; },
    get state() { return character; },
    get roster() { return roster; },
    get view() { return currentView; },
    get tab() { return builderTab; }
  };
})();

/**
 * SIXTH WORLD NEXUS M3 FLOATING TOOLTIP ENGINE (DESKTOP + MOBILE TOUCH / LONG-PRESS / ? INFO MODE)
 * 100% Offline, viewport-clamped on desktop, docked bottom sheet on mobile (<= 768px).
 */
window.SR5Tooltip = (function() {
  let tipEl = null;
  let textEl = null;
  let activeTarget = null;
  let initialized = false;
  let inspectMode = false;

  // Touch & long-press state
  let lastTouchTime = 0;
  let lastShowTime = 0;
  let touchStartX = 0;
  let touchStartY = 0;
  let touchMoved = false;
  let touchHost = null;
  let longPressTimer = null;
  let longPressFired = false;
  let suppressNextClickUntil = 0;

  const LONG_PRESS_MS = 400;
  const MOVE_CANCEL_PX = 10;

  function isMobileViewport() {
    return (window.innerWidth || document.documentElement.clientWidth || 1024) <= 768;
  }

  function ensureEl() {
    if (!tipEl && document.body) {
      tipEl = document.getElementById("m3-global-tooltip");
      if (!tipEl) {
        tipEl = document.createElement("div");
        tipEl.id = "m3-global-tooltip";
        tipEl.setAttribute("role", "tooltip");
        document.body.appendChild(tipEl);
      }
      if (!tipEl.querySelector(".m3-tip-text")) {
        tipEl.innerHTML = "";
        textEl = document.createElement("span");
        textEl.className = "m3-tip-text";
        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.className = "m3-tip-close";
        closeBtn.setAttribute("aria-label", "Close tooltip");
        closeBtn.innerHTML = "&times;";
        closeBtn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          hide();
        });
        tipEl.appendChild(textEl);
        tipEl.appendChild(closeBtn);
      } else {
        textEl = tipEl.querySelector(".m3-tip-text");
      }
    }
    return tipEl;
  }

  function isInspectBtn(node) {
    return Boolean(node && node.nodeType === 1 && node.closest && node.closest("[data-tip-inspect-btn]"));
  }

  function isInsideTooltip(node) {
    return Boolean(node && node.nodeType === 1 && node.closest && node.closest("#m3-global-tooltip"));
  }

  function isInteractive(el) {
    if (!el || el.nodeType !== 1) return false;
    return Boolean(el.closest("button, a, input, select, textarea, label, [onclick]"));
  }

  function extractText(el) {
    if (!el || el.nodeType !== 1) return "";
    if (el instanceof SVGElement) return "";
    if (el.hasAttribute("data-tip-inspect-btn")) return "";
    let txt = el.getAttribute("data-tip");
    const nativeTitle = el.getAttribute("title");
    if (nativeTitle) {
      if (!txt) {
        txt = nativeTitle;
        el.setAttribute("data-tip", nativeTitle);
      }
      el.removeAttribute("title");
    }
    return (txt || "").trim();
  }

  function findTipHost(startNode) {
    let cur = startNode && startNode.nodeType === 1 ? startNode : startNode?.parentElement;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      if (!(cur instanceof SVGElement) && !cur.hasAttribute("data-tip-inspect-btn")) {
        if (cur.hasAttribute("data-tip") || cur.hasAttribute("title")) {
          const txt = extractText(cur);
          if (txt) return { el: cur, text: txt };
        }
      }
      cur = cur.parentElement;
    }
    return null;
  }

  function positionAtCursor(clientX, clientY) {
    const box = ensureEl();
    if (!box || box.classList.contains("mobile-sheet")) return;
    const pad = 10;
    const offsetX = 14;
    const offsetY = 18;
    const br = box.getBoundingClientRect();
    const vw = window.innerWidth || document.documentElement.clientWidth || 1024;
    const vh = window.innerHeight || document.documentElement.clientHeight || 768;

    let left = clientX + offsetX;
    if (left + br.width > vw - pad) left = clientX - br.width - offsetX;
    left = Math.max(pad, Math.min(vw - br.width - pad, left));

    let top = clientY + offsetY;
    if (top + br.height > vh - pad) top = clientY - br.height - 12;
    top = Math.max(pad, Math.min(vh - br.height - pad, top));

    box.style.left = Math.round(left) + "px";
    box.style.top = Math.round(top) + "px";
  }

  function showFor(el, text, preferSheet, mouseEvt) {
    const box = ensureEl();
    if (!box || !textEl) return;
    activeTarget = el || null;
    lastShowTime = Date.now();
    textEl.textContent = text;

    const useSheet = Boolean(preferSheet || isMobileViewport());
    box.classList.toggle("mobile-sheet", useSheet);

    if (useSheet) {
      box.style.left = "";
      box.style.top = "";
      box.style.visibility = "";
      box.classList.add("visible");
      return;
    }

    if (!el || !el.isConnected) return;

    if (mouseEvt && typeof mouseEvt.clientX === "number") {
      box.style.visibility = "";
      box.classList.add("visible");
      positionAtCursor(mouseEvt.clientX, mouseEvt.clientY);
      return;
    }

    box.classList.remove("visible");
    box.style.visibility = "hidden";
    box.style.left = "0px";
    box.style.top = "0px";

    const pad = 8;
    const tr = el.getBoundingClientRect();
    const br = box.getBoundingClientRect();
    const vw = window.innerWidth || document.documentElement.clientWidth || 1024;
    const vh = window.innerHeight || document.documentElement.clientHeight || 768;

    let left = tr.left + (tr.width / 2) - (br.width / 2);
    left = Math.max(pad, Math.min(vw - br.width - pad, left));

    let top = tr.bottom + 8;
    if (top + br.height > vh - pad) {
      const above = tr.top - br.height - 8;
      top = above >= pad ? above : Math.max(pad, vh - br.height - pad);
    }

    box.style.left = Math.round(left) + "px";
    box.style.top = Math.round(top) + "px";
    box.style.visibility = "";
    box.classList.add("visible");
  }

  function hide() {
    activeTarget = null;
    if (tipEl) tipEl.classList.remove("visible");
  }

  function syncInspectButtons() {
    document.body.classList.toggle("tip-inspect-mode", inspectMode);
    document.querySelectorAll("[data-tip-inspect-btn]").forEach(btn => {
      btn.setAttribute("aria-pressed", inspectMode ? "true" : "false");
    });
  }

  function toggleInspectMode(forceVal) {
    inspectMode = typeof forceVal === "boolean" ? forceVal : !inspectMode;
    syncInspectButtons();
    if (inspectMode) {
      showFor(null, "Info Mode ON: Tap any highlighted stat, badge or button to read its SR5 rule without triggering actions. Tap ? Info again to exit.", true);
    } else {
      hide();
    }
  }

  function isInspectMode() {
    return inspectMode;
  }

  function clearLongPress() {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }
  }

  function init() {
    if (initialized) return;
    initialized = true;

    // Desktop hover + live cursor-following mousemove
    document.addEventListener("mouseover", (e) => {
      if (inspectMode || Date.now() - lastTouchTime < 800 || isMobileViewport()) return;
      const found = findTipHost(e.target);
      if (!found) {
        if (activeTarget) hide();
        return;
      }
      showFor(found.el, found.text, false, e);
    }, true);

    document.addEventListener("mousemove", (e) => {
      if (inspectMode || Date.now() - lastTouchTime < 800 || isMobileViewport()) return;
      const found = findTipHost(e.target);
      if (!found) {
        if (activeTarget) hide();
        return;
      }
      if (activeTarget !== found.el || textEl?.textContent !== found.text || !tipEl?.classList.contains("visible")) {
        showFor(found.el, found.text, false, e);
      } else {
        positionAtCursor(e.clientX, e.clientY);
      }
    }, { capture: true, passive: true });

    document.addEventListener("mouseout", (e) => {
      if (inspectMode || Date.now() - lastTouchTime < 800 || isMobileViewport()) return;
      if (!activeTarget) return;
      const rel = e.relatedTarget;
      if (rel && activeTarget.contains(rel)) return;
      const next = findTipHost(rel);
      if (next) showFor(next.el, next.text, false, e);
      else hide();
    }, true);

    document.documentElement.addEventListener("mouseleave", () => {
      if (!inspectMode) hide();
    });

    document.addEventListener("focusin", (e) => {
      if (Date.now() - lastTouchTime < 800 || isMobileViewport()) return;
      const found = findTipHost(e.target);
      if (found) showFor(found.el, found.text, false);
    }, true);

    document.addEventListener("focusout", () => {
      if (Date.now() - lastTouchTime < 800 || isMobileViewport()) return;
      hide();
    }, true);

    // Touch: passive tap + active long-press (400ms)
    document.addEventListener("touchstart", (e) => {
      lastTouchTime = Date.now();
      clearLongPress();
      longPressFired = false;
      touchMoved = false;
      touchHost = null;

      if (isInsideTooltip(e.target) || isInspectBtn(e.target)) return;

      const t = e.touches && e.touches[0];
      if (!t) return;
      touchStartX = t.clientX;
      touchStartY = t.clientY;

      const found = findTipHost(e.target);
      if (!found) {
        if (!inspectMode) hide();
        return;
      }
      touchHost = found;

      // Normal mode: long-press on interactive controls (buttons/selects/inputs)
      if (!inspectMode && isInteractive(found.el)) {
        longPressTimer = setTimeout(() => {
          longPressTimer = null;
          if (touchMoved || !touchHost) return;
          longPressFired = true;
          suppressNextClickUntil = Date.now() + 800;
          if (navigator.vibrate) {
            try { navigator.vibrate(15); } catch (_) {}
          }
          showFor(touchHost.el, touchHost.text, true);
        }, LONG_PRESS_MS);
      }
    }, { capture: true, passive: true });

    document.addEventListener("touchmove", (e) => {
      const t = e.touches && e.touches[0];
      if (!t) return;
      const dx = t.clientX - touchStartX;
      const dy = t.clientY - touchStartY;
      if (Math.hypot(dx, dy) > MOVE_CANCEL_PX) {
        touchMoved = true;
        clearLongPress();
      }
    }, { capture: true, passive: true });

    document.addEventListener("touchend", () => {
      lastTouchTime = Date.now();
      clearLongPress();
      if (longPressFired) return;
      if (!touchMoved && touchHost && !inspectMode && !isInteractive(touchHost.el)) {
        const alreadyVisible = tipEl && tipEl.classList.contains("visible") && activeTarget === touchHost.el;
        if (alreadyVisible) hide();
        else showFor(touchHost.el, touchHost.text, true);
      }
    }, { capture: true, passive: true });

    document.addEventListener("touchcancel", () => {
      clearLongPress();
      touchHost = null;
    }, { capture: true, passive: true });

    // Prevent native long-press menu on tooltip elements on mobile
    document.addEventListener("contextmenu", (e) => {
      if ((isMobileViewport() || Date.now() - lastTouchTime < 1000) && findTipHost(e.target)) {
        e.preventDefault();
      }
    }, true);

    // Block select/input pickers in ? Info mode (without blocking scroll)
    document.addEventListener("mousedown", (e) => {
      if (isInsideTooltip(e.target) || isInspectBtn(e.target)) return;
      if (inspectMode) {
        const found = findTipHost(e.target);
        if (found) {
          e.preventDefault();
          e.stopPropagation();
        }
        return;
      }
      if (!isMobileViewport() && Date.now() - lastTouchTime >= 800) {
        hide();
      }
    }, true);

    // Click interceptor for long-press suppression & ? Info mode
    document.addEventListener("click", (e) => {
      if (isInsideTooltip(e.target) || isInspectBtn(e.target)) return;

      if (Date.now() < suppressNextClickUntil) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }

      if (inspectMode) {
        const found = findTipHost(e.target);
        if (found) {
          e.preventDefault();
          e.stopPropagation();
          showFor(found.el, found.text, true);
        } else {
          hide();
        }
      }
    }, true);

    document.addEventListener("scroll", () => {
      if (Date.now() - lastShowTime < 250) return;
      hide();
    }, { capture: true, passive: true });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        if (inspectMode) toggleInspectMode(false);
        else hide();
      }
    }, true);

    if (window.AppStore && typeof window.AppStore.subscribe === "function") {
      window.AppStore.subscribe(() => {
        if (!inspectMode) hide();
        syncInspectButtons();
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  return { hide, init, toggleInspectMode, isInspectMode };
})();

/**
 * SIXTH WORLD NEXUS NIVÅ 1.4: STANDARDIZED UI PRIMITIVES & FORMATTING CONTRACT
 */
window.SR5UiPrimitives = (function() {
  const esc = (s) => (window.escHtml ? window.escHtml(s) : String(s ?? ""));

  function formatNuyen(val) {
    const n = Math.round(Number(val || 0));
    return `${n.toLocaleString("en-US")}¥`;
  }

  function formatRating(val) {
    const n = Number(val || 0);
    return n > 0 ? `R${n}` : "—";
  }

  function formatDice(val) {
    const n = Math.max(0, Math.round(Number(val || 0)));
    return `${n}d6`;
  }

  function formatDate(isoOrDate) {
    if (!isoOrDate) return "—";
    const s = String(isoOrDate);
    return s.length >= 10 ? s.slice(0, 10) : s;
  }

  function emptyState(opts) {
    const o = opts || {};
    const icon = esc(o.icon || "∅");
    const title = esc(o.title || "Nothing here yet");
    const desc = esc(o.description || "");
    const btn = (o.actionLabel && o.actionOnclick)
      ? `<button type="button" onclick="${o.actionOnclick}" class="md-btn-tonal py-1.5 px-3 text-xs shrink-0">${esc(o.actionLabel)}</button>`
      : "";
    if (o.compact) {
      return `
        <div class="swn-empty-state is-compact">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="swn-empty-icon mono" aria-hidden="true">${icon}</span>
            <div class="min-w-0">
              <div class="swn-empty-title truncate">${title}</div>
              ${desc ? `<div class="swn-empty-desc truncate">${desc}</div>` : ""}
            </div>
          </div>
          ${btn}
        </div>
      `;
    }
    return `
      <div class="swn-empty-state">
        <span class="swn-empty-icon mono" aria-hidden="true">${icon}</span>
        <div class="swn-empty-title">${title}</div>
        ${desc ? `<div class="swn-empty-desc">${desc}</div>` : ""}
        ${btn ? `<div class="pt-1">${btn}</div>` : ""}
      </div>
    `;
  }

  function loadingState(label = "Loading data...", lines = 3) {
    const widths = ["70%", "100%", "85%", "60%"];
    const bars = Array.from({ length: Math.max(1, Math.min(6, lines)) }, (_, i) =>
      `<div class="swn-skeleton-line" style="width:${widths[i % widths.length]};"></div>`
    ).join("");
    return `
      <div class="swn-state-loading" role="status" aria-busy="true">
        <div class="md-overline text-[10px]">${esc(label)}</div>
        ${bars}
      </div>
    `;
  }

  function statusBanner(type, message, opts) {
    const o = opts || {};
    const t = ["success", "warning", "error", "info", "unsaved"].includes(type) ? type : "info";
    const btn = (o.actionLabel && o.actionOnclick)
      ? `<button type="button" onclick="${o.actionOnclick}" class="md-btn-outlined py-0.5 px-2.5 text-xs shrink-0">${esc(o.actionLabel)}</button>`
      : "";
    return `
      <div class="swn-state-banner is-${t}" role="${t === "error" ? "alert" : "status"}">
        <div class="min-w-0">${o.title ? `<b>${esc(o.title)}:</b> ` : ""}${esc(message)}</div>
        ${btn}
      </div>
    `;
  }

  function errorState(message, retryOnclick) {
    return statusBanner("error", message || "An unexpected error occurred.", {
      title: "Error",
      actionLabel: retryOnclick ? "Retry" : "",
      actionOnclick: retryOnclick || ""
    });
  }

  function stateBadge(state, label) {
    const map = {
      ok: "swn-status-ok",
      success: "swn-status-ok",
      warn: "swn-status-warn",
      warning: "swn-status-warn",
      unsaved: "swn-status-warn",
      error: "swn-status-danger",
      danger: "swn-status-danger",
      neutral: "swn-status-neutral",
      disabled: "swn-status-neutral swn-state-disabled"
    };
    const cls = map[state] || "swn-status-neutral";
    return `<span class="swn-status-tag ${cls} mono">${esc(label || state)}</span>`;
  }

  return { emptyState, loadingState, statusBanner, errorState, stateBadge, formatNuyen, formatRating, formatDice, formatDate };
})();
