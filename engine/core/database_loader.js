/**
 * Sixth World Nexus – Modulär katalogladdare (database/*.json)
 *
 * Noll externa beroenden, deterministisk, fail-closed:
 * - Laddar database/manifest.json och samtliga domänshards i deterministisk ordning.
 * - Validerar manifestintegritet, obligatoriska fält (id, name, bookId) och giltiga källböcker
 *   mot rule_graph/source_registry.json.
 * - Återexporterar webbläsarsäkra hjälpare från database_browser_loader.js.
 */
import { readFileSync, existsSync, readdirSync } from "node:fs";
import path from "node:path";

export {
  filterDatabaseByProfile,
  findCatalogItem,
  loadDatabaseFromFetch,
  summarizeDatabase
} from "./database_browser_loader.js";

/**
 * Laddar hela katalogdatabasen från disk via database/manifest.json.
 */
export function loadDatabase(rootDir = process.cwd()) {
  const dbDir = path.join(rootDir, "database");
  const manifestPath = path.join(dbDir, "manifest.json");
  if (!existsSync(manifestPath)) {
    throw new Error(`Saknar database/manifest.json på ${manifestPath}`);
  }
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const domains = {};
  const shardFiles = Array.isArray(manifest.shards) ? [...manifest.shards].sort() : [];

  for (const relFile of shardFiles) {
    const fullPath = path.join(dbDir, relFile);
    if (!existsSync(fullPath)) {
      throw new Error(`Manifestet pekar på saknad katalogshard: ${relFile}`);
    }
    const shard = JSON.parse(readFileSync(fullPath, "utf8"));
    const domainName = shard.domain || path.basename(relFile, ".json");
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
 * Validerar database/manifest.json mot disk och mot rule_graph/source_registry.json.
 */
export function validateDatabaseManifest(rootDir = process.cwd()) {
  const errors = [];
  const dbDir = path.join(rootDir, "database");
  const manifestPath = path.join(dbDir, "manifest.json");
  if (!existsSync(manifestPath)) {
    return { ok: false, errors: ["Saknar database/manifest.json."] };
  }

  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const declared = new Set(Array.isArray(manifest.shards) ? manifest.shards : []);
  const onDisk = new Set(
    readdirSync(dbDir)
      .filter((f) => f.endsWith(".json") && f !== "manifest.json")
  );

  for (const f of declared) {
    if (!onDisk.has(f)) errors.push(`Saknad shard-fil på disk: database/${f}`);
  }
  for (const f of onDisk) {
    if (!declared.has(f)) errors.push(`Oregistrerad shard-fil på disk (saknas i manifest.json): database/${f}`);
  }

  const regPath = path.join(rootDir, "rule_graph/source_registry.json");
  const validBooks = new Set();
  if (!existsSync(regPath)) {
    errors.push("Saknar rule_graph/source_registry.json – kan inte validera bookId (fail-closed).");
  } else {
    const reg = JSON.parse(readFileSync(regPath, "utf8"));
    for (const s of (reg.sources || [])) {
      if (s?.bookId) validBooks.add(s.bookId);
    }
    if (validBooks.size === 0) {
      errors.push("rule_graph/source_registry.json saknar källböcker (fail-closed).");
    }
  }

  const seenGlobalIds = new Map();
  let totalRecords = 0;
  for (const f of declared) {
    const full = path.join(dbDir, f);
    if (!existsSync(full)) continue;
    const shard = JSON.parse(readFileSync(full, "utf8"));
    for (const [col, arr] of Object.entries(shard)) {
      if (!Array.isArray(arr)) continue;
      for (const item of arr) {
        totalRecords += 1;
        if (!item?.id || typeof item.id !== "string") {
          errors.push(`Post saknar sträng-id i ${f} -> ${col}`);
        } else {
          if (seenGlobalIds.has(item.id)) {
            errors.push(`Duplicerat id "${item.id}" i ${f} -> ${col} (redan definierat i ${seenGlobalIds.get(item.id)})`);
          } else {
            seenGlobalIds.set(item.id, `${f} -> ${col}`);
          }
        }
        if (!item?.name || typeof item.name !== "string") {
          errors.push(`Post "${item?.id}" saknar name i ${f} -> ${col}`);
        }
        if (validBooks.size > 0 && !validBooks.has(item?.bookId)) {
          errors.push(`Post "${item?.name}" i ${f} -> ${col} har ogiltigt bookId "${item?.bookId}".`);
        }
      }
    }
  }

  if (typeof manifest.totalRecords === "number" && manifest.totalRecords !== totalRecords) {
    errors.push(`manifest.totalRecords anger ${manifest.totalRecords}, men ${totalRecords} poster räknades i shard-filerna.`);
  }

  return { ok: errors.length === 0, errors };
}
