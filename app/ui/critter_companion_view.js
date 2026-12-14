/**
 * SIXTH WORLD NEXUS UI - PHASE 4: CRITTER, PET & BIODRONE HANDLER (Howling Shadows)
 * Exposed on window.SR5CritterCompanions. 100% offline, zero dice rollers.
 */
window.SR5CritterCompanions = (function() {
  function escJs(s) {
    return window.escJs ? window.escJs(s) : String(s ?? "").replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/"/g, "&quot;");
  }

  let isExpanded = false;
  let dbSearch = "";

  const COMMAND_STATES = ["Heel / Follow", "Guard / Alert", "Track / Hunt", "Attack Target", "Stay / Hold", "Jumped-In (Biodrone)"];

  const PRESETS = [
    {
      name: "Hellhound", species: "Hellhound", kind: "Paracritter", isBiodrone: false, ccsRating: 0,
      stats: { BOD: 5, AGI: 5, REA: 5, STR: 5, WIL: 4, LOG: 2, INT: 5, CHA: 4 },
      armor: 2, walkMult: 3, runMult: 6, atkPool: 11, atkDesc: "Bite 7P (AP -1) / Fire Breath 8P (AP -2)",
      powers: ["Enhanced Senses (Smell/Low-Light)", "Elemental Attack (Fire)", "Natural Weapon (Bite)"]
    },
    {
      name: "Barghest", species: "Barghest", kind: "Paracritter", isBiodrone: false, ccsRating: 0,
      stats: { BOD: 6, AGI: 5, REA: 6, STR: 6, WIL: 5, LOG: 2, INT: 5, CHA: 5 },
      armor: 4, walkMult: 3, runMult: 6, atkPool: 12, atkDesc: "Bite 8P (AP -1) / Paralyzing Howl",
      powers: ["Dual Natured", "Fear", "Paralyzing Howl", "Natural Weapon (Bite)"]
    },
    {
      name: "Guard Mastiff / Dog", species: "Dog", kind: "Trained Animal", isBiodrone: false, ccsRating: 0,
      stats: { BOD: 4, AGI: 4, REA: 4, STR: 4, WIL: 3, LOG: 2, INT: 4, CHA: 3 },
      armor: 0, walkMult: 3, runMult: 6, atkPool: 8, atkDesc: "Bite 5P (AP -1)",
      powers: ["Enhanced Senses (Smell/Hearing)", "Natural Weapon (Bite)"]
    },
    {
      name: "Peregrine Scout Falcon", species: "Falcon", kind: "Trained Animal", isBiodrone: false, ccsRating: 0,
      stats: { BOD: 1, AGI: 5, REA: 6, STR: 1, WIL: 3, LOG: 2, INT: 5, CHA: 3 },
      armor: 0, walkMult: 2, runMult: 12, atkPool: 9, atkDesc: "Talons 3P (Flight Scout)",
      powers: ["Enhanced Senses (Vision)", "Flight (High Speed)", "Natural Weapon (Talons)"]
    },
    {
      name: "Shadowhound", species: "Shadowhound", kind: "Paracritter", isBiodrone: false, ccsRating: 0,
      stats: { BOD: 5, AGI: 6, REA: 6, STR: 5, WIL: 4, LOG: 2, INT: 5, CHA: 4 },
      armor: 2, walkMult: 3, runMult: 6, atkPool: 12, atkDesc: "Bite 7P (AP -1)",
      powers: ["Concealment (Self)", "Dual Natured", "Enhanced Senses (Smell)", "Natural Weapon"]
    },
    {
      name: "Cyber-Mastiff Biodrone", species: "Biodrone Dog", kind: "Biodrone", isBiodrone: true, ccsRating: 3,
      stats: { BOD: 5, AGI: 5, REA: 5, STR: 5, WIL: 3, LOG: 2, INT: 4, CHA: 2 },
      armor: 6, walkMult: 3, runMult: 6, atkPool: 10, atkDesc: "Cyber-Jaws 7P (AP -2) | Armor Jacket",
      powers: ["Cybernetic Control System (CCS R3)", "Enhanced Senses (Thermographic)", "Dermal Plating"]
    }
  ];

  const POWER_HINTS = {
    "fear": "Complex Action (Opposed MAG+CHA vs WIL+LOG): Target flees for net hits Combat Turns.",
    "accident": "Complex Action (Opposed MAG+Edge vs REA+INT): Target suffers a sudden mishap or trip.",
    "venom": "Injected toxin on melee hit (BOD + WIL resist; see Howling Shadows).",
    "paralyzing howl": "Area sonic attack (Opposed vs WIL+LOG): Paralyzes targets in earshot.",
    "dual natured": "Active on both Physical and Astral planes simultaneously; can attack Astral foes.",
    "concealment": "Adds Magic rating as negative dice pool modifier to Perception tests to spot target.",
    "enhanced senses": "Grants Low-Light, Thermographic, or +2 Perception dice on designated sense."
  };

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function powerHint(pName) {
    const low = String(pName || "").toLowerCase();
    for (const [k, v] of Object.entries(POWER_HINTS)) {
      if (low.includes(k)) return v;
    }
    const pDef = window.SR5Registry?.getByName?.("critterpowers", "powers", pName);
    if (pDef) return `Action: ${pDef.action || 'Auto'} | Type: ${pDef.type || '--'} | Range: ${pDef.range || '--'} (${pDef.source || 'SR5'} p.${pDef.page || '?'})`;
    return "Critter / Paracritter ability (Howling Shadows / SR5 Core).";
  }

  function togglePanel() { isExpanded = !isExpanded; AppStore.update(() => {}); }
  function setSearch(q) { dbSearch = String(q || ""); AppStore.update(() => {}); }

  function addPreset(pIdx) {
    const tpl = PRESETS[pIdx];
    if (!tpl) return;
    AppStore.update(st => {
      st.companions = Array.isArray(st.companions) ? st.companions : [];
      st.companions.unshift({
        id: "comp_" + Date.now(),
        ...JSON.parse(JSON.stringify(tpl)),
        physDmg: 0,
        stunDmg: 0,
        loyalty: 4,
        command: tpl.isBiodrone ? "Jumped-In (Biodrone)" : "Heel / Follow"
      });
    });
  }

  function addFromDb(crId) {
    const cr = window.SR5Registry?.getById?.(crId) || window.SR5Registry?.getByName?.("critters", "metatypes", crId);
    if (!cr) return;
    const num = (v, fb) => {
      const n = parseInt(String(v ?? ""), 10);
      return isNaN(n) ? fb : Math.max(1, n);
    };
    const stats = {
      BOD: num(cr.bodmin, 4), AGI: num(cr.agimin, 4), REA: num(cr.reamin, 4), STR: num(cr.strmin, 4),
      WIL: num(cr.wilmin, 3), LOG: num(cr.logmin, 2), INT: num(cr.intmin, 4), CHA: num(cr.chamin, 3)
    };
    const rawPwrs = cr.powers?.power ? window.SR5Registry.ensureArray(cr.powers.power) : [];
    const powers = rawPwrs.map(p => (typeof p === "object" ? String(p._val || p.name || "") : String(p || ""))).filter(Boolean);
    const wMult = parseInt(String(cr.walk || "2").split("/")[0], 10) || 2;
    const rMult = parseInt(String(cr.run || "4").split("/")[0], 10) || 4;

    AppStore.update(st => {
      st.companions = Array.isArray(st.companions) ? st.companions : [];
      st.companions.unshift({
        id: "comp_" + Date.now(),
        name: cr.name,
        species: cr.name,
        kind: /paranormal|paracritter/i.test(cr.category || "") ? "Paracritter" : "Trained Animal",
        isBiodrone: false,
        ccsRating: 0,
        stats,
        armor: parseInt(String(cr.armor || 0), 10) || 0,
        walkMult: wMult,
        runMult: rMult,
        atkPool: stats.AGI + Math.max(3, stats.INT),
        atkDesc: `Natural Attack (${stats.STR + 1}P)`,
        powers,
        physDmg: 0,
        stunDmg: 0,
        loyalty: 3,
        command: "Heel / Follow"
      });
    });
  }

  function modField(idx, field, delta, minV, maxV) {
    AppStore.update(st => {
      const c = st.companions?.[idx];
      if (!c) return;
      c[field] = Math.max(minV, Math.min(maxV, Number(c[field] || 0) + Number(delta || 0)));
    });
  }

  function setCommand(idx, cmd) {
    AppStore.update(st => {
      if (st.companions?.[idx]) st.companions[idx].command = String(cmd || "Heel / Follow");
    });
  }

  function toggleBiodrone(idx) {
    AppStore.update(st => {
      const c = st.companions?.[idx];
      if (!c) return;
      c.isBiodrone = !c.isBiodrone;
      if (c.isBiodrone && !c.ccsRating) c.ccsRating = 3;
      c.kind = c.isBiodrone ? "Biodrone" : "Paracritter";
    });
  }

  function healCompanion(idx) {
    AppStore.update(st => {
      const c = st.companions?.[idx];
      if (c) { c.physDmg = 0; c.stunDmg = 0; }
    });
  }

  function sendToGmTracker(idx) {
    const c = window.AppStore?.state?.companions?.[idx];
    if (!c || !window.SR5GMOverwatch?.spawnNpcEntry) return;
    const maxPhys = 8 + Math.ceil((c.stats?.BOD || 4) / 2);
    const maxStun = 8 + Math.ceil((c.stats?.WIL || 3) / 2);
    const baseIni = (c.stats?.REA || 4) + (c.stats?.INT || 4);
    window.SR5GMOverwatch.spawnNpcEntry({
      name: `${c.name} (${c.isBiodrone ? 'Biodrone' : 'Companion'})`,
      plane: "meatspace",
      initScore: baseIni + 4,
      baseInit: `${baseIni}+1d6`,
      pool: Number(c.atkPool || 9),
      armor: Number(c.armor || 0),
      maxPhys,
      maxStun,
      isGrunt: false,
      notes: `${c.atkDesc || ''} | Powers: ${(c.powers || []).join(", ")}`
    });
  }

  function removeCompanion(idx) {
    AppStore.update(st => {
      if (Array.isArray(st.companions)) st.companions.splice(idx, 1);
    });
  }

  function renderPanel(state, sheet) {
    const st = state || {};
    const sh = sheet || {};
    const list = Array.isArray(st.companions) ? st.companions : [];
    const cha = Number(sh.attrs?.CHA?.total || 1);
    const ahSkill = Number(sh.skillRatings?.["animal handling"] || 0);
    const wound = Number(sh.derived?.woundPenalty || 0);
    const animalHandlingPool = Math.max(0, ahSkill > 0 ? (cha + ahSkill + wound) : (cha - 1 + wound));
    const rigBonus = Number(sh.controlRigRating || 0);

    const allCritters = window.SR5Registry ? window.SR5Registry.getCollection("critters", "metatypes") : [];
    const q = dbSearch.trim().toLowerCase();
    const filteredDb = q ? allCritters.filter(cr => `${cr.name} ${cr.category || ""}`.toLowerCase().includes(q)).slice(0, 18) : [];

    return `
      <section class="md-card p-5 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <button type="button" onclick="SR5CritterCompanions.togglePanel()" class="flex items-center gap-2 text-left bg-transparent border-0 cursor-pointer p-0 text-inherit min-w-0">
            <span class="md-icon-btn w-6 h-6 mono text-xs font-bold shrink-0">${isExpanded ? "v" : ">"}</span>
            <div class="min-w-0">
              <span class="md-overline block leading-tight">Howling Shadows // Critter Handler</span>
              <div class="text-sm font-bold leading-snug">Critters, Pets &amp; Biodrones</div>
            </div>
          </button>
          <div class="flex items-center gap-1.5 mono text-xs shrink-0">
            <span class="md-badge-secondary px-2 py-0.5" data-tip="Animal Handling + CHA dice pool">Handle ${animalHandlingPool}d6</span>
            <span class="${list.length > 0 ? 'md-badge-primary' : 'md-badge-secondary'} px-2.5 py-0.5 font-bold">${list.length} Active</span>
          </div>
        </div>

        ${isExpanded ? `
          <div class="md-card-inner p-3.5 space-y-3 text-xs mono">
            <!-- QUICK PRESETS -->
            <div class="space-y-1.5">
              <span class="md-overline block text-[10px]">Quick Add Companion / Paracritter / Biodrone</span>
              <div class="flex flex-wrap gap-1.5">
                ${PRESETS.map((p, idx) => `
                  <button type="button" onclick="SR5CritterCompanions.addPreset(${idx})" class="md-btn-tonal py-1 px-2.5 text-[11px]">+ ${esc(p.name)}</button>
                `).join("")}
              </div>
            </div>

            <!-- SEARCH ALL 269 CRITTERS IN DB -->
            <div class="space-y-1.5">
              <input type="text" value="${esc(dbSearch)}" oninput="SR5CritterCompanions.setSearch(this.value)" placeholder="Search all ${allCritters.length} DB Critters (e.g. Fenrir, Cerberus, Devil Rat)..." class="md-input w-full py-1 text-xs" />
              ${filteredDb.length > 0 ? `
                <div class="space-y-1 max-h-32 overflow-y-auto pr-1">
                  ${filteredDb.map(cr => `
                    <div class="md-card-high px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2">
                      <span class="truncate"><b>${esc(cr.name)}</b> <span class="md-body-sm">(${esc(cr.category || 'Critter')})</span></span>
                      <button type="button" onclick="SR5CritterCompanions.addFromDb('${escJs(cr.id || cr.name)}')" class="md-btn-filled py-0.5 px-2 text-[11px] shrink-0">+ Add</button>
                    </div>
                  `).join("")}
                </div>
              ` : ''}
            </div>

            <!-- ACTIVE COMPANIONS -->
            <div class="space-y-2.5 pt-1">
              ${list.map((c, idx) => {
                const s = c.stats || { BOD: 4, AGI: 4, REA: 4, STR: 4, WIL: 3, LOG: 2, INT: 4, CHA: 3 };
                const maxPhys = 8 + Math.ceil((s.BOD || 4) / 2);
                const maxStun = 8 + Math.ceil((s.WIL || 3) / 2);
                const wPen = -(Math.floor((c.physDmg || 0) / 3) + Math.floor((c.stunDmg || 0) / 3));
                const effAtk = Math.max(0, Number(c.atkPool || 8) + wPen + (c.isBiodrone && c.command === "Jumped-In (Biodrone)" ? rigBonus : 0));
                const walkM = (s.AGI || 4) * (c.walkMult || 2);
                const runM  = (s.AGI || 4) * (c.runMult || 4);
                const initDisp = `${(s.REA || 4) + (s.INT || 4)} + 1d6`;

                return `
                  <div class="md-card-high p-3 rounded-xl space-y-2">
                    <div class="flex flex-wrap items-start justify-between gap-2">
                      <div class="min-w-0">
                        <div class="flex flex-wrap items-center gap-1.5">
                          <b class="text-sm" style="color: var(--md-primary);">${esc(c.name)}</b>
                          <span class="${c.isBiodrone ? 'md-badge-tertiary' : 'md-badge-secondary'} px-1.5 py-0.5 text-[10px] font-bold">${esc(c.isBiodrone ? `BIODRONE CCS R${c.ccsRating || 3}` : c.kind)}</span>
                          ${wPen < 0 ? `<span class="md-badge-error px-1.5 py-0.5 text-[10px] font-bold">Wound ${wPen}</span>` : ''}
                        </div>
                        <div class="md-body-sm mt-0.5">Init <b>${initDisp}</b> | Move <b>${walkM}m / ${runM}m</b> | Armor <b>${c.armor || 0}</b> | Atk <b style="color: var(--md-error);">${effAtk}d6</b></div>
                        <div class="md-body-sm">${esc(c.atkDesc || '')}</div>
                      </div>
                      <div class="flex items-center gap-1 shrink-0">
                        <button type="button" onclick="SR5CritterCompanions.sendToGmTracker(${idx})" title="Spawn companion into GM Combat Tracker" class="md-btn-outlined py-0.5 px-2 text-[10px]">+ GM</button>
                        <button type="button" onclick="SR5CritterCompanions.removeCompanion(${idx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
                      </div>
                    </div>

                    <div class="grid grid-cols-4 gap-1 text-center text-[11px]">
                      <div class="md-card p-1">BOD <b>${s.BOD}</b></div>
                      <div class="md-card p-1">AGI <b>${s.AGI}</b></div>
                      <div class="md-card p-1">REA <b>${s.REA}</b></div>
                      <div class="md-card p-1">STR <b>${s.STR}</b></div>
                      <div class="md-card p-1">WIL <b>${s.WIL}</b></div>
                      <div class="md-card p-1">LOG <b>${s.LOG}</b></div>
                      <div class="md-card p-1">INT <b>${s.INT}</b></div>
                      <div class="md-card p-1">CHA <b>${s.CHA}</b></div>
                    </div>

                    <div class="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t md-divider">
                      <div class="flex items-center gap-1">
                        <span style="color: var(--md-error);">P:${c.physDmg || 0}/${maxPhys}</span>
                        <button type="button" onclick="SR5CritterCompanions.modField(${idx}, 'physDmg', -1, 0, ${maxPhys})" class="md-icon-btn w-6 h-6 text-xs">-</button>
                        <button type="button" onclick="SR5CritterCompanions.modField(${idx}, 'physDmg', 1, 0, ${maxPhys})" class="md-btn-error py-0 px-1.5 text-[10px]" style="height:22px;">+1</button>
                      </div>
                      <div class="flex items-center gap-1">
                        <span style="color: var(--md-tertiary);">S:${c.stunDmg || 0}/${maxStun}</span>
                        <button type="button" onclick="SR5CritterCompanions.modField(${idx}, 'stunDmg', -1, 0, ${maxStun})" class="md-icon-btn w-6 h-6 text-xs">-</button>
                        <button type="button" onclick="SR5CritterCompanions.modField(${idx}, 'stunDmg', 1, 0, ${maxStun})" class="md-btn-tonal py-0 px-1.5 text-[10px]" style="height:22px;">+1</button>
                      </div>
                      <button type="button" onclick="SR5CritterCompanions.healCompanion(${idx})" class="md-btn-outlined py-0 px-2 text-[10px]" style="height:22px;">Heal</button>
                    </div>

                    <div class="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t md-divider">
                      <div class="flex items-center gap-1">
                        <span>Loyalty:</span>
                        <button type="button" onclick="SR5CritterCompanions.modField(${idx}, 'loyalty', -1, 1, 6)" class="md-icon-btn w-5 h-5 text-xs">-</button>
                        <b class="w-4 text-center">${c.loyalty || 3}</b>
                        <button type="button" onclick="SR5CritterCompanions.modField(${idx}, 'loyalty', 1, 1, 6)" class="md-icon-btn w-5 h-5 text-xs">+</button>
                      </div>
                      <select onchange="SR5CritterCompanions.setCommand(${idx}, this.value)" class="md-select py-0.5 px-1.5 text-[11px] flex-1 min-w-[120px]">
                        ${COMMAND_STATES.map(cm => `<option value="${esc(cm)}" ${c.command === cm ? 'selected' : ''}>${esc(cm)}</option>`).join("")}
                      </select>
                      <button type="button" onclick="SR5CritterCompanions.toggleBiodrone(${idx})" class="md-chip py-0 px-2 text-[10px] ${c.isBiodrone ? 'selected' : ''}" style="height:24px;">
                        ${c.isBiodrone ? '&#10003; Biodrone' : 'Biodrone?'}
                      </button>
                    </div>

                    ${(c.powers || []).length > 0 ? `
                      <div class="flex flex-wrap gap-1 pt-1">
                        ${c.powers.map(pw => `<span tabindex="0" data-tip="${esc(powerHint(pw))}" class="md-badge-secondary px-2 py-0.5 text-[10px]">${esc(pw)}</span>`).join("")}
                      </div>
                    ` : ''}
                  </div>
                `;
              }).join("") || '<div class="md-body-sm">No critters, pets, or biodrones attached yet. Pick a preset or search the 269-critter database above!</div>'}
            </div>
          </div>
        ` : ''}
      </section>
    `;
  }

  return {
    togglePanel,
    setSearch,
    addPreset,
    addFromDb,
    modField,
    setCommand,
    toggleBiodrone,
    healCompanion,
    sendToGmTracker,
    removeCompanion,
    renderPanel
  };
})();
