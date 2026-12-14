/**
 * SIXTH WORLD NEXUS UI - CHEM, TOXIN & ADDICTION TRACKER
 */
window.SR5ChemTracker = (function() {
  let isExpanded = true;
  function togglePanel() { isExpanded = !isExpanded; window.AppStore.update(() => {}); }
  function logAddiction(origIdx) {
    window.AppStore.update(c => {
      if (!Array.isArray(c.drugs)) return;
      const d = c.drugs[origIdx];
      if (d) {
        d.addictionLog = (d.addictionLog || 0) + 1;
        d.active = false;
      }
    });
  }
  function renderPanel(state, sheet) {
    const drugs = (state.drugs || [])
      .map((d, idx) => ({ d, idx }))
      .filter(({ d }) => d && (d.active || (d.addictionLog && d.addictionLog > 0)));
    if (!drugs.length) return "";
    const esc = window.escHtml || (s => String(s ?? ""));

    return `
      <section class="md-card p-5 space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onclick="SR5ChemTracker.togglePanel()" class="flex items-center gap-2.5 text-left bg-transparent border-0 cursor-pointer py-0.5 px-0 text-inherit min-w-0">
            <span class="md-icon-btn w-6 h-6 mono text-xs font-bold shrink-0">${isExpanded ? "v" : ">"}</span>
            <div class="min-w-0">
              <span class="md-overline block leading-tight">Chem &amp; Addiction Tracker</span>
              <div class="text-sm font-bold leading-snug">Active Drugs, Crash &amp; Addiction Logs</div>
            </div>
          </button>
        </div>
        ${isExpanded ? `
          <div class="md-card-inner p-3.5 space-y-2 text-xs mono">
            ${drugs.map(({ d, idx }) => `
              <div class="md-card-high p-2.5 rounded-xl flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div class="font-bold text-sm" style="color: var(--md-primary);">${esc(d.name)}</div>
                  <div class="md-body-sm mt-0.5">Status: ${d.active ? 'ACTIVE' : 'CRASH / LOGGED'} | Addiction Tests: <b style="color: var(--md-error);">${d.addictionLog || 0}</b></div>
                </div>
                ${d.active ? `<button type="button" onclick="SR5ChemTracker.logAddiction(${idx})" class="md-btn-error py-1.5 px-3 text-xs shrink-0">Trigger Crash</button>` : ''}
              </div>
            `).join("")}
          </div>
        ` : ""}
      </section>
    `;
  }
  return { renderPanel, togglePanel, logAddiction };
})();
