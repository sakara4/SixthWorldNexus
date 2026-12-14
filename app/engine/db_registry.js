/**
 * SIXTH WORLD NEXUS ENGINE - MODULE 1: O(1) DATABASE & BOOK REGISTRY (v2)
 */
window.SR5Registry = (function() {
  const indexes = {
    byId: new Map(),
    byDomainName: new Map(),
    metatypesByName: new Map(),
    skillsByName: new Map(),
    cyberGradesByName: new Map(),
    bioGradesByName: new Map(),
    prioritiesByCatVal: new Map()
  };

  let rawDB = null;
  let initialized = false;

  function ensureArray(val) {
    if (val === undefined || val === null) return [];
    return Array.isArray(val) ? val : [val];
  }

  function isPlayableItem(item) {
    if (!item || typeof item !== "object" || "hide" in item) return false;
    const nm = String(item.name || "");
    return Boolean(nm && !nm.startsWith("ID ERROR") && nm !== "Essence Hole" && nm !== "None");
  }

  function init(masterDb) {
    const t0 = performance.now();
    rawDB = masterDb || window.SR5_MASTER_DB;
    if (!rawDB || !rawDB.domains) throw new Error("SR5_MASTER_DB not loaded.");

    for (const [domain, collections] of Object.entries(rawDB.domains)) {
      for (const [colName, items] of Object.entries(collections)) {
        const list = ensureArray(items);
        const nameMap = new Map();
        indexes.byDomainName.set(`${domain}.${colName}`, nameMap);
        for (const item of list) {
          if (item && typeof item === "object") {
            if (item.id) indexes.byId.set(String(item.id), item);
            if (item.name) nameMap.set(String(item.name).toLowerCase(), item);
          }
        }
      }
    }

    // Pass 1: Register all top-level base metatypes first
    const allBaseMetas = getCollection("metatypes", "metatypes", true);
    const baseMetaNames = new Set();
    for (const m of allBaseMetas) {
      const k = String(m.name).toLowerCase();
      indexes.metatypesByName.set(k, m);
      baseMetaNames.add(k);
    }
    // Pass 2: Register metavariants without letting Shapeshifter forms overwrite base metatypes
    for (const m of allBaseMetas) {
      const isShifter = m.category === "Shapeshifter" || /shapeshifter/i.test(m.name || "");
      const variants = m.metavariants?.metavariant ? ensureArray(m.metavariants.metavariant) : [];
      for (const v of variants) {
        if (!v || !v.name) continue;
        if (v.id) indexes.byId.set(String(v.id), { ...v, _parentMetatype: m.name });
        const vKey = String(v.name).toLowerCase();
        const compositeKey = `${String(m.name).toLowerCase()} (${vKey})`;
        indexes.metatypesByName.set(compositeKey, { ...v, name: `${m.name} (${v.name})`, _rawVariantName: v.name, _parentMetatype: m.name });
        if (!isShifter && !baseMetaNames.has(vKey)) {
          indexes.metatypesByName.set(vKey, { ...v, _parentMetatype: m.name });
        }
      }
    }

    for (const s of getCollection("skills", "skills", true)) {
      indexes.skillsByName.set(String(s.name).toLowerCase(), s);
    }
    for (const g of getCollection("cyberware", "grades", true)) {
      indexes.cyberGradesByName.set(String(g.name).toLowerCase(), g);
    }
    for (const g of getCollection("bioware", "grades", true)) {
      indexes.bioGradesByName.set(String(g.name).toLowerCase(), g);
    }
    for (const p of getCollection("priorities", "priorities", true)) {
      if (p.category && p.value) {
        const table = p.gameplayoption || p.prioritytable || "Standard";
        indexes.prioritiesByCatVal.set(`${table}:${p.category}:${p.value}`, p);
      }
    }

    initialized = true;
    if (window.SR5CustomItemBuilder && typeof window.SR5CustomItemBuilder.syncAllToRegistry === "function") {
      window.SR5CustomItemBuilder.syncAllToRegistry();
    }
    return { elapsedMs: Number((performance.now() - t0).toFixed(2)), totalIndexedIds: indexes.byId.size };
  }

  // NIVA1C_BOOK_FILTER: Check if item's sourcebook is enabled on active character
  function isBookEnabled(sourceCode) {
    if (!sourceCode) return true;
    const code = String(sourceCode).toUpperCase();
    if (code === "SR5") return true;
    const disabled = window.AppStore?.state?.disabledBooks;
    if (!Array.isArray(disabled) || disabled.length === 0) return true;
    return !disabled.includes(code);
  }

  function getCollection(domain, colName, includeHidden = false) {
    if (!rawDB || !rawDB.domains[domain]) return [];
    const list = ensureArray(rawDB.domains[domain][colName]);
    if (includeHidden || domain === "books" || domain === "priorities" || domain === "licenses") return list;
    return list.filter(item => isPlayableItem(item) && isBookEnabled(item.source));
  }

  function getById(id) { return indexes.byId.get(String(id)) || null; }

  function getByName(domain, colName, name) {
    if (!name) return null;
    const map = indexes.byDomainName.get(`${domain}.${colName}`);
    return map ? (map.get(String(name).toLowerCase()) || null) : null;
  }

  function getMetatype(nameOrId) {
    if (!nameOrId) return null;
    return indexes.byId.get(String(nameOrId)) || indexes.metatypesByName.get(String(nameOrId).toLowerCase()) || null;
  }

  function getSkill(nameOrId) {
    if (!nameOrId) return null;
    return indexes.byId.get(String(nameOrId)) || indexes.skillsByName.get(String(nameOrId).toLowerCase()) || null;
  }

    function getGrade(type, gradeName) {
    const key = String(gradeName || "Standard").toLowerCase();
    const found = type === "bioware" ? indexes.bioGradesByName.get(key) : indexes.cyberGradesByName.get(key);
    if (found) return found;
    if (key.includes("greyware")) return { name: "Greyware", ess: 0.9, cost: 1.4, avail: 2 };
    return { name: "Standard", ess: 1.0, cost: 1.0, avail: 0 };
  }

  function getPriorityRow(category, letter, gameplayLevel = "Standard") {
    return indexes.prioritiesByCatVal.get(`${gameplayLevel}:${category}:${letter}`)
        || indexes.prioritiesByCatVal.get(`Standard:${category}:${letter}`)
        || null;
  }

  function registerCustomItem(domain, colName, item) {
    if (!rawDB || !rawDB.domains?.[domain] || !item || !item.id || !item.name) return false;
    const arr = rawDB.domains[domain][colName];
    if (!Array.isArray(arr)) return false;
    const existingIdx = arr.findIndex(x => x && String(x.id) === String(item.id));
    if (existingIdx >= 0) arr[existingIdx] = item;
    else arr.push(item);
    indexes.byId.set(String(item.id), item);
    const nameMap = indexes.byDomainName.get(`${domain}.${colName}`);
    if (nameMap) nameMap.set(String(item.name).toLowerCase(), item);
    return true;
  }

  function removeCustomItem(domain, colName, itemId) {
    if (!rawDB || !rawDB.domains?.[domain] || !itemId) return false;
    const arr = rawDB.domains[domain][colName];
    if (!Array.isArray(arr)) return false;
    const idx = arr.findIndex(x => x && String(x.id) === String(itemId));
    if (idx < 0) return false;
    const [removed] = arr.splice(idx, 1);
    indexes.byId.delete(String(itemId));
    const nameMap = indexes.byDomainName.get(`${domain}.${colName}`);
    if (nameMap && removed?.name) nameMap.delete(String(removed.name).toLowerCase());
    return true;
  }

  return {
    registerCustomItem, removeCustomItem,
    init, ensureArray, isPlayableItem, isBookEnabled, getCollection, getById, getByName,
    getMetatype, getSkill, getGrade, getPriorityRow,
    get isReady() { return initialized; }
  };
})();
