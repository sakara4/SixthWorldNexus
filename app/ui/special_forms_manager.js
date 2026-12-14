/**
 * SIXTH WORLD NEXUS UI - PHASE 4: SHAPESHIFTER, INFECTED (HMHVV), DRAKE, AI & SURGE MANAGER
 * Exposed on window.SR5SpecialForms. 100% offline, zero dice rollers.
 */
window.SR5SpecialForms = (function() {
  let userExpanded = null; // null = auto-expand when character has a special form
  let lastIsOpen = false;
  let activeTab = null;    // shifter | drake | infected | surge | ai

  const DRAKE_TYPES = {
    western:   { label: "Western Drake",   bod: 4, agi: 2, rea: 2, str: 4, wil: 2, arm: 4, breath: "Fire (MAGx2 P, AP -2)",  move: "Flight (AGI x 6m)" },
    eastern:   { label: "Eastern Drake",   bod: 3, agi: 3, rea: 3, str: 3, wil: 3, arm: 4, breath: "Lightning (MAGx2 P, e)", move: "Flight / Levitate (AGI x 6m)" },
    feathered: { label: "Feathered Drake", bod: 3, agi: 3, rea: 3, str: 3, wil: 3, arm: 4, breath: "Fire / Acid (MAGx2 P)",  move: "Flight (AGI x 6m)" },
    sea:       { label: "Sea Drake",       bod: 4, agi: 2, rea: 2, str: 4, wil: 2, arm: 4, breath: "Cold / Water (MAGx2 P)", move: "Swim (AGI x 6m)" }
  };

  const HMHVV_STRAINS = {
    vampire:   { label: "Vampire (HMHVV I)",   allergy: "Sunlight (Severe -4) & Wood (Moderate -2)", regen: true,  essMax: 12, feed: "Essence Drain (Metahuman Blood)" },
    nosferatu: { label: "Nosferatu (HMHVV I)", allergy: "Sunlight (Severe -4)",                      regen: true,  essMax: 12, feed: "Essence Drain + High Magic Potential" },
    banshee:   { label: "Banshee (Elf I)",     allergy: "Sunlight (Severe -4) & Wood (Mild -2)",     regen: true,  essMax: 12, feed: "Essence Drain + Paralyzing Howl" },
    wendigo:   { label: "Wendigo (Ork I)",     allergy: "Ferrous Metal (Severe -4)",                 regen: true,  essMax: 12, feed: "Essence Drain + Mist Form" },
    ghoul:     { label: "Ghoul (HMHVV III)",   allergy: "Sunlight (Mild -2)",                        regen: false, essMax: 6,  feed: "Metahuman Flesh (Dietary Req.)" },
    loupgarou: { label: "Loup-Garou (HMHVV II)", allergy: "Silver (Severe -4) & Sunlight (Mild -2)", regen: true,  essMax: 6,  feed: "Dual Natured + Enhanced Physicals" }
  };

  const AI_STATES = [
    { id: "home",    label: "Home Node (Safe)",     note: "Residing in Home Node; safe from physical harm while Home Node stays intact." },
    { id: "persona", label: "Matrix Persona",       note: "Operating on Grid / Host via Virtual Persona (ASDF + Depth)." },
    { id: "drone",   label: "Piloting Drone / Veh", note: "Loaded into a Drone/Vehicle chassis (acts as Rigger via Depth + Pilot/Gunnery)." },
    { id: "device",  label: "Riding Deck / Comm",   note: "Hitching inside a teammate's Cyberdeck/Commlink for mobile support." }
  ];

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function detectSpecialTypes(state, sheet) {
    const qNames = (state?.qualities || []).map(q => String(q.name || ""));
    const metaStr = String(state?.metatype || sheet?.metatypeName || "");
    const isShifter  = Boolean(sheet?.shapeshifterInfo?.isShapeshifter || /shapeshifter/i.test(metaStr));
    const isDrake    = qNames.some(q => /\bdrake\b|latently? dracomorph/i.test(q));
    const isInfected = qNames.some(q => /infected|hmhvv|vampire|ghoul|banshee|nosferatu|wendigo|loup-garou/i.test(q)) || /ghoul|vampire|banshee|wendigo|nosferatu/i.test(metaStr);
    const isSurge    = Boolean((sheet?.budgets?.karma?.metagenic?.budget || 0) > 0 || qNames.some(q => /changeling|surge/i.test(q)));
    const isAI       = Boolean(sheet?.isAI || (sheet?.attrs?.DEP?.total || 0) > 0 || /a\.i\./i.test(metaStr));
    const detected = [];
    if (isShifter)  detected.push("shifter");
    if (isDrake)    detected.push("drake");
    if (isInfected) detected.push("infected");
    if (isSurge)    detected.push("surge");
    if (isAI)       detected.push("ai");
    return { isShifter, isDrake, isInfected, isSurge, isAI, detected };
  }

  function ensureSpecialState(st) {
    if (!st.specialForms || typeof st.specialForms !== "object") {
      st.specialForms = {
        drakeActive: false,
        drakeType: "western",
        hmhvvStrain: "vampire",
        infectedEssence: 6.0,
        allergyExposed: false,
        surgeFreakMod: 0,
        aiState: "home",
        aiHomeNode: "Private Safehouse Host (R4)",
        aiHomeDR: 4,
        aiHostVehicle: "MCT-Nissan Roto-Drone"
      };
    }
    return st.specialForms;
  }

  function togglePanel() {
    userExpanded = !lastIsOpen;
    AppStore.update(() => {});
  }

  function setTab(t) {
    activeTab = ["shifter", "drake", "infected", "surge", "ai"].includes(t) ? t : "shifter";
    userExpanded = true;
    AppStore.update(() => {});
  }

  function setField(field, val) {
    AppStore.update(st => {
      const sf = ensureSpecialState(st);
      if (field === "infectedEssence") {
        sf.infectedEssence = Math.max(1, Math.min(12, Number((parseFloat(val) || 6).toFixed(2))));
      } else if (field === "surgeFreakMod") {
        sf.surgeFreakMod = Math.max(-4, Math.min(0, parseInt(val, 10) || 0));
      } else if (field === "aiHomeDR") {
        sf.aiHomeDR = Math.max(1, Math.min(12, parseInt(val, 10) || 4));
      } else {
        sf[field] = val;
      }
    });
  }

  function toggleBool(field) {
    AppStore.update(st => {
      const sf = ensureSpecialState(st);
      sf[field] = !sf[field];
    });
  }

  function modInfectedEssence(delta) {
    AppStore.update(st => {
      const sf = ensureSpecialState(st);
      const strain = HMHVV_STRAINS[sf.hmhvvStrain] || HMHVV_STRAINS.vampire;
      sf.infectedEssence = Math.max(1, Math.min(strain.essMax, Number((Number(sf.infectedEssence ?? 6) + Number(delta || 0)).toFixed(2))));
    });
  }

  function renderPanel(state, sheet) {
    const st = state || {};
    const sh = sheet || {};
    const det = detectSpecialTypes(st, sh);
    const sf = ensureSpecialState(st);
    const attrs = sh.attrs || {};

    const isOpen = userExpanded !== null ? userExpanded : (det.detected.length > 0);
    lastIsOpen = isOpen;
    const curTab = activeTab || det.detected[0] || "shifter";

    const bod = Number(attrs.BOD?.total || 1);
    const agi = Number(attrs.AGI?.total || 1);
    const rea = Number(attrs.REA?.total || 1);
    const str = Number(attrs.STR?.total || 1);
    const wil = Number(attrs.WIL?.total || 1);
    const intVal = Number(attrs.INT?.total || 1);
    const mag = Number(attrs.MAG?.total || 0);
    const dep = Number(attrs.DEP?.total || 0);

    // Shifter & Infected Regeneration Pool
    const regenPool = bod + Math.max(1, mag);

    // Drake calculations
    const dCfg = DRAKE_TYPES[sf.drakeType] || DRAKE_TYPES.western;
    const dBod = bod + (sf.drakeActive ? dCfg.bod : 0);
    const dAgi = agi + (sf.drakeActive ? dCfg.agi : 0);
    const dRea = rea + (sf.drakeActive ? dCfg.rea : 0);
    const dStr = str + (sf.drakeActive ? dCfg.str : 0);
    const dWil = wil + (sf.drakeActive ? dCfg.wil : 0);
    const dArm = Number(sh.derived?.armor?.total || 0) + (sf.drakeActive ? dCfg.arm : 0);
    const dSoak = dBod + dArm;

    // Infected
    const strain = HMHVV_STRAINS[sf.hmhvvStrain] || HMHVV_STRAINS.vampire;

    // SURGE Metagenic list
    const metagenicPool = sh.budgets?.karma?.metagenic || { budget: 0, pos: 0, neg: 0 };
    const metaQuals = (st.qualities || []).map(q => {
      const qDef = window.SR5Registry?.getByName?.("qualities", "qualities", q.name || q.id);
      return { q, qDef };
    }).filter(({ qDef }) => qDef && (qDef.metagenic === true || /changeling|surge/i.test(qDef.name || "")));

    // AI Persona & Piloting
    const asdf = sh.matrix?.asdf || { attack: 0, sleaze: 0, dataProc: 0, firewall: 0 };
    const aiStateObj = AI_STATES.find(x => x.id === sf.aiState) || AI_STATES[0];
    const aiCmMax = 8 + Math.ceil(Math.max(1, dep) / 2);
    const aiPilotPool = Math.max(dep, Number(attrs.LOG?.total || 1)) + Math.max(Number(sh.skillRatings?.["pilot ground craft"] || 0), Number(sh.skillRatings?.["pilot aircraft"] || 0), Number(sh.skillRatings?.["gunnery"] || 0));

    return `
      <section class="md-card p-5 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <button type="button" onclick="SR5SpecialForms.togglePanel()" class="flex items-center gap-2 text-left bg-transparent border-0 cursor-pointer p-0 text-inherit min-w-0">
            <span class="md-icon-btn w-6 h-6 mono text-xs font-bold shrink-0">${isOpen ? "v" : ">"}</span>
            <div class="min-w-0">
              <span class="md-overline block leading-tight">Special Archetypes &amp; Alternate Forms</span>
              <div class="text-sm font-bold leading-snug">Shapeshifter, Drake, Infected, SURGE &amp; A.I.</div>
            </div>
          </button>
          <div class="flex flex-wrap items-center gap-1.5 mono text-xs shrink-0">
            ${det.detected.length > 0
              ? det.detected.map(d => `<span class="md-badge-tertiary px-2 py-0.5 font-bold uppercase">${esc(d)}</span>`).join("")
              : '<span class="md-badge-secondary px-2 py-0.5">Standard Meta</span>'}
          </div>
        </div>

        ${isOpen ? `
          <div class="flex flex-wrap gap-1.5">
            ${[
              { id: "shifter",  label: "Shapeshifter" },
              { id: "drake",    label: "Drake" },
              { id: "infected", label: "Infected (HMHVV)" },
              { id: "surge",    label: "SURGE / Changeling" },
              { id: "ai",       label: "A.I." }
            ].map(t => `
              <button type="button" onclick="SR5SpecialForms.setTab('${t.id}')" class="md-chip py-0.5 px-2.5 text-xs ${curTab === t.id ? 'selected' : ''}">
                ${curTab === t.id ? '&#10003; ' : ''}${esc(t.label)}
              </button>
            `).join("")}
          </div>

          ${curTab === "shifter" ? `
            <div class="md-card-inner p-3.5 space-y-3 text-xs mono">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span class="md-overline block text-[10px]">Active Form (Complex Action to Shift)</span>
                  <div class="text-sm font-bold" style="color: var(--md-primary);">${esc(sh.shapeshifterInfo?.isShapeshifter ? (sh.shapeshifterInfo.activeForm === 'animal' ? sh.shapeshifterInfo.animalName : sh.shapeshifterInfo.metahumanName) : (st.shapeshifterForm === 'animal' ? 'Animal Form' : 'Metahuman Form'))}</div>
                </div>
                <div class="flex gap-1.5">
                  <button type="button" onclick="SR5AdaptivePlaySheet.setShifterForm('metahuman')" class="md-chip py-0.5 px-2.5 text-xs ${(st.shapeshifterForm || 'metahuman') === 'metahuman' ? 'selected' : ''}">Metahuman</button>
                  <button type="button" onclick="SR5AdaptivePlaySheet.setShifterForm('animal')" class="md-chip py-0.5 px-2.5 text-xs ${st.shapeshifterForm === 'animal' ? 'selected' : ''}">Animal Form</button>
                </div>
              </div>
              <div class="grid grid-cols-2 gap-2 text-center">
                <div class="md-card-high p-2 rounded-lg">
                  <div class="md-overline text-[10px]">Regeneration (End of Turn)</div>
                  <div class="text-sm font-bold mt-0.5" style="color: var(--md-primary);">${regenPool}d6 (BOD ${bod} + MAG ${Math.max(1, mag)})</div>
                </div>
                <div class="md-card-high p-2 rounded-lg">
                  <div class="md-overline text-[10px]">Weakness &amp; Plane</div>
                  <div class="font-bold mt-0.5" style="color: var(--md-error);">Dual Natured | Silver Allergy</div>
                </div>
              </div>
              <div class="md-body-sm">Run Faster p. 101: Regeneration heals 1 box per hit at end of Combat Turn (does NOT heal Silver, Magic, Brain/Spinal trauma, or Drain). Carried gear stays behind when shifting!</div>
            </div>
          ` : ''}

          ${curTab === "drake" ? `
            <div class="md-card-inner p-3.5 space-y-3 text-xs mono">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <select onchange="SR5SpecialForms.setField('drakeType', this.value)" class="md-select flex-1 min-w-[140px] py-1 text-xs">
                  ${Object.entries(DRAKE_TYPES).map(([k, d]) => `<option value="${k}" ${sf.drakeType === k ? 'selected' : ''}>${esc(d.label)}</option>`).join("")}
                </select>
                <button type="button" onclick="SR5SpecialForms.toggleBool('drakeActive')" class="${sf.drakeActive ? 'md-btn-filled' : 'md-btn-tonal'} py-1 px-3 text-xs">
                  ${sf.drakeActive ? '&#10003; DRACOFORM ACTIVE' : 'Shift to Dracoform'}
                </button>
              </div>
              <div class="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-center">
                <div class="md-card-high p-1.5 rounded-lg"><div class="md-overline text-[10px]">BOD</div><b style="color: ${sf.drakeActive ? 'var(--md-tertiary)' : 'inherit'};">${dBod}</b></div>
                <div class="md-card-high p-1.5 rounded-lg"><div class="md-overline text-[10px]">AGI</div><b style="color: ${sf.drakeActive ? 'var(--md-tertiary)' : 'inherit'};">${dAgi}</b></div>
                <div class="md-card-high p-1.5 rounded-lg"><div class="md-overline text-[10px]">REA</div><b style="color: ${sf.drakeActive ? 'var(--md-tertiary)' : 'inherit'};">${dRea}</b></div>
                <div class="md-card-high p-1.5 rounded-lg"><div class="md-overline text-[10px]">STR</div><b style="color: ${sf.drakeActive ? 'var(--md-tertiary)' : 'inherit'};">${dStr}</b></div>
                <div class="md-card-high p-1.5 rounded-lg"><div class="md-overline text-[10px]">WIL</div><b style="color: ${sf.drakeActive ? 'var(--md-tertiary)' : 'inherit'};">${dWil}</b></div>
                <div class="md-card-high p-1.5 rounded-lg"><div class="md-overline text-[10px]">SOAK</div><b style="color: var(--md-primary);">${dSoak}d6</b></div>
              </div>
              <div class="md-card-high p-2.5 rounded-lg space-y-1">
                <div><b>Claws:</b> ${dStr + 2}P (AP -1) | <b>Bite:</b> ${dStr + 3}P (AP -2) | <b>Hardened Armor:</b> +${dCfg.arm}</div>
                <div><b>Breath Weapon:</b> ${esc(dCfg.breath)} | <b>Move:</b> ${esc(dCfg.move)}</div>
              </div>
            </div>
          ` : ''}

          ${curTab === "infected" ? `
            <div class="md-card-inner p-3.5 space-y-3 text-xs mono">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <select onchange="SR5SpecialForms.setField('hmhvvStrain', this.value)" class="md-select flex-1 min-w-[150px] py-1 text-xs">
                  ${Object.entries(HMHVV_STRAINS).map(([k, s]) => `<option value="${k}" ${sf.hmhvvStrain === k ? 'selected' : ''}>${esc(s.label)}</option>`).join("")}
                </select>
                <button type="button" onclick="SR5SpecialForms.toggleBool('allergyExposed')" class="${sf.allergyExposed ? 'md-btn-error' : 'md-btn-outlined'} py-1 px-2.5 text-xs">
                  ${sf.allergyExposed ? '! ALLERGY EXPOSED' : 'Allergy: Safe'}
                </button>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div class="md-card-high p-2.5 rounded-lg flex items-center justify-between gap-2">
                  <div>
                    <div class="md-overline text-[10px]">Infected Essence (Max ${strain.essMax})</div>
                    <div class="text-base font-bold" style="color: var(--md-primary);">${Number(sf.infectedEssence ?? 6).toFixed(2)}</div>
                  </div>
                  <div class="flex items-center gap-1">
                    <button type="button" onclick="SR5SpecialForms.modInfectedEssence(-1)" title="Monthly Essence Loss (-1)" class="md-btn-error py-0.5 px-2 text-xs">-1 Mo</button>
                    <button type="button" onclick="SR5SpecialForms.modInfectedEssence(1)" title="Feed / Essence Drain (+1)" class="md-btn-tonal py-0.5 px-2 text-xs">+1 Feed</button>
                  </div>
                </div>
                <div class="md-card-high p-2.5 rounded-lg">
                  <div class="md-overline text-[10px]">Regeneration &amp; Feeding</div>
                  <div class="font-bold mt-0.5">${strain.regen ? `Regen ${regenPool}d6 / Turn` : 'No Regeneration'}</div>
                  <div class="md-body-sm">${esc(strain.feed)}</div>
                </div>
              </div>
              ${sf.allergyExposed ? `<div class="md-badge-error px-2.5 py-1.5 rounded-lg font-bold">ALLERGY ACTIVE (${esc(strain.allergy)}): Apply dice penalty &amp; Periodic Physical Damage (1 box / min for Severe)!</div>` : `<div class="md-body-sm">Allergies: <b>${esc(strain.allergy)}</b></div>`}
            </div>
          ` : ''}

          ${curTab === "surge" ? `
            <div class="md-card-inner p-3.5 space-y-3 text-xs mono">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span class="md-overline block text-[10px]">SURGE Metagenic Karma Pool</span>
                  <div class="font-bold">Pos +${metagenicPool.pos}K / Neg -${metagenicPool.neg}K (Budget: ${metagenicPool.budget || 0}K)</div>
                </div>
                <div class="flex items-center gap-1.5">
                  <span>Freak Mod:</span>
                  <select onchange="SR5SpecialForms.setField('surgeFreakMod', this.value)" class="md-select py-0.5 px-2 text-xs">
                    <option value="0" ${sf.surgeFreakMod === 0 ? 'selected' : ''}>Concealed (0)</option>
                    <option value="-1" ${sf.surgeFreakMod === -1 ? 'selected' : ''}>Noticeable (-1 Soc)</option>
                    <option value="-2" ${sf.surgeFreakMod === -2 ? 'selected' : ''}>Obvious (-2 Soc)</option>
                    <option value="-3" ${sf.surgeFreakMod === -3 ? 'selected' : ''}>Severe (-3 Soc)</option>
                    <option value="-4" ${sf.surgeFreakMod === -4 ? 'selected' : ''}>Extreme (-4 Soc)</option>
                  </select>
                </div>
              </div>
              <div class="space-y-1.5">
                ${metaQuals.map(({ q, qDef }) => `
                  <div class="md-card-high px-2.5 py-1.5 rounded-lg">
                    <div class="font-bold" style="color: ${qDef.category === 'Negative' ? 'var(--md-error)' : 'var(--md-primary)'};">${esc(q.name)} <span class="md-body-sm font-normal">(${qDef.karma || 0}K)</span></div>
                    <div class="md-body-sm">${esc(window.SR5QualityMechanics ? window.SR5QualityMechanics.describeEffect(qDef, q.rating || 1, q.selectedTarget) : '')}</div>
                  </div>
                `).join("") || '<div class="md-body-sm">No SURGE / Metagenic Qualities currently on character. Add Changeling (Class I/II/III SURGE) in Builder Tab 2.</div>'}
              </div>
            </div>
          ` : ''}

          ${curTab === "ai" ? `
            <div class="md-card-inner p-3.5 space-y-3 text-xs mono">
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                <div class="md-card-high p-2 rounded-lg"><div class="md-overline text-[10px]">Depth</div><b class="text-base" style="color: var(--md-primary);">${dep}</b></div>
                <div class="md-card-high p-2 rounded-lg"><div class="md-overline text-[10px]">ASDF</div><b>${asdf.attack}/${asdf.sleaze}/${asdf.dataProc}/${asdf.firewall}</b></div>
                <div class="md-card-high p-2 rounded-lg"><div class="md-overline text-[10px]">Matrix CM</div><b>${aiCmMax} Boxes</b></div>
                <div class="md-card-high p-2 rounded-lg"><div class="md-overline text-[10px]">Drone Pilot</div><b style="color: var(--md-tertiary);">${aiPilotPool}d6</b></div>
              </div>

              <div class="flex flex-wrap gap-1.5">
                ${AI_STATES.map(as => `
                  <button type="button" onclick="SR5SpecialForms.setField('aiState', '${as.id}')" class="md-chip py-0.5 px-2 text-xs ${sf.aiState === as.id ? 'selected' : ''}">
                    ${sf.aiState === as.id ? '&#10003; ' : ''}${esc(as.label)}
                  </button>
                `).join("")}
              </div>

              <div class="md-body-sm">${esc(aiStateObj.note)}</div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label class="md-overline block text-[10px] mb-0.5">Home Node (Host / Device)</label>
                  <input type="text" value="${esc(sf.aiHomeNode || '')}" onchange="SR5SpecialForms.setField('aiHomeNode', this.value)" class="md-input w-full py-1 text-xs" />
                </div>
                <div>
                  <label class="md-overline block text-[10px] mb-0.5">Loaded Drone / Host Chassis</label>
                  <input type="text" value="${esc(sf.aiHostVehicle || '')}" onchange="SR5SpecialForms.setField('aiHostVehicle', this.value)" class="md-input w-full py-1 text-xs" />
                </div>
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
    setField,
    toggleBool,
    modInfectedEssence,
    renderPanel
  };
})();
