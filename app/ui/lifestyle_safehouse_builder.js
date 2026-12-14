/**
 * SIXTH WORLD NEXUS UI - PHASE 4: LIFESTYLE & SAFEHOUSE BUILDER (Run Faster)
 * Exposed on window.SR5LifestyleSafehouse. 100% offline, zero dice rollers.
 */
window.SR5LifestyleSafehouse = (function() {
  let isExpanded = false;
  let selectedIdx = 0;

  const FACILITY_ADDONS = [
    { id: "panic_room",   label: "Panic Room (Blast Vault)",  cost: 500,  bonus: "Structure 14 / Armor 16 shelter, 24h independent air & Faraday seal." },
    { id: "armorer_shop", label: "Hidden Armorer's Workshop", cost: 1000, bonus: "+2 dice to Armorer, Weapon Modding & Repair Extended Tests (hidden wall)." },
    { id: "magic_lodge",  label: "Magical Lodge",             cost: 200,  bonus: "Enables Rituals, Binding, Enchanting & Spell Learning up to Lodge Force." },
    { id: "grid_local",   label: "Local Grid Subscription",   cost: 50,   bonus: "Eliminates -2 Public Grid penalty on local grid Matrix actions." },
    { id: "grid_global",  label: "Global Grid Subscription",  cost: 100,  bonus: "Eliminates -2 Public Grid & Cross-Grid penalties worldwide." },
    { id: "medbay",       label: "Street Doc Medbay Suite",   cost: 750,  bonus: "+2 dice to First Aid / Medicine & Natural Healing recovery tests." },
    { id: "garage_bay",   label: "Vehicle & Drone Repair Bay",cost: 500,  bonus: "+2 dice to Automotive / Aeronautics Mechanic & Rigger 5.0 mods." },
    { id: "faraday",      label: "Faraday Cage / Signal Mesh",cost: 300,  bonus: "+6 Noise against outside wireless scans & Matrix eavesdropping." },
    { id: "escape_tunnel",label: "Secret Escape Tunnel",      cost: 400,  bonus: "Concealed secondary exit (+3 dice on Escape / Evasion during raids)." }
  ];

  const ZONE_BY_NEIGH = ["Z (Barrens)", "E (Fringe)", "D (Slums)", "C (Industrial)", "B (Middle)", "A (Upscale)", "AA / AAA (Corp)"];

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function ensureSafehouseMeta(st, lIdx) {
    st.safehouseMeta = st.safehouseMeta || {};
    if (!st.safehouseMeta[lIdx]) {
      st.safehouseMeta[lIdx] = { alias: "", district: "Seattle Sprawl", addons: [], lodgeForce: 6 };
    }
    if (!Array.isArray(st.safehouseMeta[lIdx].addons)) st.safehouseMeta[lIdx].addons = [];
    return st.safehouseMeta[lIdx];
  }

  function togglePanel() { isExpanded = !isExpanded; AppStore.update(() => {}); }
  function selectLifestyle(idx) { selectedIdx = Math.max(0, parseInt(idx, 10) || 0); AppStore.update(() => {}); }

  function setMetaField(lIdx, field, val) {
    AppStore.update(st => {
      const m = ensureSafehouseMeta(st, lIdx);
      if (field === "lodgeForce") m.lodgeForce = Math.max(1, Math.min(12, parseInt(val, 10) || 6));
      else m[field] = String(val ?? "");
    });
  }

  function toggleAddon(lIdx, addonId) {
    AppStore.update(st => {
      const m = ensureSafehouseMeta(st, lIdx);
      const pos = m.addons.indexOf(addonId);
      if (pos >= 0) m.addons.splice(pos, 1);
      else m.addons.push(addonId);
    });
  }

  function resetSafehouse(lIdx) {
    AppStore.update(st => {
      if (Array.isArray(st.lifestyles) && st.lifestyles[lIdx]) {
        const lf = st.lifestyles[lIdx];
        delete lf.comforts;
        delete lf.neighborhood;
        delete lf.security;
        lf.months = 1;
        lf.qualities = [];
      }
      st.safehouseMeta = st.safehouseMeta || {};
      st.safehouseMeta[lIdx] = { alias: "", district: "Seattle Sprawl", addons: [], lodgeForce: 6 };
    });
  }

  function removeSafehouse(lIdx) {
    AppStore.update(st => {
      if (!Array.isArray(st.lifestyles) || st.lifestyles.length <= 1) return;
      st.lifestyles.splice(lIdx, 1);
      const oldMeta = st.safehouseMeta || {};
      const nextMeta = {};
      let nIdx = 0;
      for (let i = 0; i <= st.lifestyles.length; i++) {
        if (i === lIdx) continue;
        if (oldMeta[i]) nextMeta[nIdx] = oldMeta[i];
        nIdx++;
      }
      st.safehouseMeta = nextMeta;
      st.lifestyle = st.lifestyles[0];
      selectedIdx = Math.max(0, Math.min(selectedIdx, st.lifestyles.length - 1));
    });
  }

  function payMonthlyUpkeep(lIdx, totalCost, label) {
    if (!window.AppStore || totalCost <= 0) return;
    window.AppStore.update(c => {
      c.careerLedger = c.careerLedger || [];
      c.careerLedger.unshift({
        date: new Date().toISOString().slice(0, 10),
        note: `Monthly Lifestyle & Safehouse Upkeep (${label})`,
        karma: 0,
        nuyen: -Math.abs(Number(totalCost || 0))
      });
    });
  }

  function renderPanel(state, sheet) {
    const st = state || {};
    const sh = sheet || {};
    const list = (Array.isArray(sh.lifestylesDetails) && sh.lifestylesDetails.length > 0)
      ? sh.lifestylesDetails
      : (sh.lifestyleDetails ? [sh.lifestyleDetails] : []);
    if (!list.length) return "";

    const safeIdx = Math.min(selectedIdx, list.length - 1);
    const lf = list[safeIdx];
    const meta = ensureSafehouseMeta(st, safeIdx);
    const activeAddons = FACILITY_ADDONS.filter(a => meta.addons.includes(a.id));
    const addonMonthly = activeAddons.reduce((s, a) => s + a.cost, 0);
    const totalMonthly = Number(lf.monthlyCost || 0) + addonMonthly;
    const neighVal = Number(lf.tiers?.neighborhood?.val ?? 2);
    const estZone = ZONE_BY_NEIGH[Math.max(0, Math.min(ZONE_BY_NEIGH.length - 1, neighVal))];
    const allLifestyles = window.SR5Registry ? window.SR5Registry.getCollection("lifestyles", "lifestyles") : [];
    const safeTitle = (meta.alias || "").trim() || `${lf.name} Safehouse`;

    return `
      <section class="md-card p-5 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <button type="button" onclick="SR5LifestyleSafehouse.togglePanel()" class="flex items-center gap-2 text-left bg-transparent border-0 cursor-pointer p-0 text-inherit min-w-0">
            <span class="md-icon-btn w-6 h-6 mono text-xs font-bold shrink-0">${isExpanded ? "v" : ">"}</span>
            <div class="min-w-0">
              <span class="md-overline block leading-tight">Run Faster // Safehouse Builder</span>
              <div class="text-sm font-bold leading-snug">Lifestyle, Workshops &amp; Safehouse Builder</div>
            </div>
          </button>
          <div class="flex items-center gap-1.5 mono text-xs shrink-0">
            <span class="md-badge-tertiary px-2.5 py-0.5 font-bold">${totalMonthly.toLocaleString()}&yen;/mo</span>
            <span class="md-badge-primary px-2 py-0.5 font-bold">${activeAddons.length} Facility</span>
          </div>
        </div>

        ${isExpanded ? `
          <div class="md-card-inner p-3.5 space-y-3 text-xs mono">
            <!-- LIFESTYLE SELECTOR & ADD -->
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-1.5 flex-1 min-w-[160px]">
                <select onchange="SR5LifestyleSafehouse.selectLifestyle(this.value)" class="md-select flex-1 py-1 text-xs">
                  ${list.map((item, i) => `<option value="${i}" ${i === safeIdx ? 'selected' : ''}>#${i + 1}: ${esc(item.name)} (${item.monthlyCost.toLocaleString()}&yen;/mo)</option>`).join("")}
                </select>
                <button type="button" onclick="SR5OmniBuilder.addLifestyle()" class="md-btn-tonal py-1 px-2.5 text-xs">+ Safehouse</button>
                <button type="button" onclick="SR5LifestyleSafehouse.resetSafehouse(${safeIdx})" data-tip="Reset selected safehouse tiers, alias and facilities to defaults" class="md-btn-outlined py-1 px-2.5 text-xs">Reset</button>
                ${list.length > 1 ? `<button type="button" onclick="SR5LifestyleSafehouse.removeSafehouse(${safeIdx})" data-tip="Delete this safehouse from the character" class="md-btn-error py-1 px-2.5 text-xs">Delete</button>` : ""}
              </div>
              <span class="${lf.lpRemaining < 0 ? 'md-badge-tertiary' : 'md-badge-primary'} px-2 py-0.5 font-bold">${lf.lpRemaining}/${lf.lpAvailable} LP</span>
            </div>

            <!-- ALIAS, TIER & DISTRICT -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input type="text" value="${esc(meta.alias || '')}" onchange="SR5LifestyleSafehouse.setMetaField(${safeIdx}, 'alias', this.value)" placeholder="Safehouse alias (e.g. Tacoma Loft)..." class="md-input py-1 text-xs" />
              <select onchange="SR5OmniBuilder.setLifestyleAt(${safeIdx}, this.value)" class="md-select py-1 text-xs">
                ${allLifestyles.map(al => `<option value="${esc(al.name)}" ${lf.name === al.name ? 'selected' : ''}>${esc(al.name)} (${Number(al.cost || 0).toLocaleString()}&yen; | ${al.lp} LP)</option>`).join("")}
              </select>
            </div>

            <!-- RUN FASTER 3-PILLAR POINT CONFIGURATOR -->
            ${lf.tiers ? `
              <div class="grid grid-cols-3 gap-2 text-center">
                ${[
                  { k: "comforts",     lbl: "Comforts" },
                  { k: "neighborhood", lbl: "Neighborhood" },
                  { k: "security",     lbl: "Security" }
                ].map(row => {
                  const t = lf.tiers[row.k];
                  return `
                    <div class="md-card-high p-2 rounded-lg space-y-1">
                      <div class="md-overline text-[10px]">${row.lbl}</div>
                      <div class="flex items-center justify-center gap-1">
                        <button type="button" onclick="SR5OmniBuilder.modLifestyleTier(${safeIdx}, '${row.k}', -1)" ${t.val <= t.min ? 'disabled' : ''} class="md-icon-btn w-5 h-5 text-xs disabled:opacity-30">-</button>
                        <b class="w-8">${t.val}/${t.max}</b>
                        <button type="button" onclick="SR5OmniBuilder.modLifestyleTier(${safeIdx}, '${row.k}', 1)" ${t.val >= t.max ? 'disabled' : ''} class="md-icon-btn w-5 h-5 text-xs disabled:opacity-30">+</button>
                      </div>
                    </div>
                  `;
                }).join("")}
              </div>
              <div class="md-body-sm">Est. District Zone: <b style="color: var(--md-primary);">${esc(estZone)}</b> | Maglock/Alarm Tier: <b>R${Math.max(1, Number(lf.tiers.security?.val || 2))}</b> | Months Paid: <b>${lf.months}</b></div>
            ` : ''}

            <!-- SAFEHOUSE FACILITY ADD-ONS -->
            <div class="space-y-1.5 pt-2 border-t md-divider">
              <span class="md-overline block text-[10px]">Safehouse Facilities &amp; Workshops</span>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                ${FACILITY_ADDONS.map(ad => {
                  const on = meta.addons.includes(ad.id);
                  return `
                    <button type="button" onclick="SR5LifestyleSafehouse.toggleAddon(${safeIdx}, '${ad.id}')" data-tip="${esc(ad.bonus)}"
                      class="${on ? 'md-card-high' : 'md-card'} p-2 text-left border-0 cursor-pointer rounded-lg flex items-center justify-between gap-2"
                      style="${on ? 'outline: 1px solid var(--md-primary);' : 'opacity: 0.78;'}">
                      <span class="font-semibold truncate">${on ? '&#10003; ' : ''}${esc(ad.label)}</span>
                      <span class="md-body-sm shrink-0">+${ad.cost}&yen;</span>
                    </button>
                  `;
                }).join("")}
              </div>
              ${meta.addons.includes("magic_lodge") ? `
                <div class="md-card-high px-3 py-1.5 rounded-lg flex items-center justify-between gap-2">
                  <span>Magical Lodge Force (Astral Barrier &amp; Ritual Cap):</span>
                  <input type="number" min="1" max="12" value="${meta.lodgeForce || 6}" onchange="SR5LifestyleSafehouse.setMetaField(${safeIdx}, 'lodgeForce', this.value)" class="md-input w-14 py-0.5 text-center font-bold text-xs" />
                </div>
              ` : ''}
            </div>

            <!-- ACTIVE DOWNTIME BONUSES & RENT PAYER -->
            ${activeAddons.length > 0 ? `
              <div class="md-card-high p-2.5 rounded-lg space-y-1">
                <div class="md-overline text-[10px]" style="color: var(--md-primary);">Active Downtime &amp; Workshop Bonuses</div>
                ${activeAddons.map(a => `<div class="md-body-sm">&bull; <b>${esc(a.label)}${a.id === 'magic_lodge' ? ` (F${meta.lodgeForce || 6})` : ''}:</b> ${esc(a.bonus)}</div>`).join("")}
              </div>
            ` : ''}

            <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t md-divider">
              <div>
                <div>Base Rent: <b>${lf.monthlyCost.toLocaleString()}&yen;</b> + Facilities: <b>${addonMonthly.toLocaleString()}&yen;</b></div>
                <div style="color: var(--md-tertiary); font-weight: 700;">Total Monthly Upkeep: ${totalMonthly.toLocaleString()}&yen;/mo</div>
              </div>
              <button type="button" onclick="SR5LifestyleSafehouse.payMonthlyUpkeep(${safeIdx}, ${totalMonthly}, '${esc(safeTitle).replace(/'/g, '')}')" class="md-btn-filled py-1.5 px-3 text-xs">
                Pay 1 Month (-${totalMonthly.toLocaleString()}&yen;)
              </button>
            </div>
          </div>
        ` : ''}
      </section>
    `;
  }

  return {
    togglePanel,
    selectLifestyle,
    setMetaField,
    toggleAddon,
    resetSafehouse,
    removeSafehouse,
    payMonthlyUpkeep,
    renderPanel
  };
})();
