/**
 * SIXTH WORLD NEXUS UI - PHASE 4: METAMAGIC, INITIATION, SPELL SHAPING & SPIRIT PACT LOG
 * Exposed on window.SR5MetamagicLog (Street Grimoire & Forbidden Arcana).
 * 100% offline, zero dice rollers.
 */
window.SR5MetamagicLog = (function() {
  let isExpanded = true;
  let activeTab = "grades"; // grades | shaping | pacts | survival

  // Spell Shaping local preview controls
  let shapeRadiusDelta = 0;
  let shapeSafePockets = 0;
  let shapeExtendedArea = false;

  // Draft inputs
  let draftPact = { spirit: "", type: "Friendship Pact", force: 6, cost: "2 Karma", terms: "" };
  let draftBurnReason = "Not Dead Yet (Stabilized at Overflow)";

  const METAMAGIC_HINTS = {
    "centering":          "Free Action: Add +Initiate Grade dice to Drain Resistance (using Centering skill).",
    "masking":            "Disguise aura & Magic rating; Assensing opposed by MAG + Initiate Grade.",
    "extended masking":   "Extend Masking to active Foci, Sustained Spells & Wards.",
    "shielding":          "Add +Initiate Grade dice to Counterspelling / Spell Defense pool.",
    "spell shaping":      "Alter Area Spell radius by ±Initiate Grade meters or carve Safe Pockets for allies.",
    "flexible signature": "Alter or erase Astral Signatures faster (MAG + Grade vs Assensing).",
    "quickening":         "Spend Karma (1+) to make a Sustained Spell permanent without -2 sustaining penalty.",
    "power point":        "Adept / Mystic Adept: Permanently gain +1.00 Adept Power Point.",
    "channeling":         "Allow a summoned spirit to inhabit your body for physical & skill boosts.",
    "invocation":         "Summon Great Form Spirits with enhanced Force and extra powers.",
    "psychometry":        "Read emotional history and astral imprints from physical objects."
  };

  const PACT_TYPES = [
    { name: "Friendship Pact", desc: "Mutual aid; Spirit assists willingly and shares Edge/favors (SG p.137)." },
    { name: "Formula Pact",    desc: "Spirit trades its True Name/Formula for Karma or services (SG p.137)." },
    { name: "Dream Pact",      desc: "Spirit feeds on caster's dreams in exchange for powers/Drain aid (SG p.136)." },
    { name: "Power Pact",      desc: "Spirit grants access to one of its Critter Powers (SG p.138)." },
    { name: "Life Pact",       desc: "Extends lifespan / vitality tied directly to the Free Spirit's survival (SG p.138)." },
    { name: "Spirit Pact",     desc: "Custom binding agreement or Forbidden Arcana pact terms." }
  ];

  const BURN_PRESETS = [
    "Not Dead Yet (Stabilized at Overflow)",
    "Smackdown (4 Automatic Net Hits)",
    "Escape Certain Death / Lethal Trap",
    "Survive Critical Glitch / Catastrophe"
  ];

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function getHint(name) {
    const low = String(name || "").toLowerCase();
    for (const [k, v] of Object.entries(METAMAGIC_HINTS)) {
      if (low.includes(k)) return v;
    }
    return "SR5 / Street Grimoire / Forbidden Arcana metamagic or echo ability.";
  }

  function nextGradeKarma(curGrade, ordeal, group) {
    const nextG = Math.max(1, Number(curGrade || 0) + 1);
    const disc = 1.0 - (ordeal ? 0.1 : 0) - (group ? 0.1 : 0);
    return { nextG, base: 10 + (nextG * 3), finalCost: Math.ceil((10 + (nextG * 3)) * disc) };
  }

  function togglePanel() { isExpanded = !isExpanded; AppStore.update(() => {}); }
  function setTab(t) { activeTab = ["grades", "shaping", "pacts", "survival"].includes(t) ? t : "grades"; AppStore.update(() => {}); }

  function modShapeRadius(delta, maxGrade) {
    const cap = Math.max(1, Number(maxGrade || 1));
    shapeRadiusDelta = Math.max(-cap, Math.min(cap, shapeRadiusDelta + Number(delta || 0)));
    AppStore.update(() => {});
  }

  function modSafePockets(delta, maxPockets) {
    const cap = Math.max(1, Number(maxPockets || 1));
    shapeSafePockets = Math.max(0, Math.min(cap, shapeSafePockets + Number(delta || 0)));
    AppStore.update(() => {});
  }

  function toggleExtendedArea() { shapeExtendedArea = !shapeExtendedArea; AppStore.update(() => {}); }

  function setDraftPact(field, val) {
    if (field === "force") draftPact.force = Math.max(1, Math.min(15, parseInt(val, 10) || 6));
    else draftPact[field] = String(val ?? "");
  }

  function addSpiritPact() {
    AppStore.update(st => {
      st.spiritPacts = Array.isArray(st.spiritPacts) ? st.spiritPacts : [];
      st.spiritPacts.unshift({
        id: "pact_" + Date.now(),
        spirit: (draftPact.spirit || "").trim() || "Free Spirit",
        type: draftPact.type || "Friendship Pact",
        force: draftPact.force || 6,
        cost: (draftPact.cost || "").trim() || "1 Karma",
        terms: (draftPact.terms || "").trim() || "Mutual aid under pact conditions.",
        active: true
      });
    });
    draftPact.spirit = "";
    draftPact.terms = "";
  }

  function togglePactActive(idx) {
    AppStore.update(st => {
      if (st.spiritPacts?.[idx]) st.spiritPacts[idx].active = !st.spiritPacts[idx].active;
    });
  }

  function removePact(idx) {
    AppStore.update(st => {
      if (Array.isArray(st.spiritPacts)) st.spiritPacts.splice(idx, 1);
    });
  }

  function setBurnReason(val) { draftBurnReason = String(val || ""); }

  function logEdgeBurn() {
    AppStore.update(st => {
      st.burnedEdgeLog = Array.isArray(st.burnedEdgeLog) ? st.burnedEdgeLog : [];
      st.burnedEdgeLog.unshift({
        id: "burn_" + Date.now(),
        date: new Date().toISOString().slice(0, 10),
        reason: (draftBurnReason || "").trim() || "Not Dead Yet (Survived)"
      });
      // Reduce specSpent/specKarmaSpent EDG by 1 if > 0, or just log burn clearly
      if (st.specKarmaSpent && Number(st.specKarmaSpent.EDG || 0) > 0) {
        st.specKarmaSpent.EDG = Math.max(0, Number(st.specKarmaSpent.EDG) - 1);
      } else if (st.specSpent && Number(st.specSpent.EDG || 0) > 0) {
        st.specSpent.EDG = Math.max(0, Number(st.specSpent.EDG) - 1);
      }
      if (st.edgeCurrent !== undefined) {
        st.edgeCurrent = Math.max(0, Number(st.edgeCurrent) - 1);
      }
    });
  }

  function removeBurnLog(idx) {
    AppStore.update(st => {
      if (Array.isArray(st.burnedEdgeLog)) st.burnedEdgeLog.splice(idx, 1);
    });
  }

  function renderPanel(state, sheet) {
    const st = state || {};
    const sh = sheet || {};
    const mg = sh.magic || {};
    const mx = sh.matrix || {};
    const attrs = sh.attrs || {};

    const initGrade = Number(mg.initiateGrade ?? st.initiateGrade ?? 0);
    const subGrade  = Number(mx.submersionGrade ?? st.submersionGrade ?? 0);
    const mag = Number(attrs.MAG?.total ?? 0);
    const selForce = Number(mg.selectedForce ?? st.selectedForce ?? 6);
    const metamagics = Array.isArray(mg.metamagics) ? mg.metamagics : [];
    const arts = Array.isArray(mg.arts) ? mg.arts : [];
    const echoes = Array.isArray(mx.echoes) ? mx.echoes : [];
    const pacts = Array.isArray(st.spiritPacts) ? st.spiritPacts : [];
    const burns = Array.isArray(st.burnedEdgeLog) ? st.burnedEdgeLog : [];

    const nextInit = nextGradeKarma(initGrade, st.initOrdeal, st.initGroup);
    const nextSub  = nextGradeKarma(subGrade, st.subOrdeal, st.subGroup);
    const hasCentering = metamagics.some(m => /centering/i.test(m.name || ""));
    const hasShielding = metamagics.some(m => /shielding/i.test(m.name || ""));
    const hasShaping   = metamagics.some(m => /spell shaping/i.test(m.name || ""));

    // Spell Shaping calculations
    const baseRadius = shapeExtendedArea ? (selForce * 2) : selForce;
    const finalRadius = Math.max(1, baseRadius + shapeRadiusDelta);
    const shapingDrainMod = (shapeExtendedArea ? 2 : 0) + shapeSafePockets;

    // Edge Burn / Buyback calculations
    const curNatEdge = Number(attrs.EDG?.nat ?? 1);
    const maxEdge = Number(attrs.EDG?.max ?? 6);
    const buybackKarma = curNatEdge < maxEdge ? ((curNatEdge + 1) * 5) : 0;

    return `
      <section class="md-card p-5 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <button type="button" onclick="SR5MetamagicLog.togglePanel()" class="flex items-center gap-2 text-left bg-transparent border-0 cursor-pointer p-0 text-inherit min-w-0">
            <span class="md-icon-btn w-6 h-6 mono text-xs font-bold shrink-0">${isExpanded ? "v" : ">"}</span>
            <div class="min-w-0">
              <span class="md-overline block leading-tight">Street Grimoire &amp; Forbidden Arcana</span>
              <div class="text-sm font-bold leading-snug">Metamagic, Spell Shaping, Spirit Pacts &amp; Edge Burn</div>
            </div>
          </button>
          <div class="flex flex-wrap items-center gap-1.5 mono text-xs shrink-0">
            <span class="md-badge-primary px-2.5 py-0.5 font-bold">Init G${initGrade}</span>
            ${subGrade > 0 ? `<span class="md-badge-secondary px-2 py-0.5 font-bold">Sub G${subGrade}</span>` : ''}
            ${pacts.length > 0 ? `<span class="md-badge-tertiary px-2 py-0.5 font-bold">${pacts.length} Pact${pacts.length === 1 ? '' : 's'}</span>` : ''}
          </div>
        </div>

        ${isExpanded ? `
          <div class="flex flex-wrap gap-1.5">
            ${[
              { id: "grades",   label: `Grades & Arts (${metamagics.length + arts.length + echoes.length})` },
              { id: "shaping",  label: "Spell Shaping" },
              { id: "pacts",    label: `Spirit Pacts (${pacts.length})` },
              { id: "survival", label: `Burned Edge (${burns.length})` }
            ].map(t => `
              <button type="button" onclick="SR5MetamagicLog.setTab('${t.id}')" class="md-chip py-0.5 px-2.5 text-xs ${activeTab === t.id ? 'selected' : ''}">
                ${activeTab === t.id ? '&#10003; ' : ''}${esc(t.label)}
              </button>
            `).join("")}
          </div>

          ${activeTab === "grades" ? `
            <div class="md-card-inner p-3.5 space-y-3 text-xs mono">
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div class="md-card-high p-2.5 rounded-lg space-y-1">
                  <div class="flex items-center justify-between">
                    <span class="md-overline text-[10px]">Initiate Grade</span>
                    <div class="flex items-center gap-1">
                      <button type="button" onclick="SR5OmniBuilder.modInitiateGrade(-1)" class="md-icon-btn w-6 h-6 text-xs">-</button>
                      <b class="w-6 text-center text-sm" style="color: var(--md-primary);">${initGrade}</b>
                      <button type="button" onclick="SR5OmniBuilder.modInitiateGrade(1)" class="md-icon-btn w-6 h-6 text-xs">+</button>
                    </div>
                  </div>
                  <div class="md-body-sm">Next (G${nextInit.nextG}): <b style="color: var(--md-tertiary);">${nextInit.finalCost} Karma</b> (Base ${nextInit.base}K)</div>
                  <div class="md-body-sm">Max MAG Cap: <b>${6 + initGrade}</b>${hasCentering ? ` | Centering +${initGrade}d6 Drain` : ''}${hasShielding ? ` | Shielding +${initGrade}d6 CS` : ''}</div>
                </div>

                <div class="md-card-high p-2.5 rounded-lg space-y-1">
                  <div class="flex items-center justify-between">
                    <span class="md-overline text-[10px]">Submersion Grade</span>
                    <div class="flex items-center gap-1">
                      <button type="button" onclick="SR5OmniBuilder.modSubmersionGrade(-1)" class="md-icon-btn w-6 h-6 text-xs">-</button>
                      <b class="w-6 text-center text-sm" style="color: var(--md-secondary);">${subGrade}</b>
                      <button type="button" onclick="SR5OmniBuilder.modSubmersionGrade(1)" class="md-icon-btn w-6 h-6 text-xs">+</button>
                    </div>
                  </div>
                  <div class="md-body-sm">Next (G${nextSub.nextG}): <b style="color: var(--md-tertiary);">${nextSub.finalCost} Karma</b> (Base ${nextSub.base}K)</div>
                  <div class="md-body-sm">Formula: <b>10 + (Grade &times; 3)</b> (-10% Ordeal / -10% Group)</div>
                </div>
              </div>

              <div class="flex flex-wrap gap-1.5">
                <button type="button" onclick="SR5OmniBuilder.openMetamagicCatalog()" class="md-btn-tonal py-1 px-2.5 text-xs">+ Metamagic</button>
                <button type="button" onclick="SR5OmniBuilder.openArtCatalog()" class="md-btn-outlined py-1 px-2.5 text-xs">+ High Art</button>
                <button type="button" onclick="SR5OmniBuilder.openEchoCatalog()" class="md-btn-outlined py-1 px-2.5 text-xs">+ Echo</button>
              </div>

              <div class="space-y-1.5">
                ${metamagics.map(m => `
                  <div class="md-card-high px-2.5 py-2 rounded-lg">
                    <div class="font-bold" style="color: var(--md-primary);">Metamagic: ${esc(m.name)} <span class="md-body-sm font-normal">(${esc(m.source)})</span></div>
                    <div class="md-body-sm mt-0.5">${esc(getHint(m.name))}</div>
                  </div>
                `).join("")}
                ${arts.map(a => `
                  <div class="md-card-high px-2.5 py-1.5 rounded-lg flex items-center justify-between">
                    <span><b style="color: var(--md-tertiary);">High Art:</b> ${esc(a.name)}</span>
                    <span class="md-body-sm">${esc(a.source)}</span>
                  </div>
                `).join("")}
                ${echoes.map(e => `
                  <div class="md-card-high px-2.5 py-1.5 rounded-lg flex items-center justify-between">
                    <span><b style="color: var(--md-secondary);">Echo:</b> ${esc(e.name)}</span>
                    <span class="md-body-sm">${esc(e.source)}</span>
                  </div>
                `).join("")}
                ${(metamagics.length + arts.length + echoes.length) === 0 ? '<div class="md-body-sm">No Metamagics, Arts, or Echoes learned yet.</div>' : ''}
              </div>
            </div>
          ` : ''}

          ${activeTab === "shaping" ? `
            <div class="md-card-inner p-3.5 space-y-3 text-xs mono">
              ${!hasShaping ? `
                <div class="md-badge-secondary px-2.5 py-1.5 rounded-lg">
                  Note: Character does not currently list the <b>Spell Shaping</b> metamagic (preview calculator active for table reference).
                </div>
              ` : `<div class="md-badge-primary px-2.5 py-1.5 rounded-lg font-bold">&#10003; Spell Shaping Metamagic Active (Grade ${initGrade})</div>`}

              <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 text-center">
                <div class="md-card-high p-2 rounded-lg">
                  <div class="md-overline text-[10px]">Final Radius</div>
                  <div class="text-base font-bold mt-0.5" style="color: var(--md-primary);">${finalRadius}m</div>
                  <div class="md-body-sm">Base ${baseRadius}m (F${selForce})</div>
                </div>
                <div class="md-card-high p-2 rounded-lg">
                  <div class="md-overline text-[10px]">Safe Pockets</div>
                  <div class="text-base font-bold mt-0.5" style="color: var(--md-tertiary);">${shapeSafePockets}</div>
                  <div class="md-body-sm">Excluded allies/zones</div>
                </div>
                <div class="md-card-high p-2 rounded-lg">
                  <div class="md-overline text-[10px]">Extra Drain Mod</div>
                  <div class="text-base font-bold mt-0.5" style="color: ${shapingDrainMod > 0 ? 'var(--md-error)' : 'var(--md-on-surface)'};">+${shapingDrainMod} DV</div>
                  <div class="md-body-sm">Added to base Drain</div>
                </div>
              </div>

              <div class="flex flex-wrap items-center justify-between gap-2 md-card-high p-2.5 rounded-lg">
                <div class="flex items-center gap-1.5">
                  <span>Radius Mod (&plusmn;${Math.max(1, initGrade)}m):</span>
                  <button type="button" onclick="SR5MetamagicLog.modShapeRadius(-1, ${Math.max(1, initGrade)})" class="md-icon-btn w-6 h-6 text-xs">-</button>
                  <b class="w-8 text-center">${shapeRadiusDelta >= 0 ? '+' + shapeRadiusDelta : shapeRadiusDelta}m</b>
                  <button type="button" onclick="SR5MetamagicLog.modShapeRadius(1, ${Math.max(1, initGrade)})" class="md-icon-btn w-6 h-6 text-xs">+</button>
                </div>
                <div class="flex items-center gap-1.5">
                  <span>Safe Pockets:</span>
                  <button type="button" onclick="SR5MetamagicLog.modSafePockets(-1, ${Math.max(1, mag || initGrade)})" class="md-icon-btn w-6 h-6 text-xs">-</button>
                  <b class="w-6 text-center">${shapeSafePockets}</b>
                  <button type="button" onclick="SR5MetamagicLog.modSafePockets(1, ${Math.max(1, mag || initGrade)})" class="md-icon-btn w-6 h-6 text-xs">+</button>
                </div>
                <button type="button" onclick="SR5MetamagicLog.toggleExtendedArea()" class="md-chip py-0 px-2 text-xs ${shapeExtendedArea ? 'selected' : ''}" style="height:26px;">
                  ${shapeExtendedArea ? '&#10003; Extended Area (x2m, +2DV)' : 'Extended Area'}
                </button>
              </div>
              <div class="md-body-sm">SR5 Core p. 326: Spell Shaping alters an Area Spell's radius by up to &plusmn;Initiate Grade meters (or carves out safe pockets). Adjust Force using the slider in the Magic card above.</div>
            </div>
          ` : ''}

          ${activeTab === "pacts" ? `
            <div class="md-card-inner p-3.5 space-y-3 text-xs mono">
              <div class="space-y-1.5">
                <div class="flex flex-wrap gap-1.5">
                  <input type="text" value="${esc(draftPact.spirit)}" oninput="SR5MetamagicLog.setDraftPact('spirit', this.value)" placeholder="Free Spirit name..." class="md-input flex-1 min-w-[130px] py-1 text-xs" />
                  <select onchange="SR5MetamagicLog.setDraftPact('type', this.value)" class="md-select py-1 text-xs">
                    ${PACT_TYPES.map(pt => `<option value="${esc(pt.name)}" ${draftPact.type === pt.name ? 'selected' : ''}>${esc(pt.name)}</option>`).join("")}
                  </select>
                </div>
                <div class="flex flex-wrap gap-1.5">
                  <label class="flex items-center gap-1"><span>F:</span><input type="number" min="1" max="15" value="${draftPact.force}" oninput="SR5MetamagicLog.setDraftPact('force', this.value)" class="md-input w-12 py-1 text-center font-bold text-xs" /></label>
                  <input type="text" value="${esc(draftPact.cost)}" oninput="SR5MetamagicLog.setDraftPact('cost', this.value)" placeholder="Cost (e.g. 2K)" class="md-input w-24 py-1 text-xs" />
                  <input type="text" value="${esc(draftPact.terms)}" oninput="SR5MetamagicLog.setDraftPact('terms', this.value)" placeholder="Pact terms / granted power..." class="md-input flex-1 min-w-[120px] py-1 text-xs" />
                  <button type="button" onclick="SR5MetamagicLog.addSpiritPact()" class="md-btn-filled py-1 px-3 text-xs">+ Log Pact</button>
                </div>
              </div>

              <div class="space-y-1.5">
                ${pacts.map((p, idx) => `
                  <div class="md-card-high p-2.5 rounded-lg space-y-1" style="${p.active ? '' : 'opacity:0.6;'}">
                    <div class="flex items-center justify-between gap-2">
                      <div class="min-w-0">
                        <b class="text-sm" style="color: var(--md-primary);">${esc(p.spirit)}</b>
                        <span class="md-badge-secondary px-1.5 py-0.5 text-[10px] ml-1">${esc(p.type)} (F${p.force})</span>
                      </div>
                      <div class="flex items-center gap-1 shrink-0">
                        <button type="button" onclick="SR5MetamagicLog.togglePactActive(${idx})" class="${p.active ? 'md-badge-primary' : 'md-badge-error'} px-2 py-0.5 text-[10px] font-bold border-0 cursor-pointer">${p.active ? 'ACTIVE' : 'BROKEN'}</button>
                        <button type="button" onclick="SR5MetamagicLog.removePact(${idx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
                      </div>
                    </div>
                    <div class="md-body-sm">Cost: <b>${esc(p.cost)}</b> | ${esc(p.terms)}</div>
                  </div>
                `).join("") || '<div class="md-body-sm">No Spirit Pacts logged yet (Street Grimoire p. 136).</div>'}
              </div>
            </div>
          ` : ''}

          ${activeTab === "survival" ? `
            <div class="md-card-inner p-3.5 space-y-3 text-xs mono">
              <div class="grid grid-cols-3 gap-2 text-center">
                <div class="md-card-high p-2 rounded-lg">
                  <div class="md-overline text-[10px]">Current Edge</div>
                  <div class="text-base font-bold mt-0.5" style="color: var(--md-tertiary);">${curNatEdge} / ${maxEdge}</div>
                </div>
                <div class="md-card-high p-2 rounded-lg">
                  <div class="md-overline text-[10px]">Times Burned</div>
                  <div class="text-base font-bold mt-0.5" style="color: var(--md-error);">${burns.length}</div>
                </div>
                <div class="md-card-high p-2 rounded-lg">
                  <div class="md-overline text-[10px]">Buy Back +1</div>
                  <div class="text-base font-bold mt-0.5" style="color: var(--md-primary);">${buybackKarma > 0 ? buybackKarma + ' K' : 'MAX'}</div>
                </div>
              </div>

              <div class="flex flex-wrap gap-1.5">
                <select onchange="SR5MetamagicLog.setBurnReason(this.value)" class="md-select flex-1 min-w-[160px] py-1 text-xs">
                  ${BURN_PRESETS.map(bp => `<option value="${esc(bp)}" ${draftBurnReason === bp ? 'selected' : ''}>${esc(bp)}</option>`).join("")}
                </select>
                <button type="button" onclick="SR5MetamagicLog.logEdgeBurn()" class="md-btn-error py-1 px-3 text-xs">Burn 1 Edge (Permanent)</button>
              </div>

              <div class="space-y-1.5">
                ${burns.map((b, idx) => `
                  <div class="md-card-high px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2">
                    <div><span class="md-badge-error px-1.5 py-0.5 text-[10px] mr-1.5">${esc(b.date)}</span><span>${esc(b.reason)}</span></div>
                    <button type="button" onclick="SR5MetamagicLog.removeBurnLog(${idx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
                  </div>
                `).join("") || '<div class="md-body-sm">No Edge permanently burned yet. SR5 p. 57: Burn 1 permanent Edge for Not Dead Yet or Smackdown (4 net hits).</div>'}
              </div>
            </div>
          ` : ''}
        ` : ''}
      </section>
    `;
  }

  return {
    togglePanel,
    setTab,
    modShapeRadius,
    modSafePockets,
    toggleExtendedArea,
    setDraftPact,
    addSpiritPact,
    togglePactActive,
    removePact,
    setBurnReason,
    logEdgeBurn,
    removeBurnLog,
    renderPanel
  };
})();
