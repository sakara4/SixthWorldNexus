/**
 * SIXTH WORLD NEXUS UI - PHASE 3: FACTION & NPC DOSSIERS (window.SR5GMDossiers)
 * Classified intelligence files for Megacorps, Syndicates, Gangs, Agencies & Key NPCs
 * with Party Reputation -> SR5 Social Attitude mapping, GM Secrets mask & .json export/import.
 */
window.SR5GMDossiers = (function() {
  const STORAGE_KEY = "chummernext_gm_dossiers_v1";

  const CATEGORIES = ["ALL", "Megacorp", "Syndicate", "Gang", "Key NPC", "Agency / Gov"];

  const DEFAULT_DOSSIERS = [
    {
      id: "dos_renraku",
      name: "Renraku Computer Systems (Seattle)",
      category: "Megacorp",
      threat: "AAA",
      territory: "Downtown / Bellevue R&D",
      reputation: 0,
      agenda: "Restore corporate prestige post-Arcology via next-gen cyberdecks, AI containment & ruthless IP defense.",
      assets: "Red Samurai HTR, R6 Regional Host, Bellevue Cybernetics Annex.",
      secrets: "Quietly hiring deniable runner teams to sabotage Evo's competing neural-link trials."
    },
    {
      id: "dos_yakuza",
      name: "Shotozumi-gumi Yakuza",
      category: "Syndicate",
      threat: "High",
      territory: "Downtown / Tacoma Container Docks",
      reputation: -1,
      agenda: "Tighten grip on Puget Sound smuggling piers, high-end bunraku parlors & BTL distribution.",
      assets: "PR 3–4 Enforcers, Awakened Oyabun advisors, bribed customs inspectors.",
      secrets: "Suffering quiet supply leaks from a rising Seoulpa Ring cell in Puyallup."
    },
    {
      id: "dos_halloweeners",
      name: "The Halloweeners (Redmond)",
      category: "Gang",
      threat: "Medium",
      territory: "Redmond Barrens / Touristville",
      reputation: 0,
      agenda: "Arson, chaos, protection rackets & pushing Novacoke along the Barrens border.",
      assets: "~45 gangers (PR 1–2), flamethrowers, modified combat bikes, street shamans.",
      secrets: "Receiving unmarked crates of military incendiary grenades from an anonymous corp Johnson."
    },
    {
      id: "dos_ke",
      name: "Knight Errant Security Services",
      category: "Agency / Gov",
      threat: "AAA",
      territory: "Seattle Metroplex (Policing Contract)",
      reputation: 0,
      agenda: "Protect Ares's municipal policing contract by keeping high-profile shadowrunner incidents suppressed.",
      assets: "Patrol cruisers, SWAT PR 4, HTR VTOL teams PR 5–6, forensic mages.",
      secrets: "A Precinct 12 lieutenant is selling HTR response schedules to an underworld info-broker."
    },
    {
      id: "dos_lanier",
      name: "Miles \"Chrome-Smile\" Lanier",
      category: "Key NPC",
      threat: "Fixer (C5/L3)",
      territory: "Downtown // Club Penumbra VIP",
      reputation: 2,
      agenda: "Broker lucrative corporate extractions and paydata flips while staying invisible to GOD.",
      assets: "Ares mid-level contacts, forged SIN pipeline, two discreet safehouses.",
      secrets: "Owes a heavy blood-debt to the Vory v Zakone; may ask the team for a quiet favor."
    }
  ];

  let dossiers = JSON.parse(JSON.stringify(DEFAULT_DOSSIERS));
  let catFilter = "ALL";
  let searchQuery = "";
  let hideSecrets = false;
  let editingId = null;
  let draft = {
    name: "", category: "Megacorp", threat: "High", territory: "Seattle",
    reputation: 0, agenda: "", assets: "", secrets: ""
  };

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) dossiers = parsed;
      }
    } catch (_) {}
  }

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(dossiers)); } catch (_) {}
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

  function getRepMeta(rep) {
    const r = Math.max(-5, Math.min(5, Number(rep || 0)));
    if (r <= -4) return { label: "Kill-on-Sight (-4 Soc)", badge: "md-badge-error" };
    if (r <= -2) return { label: "Hostile (-3 Soc)",       badge: "md-badge-error" };
    if (r === -1) return { label: "Suspicious (-1 Soc)",   badge: "md-badge-tertiary" };
    if (r === 0)  return { label: "Neutral (0)",           badge: "md-badge-secondary" };
    if (r <= 2)   return { label: "Favorable (+1 Soc)",    badge: "md-badge-primary" };
    return { label: "Allied (+2 Soc)", badge: "md-badge-primary" };
  }

  function setCatFilter(c) { catFilter = c; rerender(); }
  function setSearch(q) { searchQuery = String(q || ""); rerender(); }
  function toggleHideSecrets() { hideSecrets = !hideSecrets; rerender(); }

  function setDraft(field, val) {
    if (field === "reputation") draft.reputation = Math.max(-5, Math.min(5, parseInt(val, 10) || 0));
    else draft[field] = String(val ?? "");
  }

  function modReputation(idx, delta) {
    const d = dossiers[idx];
    if (!d) return;
    d.reputation = Math.max(-5, Math.min(5, Number(d.reputation || 0) + Number(delta || 0)));
    rerender();
  }

  function saveDraft() {
    const nm = (draft.name || "").trim() || `Classified File #${dossiers.length + 1}`;
    const entry = {
      id: editingId || ("dos_" + Date.now()),
      name: nm,
      category: draft.category || "Megacorp",
      threat: (draft.threat || "").trim() || "Medium",
      territory: (draft.territory || "").trim() || "Seattle Sprawl",
      reputation: Math.max(-5, Math.min(5, Number(draft.reputation || 0))),
      agenda: (draft.agenda || "").trim(),
      assets: (draft.assets || "").trim(),
      secrets: (draft.secrets || "").trim()
    };

    if (editingId) {
      const idx = dossiers.findIndex(x => x.id === editingId);
      if (idx >= 0) dossiers[idx] = entry;
      else dossiers.unshift(entry);
      editingId = null;
    } else {
      dossiers.unshift(entry);
    }

    draft = { name: "", category: "Megacorp", threat: "High", territory: "Seattle", reputation: 0, agenda: "", assets: "", secrets: "" };
    rerender();
  }

  function editDossier(idx) {
    const d = dossiers[idx];
    if (!d) return;
    editingId = d.id;
    draft = { ...d };
    rerender();
  }

  function cancelEdit() {
    editingId = null;
    draft = { name: "", category: "Megacorp", threat: "High", territory: "Seattle", reputation: 0, agenda: "", assets: "", secrets: "" };
    rerender();
  }

  function cloneDossier(idx) {
    const src = dossiers[idx];
    if (!src) return;
    const copy = { ...JSON.parse(JSON.stringify(src)), id: "dos_" + Date.now(), name: `${src.name} (Copy)` };
    dossiers.splice(idx + 1, 0, copy);
    if (window.SR5Toast) window.SR5Toast.success(`Cloned dossier '${src.name}'.`);
    rerender();
  }

  function deleteDossier(idx) {
    if (idx >= 0 && idx < dossiers.length) {
      const rem = dossiers.splice(idx, 1)[0];
      if (rem && rem.id === editingId) editingId = null;
      rerender();
    }
  }

  function addNpcToActiveContacts(idx) {
    const d = dossiers[idx];
    if (!d || !window.AppStore) return;
    window.AppStore.update(c => {
      c.contacts = c.contacts || [];
      if (!c.contacts.some(x => x.name === d.name)) {
        c.contacts.push({
          name: d.name,
          role: d.threat || "Key NPC",
          connection: 4,
          loyalty: Math.max(1, Math.min(6, 2 + Math.max(0, Number(d.reputation || 0))))
        });
      }
    });
  }


  function exportPlayerSafeHtml() {
    const safeList = dossiers.map(d => ({
      name: d.name,
      category: d.category,
      threat: d.threat,
      territory: d.territory,
      reputation: d.reputation,
      agenda: d.agenda,
      assets: d.assets
    }));
    const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sixth World Nexus // Player-Safe Faction &amp; NPC Intel</title>
<style>
  body{font-family:system-ui,-apple-system,sans-serif;background:#111318;color:#E2E2E9;max-width:860px;margin:20px auto;padding:16px;line-height:1.5}
  .card{background:#191C22;border:1px solid #444750;border-radius:14px;padding:16px;margin-bottom:12px}
  .tag{display:inline-block;background:#0B5C6E;color:#E6FAFF;border-radius:6px;padding:2px 8px;font-size:11px;font-family:monospace;font-weight:700;margin-right:6px}
  h1{margin:0 0 14px 0;font-size:22px} h2{margin:6px 0 4px 0;font-size:17px}
  .meta{font-family:monospace;font-size:12px;color:#B4CBD6;margin-bottom:8px}
  @media print{body{background:#fff;color:#111}.card{background:#fff;border:1px solid #ccc}.tag{background:#eee;color:#111;border:1px solid #999}}
</style></head><body>
  <h1>Faction &amp; NPC Intel (Player-Safe Handout)</h1>
  ${safeList.map(d => {
    const rep = Number(d.reputation || 0);
    return `
      <div class="card">
        <span class="tag">${esc(d.category)}</span><span class="tag">Rep ${rep > 0 ? '+' + rep : rep}</span>
        <h2>${esc(d.name)}</h2>
        <div class="meta">Threat/Role: ${esc(d.threat)} &bull; Turf: ${esc(d.territory)}</div>
        ${d.agenda ? `<div><b>Known Agenda:</b> ${esc(d.agenda)}</div>` : ''}
        ${d.assets ? `<div style="margin-top:4px;"><b>Known Assets:</b> ${esc(d.assets)}</div>` : ''}
      </div>
    `;
  }).join("")}
</body></html>`;
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "sixthworldnexus_dossiers_player_safe.html";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function exportPlayerSafeJson() {
    const safeList = dossiers.map(({ secrets, ...rest }) => rest);
    const payload = { format: "SixthWorldNexus.Dossiers.PlayerSafe.v1", exportedAt: new Date().toISOString(), dossiers: safeList };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "sixthworldnexus_dossiers_player_safe.json";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function exportJson() {
    const payload = { format: "SixthWorldNexus.Dossiers.v1", exportedAt: new Date().toISOString(), dossiers };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "sixthworldnexus_dossiers.json";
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
        const list = Array.isArray(data.dossiers) ? data.dossiers : (Array.isArray(data) ? data : []);
        if (!list.length) throw new Error("No dossiers array found.");
        list.forEach(item => {
          if (item && item.name) dossiers.unshift({ ...item, id: "dos_" + Date.now() + Math.random() });
        });
        rerender();
      } catch (err) {
        alert("Could not import dossiers JSON: " + err.message);
      }
      inputEl.value = "";
    };
    reader.readAsText(file);
  }

  function renderPanel(gmState) {
    const q = searchQuery.trim().toLowerCase();
    const visible = dossiers
      .map((d, idx) => ({ d, idx }))
      .filter(({ d }) => {
        if (catFilter !== "ALL" && d.category !== catFilter) return false;
        if (!q) return true;
        return `${d.name} ${d.category} ${d.territory} ${d.agenda} ${d.assets} ${d.secrets}`.toLowerCase().includes(q);
      });

    return `
      <div class="gm-split-main">
        <!-- LEFT: CLASSIFIED DOSSIERS GRID -->
        <section class="min-w-0 md-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b md-divider">
            <div>
              <span class="md-overline">Campaign Worldbuilding</span>
              <h2 class="md-headline">Faction &amp; NPC Dossiers (${dossiers.length} Files)</h2>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" onclick="SR5GMDossiers.toggleHideSecrets()" class="md-chip ${hideSecrets ? 'selected' : ''}">
                ${hideSecrets ? '&#10003; GM Secrets Hidden (Player Safe)' : 'GM Secrets Visible'}
              </button>
              <button type="button" onclick="SR5GMDossiers.exportPlayerSafeHtml()" class="md-btn-filled py-1.5 px-3">Player-Safe (.html)</button>
              <button type="button" onclick="SR5GMDossiers.exportJson()" class="md-btn-outlined py-1.5 px-3">Export (.json)</button>
              <button type="button" onclick="SR5GMDossiers.exportPlayerSafeJson()" class="md-btn-outlined py-1.5 px-3">Safe .JSON</button>
              <label class="md-btn-tonal py-1.5 px-3 cursor-pointer">
                <span>Import (.json)</span>
                <input type="file" accept=".json" onchange="SR5GMDossiers.importJson(this)" class="hidden" />
              </label>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            ${CATEGORIES.map(c => `
              <button type="button" onclick="SR5GMDossiers.setCatFilter('${esc(c)}')" class="md-chip ${catFilter === c ? 'selected' : ''}">
                ${catFilter === c ? '&#10003; ' : ''}${esc(c)}
              </button>
            `).join("")}
          </div>

          <input type="text" value="${esc(searchQuery)}" placeholder="Search faction, NPC, territory, agenda or secret..."
            oninput="SR5GMDossiers.setSearch(this.value)" class="md-search-bar w-full" style="height:40px;" />

          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            ${visible.map(({ d, idx }) => {
              const rm = getRepMeta(d.reputation);
              const repNum = Number(d.reputation || 0);
              return `
                <article class="md-card-inner p-4 flex flex-col justify-between gap-3 text-xs">
                  <div class="space-y-2.5">
                    <div class="flex items-start justify-between gap-2">
                      <div class="min-w-0">
                        <div class="flex flex-wrap items-center gap-1.5">
                          <span class="md-badge-secondary px-2 py-0.5 mono text-[10px] font-bold">${esc(d.category)}</span>
                          <span class="md-body-sm mono">${esc(d.threat)}</span>
                        </div>
                        <h3 class="text-sm font-bold mt-1">${esc(d.name)}</h3>
                        <div class="md-body-sm mono">Turf: ${esc(d.territory)}</div>
                      </div>
                      <span class="${rm.badge} px-2.5 py-1 mono text-[11px] font-bold shrink-0">${repNum > 0 ? '+' + repNum : repNum} | ${esc(rm.label)}</span>
                    </div>

                    ${d.agenda ? `<div><span class="md-overline block text-[10px]">Agenda &amp; Goals</span><div class="mt-0.5 leading-relaxed">${esc(d.agenda)}</div></div>` : ''}
                    ${d.assets ? `<div><span class="md-overline block text-[10px]">Key Assets &amp; Forces</span><div class="md-body-sm mt-0.5">${esc(d.assets)}</div></div>` : ''}

                    ${!hideSecrets && d.secrets ? `
                      <div class="md-card-high p-2.5 rounded-xl" style="border-left: 3px solid var(--md-error);">
                        <span class="md-overline block text-[10px]" style="color: var(--md-error);">GM Only</span>
                        <div class="mt-0.5 leading-relaxed">${esc(d.secrets)}</div>
                      </div>
                    ` : ''}
                  </div>

                  <div class="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t md-divider">
                    <div class="flex items-center gap-1 mono">
                      <span class="md-body-sm mr-1">Rep:</span>
                      <button type="button" onclick="SR5GMDossiers.modReputation(${idx}, -1)" class="md-icon-btn w-6 h-6 text-xs">-</button>
                      <span class="w-7 text-center font-bold">${repNum > 0 ? '+' + repNum : repNum}</span>
                      <button type="button" onclick="SR5GMDossiers.modReputation(${idx}, 1)" class="md-icon-btn w-6 h-6 text-xs">+</button>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5">
                      ${d.category === "Key NPC" ? `<button type="button" onclick="SR5GMDossiers.addNpcToActiveContacts(${idx})" class="md-btn-tonal py-1 px-2 text-[11px]">+ Runner Contact</button>` : ''}
                      <button type="button" onclick="SR5GMDossiers.editDossier(${idx})" class="md-btn-outlined py-1 px-2.5 text-xs">Edit</button>
                      <button type="button" onclick="SR5GMDossiers.cloneDossier(${idx})" class="md-btn-outlined py-1 px-2 text-xs">Clone</button>
                      <button type="button" onclick="SR5GMDossiers.deleteDossier(${idx})" class="md-icon-btn w-7 h-7 text-xs">X</button>
                    </div>
                  </div>
                </article>
              `;
            }).join("") || '<div class="md-body-sm p-2">No matching dossiers found.</div>'}
          </div>
        </section>

        <!-- RIGHT: CREATE / EDIT CLASSIFIED FILE -->
        <aside class="min-w-0 md-card p-5 space-y-3.5 text-xs">
          <div class="flex items-center justify-between gap-2 pb-2 border-b md-divider">
            <div>
              <span class="md-overline">${editingId ? 'Editing Dossier' : 'New Dossier'}</span>
              <h3 class="md-title">${editingId ? 'Update Dossier' : 'Add Faction / NPC'}</h3>
            </div>
            ${editingId ? `<button type="button" onclick="SR5GMDossiers.cancelEdit()" class="md-btn-outlined py-1 px-2.5 text-xs">Cancel</button>` : ''}
          </div>

          <div class="space-y-2.5">
            <div>
              <label class="md-overline block mb-1">Faction / NPC Name</label>
              <input type="text" value="${esc(draft.name)}" oninput="SR5GMDossiers.setDraft('name', this.value)" placeholder="e.g. Evo Corp / Madam Wu" class="md-input w-full py-1.5" />
            </div>

            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="md-overline block mb-1">Category</label>
                <select onchange="SR5GMDossiers.setDraft('category', this.value)" class="md-select w-full py-1.5 text-xs">
                  ${CATEGORIES.filter(c => c !== "ALL").map(c => `<option value="${esc(c)}" ${draft.category === c ? 'selected' : ''}>${esc(c)}</option>`).join("")}
                </select>
              </div>
              <div>
                <label class="md-overline block mb-1">Threat / Role</label>
                <input type="text" value="${esc(draft.threat)}" oninput="SR5GMDossiers.setDraft('threat', this.value)" placeholder="AAA / High / Fixer" class="md-input w-full py-1.5" />
              </div>
            </div>

            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="md-overline block mb-1">Territory / Turf</label>
                <input type="text" value="${esc(draft.territory)}" oninput="SR5GMDossiers.setDraft('territory', this.value)" placeholder="e.g. Puyallup / Downtown" class="md-input w-full py-1.5" />
              </div>
              <div>
                <label class="md-overline block mb-1">Reputation (-5..+5)</label>
                <input type="number" min="-5" max="5" value="${draft.reputation}" oninput="SR5GMDossiers.setDraft('reputation', this.value)" class="md-input w-full py-1.5 text-center mono font-bold" />
              </div>
            </div>

            <div>
              <label class="md-overline block mb-1">Public Agenda &amp; Goals</label>
              <textarea rows="2" oninput="SR5GMDossiers.setDraft('agenda', this.value)" placeholder="What does this faction or NPC want?" class="md-input w-full text-xs">${esc(draft.agenda)}</textarea>
            </div>

            <div>
              <label class="md-overline block mb-1">Key Assets &amp; Forces</label>
              <textarea rows="2" oninput="SR5GMDossiers.setDraft('assets', this.value)" placeholder="Troops, Hosts, Contacts, Safehouses..." class="md-input w-full text-xs">${esc(draft.assets)}</textarea>
            </div>

            <div>
              <label class="md-overline block mb-1" style="color: var(--md-error);">GM-Only Secrets</label>
              <textarea rows="3" oninput="SR5GMDossiers.setDraft('secrets', this.value)" placeholder="Hidden twists, weaknesses, secret employers..." class="md-input w-full text-xs">${esc(draft.secrets)}</textarea>
            </div>

            <button type="button" onclick="SR5GMDossiers.saveDraft()" class="md-btn-filled w-full py-2">
              ${editingId ? 'Save Changes' : '+ Save Dossier'}
            </button>
          </div>
        </aside>
      </div>
    `;
  }

  return {
    setCatFilter,
    setSearch,
    toggleHideSecrets,
    setDraft,
    modReputation,
    saveDraft,
    editDossier,
    cancelEdit,
    cloneDossier,
    deleteDossier,
    addNpcToActiveContacts,
    exportPlayerSafeHtml,
    exportPlayerSafeJson,
    exportJson,
    importJson,
    renderPanel
  };
})();
