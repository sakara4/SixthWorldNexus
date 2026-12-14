/**
 * SIXTH WORLD NEXUS UI - PHASE 2 MODULE: ENCUMBRANCE, LIFTING/CARRYING & MOVEMENT RATE CALCULATOR
 * 100% Offline (file:///), zero external dependencies.
 */
window.SR5EncumbranceMovement = (function() {
  let isExpanded = true;
  const sprintHitsByUid = {};

  function getUid(state) {
    return String(state?.uid || window.AppStore?.state?.uid || "default");
  }

  function rerender() {
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  function togglePanel() {
    isExpanded = !isExpanded;
    rerender();
  }

  function ensureExpanded() {
    if (!isExpanded) { isExpanded = true; rerender(); }
  }

  function setSprintHits(v) {
    const n = parseInt(v, 10);
    sprintHitsByUid[getUid()] = isNaN(n) ? 0 : Math.max(0, Math.min(20, n));
    rerender();
  }

  function renderPanel(state, sheet) {
    const uid = getUid(state);
    const sprintHits = Number(sprintHitsByUid[uid] || 0);
    const attrs = (sheet && sheet.attrs) || {};
    const d = (sheet && sheet.derived) || {};

    const bod = Number(attrs.BOD?.total ?? attrs.BOD?.base ?? 1);
    const agi = Number(attrs.AGI?.total ?? attrs.AGI?.base ?? 1);
    const str = Number(attrs.STR?.total ?? attrs.STR?.base ?? 1);

    const freeCarryKg = Math.max(0, str * 10);
    const liftBaseKg = Math.max(0, str * 15);
    const overheadBaseKg = Math.max(0, str * 5);
    const liftCarryPool = Number(d.liftCarryPool ?? (bod + str));

    const encPenalty = Number(d.armor?.encumbrancePenalty ?? 0);
    const walkMeters = Number(d.movement?.walk ?? (agi * 2));
    const runMeters = Number(d.movement?.run ?? (agi * 4));
    const sprintPerHit = Number(d.movement?.sprintBonus ?? 2);
    const sprintTotalMeters = runMeters + (sprintPerHit * sprintHits);

    return `
      <div id="swn-encumbrance-anchor" class="pt-3 mt-3 border-t md-divider space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onclick="SR5EncumbranceMovement.togglePanel()" title="Expand or collapse encumbrance, carry capacity and movement rates" class="flex items-center gap-2.5 text-left bg-transparent border-0 cursor-pointer py-0.5 px-0 text-inherit min-w-0">
            <span class="md-icon-btn w-6 h-6 mono text-xs font-bold shrink-0 self-center">${isExpanded ? "v" : ">"}</span>
            <div class="min-w-0">
              <span class="md-overline block leading-tight">Encumbrance &amp; Movement</span>
              <div class="text-sm font-bold leading-snug">Carry Limits, Encumbrance &amp; Speed</div>
            </div>
          </button>
          <div class="flex flex-wrap items-center gap-1.5 mono text-xs shrink-0">
            <span class="md-badge-secondary px-2 py-0.5 font-semibold" title="Effortless carry capacity (Strength x 10 kg)">Carry ${freeCarryKg}kg</span>
            <span class="md-badge-primary px-2.5 py-0.5 font-bold" title="Walk / Run / Sprint movement per combat turn">Move ${walkMeters}m / ${runMeters}m</span>
          </div>
        </div>

        ${isExpanded ? `
          <div class="md-card-inner p-3.5 space-y-3 text-xs mono">
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              <div class="md-card-high p-2 rounded-xl" title="Effortless carry weight without a Lifting test (STR x 10 kg)">
                <div class="md-overline text-[10px]">Free Carry</div>
                <div class="text-sm font-bold mt-0.5" style="color: var(--md-primary);">${freeCarryKg} kg</div>
              </div>
              <div class="md-card-high p-2 rounded-xl" title="Dice pool for Lifting / Carrying tests (BOD + STR)">
                <div class="md-overline text-[10px]">Lift/Carry Pool</div>
                <div class="text-sm font-bold mt-0.5" style="color: var(--md-secondary);">${liftCarryPool}d6</div>
              </div>
              <div class="md-card-high p-2 rounded-xl" title="Base lift weight (STR x 15 kg) and overhead lift (STR x 5 kg)">
                <div class="md-overline text-[10px]">Lift / Overhead</div>
                <div class="text-xs font-bold mt-1">${liftBaseKg}kg / ${overheadBaseKg}kg</div>
              </div>
              <div class="${encPenalty < 0 ? "md-badge-error" : "md-card-high"} p-2 rounded-xl" title="Armor encumbrance penalty (-1 to AGI/REA per 2 points over STR)">
                <div class="md-overline text-[10px]">Armor Enc.</div>
                <div class="text-sm font-bold mt-0.5">${encPenalty}</div>
              </div>
            </div>

            <div class="pt-2.5 border-t md-divider flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-2" title="Per-turn movement rates: Walk (AGI x 2m), Run (AGI x 4m), Sprint (+${sprintPerHit}m/hit)">
                <span class="md-overline">Movement / Turn</span>
                <span class="md-badge-secondary px-2 py-0.5 font-semibold">Walk ${walkMeters}m</span>
                <span class="md-badge-secondary px-2 py-0.5 font-semibold">Run ${runMeters}m</span>
                <span class="md-badge-primary px-2 py-0.5 font-bold">Sprint ${sprintTotalMeters}m</span>
              </div>

              <label class="flex items-center gap-1.5" title="Sprint hits added to Run movement (+${sprintPerHit}m per hit)">
                <span class="md-body-sm">Sprint Hits:</span>
                <input type="number"
                       min="0"
                       max="20"
                       value="${sprintHits}"
                       onchange="SR5EncumbranceMovement.setSprintHits(this.value)"
                       class="md-input w-14 py-1 px-2 text-xs mono font-bold text-center" />
              </label>
            </div>

            <div class="md-body-sm">
              Lift/Carry test adds <b>+10 kg</b> carry per hit above <b>${freeCarryKg} kg</b> (<b>+15 kg</b> lift / <b>+5 kg</b> overhead per hit).
            </div>
            ${window.SR5AugLinks ? window.SR5AugLinks.renderDomainStrip("encumbrance", state, sheet) : ""}
          </div>
        ` : ""}
      </div>
    `;
  }

  return { renderPanel, togglePanel, ensureExpanded, setSprintHits };
})();
