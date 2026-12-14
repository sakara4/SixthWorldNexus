/**
 * SIXTH WORLD NEXUS UI - PHASE 2 HELPER: CATEGORY-BOUND AMMO & PROGRESSIVE RECOIL
 * 100% Offline (file:///), zero external dependencies.
 */
window.SR5AmmoRecoil = (function() {
  const expandedAmmoCats = new Set();
  const expandedSheetStock = new Set();

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escJs(s) { return window.escJs ? window.escJs(s) : esc(String(s ?? "").replace(/\\\\/g, "\\\\\\\\").replace(/'/g, "\\\\'")); }

  function toggleAmmoCategory(catName) {
    const k = String(catName || "Unassigned");
    if (expandedAmmoCats.has(k)) expandedAmmoCats.delete(k);
    else expandedAmmoCats.add(k);
    AppStore.update(() => {});
  }

  function toggleSheetStock(weaponIdx) {
    const key = String(weaponIdx ?? 0);
    if (expandedSheetStock.has(key)) expandedSheetStock.delete(key);
    else expandedSheetStock.add(key);
    AppStore.update(() => {});
  }

  function isAmmoCategoryExpanded(catName) {
    return expandedAmmoCats.has(String(catName || "Unassigned"));
  }

  function ensureTacticalState(state) {
    if (!state.combatTactical || typeof state.combatTactical !== "object") {
      state.combatTactical = { progressiveRecoil: 0, categoryAmmo: {} };
    }
    if (typeof state.combatTactical.progressiveRecoil !== "number") {
      state.combatTactical.progressiveRecoil = 0;
    }
    if (!state.combatTactical.categoryAmmo || typeof state.combatTactical.categoryAmmo !== "object") {
      state.combatTactical.categoryAmmo = {};
    }
    return state.combatTactical;
  }

  function stepRecoil(delta) {
    AppStore.update(st => {
      const tac = ensureTacticalState(st);
      tac.progressiveRecoil = Math.max(0, Number(tac.progressiveRecoil || 0) + Number(delta || 0));
    });
  }

  function resetRecoil() {
    AppStore.update(st => {
      const tac = ensureTacticalState(st);
      tac.progressiveRecoil = 0;
    });
  }

  function bindCategoryAmmo(weaponIdx, categoryName, ammoName) {
    const cat = String(categoryName || "General").trim() || "General";
    AppStore.update(st => {
      const tac = ensureTacticalState(st);
      tac.categoryAmmo[cat] = ammoName;
      if (Array.isArray(st.weapons)) {
        st.weapons.forEach((wp, i) => {
          const wpCat = String(wp.category || "").trim();
          if (i === weaponIdx || (wpCat && wpCat === cat)) {
            wp.ammoType = ammoName;
            wp.ammoCategory = cat;
          }
        });
      }
    });
  }

  function getStockpileForCategory(state, categoryName) {
    const pile = state?.ammoStockpile && typeof state.ammoStockpile === "object" ? state.ammoStockpile : {};
    const cat = String(categoryName || "").trim();
    const catLower = cat.toLowerCase();
    const entries = Object.entries(pile).filter(([, v]) => Number(v || 0) > 0);
    if (!entries.length) return [];

    const exactCat = entries.filter(([k]) => catLower && String(k).toLowerCase().startsWith(catLower + ":"));
    if (exactCat.length) return exactCat;

    return entries.filter(([k]) => !String(k).includes(":"));
  }

  function renderRecoilBar(state, weaponRc, weapon, weaponIdx) {
    const tac = ensureTacticalState(state || {});
    const prog = Number(tac.progressiveRecoil || 0);
    const rc = Number(weaponRc ?? 0);
    const penalty = -Math.max(0, prog - rc);
    const cat = String(weapon?.category || "General").trim() || "General";
    const boundAmmo = tac.categoryAmmo[cat] || weapon?.ammoType || "Regular Ammo";
    const catStock = getStockpileForCategory(state, cat);
    const stockOpen = expandedSheetStock.has(String(weaponIdx));

    return `
      <div class="w-full pt-2 mt-1 border-t md-divider space-y-2 text-xs mono">
        <div class="space-y-1.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="md-badge-secondary px-2 py-0.5 font-bold">${esc(cat)}</span>
              <span class="md-body-sm">Category Ammo:</span>
              <b>${esc(boundAmmo)}</b>
            </div>
            <button onclick="SR5AmmoRecoil.toggleSheetStock(${weaponIdx})" class="md-btn-outlined py-0.5 px-2 text-[11px] mono">
              ${stockOpen ? 'v' : '>'} ${esc(cat)} Stock (${catStock.reduce((s, [, v]) => s + Number(v || 0), 0)} rds)
            </button>
          </div>
          ${stockOpen ? `
            <div class="flex flex-wrap items-center gap-1 pt-1">
              ${catStock.length ? catStock.map(([nm, qty]) => {
                const cleanAmmo = nm.includes(":") ? nm.split(":").slice(1).join(":").trim() : nm;
                return `<button onclick="SR5AmmoRecoil.bindCategoryAmmo(${weaponIdx}, '${escJs(cat)}', '${escJs(cleanAmmo)}')" class="md-chip py-0.5 px-2 text-[11px]">${esc(cleanAmmo)}: <b>${qty}</b></button>`;
              }).join("") : `<span class="md-body-sm">No stock classified for ${esc(cat)}</span>`}
            </div>
          ` : ""}
        </div>

        <div class="md-card-high px-3 py-2 flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <span class="md-overline">Progressive Recoil</span>
            <b>${prog}</b>
            <span class="md-body-sm">/ RC ${rc}</span>
            <span class="${penalty < 0 ? 'md-badge-error' : 'md-badge-secondary'} px-2 py-0.5 font-bold">
              Mod ${penalty}
            </span>
          </div>
          <div class="flex items-center gap-1">
            <button onclick="SR5AmmoRecoil.stepRecoil(1)" data-tip="Add +1 progressive recoil" class="md-btn-tonal py-0.5 px-2 text-xs">+1</button>
            <button onclick="SR5AmmoRecoil.stepRecoil(3)" data-tip="Add +3 progressive recoil (BF/FA)" class="md-btn-tonal py-0.5 px-2 text-xs">+3</button>
            <button onclick="SR5AmmoRecoil.stepRecoil(-1)" data-tip="Reduce progressive recoil by 1" class="md-icon-btn w-6 h-6 text-xs">-1</button>
            <button onclick="SR5AmmoRecoil.resetRecoil()" data-tip="Reset progressive recoil" class="md-btn-outlined py-0.5 px-2 text-xs">Reset</button>
          </div>
        </div>
      </div>
    `;
  }

  return {
    renderRecoilBar,
    bindCategoryAmmo,
    stepRecoil,
    resetRecoil,
    toggleAmmoCategory,
    isAmmoCategoryExpanded,
    toggleSheetStock
  };
})();
