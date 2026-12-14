/**
 * SIXTH WORLD NEXUS UI - PHASE 2 MODULE: COVER, SUPPRESSION & KNOCKDOWN QUICK-REFERENCE
 * 100% Offline (file:///), zero external dependencies.
 */
window.SR5CoverSuppressionKnockdown = (function() {
  let isExpanded = true;
  const coverByUid = {};
  const hitsByUid = {};

  const COVER_MODES = [
    { id: "none", label: "No Cover", defBonus: 0, note: "Exposed to direct line of sight; standard defense pool." },
    { id: "partial", label: "Partial Cover", defBonus: 2, note: "Partial obstruction / low wall (+2 ranged defense in SR5)." },
    { id: "good", label: "Good Cover", defBonus: 4, note: "Heavy / good cover (+4 ranged defense; full cover blocks suppressive fire)." }
  ];

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getUid(state) {
    return String(state?.uid || window.AppStore?.state?.uid || "default");
  }

  function rerender() {
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  function togglePanel() { isExpanded = !isExpanded; rerender(); }

  function setCoverMode(mode) {
    coverByUid[getUid()] = COVER_MODES.some(m => m.id === mode) ? mode : "none";
    rerender();
  }

  function setSuppressionHits(val) {
    const n = parseInt(val, 10);
    hitsByUid[getUid()] = isNaN(n) ? 0 : Math.max(0, Math.min(20, n));
    rerender();
  }

  function renderPanel(state, sheet) {
    const uid = getUid(state);
    const coverMode = coverByUid[uid] || "none";
    const suppressionHits = hitsByUid[uid] !== undefined ? hitsByUid[uid] : 3;

    const attrs = (sheet && sheet.attrs) || {};
    const d = (sheet && sheet.derived) || {};
    const rea = Number(attrs.REA?.total ?? attrs.REA?.base ?? 1);
    const edg = Number(attrs.EDG?.total ?? attrs.EDG?.base ?? 1);
    const dodgePool = Number(d.defensePool ?? 0);

    const cov = COVER_MODES.find(m => m.id === coverMode) || COVER_MODES[0];
    const coverDefPool = Math.max(0, dodgePool + cov.defBonus);
    const reaEdgePool = Math.max(0, rea + edg);
    const supThreshold = Math.max(0, Number(suppressionHits || 0));

    return `
      <div class="pt-3 mt-3 border-t md-divider space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onclick="SR5CoverSuppressionKnockdown.togglePanel()" title="Expand or collapse Cover, Suppression and Knockdown reference" class="flex items-center gap-2.5 text-left bg-transparent border-0 cursor-pointer py-0.5 px-0 text-inherit min-w-0">
            <span class="md-icon-btn w-6 h-6 mono text-xs font-bold shrink-0 self-center">${isExpanded ? "v" : ">"}</span>
            <div class="min-w-0">
              <span class="md-overline block leading-tight">Cover, Suppression &amp; Knockdown</span>
              <div class="text-sm font-bold leading-snug">Defense Modifiers, Suppressive Fire &amp; Knockdown</div>
            </div>
          </button>
          <div class="flex flex-wrap items-center gap-1.5 mono text-xs shrink-0">
            <span class="md-badge-secondary px-2 py-0.5 font-semibold" title="Reaction + Edge pool for Suppressive Fire avoidance">${reaEdgePool}d6 REA+EDG</span>
            <span class="md-badge-primary px-2.5 py-0.5 font-bold" title="Defense dice pool with selected cover mode">Cover Def: ${coverDefPool}d6</span>
          </div>
        </div>

        ${isExpanded ? `
          <div class="md-card-inner p-3.5 space-y-3 text-xs mono">
            <div class="space-y-1.5">
              <span class="md-overline block" title="Select cover state to preview ranged defense dice pool">Cover State</span>
              <div class="flex flex-wrap gap-1.5">
                ${COVER_MODES.map(m => `
                  <button type="button"
                          onclick="SR5CoverSuppressionKnockdown.setCoverMode('${m.id}')"
                          title="${esc(m.note)}"
                          class="md-chip py-1 px-2.5 text-xs ${coverMode === m.id ? "selected" : ""}">
                    ${esc(m.label)} (${m.defBonus >= 0 ? "+" + m.defBonus : m.defBonus})
                  </button>
                `).join("")}
              </div>
              <div class="md-body-sm">${esc(cov.note)}</div>
            </div>

            <div class="pt-2.5 border-t md-divider space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="md-overline" title="Suppressive Fire rules and Reaction + Edge threshold">Suppressive Fire</span>
                <label class="flex items-center gap-1.5" title="Number of hits scored by the suppressing attacker">
                  <span class="md-body-sm">Attacker Hits:</span>
                  <input type="number"
                         min="0"
                         max="20"
                         value="${suppressionHits}"
                         onchange="SR5CoverSuppressionKnockdown.setSuppressionHits(this.value)"
                         class="md-input w-14 py-1 px-2 text-xs mono font-bold text-center" />
                </label>
              </div>
              <div class="md-card-high p-2.5 rounded-xl space-y-1">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="font-semibold">REA + EDG Test: <b>${reaEdgePool}d6</b> vs Threshold <b>${supThreshold}</b></span>
                  <span class="md-badge-tertiary px-2 py-0.5 text-[11px] font-bold">Pool Pen: -${supThreshold}</span>
                </div>
                <div class="md-body-sm">
                  Complex Action, 20 rounds (no recoil); drop prone (Free / Hit the Dirt -5) or stay behind full cover to avoid getting hit.
                </div>
              </div>
            </div>

            <div class="pt-2.5 border-t md-divider space-y-1">
              <span class="md-overline block" title="Quick reference for knockdown and prone situations">Knockdown Quick-Ref</span>
              <div class="md-body-sm">
                Knockdown occurs if net damage (after Soak) exceeds Physical Limit or 10+ boxes, or via <b>Sweep / Knock Down</b> called shots.
              </div>
            </div>
          </div>
        ` : ""}
      </div>
    `;
  }

  return { renderPanel, togglePanel, setCoverMode, setSuppressionHits };
})();
