/**
 * SIXTH WORLD NEXUS UI - BUILDER EXTRA MODALS (Books Filter & Custom Drug Lab)
 * Extracted from ui/omni_builder_view.js for modularity (100% offline).
 */
window.SR5BuilderExtraModals = (function() {
  let bookSearchQuery = "";

  function esc(s) {
    if (typeof window.escJs === "function") return window.escJs(s);
    return String(s ?? "")
      .replace(/\\/g, "\\\\")
      .replace(/'/g, "\\'")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function ensureBooksModalDOM() {
    if (document.getElementById("sr5-books-modal")) return;
    const modal = document.createElement("div");
    modal.id = "sr5-books-modal";
    modal.className = "fixed inset-0 z-50 hidden flex items-center justify-center p-6";
    modal.style.backgroundColor = "rgba(12, 14, 19, 0.82)";
    modal.innerHTML = `
      <div class="md-dialog max-w-5xl w-full max-h-[86vh] flex flex-col">
        <div class="px-6 py-4 flex items-center justify-between border-b md-divider" style="background-color: var(--md-surface-container);">
          <div>
            <span class="md-overline block">SOURCEBOOK FILTER</span>
            <h3 id="books-modal-title" class="md-headline">Active Sourcebooks</h3>
          </div>
          <button onclick="SR5OmniBuilder.closeBooksModal()" class="md-btn-outlined">Done</button>
        </div>
        <div class="px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b md-divider" style="background-color: var(--md-surface-container-low);">
          <div class="flex flex-wrap items-center gap-2">
            <span class="md-overline mr-1">Presets:</span>
            <button onclick="SR5OmniBuilder.setBookPreset('core')" class="md-btn-tonal py-1.5 px-3">Core Only (SR5)</button>
            <button onclick="SR5OmniBuilder.setBookPreset('big6')" class="md-btn-tonal py-1.5 px-3">Core + Big 6 (RF/CF/SG/DT/R5/RG)</button>
            <button onclick="SR5OmniBuilder.setBookPreset('english')" class="md-btn-tonal py-1.5 px-3">All English (No German)</button>
            <button onclick="SR5OmniBuilder.setBookPreset('all')" class="md-btn-filled py-1.5 px-3">All Sourcebooks</button>
          </div>
          <input id="books-search-input" type="text" placeholder="Search book title or code (e.g. CF, SAG)..."
            oninput="SR5OmniBuilder.onBookSearch(this.value)" class="md-search-bar w-64" style="height: 38px;" />
        </div>
        <div id="books-modal-grid" class="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 content-start" style="background-color: var(--md-surface);"></div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  function openBooksModal() {
    ensureBooksModalDOM();
    bookSearchQuery = "";
    const inp = document.getElementById("books-search-input");
    if (inp) inp.value = "";
    document.getElementById("sr5-books-modal").classList.remove("hidden");
    renderBooksGrid();
  }

  function closeBooksModal() {
    const m = document.getElementById("sr5-books-modal");
    if (m) m.classList.add("hidden");
  }

  function onBookSearch(q) {
    bookSearchQuery = q.trim().toLowerCase();
    renderBooksGrid();
  }

  const UI_BOOK_TO_V2_IDS = {
    SR5: ["sr5_core", "sr5_core_errata_2014_02_09", "sr5_core_errata_official_thread"],
    CF: ["chrome_flesh"],
    RF: ["run_faster"],
    RG: ["run_and_gun", "run_and_gun_errata_2014_09_23"],
    SG: ["street_grimoire", "street_grimoire_errata_2014_09_24"],
    DT: ["data_trails"],
    R5: ["rigger_5_0"],
    HT: ["hard_targets"],
    CA: ["cutting_aces"],
    FA: ["forbidden_arcana"],
    KC: ["kill_code"],
    SL: ["street_lethal"],
    BTB: ["better_than_bad"],
    BB: ["bullets_and_bandages"],
    GH3: ["gun_heaven_3"],
    AP: ["assassins_primer"],
    AE: ["aetherology"],
    CT: ["complete_trog"],
    SS: ["stolen_souls"],
    HS: ["howling_shadows"]
  };

  function syncV2EngineProfile(disabledBooksList) {
    if (!window.SR5Calculator || typeof window.SR5Calculator.rebuildWithProfile !== "function") return;
    const baseProf = typeof window.SR5Calculator.getDefaultProfile === "function"
      ? window.SR5Calculator.getDefaultProfile()
      : {
          schemaVersion: "1.0",
          profileId: "PROF-PILOT-MULTIPLICATIVE",
          mode: "campaign",
          enabledBooks: [{ bookId: "sr5_core", errataLevel: "latest_verified" }],
          missingBookPolicy: "allow_with_warning",
          conflictSelections: {},
          houseRules: []
        };
    const disabledCodes = new Set((disabledBooksList || []).map(x => String(x).toUpperCase()));
    const disabledV2Ids = new Set();
    for (const code of disabledCodes) {
      if (code === "SR5") continue;
      for (const v2Id of (UI_BOOK_TO_V2_IDS[code] || [])) {
        disabledV2Ids.add(v2Id);
      }
    }
    const filteredBooks = (baseProf.enabledBooks || []).filter(entry => {
      const id = typeof entry === "string" ? entry : entry?.bookId;
      return id === "sr5_core" || !disabledV2Ids.has(id);
    });
    const nextProf = {
      ...baseProf,
      enabledBooks: filteredBooks.length > 0 ? filteredBooks : [{ bookId: "sr5_core", errataLevel: "latest_verified" }]
    };
    window.SR5Calculator.rebuildWithProfile(nextProf);
  }

  function setBookPreset(preset) {
    const allBooks = window.SR5Registry.getCollection("books", "books", true);
    const big6 = new Set(["SR5", "RF", "CF", "SG", "DT", "R5", "RG"]);
    let disabled = [];

    if (preset === "core") {
      disabled = allBooks.map(b => String(b.code).toUpperCase()).filter(c => c !== "SR5");
    } else if (preset === "big6") {
      disabled = allBooks.map(b => String(b.code).toUpperCase()).filter(c => !big6.has(c));
    } else if (preset === "english") {
      disabled = allBooks.filter(b => /german|adl|datapuls|schatten|kreuzfeuer|asphaltkrieger/i.test(b.name || "")).map(b => String(b.code).toUpperCase());
    } else {
      disabled = [];
    }

    syncV2EngineProfile(disabled);
    AppStore.update(c => { c.disabledBooks = disabled; });
    renderBooksGrid();
  }

  function toggleBookCode(code) {
    const up = String(code).toUpperCase();
    if (up === "SR5") return;
    let nextDisabled = [];
    AppStore.update(c => {
      const list = new Set(c.disabledBooks || []);
      if (list.has(up)) list.delete(up);
      else list.add(up);
      nextDisabled = Array.from(list);
      c.disabledBooks = nextDisabled;
    });
    syncV2EngineProfile(nextDisabled);
    AppStore.update(() => {});
    renderBooksGrid();
  }

  function renderBooksGrid() {
    const gridEl = document.getElementById("books-modal-grid");
    if (!gridEl) return;
    const allBooks = window.SR5Registry.getCollection("books", "books", true);
    const disabledSet = new Set(AppStore.state.disabledBooks || []);
    const activeCount = allBooks.length - disabledSet.size;
    const titleEl = document.getElementById("books-modal-title");
    if (titleEl) titleEl.textContent = `Active Rulebooks (${activeCount} of ${allBooks.length} Enabled)`;

    const filtered = allBooks.filter(b => {
      if (!bookSearchQuery) return true;
      return `${b.name} ${b.code}`.toLowerCase().includes(bookSearchQuery);
    });

    gridEl.innerHTML = filtered.map(b => {
      const code = String(b.code || "").toUpperCase();
      const isCore = code === "SR5";
      const enabled = isCore || !disabledSet.has(code);
      return `
        <button onclick="SR5OmniBuilder.toggleBookCode('${esc(code)}')" ${isCore ? 'disabled' : ''}
          class="${enabled ? 'md-card-high' : 'md-card-inner'} p-3 flex items-center justify-between gap-2 text-left border-0 cursor-pointer transition"
          style="${enabled ? '' : 'opacity: 0.55;'}">
          <div class="min-w-0">
            <div class="text-sm font-semibold truncate">${enabled ? '&#10003; ' : ''}${escHtml(b.name)}</div>
            <div class="md-body-sm mono">${isCore ? 'Core Rulebook (Always On)' : `Code: ${code}`}</div>
          </div>
          <span class="${enabled ? 'md-badge-primary' : 'md-badge-secondary'} px-2 py-0.5 text-xs font-bold mono shrink-0">${code}</span>
        </button>
      `;
    }).join("");
  }

  let customDrugDraft = { name: "Custom Street Mix", components: [] };

  function ensureCustomDrugModal() {
    if (document.getElementById("sr5-custom-drug-modal")) return;
    const m = document.createElement("div");
    m.id = "sr5-custom-drug-modal";
    m.className = "fixed inset-0 z-50 hidden flex items-center justify-center p-6";
    m.style.backgroundColor = "rgba(12, 14, 19, 0.82)";
    m.innerHTML = `
      <div class="md-dialog max-w-4xl w-full max-h-[85vh] flex flex-col">
        <div class="px-6 py-4 flex items-center justify-between border-b md-divider" style="background-color: var(--md-surface-container);">
          <div>
            <span class="md-overline block">Chrome Flesh</span>
            <h3 class="md-headline">Custom Drug Lab</h3>
          </div>
          <button onclick="SR5OmniBuilder.closeCustomDrugModal()" class="md-btn-outlined">Close</button>
        </div>
        <div id="custom-drug-body" class="flex-1 overflow-y-auto p-6 space-y-4" style="background-color: var(--md-surface);"></div>
      </div>
    `;
    document.body.appendChild(m);
  }

  function openCustomDrugModal() {
    ensureCustomDrugModal();
    customDrugDraft = { name: "Custom Street Mix", components: [] };
    document.getElementById("sr5-custom-drug-modal").classList.remove("hidden");
    renderCustomDrugModal();
  }

  function closeCustomDrugModal() {
    const m = document.getElementById("sr5-custom-drug-modal");
    if (m) m.classList.add("hidden");
  }

  function toggleDrugComp(compName) {
    const idx = customDrugDraft.components.indexOf(compName);
    if (idx >= 0) customDrugDraft.components.splice(idx, 1);
    else customDrugDraft.components.push(compName);
    renderCustomDrugModal();
  }

  function setCustomDrugName(nm) {
    customDrugDraft.name = nm;
  }

  function saveCustomDrug() {
    if (customDrugDraft.components.length === 0) return;
    const allComps = window.SR5Registry.getCollection("drugcomponents", "drugcomponents");
    let cost = 0;
    for (const cName of customDrugDraft.components) {
      const cDef = allComps.find(x => x.name === cName);
      if (cDef) cost += window.SR5Formula.evalCost(cDef, { rating: 1 });
    }
    AppStore.update(c => {
      c.drugs = c.drugs || [];
      c.drugs.push({
        id: "cdrug_" + Date.now(),
        name: (customDrugDraft.name || "Custom Drug") + " (" + customDrugDraft.components.length + " comps)",
        isCustom: true,
        components: [...customDrugDraft.components],
        customCost: Math.max(50, cost),
        qty: 3,
        active: false
      });
    });
    closeCustomDrugModal();
  }

  function renderCustomDrugModal() {
    const body = document.getElementById("custom-drug-body");
    if (!body) return;
    const allComps = window.SR5Registry.getCollection("drugcomponents", "drugcomponents");
    let totalCost = 0, addMod = 0;
    for (const cName of customDrugDraft.components) {
      const cDef = allComps.find(x => x.name === cName);
      if (cDef) {
        totalCost += window.SR5Formula.evalCost(cDef, { rating: 1 });
        addMod += Number(cDef.threshold || 0);
      }
    }

    const fmtEff = (eff) => {
      if (!eff) return "";
      if (typeof eff === "string") return eff;
      const list = window.SR5Registry.ensureArray(eff.effect || eff);
      return list.map(e => typeof e === "object" ? (e.info || e.name || JSON.stringify(e)) : String(e)).join(", ");
    };

    body.innerHTML = `
      <div class="md-card p-4 flex flex-wrap items-center justify-between gap-3">
        <input type="text" value="${escHtml(customDrugDraft.name)}" oninput="SR5OmniBuilder.setCustomDrugName(this.value)" class="md-input flex-1 min-w-[200px]" placeholder="Custom Drug Name..." />
        <div class="flex items-center gap-3 mono text-xs">
          <span class="md-badge-tertiary px-3 py-1 font-bold">Cost/Dose: ${Math.max(50, totalCost).toLocaleString()}&yen;</span>
          <span class="md-badge-secondary px-3 py-1 font-bold">Addiction Mod: +${addMod}</span>
          <button onclick="SR5OmniBuilder.saveCustomDrug()" ${customDrugDraft.components.length === 0 ? 'disabled' : ''} class="md-btn-filled disabled:opacity-40">+ Save to Inventory</button>
        </div>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        ${allComps.map((comp, cIdx) => {
          const picked = customDrugDraft.components.includes(comp.name);
          return `
            <button onclick="SR5OmniBuilder.toggleDrugCompByIdx(${cIdx})"
              class="${picked ? 'md-card-high' : 'md-card-inner'} p-3 text-left border-0 cursor-pointer flex items-start justify-between gap-2">
              <div class="min-w-0">
                <div class="text-sm font-semibold">${picked ? '&#10003; ' : ''}${escHtml(comp.name)}</div>
                <div class="md-body-sm mono">${escHtml(comp.category || 'Component')} | ${window.SR5Formula.evalCost(comp, {rating:1})}&yen; | Avail ${escHtml(comp.avail || comp.availability || 0)}</div>
                <div class="text-xs mt-1" style="color: var(--md-primary);">${escHtml(fmtEff(comp.effects))}</div>
              </div>
            </button>
          `;
        }).join("")}
      </div>
    `;
  }

  function toggleDrugCompByIdx(idx) {
    const allComps = window.SR5Registry.getCollection("drugcomponents", "drugcomponents");
    if (allComps[idx]) toggleDrugComp(allComps[idx].name);
  }

  return {
    openBooksModal, closeBooksModal, onBookSearch, setBookPreset, toggleBookCode,
    openCustomDrugModal, closeCustomDrugModal, toggleDrugComp, setCustomDrugName,
    saveCustomDrug, toggleDrugCompByIdx
  };
})();
