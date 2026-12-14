/**
 * SIXTH WORLD NEXUS UI - PHASE 2 MODULE: PAYDATA, FENCE & SCRUBBING CALCULATOR
 */
window.SR5PaydataFence = (function() {
  let isExpanded = true;
  const stateByUid = {};
  function getUid() { return String(window.AppStore?.state?.uid || "default"); }
  function ensureState() { const uid = getUid(); if (!stateByUid[uid]) stateByUid[uid] = { val: 5000, leg: "L", conn: 3, hits: 1, dr: 3, scrubHits: 0 }; return stateByUid[uid]; }
  function setField(field, val) { if (field === "leg") ensureState().leg = val; else ensureState()[field] = parseInt(val, 10) || 0; window.AppStore.update(() => {}); }
  function togglePanel() { isExpanded = !isExpanded; window.AppStore.update(() => {}); }

  function renderPanel(state, sheet) {
    const s = ensureState();
    const negSkill = sheet?.computedSkills?.find(x => x.name.toLowerCase() === "negotiation")?.dicePool || (sheet?.attrs?.CHA?.total || 1) - 1;
    const playerPool = Math.max(0, negSkill), fencePool = s.conn * 2;
    const basePct = s.leg === "F" ? 0.10 : 0.25;
    const netPct = basePct + (s.hits * 0.05);
    const finalPayout = Math.max(0, Math.floor(s.val * netPct));
    
    const hwSkill = sheet?.computedSkills?.find(x => x.name.toLowerCase() === "hardware")?.dicePool || (sheet?.attrs?.LOG?.total || 1) - 1;
    const scrubPool = Math.max(0, hwSkill), scrubThresh = s.dr * 2, remainingHits = Math.max(0, scrubThresh - s.scrubHits);

    return `
      <section class="md-card p-5 space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onclick="SR5PaydataFence.togglePanel()" class="flex items-center gap-2.5 text-left bg-transparent border-0 cursor-pointer py-0.5 px-0 text-inherit min-w-0">
            <span class="md-icon-btn w-6 h-6 mono text-xs font-bold shrink-0 self-center">${isExpanded ? "v" : ">"}</span>
            <div class="min-w-0"><span class="md-overline block leading-tight">Paydata, Fence &amp; Scrubbing</span><div class="text-sm font-bold leading-snug">Sell Stolen Gear &amp; Erase RFIDs</div></div>
          </button>
          <div class="flex flex-wrap items-center gap-1.5 mono text-xs shrink-0"><span class="md-badge-tertiary px-2.5 py-0.5 font-bold">${finalPayout.toLocaleString()}&yen; Payout</span></div>
        </div>
        ${isExpanded ? `
          <div class="md-card-inner p-3.5 space-y-3 text-xs mono">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div class="space-y-2">
                <span class="md-overline block" style="color: var(--md-tertiary);">Fencing Stolen Gear &amp; Paydata</span>
                <div class="flex flex-wrap gap-2">
                  <label class="block flex-1 min-w-[120px]"><span class="md-overline block text-[10px] mb-0.5 opacity-80">Base Value (&yen;)</span><input type="number" min="0" step="500" value="${s.val}" onchange="SR5PaydataFence.setField('val', this.value)" class="md-input w-full py-1 text-xs mono font-bold" /></label>
                  <label class="block"><span class="md-overline block text-[10px] mb-0.5 opacity-80">Legality</span><select onchange="SR5PaydataFence.setField('leg', this.value)" class="md-select w-full py-1 text-xs mono"><option value="L" ${s.leg === 'L' ? 'selected' : ''}>Legal/Restricted (25%)</option><option value="F" ${s.leg === 'F' ? 'selected' : ''}>Forbidden (10%)</option></select></label>
                </div>
                <div class="flex flex-wrap gap-2">
                  <label class="block"><span class="md-overline block text-[10px] mb-0.5 opacity-80">Fence Connection</span><input type="number" min="1" max="12" value="${s.conn}" onchange="SR5PaydataFence.setField('conn', this.value)" class="md-input w-16 py-1 text-center font-bold text-xs" /></label>
                  <label class="block"><span class="md-overline block text-[10px] mb-0.5 opacity-80">Your Net Hits</span><input type="number" min="-10" max="20" value="${s.hits}" onchange="SR5PaydataFence.setField('hits', this.value)" class="md-input w-16 py-1 text-center font-bold text-xs" /></label>
                </div>
                <div class="md-card-high p-2.5 rounded-xl space-y-1">
                  <div class="flex items-center justify-between"><span>Your Pool: <b>${playerPool}d6</b></span><span>Fence Pool: <b>${fencePool}d6</b></span></div>
                  <div class="flex items-center justify-between border-t md-divider pt-1"><span class="md-body-sm">Final Rate: <b>${Math.max(0, Math.round(netPct * 100))}%</b></span><span class="text-sm font-bold" style="color: var(--md-tertiary);">${finalPayout.toLocaleString()}&yen;</span></div>
                </div>
              </div>
              <div class="space-y-2">
                <span class="md-overline block" style="color: var(--md-primary);">RFID / Ownership Scrubbing</span>
                <div class="flex flex-wrap gap-2">
                  <label class="block flex-1"><span class="md-overline block text-[10px] mb-0.5 opacity-80">Device Rating</span><input type="number" min="1" max="12" value="${s.dr}" onchange="SR5PaydataFence.setField('dr', this.value)" class="md-input w-full py-1 text-center font-bold text-xs" /></label>
                  <label class="block flex-1"><span class="md-overline block text-[10px] mb-0.5 opacity-80">Hits Accumulated</span><input type="number" min="0" max="50" value="${s.scrubHits}" onchange="SR5PaydataFence.setField('scrubHits', this.value)" class="md-input w-full py-1 text-center font-bold text-xs" /></label>
                </div>
                <div class="md-card-high p-2.5 rounded-xl space-y-1">
                  <div class="flex items-center justify-between"><span>Pool: <b>${scrubPool}d6</b> (Hardware)</span><span>Threshold: <b>${scrubThresh}</b></span></div>
                  <div class="md-body-sm border-t md-divider pt-1">Extended Test (1 hour). Hits left: <b style="color: ${remainingHits > 0 ? 'var(--md-error)' : 'var(--md-primary)'};">${remainingHits}</b></div>
                </div>
              </div>
            </div>
          </div>
        ` : ""}
      </section>
    `;
  }
  return { renderPanel, togglePanel, setField };
})();
