/**
 * SIXTH WORLD NEXUS UI - PHASE 2 MODULE: ASTRAL STATE, SIGNATURES, COUNTERSPELLING, SUSTAINED/FOCI & ASSENSING
 * 100% Offline (file:///), zero external dependencies, no dice rollers.
 */
window.SR5AstralForensics = (function() {
  let isExpanded = true;
  let activeTab = "astral"; // astral | counterspell | sustain | assensing

  const ASTRAL_STATES = [
    {
      id: "physical",
      label: "Physical",
      tip: "Standard physical plane. Can only target physical subjects; immune to astral-only attacks."
    },
    {
      id: "dual",
      label: "Dual-Natured",
      tip: "Astral Perception active (or dual-natured). Exists on both planes: can target physical & astral, vulnerable to astral attacks (-2 to physical-only actions while perceiving)."
    },
    {
      id: "projected",
      label: "Astral Projection",
      tip: "Astral form separated from body (max MAG hours). Only Mana spells work in Astral Space; physical gear/body left behind."
    }
  ];

  const ASSENSING_TABLE = [
    { hits: "1 Hit",   title: "Health & State",      detail: "Mood, health, Awakened/Mundane (SR5 p. 313)." },
    { hits: "2 Hits",  title: "Essence & Ware",      detail: "Essence/MAG comparison, cyber/bioware presence, active magic (SR5 p. 313)." },
    { hits: "3 Hits",  title: "Zones & Signatures",  detail: "Ware locations, magic category, astral signature (SR5 p. 313)." },
    { hits: "4 Hits",  title: "Ratings & Toxins",    detail: "Exact Essence/MAG/Force, disease/toxin/addiction (SR5 p. 313)." },
    { hits: "5+ Hits", title: "Imprints & Masking",  detail: "Astral imprint cause, masking/metamagic clues (SR5 p. 313)." }
  ];

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function ensureMagicState(st) {
    if (!st.astralState || typeof st.astralState !== "object") {
      st.astralState = {
        plane: "physical", // physical | dual | projected
        signatures: [],    // { id, label, force, hoursLeft }
        sigDraftLabel: "",
        sigDraftForce: 4,
        wardForce: 6,
        counterspellAllocs: [], // { id, target, dice }
        csDraftTarget: ""
      };
    }
    if (!Array.isArray(st.astralState.signatures)) st.astralState.signatures = [];
    if (!Array.isArray(st.astralState.counterspellAllocs)) st.astralState.counterspellAllocs = [];
    return st.astralState;
  }

  function getSkillRating(state, sheet, skillName) {
    const target = String(skillName || "").toLowerCase();
    const list = Array.isArray(sheet?.computedSkills) ? sheet.computedSkills : [];
    const found = list.find(s => String(s?.name || "").toLowerCase() === target);
    if (found) return Number(found.rating || 0);
    const skMap = state?.skills || {};
    for (const [k, v] of Object.entries(skMap)) {
      if (k.toLowerCase() === target) return Number(v || 0);
    }
    return 0;
  }

  function getSustainingCapacity(state) {
    let focusSlots = 0;
    let activeFociCount = 0;
    let totalActiveFociForce = 0;
    for (const f of (state?.foci || [])) {
      if (!f) continue;
      if (f.active) {
        activeFociCount += 1;
        totalActiveFociForce += Number(f.rating || f.force || 1);
        const nm = String(f.name || f.type || "");
        if (/sustaining/i.test(nm)) focusSlots += 1;
      }
    }
    const fc = (state?.qualities || []).find(q => /focused concentration/i.test(String(q?.name || "")));
    const fcRating = fc ? Number(fc.rating || 1) : 0;
    return { focusSlots, fcRating, activeFociCount, totalActiveFociForce };
  }

  function syncSustainedCount(st) {
    const spells = Array.isArray(st.spells) ? st.spells : [];
    const manuallySustained = spells.filter(sp => sp && sp.sustained && !sp.inFocus).length;
    st.sustainedSpellsCount = manuallySustained;
  }

  // --------------------------------------------------------------------------
  // ACTIONS
  // --------------------------------------------------------------------------
  function togglePanel() {
    isExpanded = !isExpanded;
    AppStore.update(() => {});
  }

  function setTab(tab) {
    activeTab = ["astral", "counterspell", "sustain", "assensing"].includes(tab) ? tab : "astral";
    AppStore.update(() => {});
  }

  function setPlane(planeId) {
    AppStore.update(st => {
      const as = ensureMagicState(st);
      as.plane = ASTRAL_STATES.some(x => x.id === planeId) ? planeId : "physical";
    });
  }

  function setDraftField(field, value) {
    AppStore.update(st => {
      const as = ensureMagicState(st);
      if (field === "sigDraftForce" || field === "wardForce") {
        const n = parseInt(value, 10);
        as[field] = isNaN(n) ? 1 : Math.max(1, Math.min(20, n));
      } else {
        as[field] = String(value || "");
      }
    });
  }

  function addSignature() {
    AppStore.update(st => {
      const as = ensureMagicState(st);
      const f = Math.max(1, Math.min(20, parseInt(as.sigDraftForce, 10) || 4));
      const lbl = (as.sigDraftLabel || "").trim() || `Spell / Spirit Signature (F${f})`;
      as.signatures.unshift({
        id: Date.now() + Math.random(),
        label: lbl,
        force: f,
        hoursLeft: f
      });
      as.sigDraftLabel = "";
    });
  }

  function tickSignatureHour(idx, delta) {
    AppStore.update(st => {
      const as = ensureMagicState(st);
      const sig = as.signatures[idx];
      if (!sig) return;
      sig.hoursLeft = Math.max(0, Number(sig.hoursLeft || 0) + (Number(delta) || 0));
      if (sig.hoursLeft === 0) as.signatures.splice(idx, 1);
    });
  }

  function removeSignature(idx) {
    AppStore.update(st => {
      const as = ensureMagicState(st);
      if (idx >= 0 && idx < as.signatures.length) as.signatures.splice(idx, 1);
    });
  }

  function addCounterspellTarget(maxPool) {
    AppStore.update(st => {
      const as = ensureMagicState(st);
      const name = (as.csDraftTarget || "").trim() || `Ally #${as.counterspellAllocs.length + 1}`;
      const used = as.counterspellAllocs.reduce((s, a) => s + Number(a.dice || 0), 0);
      const avail = Math.max(0, Number(maxPool || 0) - used);
      as.counterspellAllocs.push({
        id: Date.now() + Math.random(),
        target: name,
        dice: avail > 0 ? 1 : 0
      });
      as.csDraftTarget = "";
    });
  }

  function modCounterspellDice(idx, delta, maxPool) {
    AppStore.update(st => {
      const as = ensureMagicState(st);
      const item = as.counterspellAllocs[idx];
      if (!item) return;
      const usedOther = as.counterspellAllocs.reduce((s, a, i) => i === idx ? s : s + Number(a.dice || 0), 0);
      const maxForItem = Math.max(0, Number(maxPool || 0) - usedOther);
      item.dice = Math.max(0, Math.min(maxForItem, Number(item.dice || 0) + (Number(delta) || 0)));
    });
  }

  function removeCounterspellTarget(idx) {
    AppStore.update(st => {
      const as = ensureMagicState(st);
      if (idx >= 0 && idx < as.counterspellAllocs.length) as.counterspellAllocs.splice(idx, 1);
    });
  }

  function resetCounterspellTurn() {
    AppStore.update(st => {
      const as = ensureMagicState(st);
      as.counterspellAllocs.forEach(a => { a.dice = 0; });
    });
  }

  function toggleSpellSustained(idx) {
    AppStore.update(st => {
      const sp = st?.spells?.[idx];
      if (!sp) return;
      sp.sustained = !sp.sustained;
      if (!sp.sustained) sp.inFocus = false;
      syncSustainedCount(st);
    });
  }

  function toggleSpellInFocus(idx) {
    AppStore.update(st => {
      const sp = st?.spells?.[idx];
      if (!sp) return;
      if (!sp.sustained) sp.sustained = true;
      sp.inFocus = !sp.inFocus;
      syncSustainedCount(st);
    });
  }

  function toggleFocusActive(idx) {
    AppStore.update(st => {
      const f = st?.foci?.[idx];
      if (!f) return;
      f.active = !f.active;
    });
  }

  // --------------------------------------------------------------------------
  // RENDER
  // --------------------------------------------------------------------------
  function renderPanel(state, sheet) {
    const st = state || {};
    const as = ensureMagicState(st);
    const mg = sheet?.magic || {};
    const attrs = sheet?.attrs || {};

    const mag = Number(attrs.MAG?.total ?? 0);
    const intVal = Number(attrs.INT?.total ?? 1);
    const wound = Number(sheet?.derived?.woundPenalty ?? 0);
    const mentalLim = Number(sheet?.derived?.limits?.Mental ?? sheet?.derived?.limits?.mental ?? 1);
    const socialLim = Number(sheet?.derived?.limits?.Social ?? sheet?.derived?.limits?.social ?? 1);
    const astralLimit = Number(sheet?.derived?.limits?.Astral ?? Math.max(mentalLim, socialLim));
    const astralInit = sheet?.derived?.initiatives?.astral || `${intVal * 2} + 2d6`;

    const csSkill = getSkillRating(st, sheet, "Counterspelling");
    const assensingSkill = getSkillRating(st, sheet, "Assensing");
    const astralCombatSkill = getSkillRating(st, sheet, "Astral Combat");

    const assensingPool = Math.max(0, assensingSkill + intVal + wound);
    const dispellingPool = Number(mg.counterspellingPool ?? Math.max(0, mag + csSkill + wound));
    const astralCombatPool = Number(mg.astralCombatPool ?? Math.max(0, Number(attrs.WIL?.total || 1) + astralCombatSkill + wound));

    const csUsed = as.counterspellAllocs.reduce((s, a) => s + Number(a.dice || 0), 0);
    const csRemaining = Math.max(0, csSkill - csUsed);
    const csTargetsCount = as.counterspellAllocs.length;
    const csOverTargets = mag > 0 && csTargetsCount > mag;

    const wardF = Number(as.wardForce || 6);
    const wardResistPool = wardF * 2;

    const spells = Array.isArray(st.spells) ? st.spells : [];
    const foci = Array.isArray(st.foci) ? st.foci : [];
    const sustCap = getSustainingCapacity(st);
    const sustainedSpellsActive = spells.filter(sp => sp && sp.sustained).length;
    const sustainPen = Number(mg.sustainPenalty ?? 0);
    const wardCrossWarning = (sustCap.activeFociCount > 0 || sustainedSpellsActive > 0);

    const planeObj = ASTRAL_STATES.find(x => x.id === as.plane) || ASTRAL_STATES[0];
    const planeBadgeCls = as.plane === "projected" ? "md-badge-tertiary" : (as.plane === "dual" ? "md-badge-primary" : "md-badge-secondary");

    return `
      <div class="pt-3 mt-3 border-t md-divider space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <button type="button" onclick="SR5AstralForensics.togglePanel()" data-tip="Expand or collapse Astral State, Signatures, Counterspelling/Wards, Sustained/Foci Switchboard &amp; Assensing table." class="flex items-center gap-2 text-left bg-transparent border-0 cursor-pointer p-0 text-inherit min-w-0">
            <span class="md-icon-btn w-6 h-6 mono text-xs font-bold shrink-0">${isExpanded ? "v" : ">"}</span>
            <div class="min-w-0">
              <span class="md-overline block leading-tight">Astral, Counterspelling &amp; Forensics</span>
              <div class="text-sm font-bold leading-snug">Plane State, Spell Defense, Foci &amp; Assensing</div>
            </div>
          </button>
          <div class="flex flex-wrap items-center gap-2 mono text-sm shrink-0">
            <span tabindex="0" class="${planeBadgeCls} px-3 py-1.5 font-bold" data-tip="${esc(planeObj.tip)}">${esc(planeObj.label)}</span>
            ${sustainPen < 0 ? `<span tabindex="0" class="md-badge-error px-3 py-1.5 font-bold" data-tip="Active sustaining penalty (-2 per sustained spell not held by Focus/Focused Concentration).">Sust ${sustainPen}d6</span>` : ''}
          </div>
        </div>

        ${isExpanded ? `
          <div class="flex flex-wrap gap-1.5">
            ${[
              { id: "astral", label: `Astral (${as.signatures.length} Sig)`, tip: "Switch between Physical, Dual-Natured & Astral Projection, and track Astral Signatures." },
              { id: "counterspell", label: `Counterspell (${csRemaining}/${csSkill})`, tip: "Allocate Spell Defense dice per Combat Turn & check Mana Barrier / Ward penetration." },
              { id: "sustain", label: `Sustain & Foci (${sustainedSpellsActive}/${sustCap.activeFociCount})`, tip: "Toggle Sustained Spells, Focus-held spells & active Foci with Astral Barrier alerts." },
              { id: "assensing", label: "Assensing (1-5+)", tip: "SR5 Assensing 1-5+ Hits lookup table with your live Assensing dice pool." }
            ].map(t => `
              <button type="button" onclick="SR5AstralForensics.setTab('${t.id}')" data-tip="${esc(t.tip)}" class="md-chip py-0.5 px-2.5 text-xs ${activeTab === t.id ? 'selected' : ''}">
                ${activeTab === t.id ? '<span>&#10003;</span>' : ''}<span>${esc(t.label)}</span>
              </button>
            `).join("")}
          </div>

          ${activeTab === "astral" ? `
            <div class="md-card-inner p-3 space-y-3 text-xs mono">
              <div class="flex flex-wrap gap-1.5">
                ${ASTRAL_STATES.map(pl => `
                  <button type="button" onclick="SR5AstralForensics.setPlane('${pl.id}')" data-tip="${esc(pl.tip)}" class="md-chip py-0.5 px-2.5 text-xs ${as.plane === pl.id ? 'selected' : ''}">
                    ${as.plane === pl.id ? '&#10003; ' : ''}${esc(pl.label)}
                  </button>
                `).join("")}
              </div>

              <div class="grid grid-cols-3 gap-2 text-center">
                <div class="md-card-high p-2 rounded-lg" data-tip="Astral Initiative = (INT x 2) + 3d6 (SR5 Core).">
                  <div class="md-overline text-[10px]">Astral Init</div>
                  <div class="text-sm font-bold mt-0.5" style="color: var(--md-primary);">${astralInit}</div>
                </div>
                <div class="md-card-high p-2 rounded-lg" data-tip="Inherent Astral Limit = higher of Mental (${mentalLim}) or Social (${socialLim}) Limit.">
                  <div class="md-overline text-[10px]">Astral Limit</div>
                  <div class="text-sm font-bold mt-0.5">${astralLimit}</div>
                </div>
                <div class="md-card-high p-2 rounded-lg" data-tip="Max Astral Projection duration before body death = MAG hours (SR5 Core).">
                  <div class="md-overline text-[10px]">Max Project</div>
                  <div class="text-sm font-bold mt-0.5" style="color: var(--md-tertiary);">${mag} hrs</div>
                </div>
              </div>

              ${as.plane === "dual" ? `
                <div class="md-badge-primary px-2.5 py-1.5 rounded-lg font-semibold">
                  DUAL-NATURED: Active on both Physical &amp; Astral planes. -2 dice to physical-only actions while Astrally Perceiving; vulnerable to astral attacks.
                </div>
              ` : ''}
              ${as.plane === "projected" ? `
                <div class="md-badge-tertiary px-2.5 py-1.5 rounded-lg font-semibold">
                  ASTRALLY PROJECTED: Only Mana spells work in Astral Space. Physical body is unconscious (return within ${mag} hours).
                </div>
              ` : ''}

              <div class="pt-2 border-t md-divider space-y-2">
                <div class="flex items-center justify-between">
                  <span class="md-overline">Astral Signatures &amp; Forensics</span>
                  <span class="md-body-sm">Fades in Force hrs | Cleanse: 1 CA/Force</span>
                </div>
                <div class="flex flex-wrap gap-1.5">
                  <input type="text" value="${esc(as.sigDraftLabel || '')}" oninput="SR5AstralForensics.setDraftField('sigDraftLabel', this.value)" placeholder="Signature note (e.g. Fireball @ Lobby)..." class="md-input flex-1 min-w-[140px] py-1 text-xs" />
                  <input type="number" min="1" max="20" value="${Number(as.sigDraftForce || 4)}" onchange="SR5AstralForensics.setDraftField('sigDraftForce', this.value)" class="md-input w-14 py-1 text-center font-bold text-xs" title="Force" />
                  <button type="button" onclick="SR5AstralForensics.addSignature()" class="md-btn-tonal py-1 px-3 text-xs">+ Log</button>
                </div>

                ${as.signatures.length ? `
                  <div class="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                    ${as.signatures.map((sig, idx) => `
                      <div class="md-card-high px-2.5 py-1.5 rounded-lg flex flex-wrap items-center justify-between gap-2">
                        <div class="min-w-0 flex-1">
                          <div class="font-semibold truncate">${esc(sig.label)}</div>
                          <div class="md-body-sm">Force ${sig.force} | Fades in <b>${sig.hoursLeft}h</b> | Track: 3+ Assensing Hits</div>
                        </div>
                        <div class="flex items-center gap-1 shrink-0">
                          <button type="button" onclick="SR5AstralForensics.tickSignatureHour(${idx}, -1)" data-tip="Advance 1 hour toward natural signature fade." class="md-btn-outlined py-0 px-2 text-[11px]" style="height:24px;">-1h</button>
                          <button type="button" onclick="SR5AstralForensics.removeSignature(${idx})" data-tip="Astral Cleansing complete / remove signature." class="md-btn-tonal py-0 px-2 text-[11px]" style="height:24px;">Cleanse</button>
                        </div>
                      </div>
                    `).join("")}
                  </div>
                ` : '<div class="md-body-sm">No active Astral Signatures logged.</div>'}
              </div>
            </div>
          ` : ''}

          ${activeTab === "counterspell" ? `
            <div class="md-card-inner p-3 space-y-3 text-xs mono">
              <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b md-divider">
                <div>
                  <div class="md-overline text-[10px]">Spell Defense Pool (Per Combat Turn)</div>
                  <div class="text-sm font-bold mt-0.5">Remaining: <b style="color: ${csRemaining > 0 ? 'var(--md-primary)' : 'var(--md-error)'};">${csRemaining}</b> / ${csSkill}d6 <span class="md-body-sm font-normal">(Max ${mag} allies)</span></div>
                </div>
                <button type="button" onclick="SR5AstralForensics.resetCounterspellTurn()" data-tip="Refresh Spell Defense pool at the start of a new Combat Turn." class="md-btn-tonal py-1 px-2.5 text-xs">New Turn</button>
              </div>

              ${csOverTargets ? `
                <div class="md-badge-error px-2.5 py-1.5 rounded-lg font-semibold">
                  Target Limit Exceeded: Protecting ${csTargetsCount} allies (max MAG = ${mag} simultaneously).
                </div>
              ` : ''}

              <div class="flex flex-wrap gap-1.5">
                <input type="text" value="${esc(as.csDraftTarget || '')}" oninput="SR5AstralForensics.setDraftField('csDraftTarget', this.value)" placeholder="Protected ally / Self..." class="md-input flex-1 min-w-[140px] py-1 text-xs" />
                <button type="button" onclick="SR5AstralForensics.addCounterspellTarget(${csSkill})" class="md-btn-filled py-1 px-3 text-xs">+ Protect</button>
              </div>

              ${as.counterspellAllocs.length ? `
                <div class="space-y-1.5">
                  ${as.counterspellAllocs.map((a, idx) => `
                    <div class="md-card-high px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2">
                      <span class="font-semibold truncate">${esc(a.target)}</span>
                      <div class="flex items-center gap-1 shrink-0">
                        <button type="button" onclick="SR5AstralForensics.modCounterspellDice(${idx}, -1, ${csSkill})" class="md-icon-btn w-6 h-6 text-xs">-</button>
                        <span class="w-10 text-center font-bold" style="color: var(--md-primary);">+${a.dice}d6</span>
                        <button type="button" onclick="SR5AstralForensics.modCounterspellDice(${idx}, 1, ${csSkill})" class="md-icon-btn w-6 h-6 text-xs">+</button>
                        <button type="button" onclick="SR5AstralForensics.removeCounterspellTarget(${idx})" class="md-icon-btn w-6 h-6 text-xs ml-1">&times;</button>
                      </div>
                    </div>
                  `).join("")}
                </div>
              ` : '<div class="md-body-sm">Declare Spell Defense as a Free Action (or -5 Interrupt) and allocate dice to allies in LOS.</div>'}

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t md-divider">
                <div class="md-card-high p-2.5 rounded-lg" data-tip="Dispelling Sustained/Quickened spells: Counterspelling + MAG [Astral] vs Force + Caster MAG.">
                  <div class="md-overline text-[10px]">Dispelling Pool</div>
                  <div class="text-sm font-bold mt-0.5" style="color: var(--md-primary);">${dispellingPool}d6 [Lim ${astralLimit}]</div>
                  <div class="md-body-sm">Drain = spell DV (P if F &gt; MAG)</div>
                </div>
                <div class="md-card-high p-2.5 rounded-lg space-y-1" data-tip="Mana Barrier / Astral Ward resists intrusion or astral combat with Force x 2 dice.">
                  <div class="flex items-center justify-between gap-1">
                    <span class="md-overline text-[10px]">Mana Barrier / Ward</span>
                    <div class="flex items-center gap-1">
                      <span class="md-body-sm">F:</span>
                      <input type="number" min="1" max="20" value="${wardF}" onchange="SR5AstralForensics.setDraftField('wardForce', this.value)" class="md-input w-12 py-0 text-center font-bold text-xs" />
                    </div>
                  </div>
                  <div class="font-bold">Ward Resist: <span style="color: var(--md-tertiary);">${wardResistPool}d6</span></div>
                  <div class="md-body-sm">Astral Combat: ${astralCombatPool}d6 | Break: F hits</div>
                </div>
              </div>
            </div>
          ` : ''}

          ${activeTab === "sustain" ? `
            <div class="md-card-inner p-3 space-y-3 text-xs mono">
              ${wardCrossWarning ? `
                <div class="md-badge-error px-2.5 py-1.5 rounded-lg font-semibold" data-tip="Passing through an Astral Barrier/Ward with active Foci or Sustained Spells triggers an opposed Force vs Ward Force x 2 test or disrupts the magic!">
                  WARD / BARRIER ALERT: ${sustCap.activeFociCount} active Foci &amp; ${sustainedSpellsActive} Sustained Spells will clash with Astral Wards!
                </div>
              ` : ''}

              <div class="space-y-1.5">
                <div class="flex items-center justify-between">
                  <span class="md-overline">Sustained Spells Switchboard</span>
                  <span class="md-body-sm">Pen: <b style="color: ${sustainPen < 0 ? 'var(--md-error)' : 'var(--md-primary)'};">${sustainPen}d6</b> ${sustCap.fcRating ? `| FC R${sustCap.fcRating}` : ''}</span>
                </div>
                ${spells.length ? `
                  <div class="space-y-1 max-h-40 overflow-y-auto pr-1">
                    ${spells.map((sp, idx) => `
                      <div class="md-card-high px-2.5 py-1.5 rounded-lg flex flex-wrap items-center justify-between gap-2">
                        <span class="font-semibold truncate flex-1">${esc(sp.name || sp.id)}</span>
                        <div class="flex items-center gap-1 shrink-0">
                          <button type="button" onclick="SR5AstralForensics.toggleSpellSustained(${idx})" data-tip="Toggle active Sustained state (applies -2 dice penalty unless held by Focus/Focused Concentration)." class="md-chip py-0 px-2 text-[11px] ${sp.sustained ? 'selected' : ''}" style="height:24px;">
                            ${sp.sustained ? '&#10003; Sustained' : 'Sustain'}
                          </button>
                          <button type="button" onclick="SR5AstralForensics.toggleSpellInFocus(${idx})" data-tip="Mark spell as held by a Sustaining Focus (waives the -2 sustaining penalty)." class="md-chip py-0 px-2 text-[11px] ${sp.inFocus ? 'selected' : ''}" style="height:24px;">
                            ${sp.inFocus ? 'In Focus (0)' : 'Focus'}
                          </button>
                        </div>
                      </div>
                    `).join("")}
                  </div>
                ` : '<div class="md-body-sm">No spells learned on this character.</div>'}
              </div>

              <div class="space-y-1.5 pt-2 border-t md-divider">
                <div class="flex items-center justify-between">
                  <span class="md-overline">Bound Foci Toggle (${foci.length})</span>
                  <span class="md-body-sm">Active Force: <b>${sustCap.totalActiveFociForce}</b> (Max ${mag * 2})</span>
                </div>
                ${foci.length ? `
                  <div class="space-y-1 max-h-36 overflow-y-auto pr-1">
                    ${foci.map((f, idx) => `
                      <div class="md-card-high px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2">
                        <div class="min-w-0 flex-1">
                          <span class="font-semibold truncate">${esc(f.name || f.type || "Focus")}</span>
                          <span class="md-body-sm ml-1">(F${f.rating || f.force || 1})</span>
                        </div>
                        <button type="button" onclick="SR5AstralForensics.toggleFocusActive(${idx})" data-tip="Activate or deactivate Focus (active Foci have an astral form and trigger Ward checks)." class="md-chip py-0 px-2.5 text-[11px] shrink-0 ${f.active ? 'selected' : ''}" style="height:24px;">
                          ${f.active ? '&#10003; ACTIVE' : 'Inactive'}
                        </button>
                      </div>
                    `).join("")}
                  </div>
                ` : '<div class="md-body-sm">No Foci owned. Add Foci in Builder Tab 6.</div>'}
              </div>
            </div>
          ` : ''}

          ${activeTab === "assensing" ? `
            <div class="md-card-inner p-3 space-y-2 text-xs">
              <div class="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b md-divider mono">
                <span class="md-overline">Assensing Thresholds (SR5 Core)</span>
                <span tabindex="0" class="md-badge-primary px-3 py-1 text-sm font-bold" data-tip="Assensing (${assensingSkill}) + INT (${intVal}) + Wound (${wound}) [Astral Limit ${astralLimit}].">Pool ${assensingPool}d6 [Lim ${astralLimit}]</span>
              </div>
              <div class="space-y-1.5">
                ${ASSENSING_TABLE.map(row => `
                  <div class="md-card-high px-2.5 py-2 rounded-lg flex items-start gap-2.5">
                    <span class="md-badge-secondary px-2 py-0.5 mono font-bold shrink-0">${esc(row.hits)}</span>
                    <div class="min-w-0">
                      <div class="font-semibold">${esc(row.title)}</div>
                      <div class="md-body-sm">${esc(row.detail)}</div>
                    </div>
                  </div>
                `).join("")}
              </div>
            </div>
          ` : ''}
        ` : ''}
      </div>
    `;
  }

  return {
    renderPanel,
    togglePanel,
    setTab,
    setPlane,
    setDraftField,
    addSignature,
    tickSignatureHour,
    removeSignature,
    addCounterspellTarget,
    modCounterspellDice,
    removeCounterspellTarget,
    resetCounterspellTurn,
    toggleSpellSustained,
    toggleSpellInFocus,
    toggleFocusActive
  };
})();
