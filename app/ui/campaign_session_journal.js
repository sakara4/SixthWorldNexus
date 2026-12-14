/**
 * SIXTH WORLD NEXUS UI - NIVÅ 4A.4: CHRONOLOGICAL SESSION JOURNAL / RUN LOG
 * Exposed on window.SR5CampaignJournal. Synced with campaign clock,
 * GM-Only / Player-Safe filtering & standalone Player-Safe .html export.
 */
window.SR5CampaignJournal = (function() {
  const STORAGE_KEY = "chummernext_campaign_journal_v1";

  const ENTRY_TYPES = ["Run Log", "Scene", "Combat", "Legwork / Paydata", "Downtime", "GM Note"];

  let journalState = {
    sessionNum: 1,
    entries: [
      {
        id: "jrn_1",
        session: 1,
        type: "Run Log",
        title: "Meet at Club Penumbra - Mr. Takahashi",
        clockLabel: "Mon 2075-03-10 08:00",
        realDate: new Date().toISOString().slice(0, 10),
        summary: "Team accepted Operation: Glass Pagoda (12,000¥ base, 25% upfront). Scouted rooftop access and shift windows.",
        gmOnly: false
      },
      {
        id: "jrn_2",
        session: 1,
        type: "GM Note",
        title: "Takahashi Deniability Trigger",
        clockLabel: "Mon 2075-03-10 08:00",
        realDate: new Date().toISOString().slice(0, 10),
        summary: "If Active Alert triggers inside the Renraku annex, Takahashi will burn the comm-link and blame a rogue cell.",
        gmOnly: true
      }
    ]
  };

  let playerSafeView = false;
  let sessionFilter = "ALL";
  let typeFilter = "ALL";
  let searchQuery = "";
  let draft = {
    type: "Run Log",
    title: "",
    summary: "",
    gmOnly: false,
    useClock: true
  };

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && typeof p === "object" && Array.isArray(p.entries)) {
          journalState = {
            sessionNum: Math.max(1, Number(p.sessionNum || 1)),
            entries: p.entries
          };
        }
      }
    } catch (_) {}
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(journalState));
      return true;
    } catch (_) {
      if (window.SR5Toast) window.SR5Toast.error("Could not save Session Journal (storage limit).");
      return false;
    }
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

  function currentClockLabel() {
    return window.SR5Calendar ? window.SR5Calendar.getState().shortDisplay : "Mon 2075-03-10 08:00";
  }

  function setSessionNum(v) {
    journalState.sessionNum = Math.max(1, Math.min(999, parseInt(v, 10) || 1));
    rerender();
  }

  function setDraft(field, val) {
    if (field === "gmOnly" || field === "useClock") {
      draft[field] = !draft[field];
      rerender();
    } else {
      draft[field] = String(val ?? "");
    }
  }

  function addEntry() {
    const title = (draft.title || "").trim();
    const summary = (draft.summary || "").trim();
    if (!title && !summary) return;
    journalState.entries.unshift({
      id: "jrn_" + Date.now(),
      session: journalState.sessionNum,
      type: draft.type || "Run Log",
      title: title || `${draft.type || "Entry"} - Session #${journalState.sessionNum}`,
      clockLabel: draft.useClock ? currentClockLabel() : "Off-Clock",
      realDate: new Date().toISOString().slice(0, 10),
      summary,
      gmOnly: Boolean(draft.gmOnly)
    });
    draft.title = "";
    draft.summary = "";
    rerender();
  }

  function toggleGmOnly(idx) {
    const e = journalState.entries?.[idx];
    if (!e) return;
    e.gmOnly = !e.gmOnly;
    rerender();
  }

  function removeEntry(idx) {
    if (idx >= 0 && idx < journalState.entries.length) {
      journalState.entries.splice(idx, 1);
      rerender();
    }
  }

  function togglePlayerSafe() { playerSafeView = !playerSafeView; rerender(); }
  function setSessionFilter(v) { sessionFilter = v; rerender(); }
  function setTypeFilter(v) { typeFilter = v; rerender(); }
  function setSearch(v) { searchQuery = String(v || ""); rerender(); }

  function exportPlayerSafeHtml() {
    const publicEntries = (journalState.entries || []).filter(e => !e.gmOnly);
    const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sixth World Nexus // Player-Safe Session Journal</title>
<style>
  body{font-family:system-ui,-apple-system,sans-serif;background:#111318;color:#E2E2E9;max-width:820px;margin:20px auto;padding:16px;line-height:1.55}
  .card{background:#191C22;border:1px solid #444750;border-radius:14px;padding:16px;margin-bottom:12px}
  .meta{display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-family:monospace;font-size:12px;color:#7AD4E6;margin-bottom:6px}
  .tag{background:#0B5C6E;color:#E6FAFF;border-radius:6px;padding:2px 8px;font-weight:700}
  h1{margin:0 0 14px 0;font-size:22px} h2{margin:0 0 6px 0;font-size:16px}
  @media print{body{background:#fff;color:#111}.card{background:#fff;border:1px solid #ccc}.tag{background:#eee;color:#111;border:1px solid #999}}
</style></head><body>
  <h1>Session Journal &amp; Run Log (Player-Safe Export)</h1>
  ${publicEntries.length ? publicEntries.map(e => `
    <div class="card">
      <div class="meta"><span class="tag">SESSION #${esc(e.session)}</span><span class="tag">${esc(e.type)}</span><span>${esc(e.clockLabel || "")}</span><span>${esc(e.realDate || "")}</span></div>
      <h2>${esc(e.title)}</h2>
      <div>${esc(e.summary)}</div>
    </div>
  `).join("") : '<div class="card">No public journal entries available yet.</div>'}
</body></html>`;

    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "sixthworldnexus_session_journal_player_safe.html";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function exportJson(playerSafeOnly = false) {
    const outEntries = playerSafeOnly
      ? (journalState.entries || []).filter(e => !e.gmOnly)
      : (journalState.entries || []);
    const payload = {
      format: playerSafeOnly ? "SixthWorldNexus.Journal.PlayerSafe.v1" : "SixthWorldNexus.Journal.v1",
      exportedAt: new Date().toISOString(),
      sessionNum: journalState.sessionNum,
      entries: outEntries
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = playerSafeOnly ? "sixthworldnexus_journal_player_safe.json" : "sixthworldnexus_journal.json";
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
        const list = Array.isArray(data.entries) ? data.entries : (Array.isArray(data) ? data : []);
        if (!list.length) throw new Error("No entries array found.");
        list.forEach(item => {
          if (item && (item.title || item.summary)) {
            journalState.entries.unshift({ ...item, id: "jrn_" + Date.now() + Math.random() });
          }
        });
        if (data.sessionNum) journalState.sessionNum = Math.max(journalState.sessionNum, Number(data.sessionNum) || 1);
        if (window.SR5Toast) window.SR5Toast.success(`Imported ${list.length} journal entry(ies).`);
        rerender();
      } catch (err) {
        if (window.SR5Toast) window.SR5Toast.error("Could not import journal JSON: " + err.message);
      }
      inputEl.value = "";
    };
    reader.readAsText(file);
  }

  function renderPanel() {
    const clkNow = currentClockLabel();
    const sessions = Array.from(new Set((journalState.entries || []).map(e => Number(e.session || 1)))).sort((a, b) => b - a);
    const q = searchQuery.trim().toLowerCase();

    const filtered = (journalState.entries || [])
      .map((e, idx) => ({ e, idx }))
      .filter(({ e }) => {
        if (playerSafeView && e.gmOnly) return false;
        if (sessionFilter !== "ALL" && Number(e.session || 1) !== Number(sessionFilter)) return false;
        if (typeFilter !== "ALL" && e.type !== typeFilter) return false;
        if (!q) return true;
        return `${e.title} ${e.summary} ${e.type} ${e.clockLabel}`.toLowerCase().includes(q);
      });

    return `
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start text-xs">
        <!-- LEFT (MAIN WIDER AREA): SESSION NOTE EDITOR -->
        <section class="lg:col-span-7 xl:col-span-8 min-w-0 md-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b md-divider">
            <div>
              <h2 class="md-headline">Session Journal</h2>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" onclick="SR5CampaignJournal.togglePlayerSafe()" class="md-chip ${playerSafeView ? 'selected' : ''}">
                ${playerSafeView ? '&#10003; Player-Safe View ON' : 'GM Full View'}
              </button>
              <button type="button" onclick="SR5CampaignJournal.exportPlayerSafeHtml()" class="md-btn-filled py-1.5 px-3">Player Handout (.html)</button>
              <button type="button" onclick="SR5CampaignJournal.exportJson(false)" class="md-btn-outlined py-1.5 px-3">Export (.json)</button>
              <label class="md-btn-tonal py-1.5 px-3 cursor-pointer">
                <span>Import (.json)</span>
                <input type="file" accept=".json" onchange="SR5CampaignJournal.importJson(this)" class="hidden" />
              </label>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div class="sm:col-span-2 mono">
              <label class="md-overline block text-[10px] mb-1">Session #</label>
              <input type="number" min="1" max="999" value="${journalState.sessionNum}" onchange="SR5CampaignJournal.setSessionNum(this.value)" class="md-input w-full py-1.5 text-center font-bold" />
            </div>
            <div class="sm:col-span-3">
              <label class="md-overline block text-[10px] mb-1">Entry Type</label>
              <select onchange="SR5CampaignJournal.setDraft('type', this.value)" class="md-select w-full py-1.5 text-xs">
                ${ENTRY_TYPES.map(t => `<option value="${t}" ${draft.type === t ? 'selected' : ''}>${t}</option>`).join("")}
              </select>
            </div>
            <div class="sm:col-span-7">
              <label class="md-overline block text-[10px] mb-1">Headline / Run Milestone</label>
              <input type="text" value="${esc(draft.title)}" oninput="SR5CampaignJournal.setDraft('title', this.value)" placeholder="e.g. Breach into Sub-Level 2..." class="md-input w-full py-1.5" />
            </div>
          </div>

          <div>
            <label class="md-overline block mb-1">Session Notes &amp; Outcomes</label>
            <textarea rows="10" oninput="SR5CampaignJournal.setDraft('summary', this.value)" placeholder="Write session notes, NPCs met, paydata, clues, and consequences..." class="md-input w-full text-xs leading-relaxed">${esc(draft.summary)}</textarea>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" onclick="SR5CampaignJournal.setDraft('useClock')" class="md-chip ${draft.useClock ? 'selected' : ''}" style="height:28px;">
                ${draft.useClock ? '&#10003; ' : ''}Clock: ${esc(clkNow)}
              </button>
              <button type="button" onclick="SR5CampaignJournal.setDraft('gmOnly')" class="md-chip ${draft.gmOnly ? 'selected' : ''}" style="height:28px;">
                ${draft.gmOnly ? 'GM Only' : 'Player Visible'}
              </button>
            </div>
            <button type="button" onclick="SR5CampaignJournal.addEntry()" class="md-btn-filled py-1.5 px-5">+ Save Entry</button>
          </div>
        </section>

        <!-- RIGHT (COMPACT SIDEBAR): PAST NOTES (CLICK TO OPEN MODAL) -->
        <aside class="lg:col-span-5 xl:col-span-4 min-w-0 md-card p-4 space-y-3">
          <div class="flex items-center justify-between gap-2 pb-2 border-b md-divider">
            <h3 class="md-title">Past Notes (${filtered.length})</h3>
            <button type="button" onclick="SR5CampaignJournal.exportJson(true)" class="md-btn-outlined py-0.5 px-2 text-[11px]">Player JSON</button>
          </div>

          <div class="flex flex-wrap items-center gap-1.5">
            <button type="button" onclick="SR5CampaignJournal.setSessionFilter('ALL')" class="md-chip py-0 px-2 text-[11px] ${sessionFilter === 'ALL' ? 'selected' : ''}" style="height:24px;">All</button>
            ${sessions.map(s => `
              <button type="button" onclick="SR5CampaignJournal.setSessionFilter(${s})" class="md-chip py-0 px-2 text-[11px] ${Number(sessionFilter) === s ? 'selected' : ''}" style="height:24px;">S#${s}</button>
            `).join("")}
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            <select onchange="SR5CampaignJournal.setTypeFilter(this.value)" class="md-select py-1 text-xs">
              <option value="ALL" ${typeFilter === 'ALL' ? 'selected' : ''}>All Types</option>
              ${ENTRY_TYPES.map(t => `<option value="${t}" ${typeFilter === t ? 'selected' : ''}>${t}</option>`).join("")}
            </select>
            <input type="text" value="${esc(searchQuery)}" oninput="SR5CampaignJournal.setSearch(this.value)" placeholder="Filter notes..." class="md-input py-1 text-xs" />
          </div>

          <div class="space-y-2 max-h-[540px] overflow-y-auto pr-1">
            ${filtered.map(({ e, idx }) => `
              <article onclick="SR5CampaignJournal.openNoteModal(${idx})" class="md-card-inner p-3 space-y-1 cursor-pointer hover:brightness-110" style="${e.gmOnly ? 'border-left: 3px solid var(--md-error);' : 'border-left: 3px solid var(--md-primary);'}">
                <div class="flex items-center justify-between gap-1.5 mono text-[10px]">
                  <div class="flex flex-wrap items-center gap-1">
                    <span class="md-badge-primary px-1.5 py-0.5 font-bold">S#${esc(e.session)}</span>
                    <span class="md-badge-secondary px-1.5 py-0.5 font-bold">${esc(e.type)}</span>
                    ${e.gmOnly ? '<span class="md-badge-error px-1.5 py-0.5 font-bold">GM</span>' : ''}
                  </div>
                  <span class="md-body-sm">${esc(e.realDate || "")}</span>
                </div>
                <div class="text-sm font-bold truncate">${esc(e.title)}</div>
                ${e.summary ? `<div class="md-body-sm truncate">${esc(e.summary)}</div>` : ''}
              </article>
            `).join("") || '<div class="md-body-sm p-2">No journal entries match the current filter.</div>'}
          </div>
        </aside>
      </div>
    `;
  }

  function openNoteModal(idx) {
    const e = journalState.entries?.[idx];
    if (!e) return;
    let m = document.getElementById("swn-journal-note-modal");
    if (!m) {
      m = document.createElement("div");
      m.id = "swn-journal-note-modal";
      m.className = "fixed inset-0 z-50 flex items-center justify-center p-4";
      m.style.backgroundColor = "rgba(8, 10, 15, 0.84)";
      m.addEventListener("click", (ev) => { if (ev.target === m) closeNoteModal(); });
      document.body.appendChild(m);
    }
    m.classList.remove("hidden");
    m.innerHTML = `
      <div class="md-dialog max-w-2xl w-full max-h-[85vh] flex flex-col" role="dialog" aria-modal="true" aria-label="Journal Note">
        <div class="px-5 py-3.5 flex items-center justify-between gap-2 border-b md-divider" style="background-color: var(--md-surface-container);">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-1.5 mono text-[10px] mb-1">
              <span class="md-badge-primary px-2 py-0.5 font-bold">SESSION #${esc(e.session)}</span>
              <span class="md-badge-secondary px-2 py-0.5 font-bold">${esc(e.type)}</span>
              <span class="md-body-sm">${esc(e.clockLabel || "")} &bull; ${esc(e.realDate || "")}</span>
              ${e.gmOnly ? '<span class="md-badge-error px-2 py-0.5 font-bold">GM ONLY</span>' : ''}
            </div>
            <h3 class="md-title truncate">${esc(e.title)}</h3>
          </div>
          <button type="button" onclick="SR5CampaignJournal.closeNoteModal()" class="md-btn-outlined py-1 px-3 text-xs shrink-0">Close</button>
        </div>
        <div class="p-5 overflow-y-auto space-y-4 text-sm" style="background-color: var(--md-surface);">
          <div class="whitespace-pre-wrap leading-relaxed" style="color: var(--md-on-surface);">${esc(e.summary || "(No notes recorded)")}</div>
          ${!playerSafeView ? `
            <div class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t md-divider text-xs">
              <button type="button" onclick="SR5CampaignJournal.toggleGmOnly(${idx}); SR5CampaignJournal.openNoteModal(${idx});" class="${e.gmOnly ? 'md-badge-error' : 'md-badge-secondary'} px-3 py-1 mono font-bold border-0 cursor-pointer">${e.gmOnly ? 'Visibility: GM ONLY' : 'Visibility: PUBLIC'}</button>
              <button type="button" onclick="SR5CampaignJournal.removeEntry(${idx}); SR5CampaignJournal.closeNoteModal();" class="md-btn-error py-1 px-3 text-xs">Delete Entry</button>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  function closeNoteModal() {
    const m = document.getElementById("swn-journal-note-modal");
    if (m) m.classList.add("hidden");
  }

  return {
    setSessionNum,
    setDraft,
    addEntry,
    toggleGmOnly,
    removeEntry,
    togglePlayerSafe,
    setSessionFilter,
    setTypeFilter,
    setSearch,
    openNoteModal,
    closeNoteModal,
    exportPlayerSafeHtml,
    exportJson,
    importJson,
    renderPanel
  };
})();
