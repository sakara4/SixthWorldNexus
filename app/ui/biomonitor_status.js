/**
 * SIXTH WORLD NEXUS UI - PHASE 2 MODULE: BIOMONITOR, PAIN EDITOR, ADRENALINE PUMP & TRAUMA DAMPER
 * 100% Offline (file:///), zero external dependencies.
 * Auto-hides completely if the character owns none of these implants/gear.
 */
window.SR5BiomonitorStatus = (function() {
  let isExpanded = true;

  function togglePanel() {
    isExpanded = !isExpanded;
    AppStore.update(() => {});
  }

  function togglePainEditorOverride() {
    AppStore.update(st => {
      const cur = st.painEditorOverride === true ? true : (st.painEditorOverride === false ? false : null);
      if (cur === null) st.painEditorOverride = true;
      else if (cur === true) st.painEditorOverride = false;
      else st.painEditorOverride = null;
    });
  }

  function toggleActivePainDamping() {
    AppStore.update(st => {
      st.activePainDamping = !st.activePainDamping;
    });
  }

  function toggleToxinAlert() {
    AppStore.update(st => {
      st.toxinAlert = !st.toxinAlert;
    });
  }

  function renderPanel(state, sheet) {
    const st = state || {};
    const d = (sheet && sheet.derived) || {};
    const bio = d.biomonitor || {};
    const hasAny = Boolean(
      bio.hasAny ||
      bio.hasBiomonitor ||
      bio.hasPainEditor ||
      bio.hasAdrenalinePump ||
      Number(bio.traumaDamperRating || 0) > 0
    );
    if (!hasAny) return "";

    const physDmg = Number(st.damage?.physical ?? 0) || 0;
    const stunDmg = Number(st.damage?.stun ?? 0) || 0;
    const maxPhys = Number(d.monitors?.maxPhysical ?? 10);
    const maxStun = Number(d.monitors?.maxStun ?? 10);
    const rawWound = Number(bio.rawWoundPenalty ?? d.woundPenalty ?? 0) || 0;
    const effectiveWound = Number(d.woundPenalty ?? 0) || 0;
    const toxinAlert = Boolean(bio.hasBiomonitor && st.toxinAlert);
    const criticalVital = Boolean(bio.hasBiomonitor && (physDmg >= maxPhys || stunDmg >= maxStun || toxinAlert));
    const maskerName = bio.hasPainEditor ? "Pain Editor" : "Adrenaline Pump";

    const cards = [];
    if (bio.hasBiomonitor) {
      cards.push(`
        <div class="md-card-high p-2.5 rounded-xl" title="Biomonitor broadcasts vital signs and toxin/damage alerts">
          <div class="md-overline text-[10px]">Biomonitor</div>
          <div class="text-sm font-bold mt-0.5">${criticalVital ? "ALERT" : "Installed"}</div>
          <div class="md-body-sm mt-0.5">Phys ${physDmg}/${maxPhys} | Stun ${stunDmg}/${maxStun}</div>
        </div>
      `);
    }
    if (bio.hasPainEditor || bio.hasAdrenalinePump) {
      cards.push(`
        <div class="md-card-high p-2.5 rounded-xl" title="${maskerName} suppresses wound modifiers across all Play Sheet dice pools while active">
          <div class="md-overline text-[10px]">${maskerName}</div>
          <div class="text-sm font-bold mt-0.5" style="color: var(--md-primary);">${bio.painEditorActive ? "ACTIVE (0 Wound)" : "Standby"}</div>
          <div class="md-body-sm mt-0.5">Raw Wound: ${rawWound}d6${bio.override !== null ? " (Manual)" : ""}</div>
        </div>
      `);
    }
    if (Number(bio.traumaDamperRating || 0) > 0) {
      const tdOn = Boolean(bio.activePainDamping);
      const tdAmt = Number(bio.traumaDampedAmount || 0);
      cards.push(`
        <div class="md-card-high p-2.5 rounded-xl" title="Trauma Damper (SR5 p.460 / Chrome Flesh p.117): Passive -1S, or toggle Active Damping to reduce Wound Modifier by up to Rating at the cost of -Limits &amp; -REA.">
          <div class="flex items-center justify-between gap-1.5">
            <div class="md-overline text-[10px]">Trauma Damper</div>
            <button type="button" onclick="SR5BiomonitorStatus.toggleActivePainDamping()" class="md-chip py-0 px-2 text-[10px] ${tdOn ? 'selected' : ''}" style="height:20px;">
              ${tdOn ? `Damping (-${tdAmt} Lim/REA)` : 'Damp Pain'}
            </button>
          </div>
          <div class="text-sm font-bold mt-0.5" style="color: var(--md-tertiary);">Rating ${bio.traumaDamperRating} (-${bio.traumaDamperRating}S)</div>
          <div class="md-body-sm mt-0.5">${tdOn ? `Active: +${tdAmt} Wound / -${tdAmt} Limits &amp; REA` : 'Passive (-1S) | Click to damp pain'}</div>
        </div>
      `);
    }

    const gridCols = cards.length === 1 ? "grid-cols-1" : (cards.length === 2 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1 sm:grid-cols-3");

    return `
      <div class="pt-3 mt-3 border-t md-divider space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onclick="SR5BiomonitorStatus.togglePanel()" title="Expand or collapse combat implant and biomonitor status" class="flex items-center gap-2.5 text-left bg-transparent border-0 cursor-pointer py-0.5 px-0 text-inherit min-w-0">
            <span class="md-icon-btn w-6 h-6 mono text-xs font-bold shrink-0 self-center">${isExpanded ? "v" : ">"}</span>
            <div class="min-w-0">
              <span class="md-overline block leading-tight">Biomonitor &amp; Combat Implants</span>
              <div class="text-sm font-bold leading-snug">Active Vitals &amp; Damage Mitigation</div>
            </div>
          </button>
          <div class="flex flex-wrap items-center gap-1.5 mono text-xs shrink-0">
            ${(bio.hasPainEditor || bio.hasAdrenalinePump) ? `<span class="${bio.painEditorActive ? "md-badge-tertiary" : "md-badge-secondary"} px-2 py-0.5 font-semibold">Wound: ${effectiveWound}d6</span>` : ""}
            ${bio.hasBiomonitor ? `<span class="${criticalVital ? "md-badge-error" : "md-badge-primary"} px-2.5 py-0.5 font-bold">${criticalVital ? "ALERT" : "STABLE"}</span>` : ""}
          </div>
        </div>

        ${isExpanded ? `
          <div class="md-card-inner p-3.5 space-y-3 text-xs mono">
            <div class="grid ${gridCols} gap-2">
              ${cards.join("")}
            </div>

            ${(bio.hasPainEditor || bio.hasAdrenalinePump || bio.hasBiomonitor) ? `
              <div class="flex flex-wrap items-center gap-2 pt-2 border-t md-divider">
                ${(bio.hasPainEditor || bio.hasAdrenalinePump) ? `
                  <button type="button"
                          onclick="SR5BiomonitorStatus.togglePainEditorOverride()"
                          title="Cycle ${maskerName} state (Auto -> ON -> OFF) - recalculates all pools live"
                          class="md-chip py-1 px-2.5 text-xs ${bio.painEditorActive ? "selected" : ""}">
                    ${maskerName}: ${bio.override === null ? (bio.painEditorActive ? "Auto (ON)" : "Auto (OFF)") : (bio.override ? "ON" : "OFF")}
                  </button>
                ` : ""}
                ${bio.hasBiomonitor ? `
                  <button type="button"
                          onclick="SR5BiomonitorStatus.toggleToxinAlert()"
                          title="Toggle a live biomonitor toxin or vital alert flag"
                          class="md-chip py-1 px-2.5 text-xs ${toxinAlert ? "selected" : ""}">
                    Toxin / Vital Alert: ${toxinAlert ? "TRIGGERED" : "Clear"}
                  </button>
                ` : ""}
              </div>
            ` : ""}

            ${criticalVital ? `
              <div class="md-badge-error px-3 py-2 rounded-xl font-semibold">
                Biomonitor Warning: ${toxinAlert ? "Toxin/vital alert active. " : ""}${physDmg >= maxPhys ? "Physical track full/overflow. " : ""}${stunDmg >= maxStun ? "Stun track full (overflow to Physical). " : ""}
              </div>
            ` : ""}
          </div>
        ` : ""}
      </div>
    `;
  }

  return { renderPanel, togglePanel, togglePainEditorOverride, toggleActivePainDamping, toggleToxinAlert };
})();
