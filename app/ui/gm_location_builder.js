/**
 * SIXTH WORLD NEXUS UI - PHASE 3: LOCATION BUILDER (window.SR5GMLocationBuilder)
 * Create, save, export/import reusable SR5 locations with pre-configured
 * environmental & security parameters that load straight into GM Overwatch & Security Engine.
 */
window.SR5GMLocationBuilder = (function() {
  const STORAGE_KEY = "chummernext_gm_locations_v1";

  const LIGHT_OPTS = ["Full Light", "Partial Light", "Dim Light", "Total Darkness"];
  const VIS_OPTS = ["Clear", "Light Rain / Fog / Smoke", "Mod Rain / Fog / Smoke", "Heavy Rain / Fog / Smoke"];
  const ZONE_CODES = ["AAA", "AA", "A", "B", "C", "D", "E", "Z"];

  const DEFAULT_LOCATIONS = [
    {
      id: "loc_renraku_rd",
      name: "Renraku Regional R&D Annex",
      district: "Bellevue // Corporate Lab",
      zone: "AA", hostRating: 6, noise: 2, bgCount: 0, wardForce: 5,
      light: "Full Light", visibility: "Clear",
      notes: "Biometric elevators, Spider on VR patrol, 2x Patrol Drones in loading bay, Astral Ward around Server Vault."
    },
    {
      id: "loc_barrens_wh",
      name: "Redmond Barrens Abandoned Warehouse",
      district: "Redmond // Zone Z Turf",
      zone: "Z", hostRating: 1, noise: 4, bgCount: 2, wardForce: 0,
      light: "Dim Light", visibility: "Light Rain / Fog / Smoke",
      notes: "Static Zone (Noise 4), violent history (BG Count 2), zero HTR response, local Go-Gang lookout on roof."
    },
    {
      id: "loc_ares_penthouse",
      name: "Ares Executive Penthouse",
      district: "Downtown Seattle // Zero-Zone",
      zone: "AAA", hostRating: 8, noise: 3, bgCount: 0, wardForce: 6,
      light: "Partial Light", visibility: "Clear",
      notes: "Spam Zone (Noise 3), 3-min HTR VTOL response, pressure-plate balconies, Spirit of Air (F6) guarding skylight."
    },
    {
      id: "loc_tacoma_docks",
      name: "Tacoma Container Docks (Midnight)",
      district: "Tacoma // Smuggling Pier 14",
      zone: "C", hostRating: 3, noise: 1, bgCount: 0, wardForce: 2,
      light: "Dim Light", visibility: "Mod Rain / Fog / Smoke",
      notes: "Heavy rain (-3 vis), crane catwalks (+2 high ground), Roto-Drone sweep every 10 minutes, escape boat moored south."
    },
    {
      id: "loc_aztech_site",
      name: "Aztechnology Sub-Level Black Site",
      district: "Puyallup // Underground Bunker",
      zone: "AA", hostRating: 7, noise: 4, bgCount: 4, wardForce: 7,
      light: "Partial Light", visibility: "Clear",
      notes: "Faraday concrete walls (Noise 4), heavy dark magic BG Count 4, Force 7 Mana Barrier, neuro-stun vents in airlock."
    }
  ];

  let locations = JSON.parse(JSON.stringify(DEFAULT_LOCATIONS));
  let activeLoadedId = null;
  let editingId = null;
  let filterQuery = "";
  let playerSafeLocations = false;
  let draft = {
    name: "", district: "Seattle // Corporate", zone: "A",
    hostRating: 5, noise: 1, bgCount: 0, wardForce: 4,
    light: "Partial Light", visibility: "Clear", notes: "", secrets: ""
  };

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) locations = parsed;
      }
    } catch (_) {}
  }

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(locations)); } catch (_) {}
  }

  load();

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function rerender() {
    save();
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  function setDraft(field, val) {
    if (["hostRating", "noise", "bgCount", "wardForce"].includes(field)) {
      draft[field] = Math.max(0, Math.min(12, parseInt(val, 10) || 0));
    } else {
      draft[field] = String(val ?? "");
    }
  }

  function setFilter(q) {
    filterQuery = String(q || "");
    rerender();
  }
  function togglePlayerSafe() {
    playerSafeLocations = !playerSafeLocations;
    rerender();
  }

  function saveDraftLocation() {
    const nm = (draft.name || "").trim() || `Location #${locations.length + 1}`;
    const entry = {
      id: editingId || ("loc_" + Date.now()),
      name: nm,
      district: (draft.district || "").trim() || "Seattle Sprawl",
      zone: ZONE_CODES.includes(draft.zone) ? draft.zone : "B",
      hostRating: Math.max(0, Math.min(12, Number(draft.hostRating || 0))),
      noise: Math.max(0, Math.min(12, Number(draft.noise || 0))),
      bgCount: Math.max(0, Math.min(12, Number(draft.bgCount || 0))),
      wardForce: Math.max(0, Math.min(12, Number(draft.wardForce || 0))),
      light: draft.light || "Partial Light",
      visibility: draft.visibility || "Clear",
      notes: (draft.notes || "").trim(),
      secrets: (draft.secrets || "").trim()
    };

    if (editingId) {
      const idx = locations.findIndex(x => x.id === editingId);
      if (idx >= 0) locations[idx] = entry;
      else locations.unshift(entry);
      editingId = null;
    } else {
      locations.unshift(entry);
    }

    draft = { name: "", district: "Seattle // Corporate", zone: "A", hostRating: 5, noise: 1, bgCount: 0, wardForce: 4, light: "Partial Light", visibility: "Clear", notes: "", secrets: "" };
    rerender();
  }

  function editLocation(idx) {
    const loc = locations[idx];
    if (!loc) return;
    editingId = loc.id;
    draft = { ...loc };
    rerender();
  }

  function cancelEdit() {
    editingId = null;
    draft = { name: "", district: "Seattle // Corporate", zone: "A", hostRating: 5, noise: 1, bgCount: 0, wardForce: 4, light: "Partial Light", visibility: "Clear", notes: "" };
    rerender();
  }

  function cloneLocation(idx) {
    const src = locations[idx];
    if (!src) return;
    const copy = { ...JSON.parse(JSON.stringify(src)), id: "loc_" + Date.now(), name: `${src.name} (Copy)` };
    locations.splice(idx + 1, 0, copy);
    if (window.SR5Toast) window.SR5Toast.success(`Cloned location '${src.name}'.`);
    rerender();
  }

  function deleteLocation(idx) {
    if (idx >= 0 && idx < locations.length) {
      const removed = locations.splice(idx, 1)[0];
      if (removed && removed.id === editingId) editingId = null;
      if (removed && removed.id === activeLoadedId) activeLoadedId = null;
      rerender();
    }
  }

  function loadIntoEncounter(idx) {
    const loc = locations[idx];
    if (!loc) return;
    activeLoadedId = loc.id;

    // 1. Sync Matrix Noise, Background Count & Host Rating into GM Overwatch
    if (window.SR5GMOverwatch?.applyLocationEnv) {
      window.SR5GMOverwatch.applyLocationEnv(loc.noise, loc.bgCount, Math.max(1, loc.hostRating || 1));
    }
    // 2. Sync Facility Profile into Security & Alert Escalation Engine
    if (window.SR5GMSecurityEngine?.loadFacilityProfile) {
      window.SR5GMSecurityEngine.loadFacilityProfile({
        name: loc.name,
        zone: loc.zone,
        hostRating: loc.hostRating,
        wardForce: loc.wardForce
      });
    }
    rerender();
  }


  function exportPlayerSafeHtml() {
    const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sixth World Nexus // Player-Safe Locations Briefing</title>
<style>
  body{font-family:system-ui,-apple-system,sans-serif;background:#111318;color:#E2E2E9;max-width:860px;margin:20px auto;padding:16px;line-height:1.5}
  .card{background:#191C22;border:1px solid #444750;border-radius:14px;padding:16px;margin-bottom:12px}
  .tag{display:inline-block;background:#0B5C6E;color:#E6FAFF;border-radius:6px;padding:2px 8px;font-size:11px;font-family:monospace;font-weight:700;margin-right:6px}
  .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;font-family:monospace;font-size:12px;margin:10px 0}
  .box{background:#1F2229;border-radius:8px;padding:8px;text-align:center}
  @media print{body{background:#fff;color:#111}.card,.box{background:#fff;border:1px solid #ccc}.tag{background:#eee;color:#111;border:1px solid #999}}
</style></head><body>
  <h1>Site &amp; Environment Briefing (Player-Safe Export)</h1>
  ${locations.map(l => `
    <div class="card">
      <span class="tag">ZONE ${esc(l.zone)}</span><span class="tag">${esc(l.district)}</span>
      <h2 style="margin:6px 0 4px 0;">${esc(l.name)}</h2>
      <div class="grid">
        <div class="box">Host: <b>R${esc(l.hostRating)}</b></div>
        <div class="box">Noise: <b>-${esc(l.noise)}</b></div>
        <div class="box">BG Count: <b>-${esc(l.bgCount)}</b></div>
        <div class="box">Ward: <b>F${esc(l.wardForce)}</b></div>
      </div>
      <div style="font-family:monospace;font-size:12px;color:#B4CBD6;">Light: ${esc(l.light)} &bull; Visibility: ${esc(l.visibility)}</div>
    </div>
  `).join("")}
</body></html>`;
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "sixthworldnexus_locations_player_safe.html";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function exportJson() {
    const payload = { format: "SixthWorldNexus.Locations.v1", exportedAt: new Date().toISOString(), locations };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "sixthworldnexus_locations.json";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function importJson(inputEl) {
    const file = inputEl?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(String(ev.target.result || "{}"));
        const list = Array.isArray(data.locations) ? data.locations : (Array.isArray(data) ? data : []);
        if (!list.length) throw new Error("No locations array found.");
        list.forEach(item => {
          if (item && item.name) {
            locations.unshift({ ...item, id: "loc_" + Date.now() + Math.random() });
          }
        });
        rerender();
      } catch (err) {
        alert("Could not import locations JSON: " + err.message);
      }
      inputEl.value = "";
    };
    reader.readAsText(file);
  }

  function renderPanel(gmState) {
    const q = filterQuery.trim().toLowerCase();
    const visible = locations
      .map((loc, idx) => ({ loc, idx }))
      .filter(({ loc }) => !q || `${loc.name} ${loc.district} ${loc.zone} ${loc.notes}`.toLowerCase().includes(q));
    const activeLoc = locations.find(l => l.id === activeLoadedId) || null;

    return `
      <div class="space-y-5">
        ${activeLoc ? `
          <div class="md-card p-4 flex flex-wrap items-center justify-between gap-3" style="outline: 1px solid var(--md-primary);">
            <div class="text-xs mono">
              <span class="md-badge-primary px-2 py-0.5 font-bold mr-2">ACTIVE ENCOUNTER SITE</span>
              <b class="text-sm">${esc(activeLoc.name)}</b> (Zone ${esc(activeLoc.zone)} | Host R${activeLoc.hostRating} | Noise -${activeLoc.noise} | BG -${activeLoc.bgCount} | Ward F${activeLoc.wardForce})
            </div>
            <div class="flex flex-wrap gap-1.5">
              <button type="button" onclick="SR5GMOverwatch.setGmSubTab('tracker')" class="md-btn-tonal py-1 px-3 text-xs">Open Combat Tracker</button>
              <button type="button" onclick="SR5GMOverwatch.setGmSubTab('security')" class="md-btn-filled py-1 px-3 text-xs">Open Security &amp; HTR</button>
            </div>
          </div>
        ` : ''}

        <div class="gm-split-main">
          <!-- LEFT: SAVED LOCATIONS LIBRARY -->
          <section class="min-w-0 md-card p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b md-divider">
              <div>
                <span class="md-overline">Worldbuilding &amp; Scene Presets</span>
                <h2 class="md-headline">Location Builder (${locations.length} Saved Sites)</h2>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <button type="button" onclick="SR5GMLocationBuilder.togglePlayerSafe()" class="md-chip ${playerSafeLocations ? 'selected' : ''}">${playerSafeLocations ? '&#10003; Player-Safe View ON' : 'GM Full View'}</button>
                <button type="button" onclick="SR5GMLocationBuilder.exportPlayerSafeHtml()" class="md-btn-filled py-1.5 px-3">Player-Safe (.html)</button>
                <button type="button" onclick="SR5GMLocationBuilder.exportJson()" class="md-btn-outlined py-1.5 px-3">Export (.json)</button>
                <label class="md-btn-tonal py-1.5 px-3 cursor-pointer">
                  <span>Import (.json)</span>
                  <input type="file" accept=".json" onchange="SR5GMLocationBuilder.importJson(this)" class="hidden" />
                </label>
              </div>
            </div>

            <input type="text" value="${esc(filterQuery)}" placeholder="Filter locations by name, district, zone (AAA, Z) or notes..."
              oninput="SR5GMLocationBuilder.setFilter(this.value)" class="md-search-bar w-full" style="height:40px;" />

            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
              ${visible.map(({ loc, idx }) => {
                const isLoaded = loc.id === activeLoadedId;
                const zoneBadge = ["AAA", "AA"].includes(loc.zone) ? "md-badge-error" : (loc.zone === "Z" ? "md-badge-tertiary" : "md-badge-primary");
                return `
                  <div class="${isLoaded ? 'md-card-high' : 'md-card-inner'} p-4 flex flex-col justify-between gap-3 text-xs" style="${isLoaded ? 'outline: 1px solid var(--md-primary);' : ''}">
                    <div class="space-y-2">
                      <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0">
                          <div class="text-sm font-bold truncate">${esc(loc.name)}</div>
                          <div class="md-body-sm truncate">${esc(loc.district)}</div>
                        </div>
                        ${window.SR5Appearance?.renderZoneBadge ? window.SR5Appearance.renderZoneBadge(loc.zone) : `<span class="${zoneBadge} px-2.5 py-0.5 mono font-bold shrink-0">Zone ${esc(loc.zone)}</span>`}
                      </div>

                      <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-center mono">
                        <div class="md-card p-1.5"><div class="md-overline text-[10px]">Host</div><b style="color: var(--md-primary);">R${loc.hostRating}</b></div>
                        <div class="md-card p-1.5"><div class="md-overline text-[10px]">Noise</div><b>-${loc.noise}</b></div>
                        <div class="md-card p-1.5"><div class="md-overline text-[10px]">BG Cnt</div><b style="color: var(--md-tertiary);">-${loc.bgCount}</b></div>
                        <div class="md-card p-1.5"><div class="md-overline text-[10px]">Ward</div><b>F${loc.wardForce}</b></div>
                      </div>

                      <div class="flex flex-wrap gap-1.5 mono text-[11px]">
                        <span class="md-badge-secondary px-2 py-0.5">Light: ${esc(loc.light)}</span>
                        <span class="md-badge-secondary px-2 py-0.5">Vis: ${esc(loc.visibility)}</span>
                      </div>

                      ${!playerSafeLocations && loc.notes ? `<div class="md-body-sm leading-relaxed">${esc(loc.notes)}</div>` : ''}
                      ${!playerSafeLocations && loc.secrets ? `<div class="md-card p-2 rounded-lg" style="border-left: 3px solid var(--md-error);"><span class="md-overline block text-[10px]" style="color: var(--md-error);">GM Secrets / Twist</span><div class="mt-0.5">${esc(loc.secrets)}</div></div>` : ''}
                    </div>

                    <div class="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t md-divider">
                      <div class="flex gap-1.5">
                        <button type="button" onclick="SR5GMLocationBuilder.editLocation(${idx})" class="md-btn-outlined py-1 px-2.5 text-xs">Edit</button>
                        <button type="button" onclick="SR5GMLocationBuilder.cloneLocation(${idx})" class="md-btn-outlined py-1 px-2 text-xs">Clone</button>
                        <button type="button" onclick="SR5GMLocationBuilder.deleteLocation(${idx})" class="md-icon-btn w-7 h-7 text-xs">X</button>
                      </div>
                      <button type="button" onclick="SR5GMLocationBuilder.loadIntoEncounter(${idx})" class="${isLoaded ? 'md-btn-tonal' : 'md-btn-filled'} py-1.5 px-3 text-xs">
                        ${isLoaded ? '&#10003; Loaded in Encounter' : 'Load into Encounter &rarr;'}
                      </button>
                    </div>
                  </div>
                `;
              }).join("") || '<div class="md-body-sm p-2">No locations match filter. Create a new site on the right!</div>'}
            </div>
          </section>

          <!-- RIGHT: CREATE / EDIT LOCATION FORM -->
          <aside class="min-w-0 md-card p-5 space-y-3.5 text-xs">
            <div class="flex items-center justify-between gap-2 pb-2 border-b md-divider">
              <div>
                <span class="md-overline">${editingId ? 'Editing Saved Site' : 'New Reusable Site'}</span>
                <h3 class="md-title">${editingId ? 'Update Location' : 'Create Location'}</h3>
              </div>
              ${editingId ? `<button type="button" onclick="SR5GMLocationBuilder.cancelEdit()" class="md-btn-outlined py-1 px-2.5 text-xs">Cancel</button>` : ''}
            </div>

            <div class="space-y-2.5">
              <div>
                <label class="md-overline block mb-1">Location Name</label>
                <input type="text" value="${esc(draft.name)}" oninput="SR5GMLocationBuilder.setDraft('name', this.value)" placeholder="e.g. Shiawase Bioresearch Vault" class="md-input w-full py-1.5" />
              </div>

              <div>
                <label class="md-overline block mb-1">District / Category</label>
                <input type="text" value="${esc(draft.district)}" oninput="SR5GMLocationBuilder.setDraft('district', this.value)" placeholder="e.g. Downtown // Corporate" class="md-input w-full py-1.5" />
              </div>

              <div class="grid grid-cols-2 gap-2">
                <div>
                  <label class="md-overline block mb-1">Security Zone</label>
                  <select onchange="SR5GMLocationBuilder.setDraft('zone', this.value)" class="md-select w-full py-1.5 text-xs mono">
                    ${ZONE_CODES.map(z => `<option value="${z}" ${draft.zone === z ? 'selected' : ''}>Zone ${z}</option>`).join("")}
                  </select>
                </div>
                <div>
                  <label class="md-overline block mb-1">Host Rating (0-12)</label>
                  <input type="number" min="0" max="12" value="${draft.hostRating}" oninput="SR5GMLocationBuilder.setDraft('hostRating', this.value)" class="md-input w-full py-1.5 text-center mono font-bold" />
                </div>
              </div>

              <div class="grid grid-cols-3 gap-2">
                <div>
                  <label class="md-overline block mb-1">Noise</label>
                  <input type="number" min="0" max="12" value="${draft.noise}" oninput="SR5GMLocationBuilder.setDraft('noise', this.value)" class="md-input w-full py-1.5 text-center mono font-bold" />
                </div>
                <div>
                  <label class="md-overline block mb-1">BG Count</label>
                  <input type="number" min="0" max="12" value="${draft.bgCount}" oninput="SR5GMLocationBuilder.setDraft('bgCount', this.value)" class="md-input w-full py-1.5 text-center mono font-bold" />
                </div>
                <div>
                  <label class="md-overline block mb-1">Ward Force</label>
                  <input type="number" min="0" max="12" value="${draft.wardForce}" oninput="SR5GMLocationBuilder.setDraft('wardForce', this.value)" class="md-input w-full py-1.5 text-center mono font-bold" />
                </div>
              </div>

              <div class="grid grid-cols-2 gap-2">
                <div>
                  <label class="md-overline block mb-1">Lighting</label>
                  <select onchange="SR5GMLocationBuilder.setDraft('light', this.value)" class="md-select w-full py-1.5 text-xs">
                    ${LIGHT_OPTS.map(o => `<option value="${esc(o)}" ${draft.light === o ? 'selected' : ''}>${esc(o)}</option>`).join("")}
                  </select>
                </div>
                <div>
                  <label class="md-overline block mb-1">Visibility</label>
                  <select onchange="SR5GMLocationBuilder.setDraft('visibility', this.value)" class="md-select w-full py-1.5 text-xs">
                    ${VIS_OPTS.map(o => `<option value="${esc(o)}" ${draft.visibility === o ? 'selected' : ''}>${esc(o)}</option>`).join("")}
                  </select>
                </div>
              </div>

              <div>
                <label class="md-overline block mb-1">GM Security &amp; Notes</label>
                <textarea rows="3" oninput="SR5GMLocationBuilder.setDraft('notes', this.value)" placeholder="Exits, patrol routes, maglocks, cameras, astral defenses..." class="md-input w-full text-xs">${esc(draft.notes)}</textarea>
              </div>
              <div>
                <label class="md-overline block mb-1" style="color: var(--md-error);">GM-Only Secrets / Twists (Hidden in Player-Safe)</label>
                <textarea rows="2" oninput="SR5GMLocationBuilder.setDraft('secrets', this.value)" placeholder="Hidden traps, double-crosses, secret wards..." class="md-input w-full text-xs">${esc(draft.secrets)}</textarea>
              </div>

              <button type="button" onclick="SR5GMLocationBuilder.saveDraftLocation()" class="md-btn-filled w-full py-2">
                ${editingId ? 'Save Changes' : '+ Save Location to Library'}
              </button>
            </div>
          </aside>
        </div>
      </div>
    `;
  }

  return {
    setDraft,
    setFilter,
    saveDraftLocation,
    editLocation,
    cancelEdit,
    cloneLocation,
    deleteLocation,
    loadIntoEncounter,
    togglePlayerSafe,
    exportPlayerSafeHtml,
    exportJson,
    importJson,
    renderPanel
  };
})();
