/**
 * SIXTH WORLD NEXUS UI - MODULE 2: 120 FPS M3 DATABASE CATALOG DIALOG (v5)
 * Includes Pagination, Legality/Price/Sourcebook filters, Smart Explosives/Throwables
 * categories, Rich Item Stats & Bonus/Effect descriptions, and Rated Quality clamping.
 */
window.SR5CatalogModal = (function() {
  let activeConfig = null, allItems = [], selectedCategory = "ALL";
  let searchQuery = "", selectedRating = 1, selectedGrade = "Standard", showLocked = true;
  let filterLegality = "ALL", filterMaxCost = 0, filterBook = "ALL";
  let onlyRatedQualities = false;
  let currentPage = 0;
  const PAGE_SIZE = 60;
  const AVAIL_DOMAINS = new Set(["weapons", "armor", "cyberware", "bioware", "gear", "vehicles", "programs", "drugcomponents"]);

  function ensureModalDOM() {
    if (document.getElementById("sr5-catalog-modal")) return;
    const modal = document.createElement("div");
    modal.id = "sr5-catalog-modal";
    modal.className = "fixed inset-0 z-50 hidden flex items-center justify-center p-6";
    modal.style.backgroundColor = "rgba(12, 14, 19, 0.82)";
    modal.innerHTML = `
      <div class="md-dialog max-w-6xl w-full max-h-[88vh] flex flex-col">
        <div class="px-6 py-4 flex items-center justify-between border-b md-divider" style="background-color: var(--md-surface-container);">
          <div>
            <span id="cat-modal-subtitle" class="md-overline block">SR5 CATALOG</span>
            <h3 id="cat-modal-title" class="md-headline">Browse Catalog</h3>
          </div>
          <button onclick="SR5CatalogModal.close()" class="md-btn-outlined">Close</button>
        </div>

        <div class="px-6 py-3 flex flex-wrap items-center gap-2.5 border-b md-divider" style="background-color: var(--md-surface-container-low);">
          <input id="cat-search-input" type="text" placeholder="Search name, book (SR5, CF, RG), category, or effect..."
            oninput="SR5CatalogModal.onSearch(this.value)" class="md-search-bar flex-1 min-w-[220px]" />
          <select id="cat-category-select" onchange="SR5CatalogModal.onCategory(this.value)" class="md-select text-xs"></select>
          <select id="cat-legality-select" onchange="SR5CatalogModal.onLegality(this.value)" class="md-select text-xs" title="Filter by Legality (Legal, Restricted, Forbidden)">
            <option value="ALL">All Legality</option>
            <option value="L">Legal Only (L)</option>
            <option value="R">Restricted (R)</option>
            <option value="F">Forbidden (F)</option>
          </select>
          <select id="cat-cost-select" onchange="SR5CatalogModal.onMaxCost(this.value)" class="md-select text-xs" title="Filter by Maximum Nuyen Cost">
            <option value="0">Any Price</option>
            <option value="500">&lt;= 500&yen;</option>
            <option value="2000">&lt;= 2,000&yen;</option>
            <option value="10000">&lt;= 10,000&yen;</option>
            <option value="50000">&lt;= 50,000&yen;</option>
          </select>
          <select id="cat-book-select" onchange="SR5CatalogModal.onBook(this.value)" class="md-select text-xs" title="Filter by Sourcebook"></select>
        </div>

        <div class="px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 border-b md-divider" style="background-color: var(--md-surface-container-low);">
          <div class="flex flex-wrap items-center gap-2.5">
            <div class="flex items-center gap-2 md-card-inner px-3 py-1 text-xs mono">
              <span class="md-body-sm">Rating:</span>
              <input id="cat-rating-input" type="number" min="1" max="12" value="1" oninput="SR5CatalogModal.onRating(this.value)" class="md-input w-14 py-0.5 text-center font-bold" />
            </div>
            <div id="cat-grade-wrap" class="hidden flex items-center gap-2 md-card-inner px-3 py-1 text-xs">
              <span class="md-body-sm">Grade:</span>
              <select id="cat-grade-select" onchange="SR5CatalogModal.onGrade(this.value)" class="md-select py-0.5 text-xs"></select>
            </div>
            <button id="cat-rated-filter-btn" onclick="SR5CatalogModal.onToggleOnlyRated()" class="hidden md-chip">Only Rated (1-N)</button>
            <label class="md-chip selected cursor-pointer select-none">
              <input type="checkbox" checked onchange="SR5CatalogModal.onToggleLocked(this.checked)" class="accent-cyan-400" />
              <span>Show Locked</span>
            </label>
          </div>
          <div class="flex items-center gap-3">
            <span id="cat-results-count" class="md-body-sm mono"></span>
            <div id="cat-pagination-controls" class="flex items-center gap-1.5 mono text-xs"></div>
          </div>
        </div>

        <div id="cat-results-list" class="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-2 gap-3 content-start" style="background-color: var(--md-surface);"></div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  function open(config) {
    ensureModalDOM();
    activeConfig = config;
    searchQuery = ""; selectedCategory = "ALL";
    filterLegality = "ALL"; filterMaxCost = 0; filterBook = "ALL";
    selectedRating = Number(config.defaultRating || 1);
    selectedGrade = "Standard";
    onlyRatedQualities = false;
    currentPage = 0;
    allItems = window.SR5Registry.getCollection(config.domain, config.collection);

    const state = window.AppStore.state;
    const cap = window.SR5ChargenSystems.getAvailabilityCap(state);
    const modeTag = cap === null ? "IN-GAME / CAREER (NO AVAIL CAP)" : `CHARGEN MODE (MAX AVAIL ${cap} - ${state.gameplayLevel || 'Standard'})`;
    const esc = window.escHtml || (s => String(s ?? ""));

    document.getElementById("cat-modal-title").textContent = config.title || "Select Item";
    document.getElementById("cat-modal-subtitle").textContent = `${config.domain.toUpperCase()} // ${allItems.length} RECORDS // ${modeTag}`;
    document.getElementById("cat-search-input").value = "";
    document.getElementById("cat-rating-input").value = selectedRating;
    document.getElementById("cat-legality-select").value = "ALL";
    document.getElementById("cat-cost-select").value = "0";

    const cats = Array.from(new Set(allItems.map(i => i.category).filter(Boolean))).sort();
    let smartOpts = "";
    if (config.domain === "gear") {
      smartOpts = `<option value="__EXPLOSIVES__">[Smart] Grenades, Missiles &amp; Explosives</option>`;
    } else if (config.domain === "weapons") {
      smartOpts = `<option value="__THROWABLES__">[Smart] Throwables (Throwing Weapons)</option><option value="__LAUNCHERS__">[Smart] Launchers &amp; Flamethrowers</option>`;
    }
    document.getElementById("cat-category-select").innerHTML =
      `<option value="ALL">All Categories (${allItems.length})</option>` + smartOpts + cats.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join("");

    const books = Array.from(new Set(allItems.map(i => String(i.source || "").toUpperCase()).filter(Boolean))).sort();
    document.getElementById("cat-book-select").innerHTML =
      `<option value="ALL">All Books</option>` + books.map(b => `<option value="${esc(b)}">${esc(b)}</option>`).join("");

    const ratedBtn = document.getElementById("cat-rated-filter-btn");
    if (config.domain === "qualities") {
      ratedBtn.classList.remove("hidden");
      ratedBtn.className = "md-chip";
      ratedBtn.innerHTML = "Only Rated (1-N)";
    } else {
      ratedBtn.classList.add("hidden");
    }

    const gradeWrap = document.getElementById("cat-grade-wrap");
    if (config.domain === "cyberware" || config.domain === "bioware") {
      gradeWrap.classList.remove("hidden");
      const grades = window.SR5Registry.getCollection(config.domain, "grades", true).filter(g => g.name && g.name !== "None");
      document.getElementById("cat-grade-select").innerHTML = grades.map(g =>
        `<option value="${esc(g.name)}" ${g.name === "Standard" ? "selected" : ""}>${esc(g.name)} (Ess x${g.ess} | Avail ${Number(g.avail||0) >= 0 ? '+' : ''}${g.avail || 0} | &yen; x${g.cost})</option>`
      ).join("");
    } else {
      gradeWrap.classList.add("hidden");
    }

    document.getElementById("sr5-catalog-modal").classList.remove("hidden");
    document.getElementById("cat-search-input").focus();
    renderList();
  }

  function close() { const m = document.getElementById("sr5-catalog-modal"); if (m) m.classList.add("hidden"); }
  function onSearch(q) { searchQuery = q.trim().toLowerCase(); currentPage = 0; renderList(); }
  function onCategory(c) { selectedCategory = c; currentPage = 0; renderList(); }
  function onLegality(l) { filterLegality = l; currentPage = 0; renderList(); }
  function onMaxCost(v) { filterMaxCost = Number(v || 0); currentPage = 0; renderList(); }
  function onBook(b) { filterBook = b; currentPage = 0; renderList(); }
  function onRating(r) { selectedRating = Math.max(1, Math.min(12, parseInt(r, 10) || 1)); renderList(); }
  function onGrade(g) { selectedGrade = g; currentPage = 0; renderList(); }
  function onToggleLocked(checked) { showLocked = checked; currentPage = 0; renderList(); }
  function onToggleOnlyRated() {
    onlyRatedQualities = !onlyRatedQualities;
    currentPage = 0;
    const btn = document.getElementById("cat-rated-filter-btn");
    if (btn) {
      btn.className = onlyRatedQualities ? "md-chip selected" : "md-chip";
      btn.innerHTML = (onlyRatedQualities ? "&#10003; " : "") + "Only Rated (1-N)";
    }
    renderList();
  }
  function setPage(p) {
    currentPage = Math.max(0, p);
    renderList();
    const listEl = document.getElementById("cat-results-list");
    if (listEl) listEl.scrollTop = 0;
  }

  function summarizeBonus(bonusObj) {
    if (!bonusObj || typeof bonusObj !== "object") return "";
    const esc = window.escHtml || (s => String(s ?? ""));
    const fmt = window.fmtXmlText || (s => String(s ?? ""));
    const parts = [];
    const ens = window.SR5Registry.ensureArray;
    if (bonusObj.specificattribute) {
      for (const a of ens(bonusObj.specificattribute)) {
        if (a?.name) parts.push(`${Number(a.val || a.max || 0) >= 0 ? '+' : ''}${a.val ?? a.max ?? 1} ${a.name}`);
      }
    }
    if (bonusObj.specificskill) {
      for (const s of ens(bonusObj.specificskill)) {
        if (s?.name) parts.push(`+${s.bonus ?? s.val ?? 1} ${s.name}${s.condition ? ' [' + fmt(s.condition) + ']' : ''}`);
      }
    }
    if (bonusObj.skillcategory) {
      for (const sc of ens(bonusObj.skillcategory)) {
        if (sc?.name) parts.push(`+${sc.bonus ?? 1} ${sc.name}`);
      }
    }
    if (bonusObj.limitmodifier) {
      for (const lm of ens(bonusObj.limitmodifier)) {
        if (lm) parts.push(`+${lm.value ?? 1} ${lm.limit || ''} Limit${lm.condition ? ' (' + fmt(lm.condition) + ')' : ''}`);
      }
    }
    if (bonusObj.smartlink) parts.push("Smartlink (+2 Acc / +2 Dice)");
    if (bonusObj.lowlightvision !== undefined) parts.push("Low-Light Vision");
    if (bonusObj.thermographic !== undefined) parts.push("Thermographic Vision");
    if (bonusObj.flarecompensation !== undefined) parts.push("Flare Compensation");
    if (bonusObj.firearmor) parts.push(`Fire Resist +${bonusObj.firearmor}`);
    if (bonusObj.coldarmor) parts.push(`Cold Resist +${bonusObj.coldarmor}`);
    if (bonusObj.electricityarmor) parts.push(`Electricity Resist +${bonusObj.electricityarmor}`);
    if (bonusObj.chemicalarmor) parts.push(`Chemical Resist +${bonusObj.chemicalarmor}`);
    if (bonusObj.initiative) parts.push(`+${bonusObj.initiative} Initiative`);
    if (bonusObj.initiativedice || bonusObj.initiativepass) parts.push(`+${bonusObj.initiativedice ?? bonusObj.initiativepass}d6 Init`);
    return esc(parts.join(" | "));
  }

  function renderAvailBadge(avInfo) {
    if (!avInfo) return "";
    const leg = avInfo.avail.legality;
    const cls = leg === "F" ? "md-badge-error" : (leg === "R" ? "md-badge-tertiary" : "md-badge-primary");
    return `<span class="${cls} px-2 py-0.5 text-xs font-semibold mono">AVAIL ${avInfo.avail.display} (${avInfo.legalityLabel.toUpperCase()})</span>`;
  }

  function formatItemStats(item) {
    const d = activeConfig.domain;
    const esc = window.escHtml || (s => String(s ?? ""));
    if (d === "qualities") {
      const maxR = window.SR5QualityMechanics.getMaxRating(item);
      const effR = window.SR5QualityMechanics.clampRating(item, selectedRating);
      const kCost = Number(item.karma || 0) * effR;
      const effectStr = window.SR5QualityMechanics.describeEffect(item, effR);
      return `Cost: <b style="color: var(--md-tertiary);">${kCost} Karma</b> ${maxR > 1 ? `(${item.karma}K x R${effR}/${maxR})` : '(Single Level)'}<div class="mt-1 text-xs" style="color: var(--md-primary);">Effect${maxR > 1 ? ' @ R' + effR : ''}: <b>${esc(effectStr)}</b></div>`;
    }
    const r = selectedRating;
    if (d === "packs") {
      const wCnt = window.SR5Registry.ensureArray(item.weapons?.weapon).length;
      const aCnt = window.SR5Registry.ensureArray(item.armors?.armor).length;
      const gCnt = window.SR5Registry.ensureArray(item.gears?.gear).length;
      const cCnt = window.SR5Registry.ensureArray(item.cyberwares?.cyberware).length;
      return `Includes: <b style="color: var(--md-primary);">${wCnt} Weapons, ${aCnt} Armor, ${gCnt} Gear${cCnt ? `, ${cCnt} Ware` : ''}</b>`;
    }
    if (d === "lifestyles") {
      const lp = Number(item.lp || 0);
      const mult = Number(item.multiplier || 0);
      const flat = Number(item.cost || 0);
      return `LP Cost: <b style="color: var(--md-primary);">${lp} LP</b> ${mult ? `| Rent: <b style="color: var(--md-tertiary);">${mult > 0 ? '+' : ''}${mult}%</b>` : ''} ${flat ? `| +<b style="color: var(--md-tertiary);">${flat.toLocaleString()}&yen;/mo</b>` : ''}`;
    }
    if (d === "weapons") {
      const sk = item.useskill || item.category || "--";
      const accs = item.accessories?.accessory ? window.SR5Registry.ensureArray(item.accessories.accessory).map(a => a.name).filter(Boolean).join(", ") : "";
      return `DV <b>${esc(item.damage || "--")}</b> | AP <b>${esc(item.ap ?? 0)}</b> | Acc <b>${esc(item.accuracy || "--")}</b> | Mode <b>${esc(item.mode || "--")}</b> | RC <b>${esc(item.rc ?? 0)}</b> | Ammo <b>${esc(item.ammo || "--")}</b> | <b style="color: var(--md-tertiary);">${window.SR5Formula.evalCost(item, {rating: r}).toLocaleString()}&yen;</b>`
        + `<div class="mt-1 text-xs" style="color: var(--md-primary);">Skill: <b>${esc(sk)}</b> | Range: <b>${esc(item.range || (item.type === 'Melee' ? 'Reach ' + (item.reach || 0) : '--'))}</b> | Conceal: <b>${esc(item.conceal ?? 0)}</b>${accs ? ` | Incl: ${esc(accs)}` : ''}</div>`;
    }
    if (d === "cyberware" || d === "bioware") {
      const grade = window.SR5Registry.getGrade(d, selectedGrade);
      const ess = window.SR5Formula.evalEssence(item, { rating: r, gradeEssMult: Number(grade.ess || 1) });
      const cost = Math.round(window.SR5Formula.evalCost(item, { rating: r }) * Number(grade.cost || 1));
      const subs = item.subsystems?.cyberware ? ` | Suite: ${window.SR5Registry.ensureArray(item.subsystems.cyberware).map(s => s.name).join(", ")}` : "";
      const bText = summarizeBonus(item.bonus);
      return `Ess <b style="color: var(--md-primary);">${ess}</b> | Cap <b>${esc(item.capacity || 0)}</b> | <b style="color: var(--md-tertiary);">${cost.toLocaleString()}&yen;</b>${esc(subs)}`
        + (bText ? `<div class="mt-1 text-xs" style="color: var(--md-primary);">${bText}</div>` : "");
    }
    if (d === "spells") return `Type ${esc(item.type)} | Range ${esc(item.range)} | Dur ${esc(item.duration)} | Drain <b style="color: var(--md-tertiary);">${esc(item.dv)}</b>`;
    if (d === "powers") {
      const maxP = Number(item.limit) > 1 ? Number(item.limit) : (item.levels ? 6 : 1);
      const effP = item.levels ? Math.min(r, maxP) : 1;
      const bText = summarizeBonus(item.bonus);
      return `<b style="color: var(--md-tertiary);">${Number((Number(item.points || 0) * effP).toFixed(2))} PP</b> ${item.levels ? `(R${effP}/${maxP})` : '(1-Level)'} | Action: ${esc(item.action || "Auto")}`
        + (bText ? `<div class="mt-1 text-xs" style="color: var(--md-primary);">${bText}</div>` : "");
    }
    if (d === "vehicles") return `Hnd ${esc(item.handling)} | Spd ${esc(item.speed)} | Bod ${esc(item.body)} | Arm ${esc(item.armor)} | Pil ${esc(item.pilot)} | Sen ${esc(item.sensor)} | <b style="color: var(--md-tertiary);">${window.SR5Formula.evalCost(item, {rating: r}).toLocaleString()}&yen;</b>`;
    if (d === "armor") {
      const mods = item.mods?.name ? window.SR5Registry.ensureArray(item.mods.name).join(", ") : "";
      const bText = summarizeBonus(item.bonus) || summarizeBonus(item.wirelessbonus);
      return `Armor <b style="color: var(--md-primary);">${esc(item.armor)}</b>${item.armoroverride ? ` (Stack <b>${esc(item.armoroverride)}</b>)` : ''} | Cap <b>${esc(item.armorcapacity || 0)}</b> | <b style="color: var(--md-tertiary);">${window.SR5Formula.evalCost(item, {rating: r}).toLocaleString()}&yen;</b>`
        + (mods || bText ? `<div class="mt-1 text-xs" style="color: var(--md-primary);">${mods ? 'Incl: ' + esc(mods) : ''}${mods && bText ? ' | ' : ''}${bText}</div>` : '');
    }
    // Gear rich info
    const cost = window.SR5Formula.evalCost(item, { rating: r });
    const capVal = item.armorcapacity || item.capacity || "";
    const drVal = item.devicerating || (item.rating ? `Max R${item.rating}` : "");
    const wb = item.weaponbonus ? `Ammo Mod: DV ${item.weaponbonus.damage >= 0 ? '+' : ''}${item.weaponbonus.damage || 0}, AP ${item.weaponbonus.ap || 0}` : "";
    const bText = summarizeBonus(item.bonus);
    return `Cost: <b style="color: var(--md-tertiary);">${cost.toLocaleString()}&yen;</b>${item.costfor > 1 ? ` (per ${item.costfor})` : ''}${capVal ? ` | Cap <b>${esc(capVal)}</b>` : ''}${drVal ? ` | <b>${esc(drVal)}</b>` : ''}`
      + (wb || bText ? `<div class="mt-1 text-xs" style="color: var(--md-primary);">${esc(wb)}${wb && bText ? ' | ' : ''}${bText}</div>` : '');
  }

  function renderList() {
    const state = window.AppStore.state, sheet = window.SR5Calculator.compute(state);
    const listEl = document.getElementById("cat-results-list");
    const countEl = document.getElementById("cat-results-count");
    const pageEl = document.getElementById("cat-pagination-controls");
    const checkAvail = AVAIL_DOMAINS.has(activeConfig.domain);
    const isAug = activeConfig.domain === "cyberware" || activeConfig.domain === "bioware";
    const isQual = activeConfig.domain === "qualities";
    const gradeObj = isAug ? window.SR5Registry.getGrade(activeConfig.domain, selectedGrade) : null;
    const esc = window.escHtml || (s => String(s ?? ""));

    const filtered = [];
    for (const item of allItems) {
      if (selectedCategory === "__EXPLOSIVES__") {
        const isExp = item.category === "Explosives" || /grenade|missile|rocket|c4|detonator|mine|plastic explosive/i.test(item.name || "");
        if (!isExp) continue;
      } else if (selectedCategory === "__THROWABLES__") {
        const isThrow = item.useskill === "Throwing Weapons" || /shuriken|throwing|boomerang|javelin|chakram/i.test(item.name || "");
        if (!isThrow) continue;
      } else if (selectedCategory === "__LAUNCHERS__") {
        if (!/grenade launcher|missile launcher|flamethrower/i.test(item.category || "")) continue;
      } else if (selectedCategory !== "ALL" && item.category !== selectedCategory) {
        continue;
      }

      if (filterBook !== "ALL" && String(item.source || "").toUpperCase() !== filterBook) continue;
      if (isQual && onlyRatedQualities && window.SR5QualityMechanics.getMaxRating(item) <= 1) continue;

      if (filterMaxCost > 0 && checkAvail) {
        const cEst = window.SR5Formula.evalCost(item, { rating: selectedRating });
        if (cEst > filterMaxCost) continue;
      }

      if (searchQuery) {
        const qEff = isQual ? window.SR5QualityMechanics.describeEffect(item, 1) : "";
        const hay = `${item.name} ${item.category || ""} ${item.source || ""} ${item.avail || ""} ${item.useskill || ""} ${qEff}`.toLowerCase();
        if (!hay.includes(searchQuery)) continue;
      }

      const reqVal = window.SR5Requirements.validateItem(item, sheet, window.SR5Registry);
      const reasons = [...reqVal.reasons];
      let avInfo = null;
      if (checkAvail) {
        const isSuite = item.category === "Cybersuite" || item.forcegrade === "Standard";
        avInfo = window.SR5ChargenSystems.checkItemAvailability(item, state, {
          rating: selectedRating,
          gradeAvailMod: (isAug && !isSuite) ? Number(gradeObj?.avail || 0) : 0,
          gradeName: (isAug && !isSuite) ? selectedGrade : null
        });
        if (filterLegality !== "ALL" && avInfo.avail.legality !== filterLegality) continue;
        if (!avInfo.allowed) reasons.push(...avInfo.reasons);
      }

      const allowed = reasons.length === 0;
      if (!showLocked && !allowed) continue;
      filtered.push({ item, allowed, reasons, avInfo });
    }

    filtered.sort((a, b) => (a.allowed === b.allowed) ? 0 : (a.allowed ? -1 : 1));

    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (currentPage >= totalPages) currentPage = totalPages - 1;
    const startIdx = currentPage * PAGE_SIZE;
    const slice = filtered.slice(startIdx, startIdx + PAGE_SIZE);

    countEl.textContent = filtered.length > 0
      ? `Showing ${startIdx + 1}-${startIdx + slice.length} of ${filtered.length} matches`
      : `0 matches`;

    pageEl.innerHTML = totalPages > 1 ? `
      <button onclick="SR5CatalogModal.setPage(${currentPage - 1})" ${currentPage <= 0 ? 'disabled' : ''} class="md-btn-outlined py-1 px-3 disabled:opacity-30">&lt; Prev</button>
      <span class="px-2 font-semibold">Page ${currentPage + 1} / ${totalPages}</span>
      <button onclick="SR5CatalogModal.setPage(${currentPage + 1})" ${currentPage >= totalPages - 1 ? 'disabled' : ''} class="md-btn-tonal py-1 px-3 disabled:opacity-30">Next &gt;</button>
    ` : "";

    listEl.innerHTML = slice.map(({ item, allowed, reasons, avInfo }) => {
      const locked = !allowed;
      const safeId = String(item.id || item.name).replace(/\\/g, "\\\\").replace(/'/g, "\\'");
      const qMaxR = isQual ? window.SR5QualityMechanics.getMaxRating(item) : 1;
      const qClampedR = isQual ? window.SR5QualityMechanics.clampRating(item, selectedRating) : selectedRating;

      return `
        <div class="${locked ? 'md-card' : 'md-card-inner'} p-4 flex flex-col justify-between gap-2.5" style="${locked ? 'opacity: 0.85;' : ''}">
          <div class="space-y-1.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-sm font-semibold">${esc(item.name)}</span>
              <span class="md-body-sm mono">${esc(item.source || "SR5")} p.${esc(item.page || "?")}</span>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              ${renderAvailBadge(avInfo)}
              <span class="${isQual && item.category === 'Negative' ? 'md-badge-error' : 'md-badge-secondary'} px-2 py-0.5 text-xs">${esc(item.category || activeConfig.domain)}</span>
              ${isQual ? (qMaxR > 1
                ? `<span class="md-badge-primary px-2 py-0.5 text-xs font-bold mono">RATED (Levels 1-${qMaxR})</span>`
                : `<span class="md-badge-secondary px-2 py-0.5 text-xs mono">Max R1</span>`
              ) : ''}
            </div>
            <div class="md-body-sm mono">${formatItemStats(item)}</div>
            ${locked ? `<div class="md-badge-error px-2.5 py-1.5 text-xs font-medium">[LOCKED] ${esc(reasons.join(" | "))}</div>` : ''}
          </div>
          <div class="flex justify-end pt-1">
            <button onclick="SR5CatalogModal.pick('${safeId}')" class="${locked ? 'md-btn-outlined' : 'md-btn-filled'}">
              ${locked ? 'Force Add' : (isQual && qMaxR > 1 ? `+ Add (R${qClampedR}/${qMaxR})` : '+ Add Item')}
            </button>
          </div>
        </div>
      `;
    }).join("") || '<div class="md-body-sm p-4">No matching items found.</div>';
  }

  function pick(idOrName) {
    const item = window.SR5Registry.getById(idOrName) || allItems.find(i => i.name === idOrName);
    if (item && activeConfig?.onSelect) {
      let finalRating = selectedRating;
      if (activeConfig.domain === "qualities") {
        finalRating = window.SR5QualityMechanics.clampRating(item, selectedRating);
      } else if (activeConfig.domain === "powers") {
        const maxP = Number(item.limit) > 1 ? Number(item.limit) : (item.levels ? 6 : 1);
        finalRating = item.levels ? Math.min(selectedRating, maxP) : 1;
      }
      activeConfig.onSelect(item, { rating: finalRating, grade: selectedGrade });
      renderList();
    }
  }

  return { open, close, onSearch, onCategory, onLegality, onMaxCost, onBook, onRating, onGrade, onToggleLocked, onToggleOnlyRated, setPage, pick };
})();
