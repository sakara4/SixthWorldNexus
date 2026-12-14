/**
 * Sixth World Nexus – Webbläsarsäker laddare för uppdelad regelgraf (`rule_graph/`).
 *
 * Inga Node-beroenden. Läser `manifest.json` och hämtar alla shard-filer för
 * ankarpunkter och regler parallellt via `fetch`.
 */

async function fetchJson(url, fetchFn) {
  const res = await fetchFn(url);
  if (!res.ok) {
    throw new Error(`Kunde inte ladda ${url} (${res.status})`);
  }
  return res.json();
}

async function fetchOptionalJson(url, fetchFn) {
  const res = await fetchFn(url);
  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    throw new Error(`Kunde inte ladda ${url} (${res.status})`);
  }
  return res.json();
}

export async function loadRuleGraphFromFetch(baseUrl, fetchFn = globalThis.fetch) {
  const cleanBase = String(baseUrl).replace(/\/+$/, "");
  const manifest = await fetchJson(`${cleanBase}/manifest.json`, fetchFn);

  const anchorPaths = Array.isArray(manifest.anchors) ? manifest.anchors : [];
  const rulePaths = Array.isArray(manifest.rules) ? manifest.rules : [];

  const [anchorDocs, ruleDocs, conflicts, sources] = await Promise.all([
    Promise.all(
      anchorPaths.map(async (rel) => {
        const doc = await fetchJson(`${cleanBase}/${rel}`, fetchFn);
        if (!doc || !Array.isArray(doc.anchors)) {
          throw new Error(`Ogiltig shard-fil "${rel}": saknar array "anchors".`);
        }
        return doc;
      })
    ),
    Promise.all(
      rulePaths.map(async (rel) => {
        const doc = await fetchJson(`${cleanBase}/${rel}`, fetchFn);
        if (!doc || !Array.isArray(doc.rules)) {
          throw new Error(`Ogiltig shard-fil "${rel}": saknar array "rules".`);
        }
        return doc;
      })
    ),
    fetchJson(`${cleanBase}/source_conflicts.json`, fetchFn),
    fetchOptionalJson(`${cleanBase}/source_registry.json`, fetchFn)
  ]);

  return {
    anchors: {
      schemaVersion: "1.1",
      anchors: anchorDocs.flatMap((doc) => doc.anchors)
    },
    rules: {
      schemaVersion: "1.0",
      rules: ruleDocs.flatMap((doc) => doc.rules)
    },
    conflicts,
    sources
  };
}
