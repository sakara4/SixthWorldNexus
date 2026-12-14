/**
 * SIXTH WORLD NEXUS UI - PHASE 2 MODULE: FAKE SIN, LICENSE & CREDSTICK WALLET (ui/sin_wallet.js)
 * 100% Offline (file:///), zero external dependencies.
 * Syncs Fake SINs from state.gear, supports Loadout SIN linking, and fixes Credstick button layout.
 */
window.SR5SinWallet = (function() {
  const expandedSins = new Set();
  const expandedLicenses = new Set();

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escJs(s) {
    return window.escJs ? window.escJs(s) : esc(String(s ?? "").replace(/\\/g, "\\\\").replace(/'/g, "\\'"));
  }

  function importGearSins(state, wallet) {
    const gearSins = (state?.gear || []).filter(g => g && /fake sin/i.test(g.name || ""));
    if (!gearSins.length) return false;
    if (!Array.isArray(wallet.dismissedGearKeys)) wallet.dismissedGearKeys = [];

    let importedAny = false;
    gearSins.forEach((g, idx) => {
      const gearKey = String(g.id || `${g.identityName || g.name || "Fake SIN"}_${g.rating || 1}_${idx}`);
      if (wallet.dismissedGearKeys.includes(gearKey)) return;
      const alias = String(g.identityName || g.name || "Fake SIN").trim();
      const rating = Math.max(1, Math.min(6, parseInt(g.rating || 1, 10) || 1));
      const exists = wallet.sins.some(s => s.gearKey === gearKey || (s.alias === alias && Number(s.rating) === rating));
      if (!exists) {
        const lics = Array.isArray(g.licenses)
          ? g.licenses.map((l, li) => ({
              id: `lic_g_${idx}_${li}`,
              name: String(l.name || "Fake License"),
              rating: Math.max(1, Math.min(6, parseInt(l.rating || rating, 10) || rating))
            }))
          : [];
        wallet.sins.push({
          id: "sin_gear_" + idx + "_" + Math.abs(gearKey.split("").reduce((a, c) => ((a << 5) - a + c.charCodeAt(0)) | 0, 0)),
          gearKey,
          alias,
          rating,
          burned: Boolean(g.burned),
          licenses: lics
        });
        importedAny = true;
      }
    });
    return importedAny;
  }

  function ensureWallet(state) {
    if (!state || typeof state !== "object") {
      return { activeSinId: null, sins: [], credsticks: [], dismissedGearKeys: [] };
    }
    const hadWallet = Boolean(state.sinWallet && typeof state.sinWallet === "object");
    if (!hadWallet) {
      state.sinWallet = {
        activeSinId: null,
        sins: [],
        dismissedGearKeys: [],
        credsticks: []
      };
    }
    if (!Array.isArray(state.sinWallet.sins)) state.sinWallet.sins = [];
    if (!Array.isArray(state.sinWallet.credsticks)) state.sinWallet.credsticks = [];
    if (!Array.isArray(state.sinWallet.dismissedGearKeys)) state.sinWallet.dismissedGearKeys = [];

    importGearSins(state, state.sinWallet);

    if (!state.sinWallet.activeSinId || !state.sinWallet.sins.some(s => s.id === state.sinWallet.activeSinId)) {
      state.sinWallet.activeSinId = state.sinWallet.sins[0]?.id || null;
    }
    return state.sinWallet;
  }

  function toggleSinExpand(sinId) {
    if (expandedSins.has(sinId)) expandedSins.delete(sinId);
    else expandedSins.add(sinId);
    AppStore.update(() => {});
  }

  function toggleLicensesExpand(sinId) {
    if (expandedLicenses.has(sinId)) expandedLicenses.delete(sinId);
    else expandedLicenses.add(sinId);
    AppStore.update(() => {});
  }

  function setActiveSin(sinId) {
    AppStore.update(st => {
      const w = ensureWallet(st);
      w.activeSinId = sinId;
    });
  }

  function addSin() {
    const aliasEl = document.getElementById("sw-new-sin-alias");
    const ratingEl = document.getElementById("sw-new-sin-rating");
    const alias = (aliasEl?.value || "").trim() || "New Fake SIN";
    const rating = Math.max(1, Math.min(6, parseInt(ratingEl?.value || "4", 10) || 4));
    AppStore.update(st => {
      const w = ensureWallet(st);
      const id = "sin_" + Date.now();
      w.sins.push({ id, alias, rating, burned: false, licenses: [] });
      w.activeSinId = id;
      expandedSins.add(id);
      expandedLicenses.add(id);
    });
  }

  function toggleBurned(sinId) {
    AppStore.update(st => {
      const w = ensureWallet(st);
      const sin = w.sins.find(s => s.id === sinId);
      if (sin) sin.burned = !sin.burned;
    });
  }

  function removeSin(sinId) {
    expandedSins.delete(sinId);
    expandedLicenses.delete(sinId);
    AppStore.update(st => {
      const w = ensureWallet(st);
      const target = w.sins.find(s => s.id === sinId);
      if (target && target.gearKey && !w.dismissedGearKeys.includes(target.gearKey)) {
        w.dismissedGearKeys.push(target.gearKey);
      }
      w.sins = w.sins.filter(s => s.id !== sinId);
      if (w.activeSinId === sinId) w.activeSinId = w.sins[0]?.id || null;
      if (Array.isArray(st.loadouts)) {
        st.loadouts.forEach(k => { if (k && k.sinId === sinId) k.sinId = ""; });
      }
    });
  }

  function addLicense(sinId) {
    const nameEl = document.getElementById("sw-lic-name-" + sinId);
    const ratingEl = document.getElementById("sw-lic-rating-" + sinId);
    const name = (nameEl?.value || "").trim();
    if (!name) return;
    const rating = Math.max(1, Math.min(6, parseInt(ratingEl?.value || "4", 10) || 4));
    AppStore.update(st => {
      const w = ensureWallet(st);
      const sin = w.sins.find(s => s.id === sinId);
      if (sin) {
        if (!Array.isArray(sin.licenses)) sin.licenses = [];
        sin.licenses.push({ id: "lic_" + Date.now(), name, rating });
        expandedLicenses.add(sinId);
      }
    });
  }

  function removeLicense(sinId, licId) {
    AppStore.update(st => {
      const w = ensureWallet(st);
      const sin = w.sins.find(s => s.id === sinId);
      if (sin && Array.isArray(sin.licenses)) {
        sin.licenses = sin.licenses.filter(l => l.id !== licId);
      }
    });
  }

  function addCredstick() {
    const labelEl = document.getElementById("sw-cs-label");
    const balEl = document.getElementById("sw-cs-bal");
    const label = (labelEl?.value || "").trim() || "Certified Credstick";
    const balance = Math.max(0, parseInt(balEl?.value || "0", 10) || 0);
    AppStore.update(st => {
      const w = ensureWallet(st);
      w.credsticks.push({
        id: "cs_" + Date.now(),
        label,
        tier: balance > 20000 ? "Gold / Platinum" : (balance > 5000 ? "Silver (20k)" : "Standard (5k)"),
        balance
      });
    });
  }

  function modCredstick(csId, delta) {
    AppStore.update(st => {
      const w = ensureWallet(st);
      const cs = w.credsticks.find(c => c.id === csId);
      if (cs) cs.balance = Math.max(0, Number(cs.balance || 0) + Number(delta || 0));
    });
  }

  function removeCredstick(csId) {
    AppStore.update(st => {
      const w = ensureWallet(st);
      w.credsticks = w.credsticks.filter(c => c.id !== csId);
    });
  }

  function computeCoverage(state, activeSin) {
    const lics = (!activeSin || activeSin.burned) ? [] : (activeSin.licenses || []);
    const licText = lics.map(l => String(l.name || "").toLowerCase()).join(" | ");
    const hasWeapons = Array.isArray(state?.weapons) && state.weapons.some(w => w.equipped !== false);
    const hasAugs = Array.isArray(state?.augmentations) && state.augmentations.length > 0;
    const hasDeck = Array.isArray(state?.gear) && state.gear.some(g => /deck|rcc/i.test(g.name || ""));

    const checks = [];
    if (hasWeapons) {
      checks.push({ label: "Carried Weapons", covered: /firearm|weapon|gun|conceal|bounty|security/.test(licText) });
    }
    if (hasAugs) {
      checks.push({ label: "Augmentations", covered: /aug|cyber|bio|medical|bodyguard|security/.test(licText) });
    }
    if (hasDeck) {
      checks.push({ label: "Cyberdeck / RCC", covered: /matrix|deck|hacker|matrix security|software|program/.test(licText) });
    }
    return checks;
  }

  function renderCard(state) {
    const w = ensureWallet(state || {});
    const activeSin = w.sins.find(s => s.id === w.activeSinId) || w.sins[0] || null;
    const coverage = computeCoverage(state, activeSin);
    const totalCreds = w.credsticks.reduce((sum, c) => sum + Number(c.balance || 0), 0);

    return `
      <div class="space-y-3 pt-3 border-t md-divider">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span class="md-overline block">FAKE SIN, LICENSES &amp; CREDSTICKS</span>
            <div class="text-sm font-bold">Identities, Permits &amp; Credstick Wallet</div>
          </div>
          <div class="flex flex-wrap gap-1.5 mono text-xs">
            <span class="${activeSin && !activeSin.burned ? 'md-badge-primary' : 'md-badge-error'} px-2.5 py-0.5 font-bold">
              ${activeSin ? (activeSin.burned ? `BURNED: ${esc(activeSin.alias)}` : `SIN R${activeSin.rating}: ${esc(activeSin.alias)}`) : "NO SIN"}
            </span>
            <span class="md-badge-tertiary px-2.5 py-0.5 font-bold">${totalCreds.toLocaleString()}&yen;</span>
          </div>
        </div>

        ${coverage.length ? `
          <div class="flex flex-wrap items-center gap-1.5 text-xs mono">
            <span class="md-body-sm">Coverage:</span>
            ${coverage.map(c => `
              <span class="${c.covered ? 'md-badge-primary' : 'md-badge-error'} px-2 py-0.5 font-semibold">
                ${c.covered ? 'OK' : 'NO LIC'}: ${esc(c.label)}
              </span>
            `).join("")}
          </div>
        ` : ""}

        <!-- ADD NEW FAKE SIN -->
        <div class="flex flex-wrap gap-1.5">
          <input id="sw-new-sin-alias" type="text" placeholder="New Fake SIN alias..." class="md-input flex-1 min-w-[150px] py-1.5 text-xs" />
          <select id="sw-new-sin-rating" class="md-input w-16 py-1.5 text-xs mono">
            ${[1,2,3,4,5,6].map(r => `<option value="${r}" ${r===4?'selected':''}>R${r}</option>`).join("")}
          </select>
          <button type="button" onclick="SR5SinWallet.addSin()" class="md-btn-tonal py-1.5 px-3 text-xs">+ SIN</button>
        </div>

        <!-- COLLAPSIBLE SINGLE-LINE SIN ROWS -->
        <div class="space-y-1.5">
          ${w.sins.map(sin => {
            const isAct = activeSin && sin.id === activeSin.id;
            const isOpen = expandedSins.has(sin.id);
            const licList = sin.licenses || [];
            const licOpen = expandedLicenses.has(sin.id);

            return `
              <div class="md-card-inner px-3 py-2 space-y-2" style="${sin.burned ? 'border-color: var(--md-error); opacity: 0.85;' : (isAct ? 'border-color: var(--md-primary);' : '')}">
                <div class="flex items-center justify-between gap-2 min-h-[28px]">
                  <button type="button" onclick="SR5SinWallet.toggleSinExpand('${escJs(sin.id)}')" class="flex items-center gap-2 min-w-0 flex-1 text-left bg-transparent border-0 cursor-pointer p-0 text-inherit">
                    <span class="mono text-xs font-bold shrink-0">${isOpen ? 'v' : '>'}</span>
                    <span class="${sin.burned ? 'md-badge-error' : 'md-badge-primary'} px-1.5 py-0.5 text-[11px] font-bold mono shrink-0">R${sin.rating}</span>
                    <span class="text-xs font-bold truncate ${sin.burned ? 'line-through' : ''}" title="${esc(sin.alias)}">${esc(sin.alias)}</span>
                    <span class="md-body-sm mono shrink-0">[${licList.length} lic]</span>
                    ${sin.burned ? '<span class="md-badge-error px-1.5 py-0.5 text-[10px] font-bold mono shrink-0">BURNED</span>' : (isAct ? '<span class="md-badge-primary px-1.5 py-0.5 text-[10px] font-bold mono shrink-0">ACTIVE</span>' : '')}
                  </button>
                  <div class="flex items-center gap-1 shrink-0">
                    ${!sin.burned ? `<button type="button" onclick="SR5SinWallet.setActiveSin('${escJs(sin.id)}')" class="${isAct ? 'md-btn-filled' : 'md-btn-tonal'} py-0.5 px-2 text-[11px]">${isAct ? 'Active' : 'Use'}</button>` : ''}
                    <button type="button" onclick="SR5SinWallet.toggleBurned('${escJs(sin.id)}')" class="${sin.burned ? 'md-btn-outlined' : 'md-btn-error'} py-0.5 px-2 text-[11px]">${sin.burned ? 'Unburn' : 'Burn'}</button>
                    <button type="button" onclick="SR5SinWallet.removeSin('${escJs(sin.id)}')" class="md-icon-btn w-7 h-7 text-[11px]" title="Remove SIN">X</button>
                  </div>
                </div>

                ${isOpen ? `
                  <div class="pt-2 border-t md-divider space-y-2">
                    <div class="flex items-center justify-between gap-2">
                      <button type="button" onclick="SR5SinWallet.toggleLicensesExpand('${escJs(sin.id)}')" class="flex items-center gap-1.5 text-xs font-semibold bg-transparent border-0 cursor-pointer p-0 text-inherit mono">
                        <span>${licOpen ? 'v' : '>'}</span>
                        <span>Licenses (${licList.length})</span>
                      </button>
                    </div>

                    ${licOpen ? `
                      <div class="flex flex-wrap gap-1.5">
                        ${licList.map(lic => `
                          <span class="${sin.burned ? 'md-badge-error' : 'md-badge-secondary'} px-2 py-0.5 text-[11px] mono inline-flex items-center gap-1">
                            <span>${esc(lic.name)} (R${lic.rating})</span>
                            <button type="button" onclick="SR5SinWallet.removeLicense('${escJs(sin.id)}', '${escJs(lic.id)}')" class="border-0 bg-transparent cursor-pointer font-bold opacity-75 hover:opacity-100">x</button>
                          </span>
                        `).join("") || '<span class="md-body-sm">No licenses on this SIN.</span>'}
                      </div>

                      ${!sin.burned ? `
                        <div class="flex flex-wrap gap-1.5">
                          <input id="sw-lic-name-${esc(sin.id)}" type="text" placeholder="License name..." class="md-input flex-1 min-w-[140px] py-1 text-xs" />
                          <select id="sw-lic-rating-${esc(sin.id)}" class="md-input w-16 py-1 text-xs mono">
                            ${[1,2,3,4,5,6].map(r => `<option value="${r}" ${r===sin.rating?'selected':''}>R${r}</option>`).join("")}
                          </select>
                          <button type="button" onclick="SR5SinWallet.addLicense('${escJs(sin.id)}')" class="md-btn-outlined py-1 px-2.5 text-xs">+ Lic</button>
                        </div>
                      ` : ''}
                    ` : ''}
                  </div>
                ` : ''}
              </div>
            `;
          }).join("")}
        </div>

        <!-- CREDSTICKS -->
        <div class="pt-2 border-t md-divider space-y-2">
          <span class="md-overline block">Credsticks</span>
          <div class="flex flex-wrap gap-1.5">
            <input id="sw-cs-label" type="text" placeholder="Credstick label..." class="md-input flex-1 min-w-[140px] py-1 text-xs" />
            <input id="sw-cs-bal" type="number" min="0" step="50" value="1000" class="md-input w-20 py-1 text-xs mono" />
            <button type="button" onclick="SR5SinWallet.addCredstick()" class="md-btn-tonal py-1 px-2.5 text-xs">+ Stick</button>
          </div>
          <div class="space-y-1.5">
            ${w.credsticks.map(cs => `
              <div class="md-card-inner px-3 py-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 text-xs">
                <div class="flex items-center gap-2 min-w-0 flex-1">
                  <span class="font-semibold truncate" title="${esc(cs.label)}">${esc(cs.label)}</span>
                  <span class="mono font-bold whitespace-nowrap shrink-0" style="color: var(--md-tertiary);">${Number(cs.balance || 0).toLocaleString()}&yen;</span>
                </div>
                <div class="flex items-center gap-1.5 mono shrink-0">
                  <button type="button" onclick="SR5SinWallet.modCredstick('${escJs(cs.id)}', -100)" class="md-btn-outlined py-0.5 px-2 text-[11px] mono whitespace-nowrap">-100</button>
                  <button type="button" onclick="SR5SinWallet.modCredstick('${escJs(cs.id)}', 500)" class="md-btn-tonal py-0.5 px-2 text-[11px] mono whitespace-nowrap">+500</button>
                  <button type="button" onclick="SR5SinWallet.removeCredstick('${escJs(cs.id)}')" class="md-icon-btn w-7 h-7 text-[11px] shrink-0" title="Remove Credstick">X</button>
                </div>
              </div>
            `).join("")}
          </div>
        </div>
      </div>
    `;
  }

  return {
    ensureWallet,
    renderCard,
    toggleSinExpand,
    toggleLicensesExpand,
    setActiveSin,
    addSin,
    toggleBurned,
    removeSin,
    addLicense,
    removeLicense,
    addCredstick,
    modCredstick,
    removeCredstick
  };
})();
