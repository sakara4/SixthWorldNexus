/**
 * Sixth World Nexus – Webbläsarsäker katalogladdare och filtrering (utan node:fs/node:path)
 * Speglar engine/core/rule_graph_browser_loader.js för moduler som körs i både webbläsare och Node.
 */

function normalizeKey(str) {
  return String(str ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

/**
 * Webbläsarvariant av loadDatabase (laddar via fetch() utan Node-fs).
 */
export async function loadDatabaseFromFetch(baseUrl = "./database", fetchImpl = globalThis.fetch) {
  const cleanBase = String(baseUrl).replace(/\/+$/, "");
  const manifestRes = await fetchImpl(`${cleanBase}/manifest.json`);
  if (!manifestRes.ok) {
    throw new Error(`Kunde inte hämta ${cleanBase}/manifest.json (HTTP ${manifestRes.status})`);
  }
  const manifest = await manifestRes.json();
  const domains = {};
  const shardFiles = Array.isArray(manifest.shards) ? [...manifest.shards].sort() : [];

  for (const relFile of shardFiles) {
    const res = await fetchImpl(`${cleanBase}/${relFile}`);
    if (!res.ok) {
      throw new Error(`Kunde inte hämta katalogshard ${relFile} (HTTP ${res.status})`);
    }
    const shard = await res.json();
    const domainName = shard.domain || relFile.split("/").pop().replace(/\.json$/i, "");
    const collections = {};
    for (const [k, v] of Object.entries(shard)) {
      if (Array.isArray(v)) collections[k] = v;
    }
    domains[domainName] = collections;
  }

  return Object.freeze({
    schemaVersion: manifest.schemaVersion ?? "1.0",
    manifest,
    domains
  });
}

/**
 * Filtrerar en laddad katalogdatabas så att endast poster från profilens aktiverade böcker ingår.
 */
export function filterDatabaseByProfile(db, compiledProfile) {
  if (!compiledProfile || typeof compiledProfile !== "object") {
    throw new TypeError("filterDatabaseByProfile kräver en giltig kompilerad profil (fail-closed).");
  }
  const enabledSet = compiledProfile.effectiveBookIds instanceof Set
    ? compiledProfile.effectiveBookIds
    : compiledProfile.enabledBookIds instanceof Set
      ? compiledProfile.enabledBookIds
      : new Set(
        (compiledProfile.enabledBooks || []).map((b) => (typeof b === "string" ? b : b?.bookId)).filter(Boolean)
      );

  const filteredDomains = {};
  for (const [domainName, collections] of Object.entries(db.domains || {})) {
    const outCol = {};
    for (const [colName, arr] of Object.entries(collections)) {
      if (!Array.isArray(arr)) continue;
      outCol[colName] = arr.filter((item) => enabledSet.has(item.bookId));
    }
    filteredDomains[domainName] = outCol;
  }

  return Object.freeze({
    schemaVersion: db.schemaVersion,
    manifest: db.manifest,
    domains: filteredDomains
  });
}

/**
 * Slår upp en katalogpost på id eller skiftlägesokänsligt namn inom en domän (eller alla domäner).
 */
export function findCatalogItem(db, domainName, query) {
  if (!db?.domains || !query) return null;
  const qNorm = normalizeKey(query);
  const domainsToSearch = domainName
    ? (db.domains[domainName] ? [[domainName, db.domains[domainName]]] : [])
    : Object.entries(db.domains);

  // Pass 1: Exakt match på id först så namn aldrig skuggar ett exakt id
  for (const [, collections] of domainsToSearch) {
    for (const arr of Object.values(collections)) {
      if (!Array.isArray(arr)) continue;
      for (const item of arr) {
        if (item.id === query) {
          return item;
        }
      }
    }
  }
  // Pass 2: Exakt match på normaliserat namn
  for (const [, collections] of domainsToSearch) {
    for (const arr of Object.values(collections)) {
      if (!Array.isArray(arr)) continue;
      for (const item of arr) {
        if (normalizeKey(item.name) === qNorm) {
          return item;
        }
      }
    }
  }
  return null;
}

/**
 * Returnerar sammanfattande statistik per shard och totalt.
 */
export function summarizeDatabase(db) {
  const byDomain = {};
  let totalRecords = 0;
  for (const [domainName, collections] of Object.entries(db.domains || {})) {
    let domainTotal = 0;
    const cols = {};
    for (const [colName, arr] of Object.entries(collections)) {
      if (!Array.isArray(arr)) continue;
      cols[colName] = arr.length;
      domainTotal += arr.length;
    }
    byDomain[domainName] = { total: domainTotal, collections: cols };
    totalRecords += domainTotal;
  }
  return {
    shardCount: Object.keys(byDomain).length,
    totalRecords,
    byDomain
  };
}
