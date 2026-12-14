/**
 * SIXTH WORLD NEXUS UI - PHASE 2 MODULE: ENVIRONMENTAL MODIFIER MATRIX
 * 100% Offline (file:///), calculates Visibility, Light, Glare, Wind & Range penalties.
 */
window.SR5EnvModifierMatrix = (function() {
  let isExpanded = true;
  const envState = {};
  const VIS_OPTIONS = ["Clear (0)", "Light Rain/Fog (1)", "Mod. Rain/Fog (2)", "Heavy Rain/Fog (3)"];
  const LIGHT_OPTIONS = ["Full Light (0)", "Partial Light (1)", "Dim Light (2)", "Total Darkness (3)"];
  const GLARE_OPTIONS = ["No Glare (0)", "Weak Glare (1)", "Moderate Glare (2)", "Blinding Glare (3)"];
  const WIND_OPTIONS = ["No Wind (0)", "Light Wind (1)", "Moderate Wind (2)", "Strong Wind (3)"];
  const RANGE_OPTIONS = ["Short (0)", "Medium (-1)", "Long (-3)", "Extreme (-6)"];

  function getUid() { return String(window.AppStore?.state?.uid || "default"); }
  function ensureState() { const uid = getUid(); if (!envState[uid]) envState[uid] = { vis: 0, light: 0, glare: 0, wind: 0, range: 0 }; return envState[uid]; }
  function setEnv(type, val) { ensureState()[type] = parseInt(val, 10) || 0; window.AppStore.update(() => {}); }
  function togglePanel() { isExpanded = !isExpanded; window.AppStore.update(() => {}); }
  function ensureExpanded() { if (!isExpanded) { isExpanded = true; window.AppStore.update(() => {}); } }

  function renderPanel(state, sheet) {
    const s = ensureState();
    const augVis = window.SR5AugLinks ? window.SR5AugLinks.detectVisionFlags(state) : {};
    const baseVis = sheet?.derived?.vision || {};
    const visMods = {
      lowLight: Boolean(baseVis.lowLight || augVis.lowLight),
      thermographic: Boolean(baseVis.thermographic || augVis.thermographic),
      flareComp: Boolean(baseVis.flareComp || augVis.flareComp),
      ultrasound: Boolean(baseVis.ultrasound || augVis.ultrasound)
    };
    let effVis = s.vis, effLight = s.light, effGlare = s.glare;
    if (visMods.thermographic) {
      if (effLight === 2) effLight = 1; else if (effLight === 3) effLight = 2;
      if (effVis > 0) effVis = Math.max(0, effVis - 1);
    }
    if (visMods.lowLight && (effLight === 1 || effLight === 2)) effLight = 0;
    if (visMods.flareComp) effGlare = Math.max(0, effGlare - 2);

    const rawSteps = [effVis, effLight, effGlare, s.wind], counts = { 1: 0, 2: 0, 3: 0 };
    rawSteps.forEach(st => { if (st > 0 && st <= 3) counts[st]++; });
    let activeRow = 0;
    for (let i = 3; i >= 1; i--) {
      if (counts[i] >= 2) activeRow = Math.max(activeRow, i + 1);
      else if (counts[i] === 1) activeRow = Math.max(activeRow, i);
    }

    let finalPenalty = 0;
    if (activeRow === 1) finalPenalty = -1; else if (activeRow === 2) finalPenalty = -3;
    else if (activeRow === 3) finalPenalty = -6; else if (activeRow >= 4) finalPenalty = -10;

    const rangePen = [0, -1, -3, -6][s.range] || 0;
    let netPenalty = finalPenalty + rangePen;
    // Utnyttja V2:s deterministiska action_context-pipeline (ANC.COMBAT.ENV.TOTAL_MOD) när tillgänglig
    if (window.SR5Calculator && typeof window.SR5Calculator.resolveAction === "function" && sheet) {
      const rangeCats = ["short", "medium", "long", "extreme"];
      const visCats = ["clear", "light", "moderate", "heavy"];
      const lightCats = ["full", "partial", "dim", "total_darkness"];
      const windCats = ["none", "light", "moderate", "strong"];
      try {
        const actRes = window.SR5Calculator.resolveAction(sheet, state, {
          environmental: {
            rangeCategory: rangeCats[s.range] || "short",
            visibility: visCats[effVis] || "clear",
            light: lightCats[effLight] || "full",
            wind: windCats[s.wind] || "none"
          }
        });
        const v2EnvMod = actRes?.anchors?.["ANC.COMBAT.ENV.TOTAL_MOD"];
        if (v2EnvMod?.status === "ok" && typeof v2EnvMod.value === "number") {
          const glarePen = [0, -1, -3, -6][effGlare] || 0;
          netPenalty = effGlare === 0 ? v2EnvMod.value : Math.min(v2EnvMod.value, netPenalty);
        }
      } catch (_) {}
    }
    const ultrasoundNote = visMods.ultrasound ? " | Ultrasound active: ignores vis/light within 50m (flat -3 if used solely)." : "";

    return `
      <section id="swn-env-matrix-anchor" class="md-card p-5 space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onclick="SR5EnvModifierMatrix.togglePanel()" class="flex items-center gap-2.5 text-left bg-transparent border-0 cursor-pointer py-0.5 px-0 text-inherit min-w-0">
            <span class="md-icon-btn w-6 h-6 mono text-xs font-bold shrink-0 self-center">${isExpanded ? "v" : ">"}</span>
            <div class="min-w-0">
              <span class="md-overline block leading-tight">Environmental Modifier Matrix</span>
              <div class="text-sm font-bold leading-snug">Visibility, Light, Glare, Wind &amp; Range</div>
            </div>
          </button>
          <div class="flex flex-wrap items-center gap-1.5 mono text-xs shrink-0">
            <span class="${netPenalty < 0 ? 'md-badge-error' : 'md-badge-secondary'} px-2.5 py-0.5 font-bold">Net Mod: ${netPenalty}</span>
          </div>
        </div>
        ${isExpanded ? `
          <div class="md-card-inner p-3.5 space-y-3 text-xs mono">
            <div class="flex flex-wrap gap-1.5 pb-1">
              ${visMods.lowLight ? '<span class="md-badge-primary px-2 py-0.5 text-[10px] font-bold">Low-Light</span>' : ''}
              ${visMods.thermographic ? '<span class="md-badge-primary px-2 py-0.5 text-[10px] font-bold">Thermographic</span>' : ''}
              ${visMods.flareComp ? '<span class="md-badge-primary px-2 py-0.5 text-[10px] font-bold">Flare Comp</span>' : ''}
              ${visMods.ultrasound ? '<span class="md-badge-primary px-2 py-0.5 text-[10px] font-bold">Ultrasound</span>' : ''}
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <label class="block min-w-0"><span class="md-overline block text-[10px] mb-0.5 opacity-80">Visibility</span><select onchange="SR5EnvModifierMatrix.setEnv('vis', this.value)" class="md-select w-full py-1 text-xs mono">${VIS_OPTIONS.map((o,i) => `<option value="${i}" ${s.vis === i ? 'selected' : ''}>${o}</option>`).join("")}</select></label>
              <label class="block min-w-0"><span class="md-overline block text-[10px] mb-0.5 opacity-80">Light</span><select onchange="SR5EnvModifierMatrix.setEnv('light', this.value)" class="md-select w-full py-1 text-xs mono">${LIGHT_OPTIONS.map((o,i) => `<option value="${i}" ${s.light === i ? 'selected' : ''}>${o}</option>`).join("")}</select></label>
              <label class="block min-w-0"><span class="md-overline block text-[10px] mb-0.5 opacity-80">Glare</span><select onchange="SR5EnvModifierMatrix.setEnv('glare', this.value)" class="md-select w-full py-1 text-xs mono">${GLARE_OPTIONS.map((o,i) => `<option value="${i}" ${s.glare === i ? 'selected' : ''}>${o}</option>`).join("")}</select></label>
              <label class="block min-w-0"><span class="md-overline block text-[10px] mb-0.5 opacity-80">Wind</span><select onchange="SR5EnvModifierMatrix.setEnv('wind', this.value)" class="md-select w-full py-1 text-xs mono">${WIND_OPTIONS.map((o,i) => `<option value="${i}" ${s.wind === i ? 'selected' : ''}>${o}</option>`).join("")}</select></label>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t md-divider">
              <label class="flex items-center gap-2"><span class="md-overline text-[10px] opacity-80">Weapon Range</span><select onchange="SR5EnvModifierMatrix.setEnv('range', this.value)" class="md-select py-1 text-xs mono min-w-[140px]">${RANGE_OPTIONS.map((o,i) => `<option value="${i}" ${s.range === i ? 'selected' : ''}>${o}</option>`).join("")}</select></label>
              <div class="md-card-high p-2 rounded-xl flex items-center gap-3"><div class="space-y-0.5"><div>Env. Penalty: <b>${finalPenalty}</b></div><div class="md-body-sm">Range Penalty: <b>${rangePen}</b></div></div><div class="text-base font-bold" style="color: ${netPenalty < 0 ? 'var(--md-error)' : 'var(--md-primary)'};">${netPenalty} DICE</div></div>
            </div>
            <div class="md-body-sm">Two or more modifiers from the same severity row bumps the net penalty to the next row down (SR5 p. 175).${ultrasoundNote}</div>
            ${window.SR5AugLinks ? window.SR5AugLinks.renderDomainStrip("senses", state, sheet) : ""}
          </div>
        ` : ""}
      </section>
    `;
  }
  return { renderPanel, togglePanel, ensureExpanded, setEnv };
})();
