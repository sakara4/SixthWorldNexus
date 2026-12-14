window.SR5PlayPanels = window.SR5PlayPanels || {};
(function(P) {
  function renderMatrixDashboard(state, sheet, swapSlot) {
    const mx = sheet.matrix || {};
    const asdf = mx.asdf || { attack: 6, sleaze: 5, dataProc: 4, firewall: 3 };
    const act = mx.matrixActions || {};
    const progs = mx.programs || [];
    const overSlots = (mx.runningProgramsCount || 0) > (mx.maxProgramSlots || 3);
    const osCap = Number(mx.convergenceThreshold || 40);
    const deckNr = Number(mx.deckNoiseReductionBonus || 0);
    const showTechno = mx.isTechnomancer || (mx.complexForms?.length > 0) || (mx.sprites?.length > 0);
    const resVal = sheet.attrs.RES?.total || 0;
    const isOverthread = (mx.selectedComplexFormLevel || 6) > resVal;

    return `
      <section class="md-card p-5 space-y-4">
        <div class="flex items-center justify-between gap-2">
          <div class="min-w-0">
            <span class="md-overline block truncate">${mx.isTechnomancer ? 'Living Persona' : (mx.deckModel || 'Cyberdeck HUD')}</span>
            <h3 class="md-title truncate">ASDF Array &amp; Matrix Pools</h3>
          </div>
          <div tabindex="0" data-tip="Overwatch Score (0-${osCap}): Illegal Attack/Sleaze actions build OS. At ${osCap}, GOD converges (dumpshock, physical GPS trace, reboot). Rebooting resets OS to 0." class="${mx.overwatchScore >= (osCap - 10) ? 'md-badge-error' : 'md-card-high'} px-3 py-1.5 rounded-full flex items-center gap-1.5 mono text-xs shrink-0">
            <span>OS</span>
            <span class="inline-block w-11 text-right font-bold">${mx.overwatchScore || 0}/${osCap}</span>
            <button onclick="SR5AdaptivePlaySheet.modOS(1)" class="md-icon-btn w-6 h-6 text-xs">+1</button>
            <button onclick="SR5AdaptivePlaySheet.modOS(5)" class="md-icon-btn w-6 h-6 text-xs">+5</button>
            <button onclick="SR5AdaptivePlaySheet.modOS(-999)" class="md-btn-tonal py-0.5 px-2.5 text-xs">Reboot</button>
          </div>
        </div>

        <div class="md-card-inner p-3 flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap gap-1.5">
            ${[{ id: "ar", label: "AR", tip: "Augmented Reality: Physical Initiative, no biofeedback risk." }, { id: "coldsim", label: "Cold VR", tip: "Cold-Sim VR: DP + INT + 3d6 Init; biofeedback deals Stun damage." }, { id: "hotsim", label: "Hot VR (+2d6)", tip: "Hot-Sim VR: DP + INT + 4d6 Init and +2d6 to Matrix actions; biofeedback deals Physical damage." }].map(m => `
              <button onclick="SR5AdaptivePlaySheet.setVR('${m.id}')" data-tip="${m.tip}" class="md-chip ${mx.vrMode === m.id ? 'selected' : ''}">${mx.vrMode === m.id ? '&#10003; ' : ''}${m.label}</button>
            `).join("")}
          </div>
          <!-- NIVA2A_MATRIX_INIT_DISPLAY -->
          <div tabindex="0" class="md-badge-primary px-3 py-1.5 mono text-sm font-bold shrink-0" data-tip="Matrix Initiative: AR uses Physical Init; Cold VR = DP + INT + 3d6; Hot VR = DP + INT + 4d6.">Matrix Init: ${mx.vrMode === 'hotsim' ? sheet.derived.initiatives?.matrixHot : (mx.vrMode === 'coldsim' ? sheet.derived.initiatives?.matrixCold : sheet.derived.initiatives?.matrixAR)}
          </div>
          <div class="flex items-center gap-1.5 mono text-xs">
            <span class="md-body-sm">Noise:</span>
            <button onclick="SR5AdaptivePlaySheet.modNoise(-1)" class="md-icon-btn w-7 h-7">-</button>
            <span class="w-7 text-center font-bold" style="color: var(--md-error);">-${state.matrixNoise || 0}</span>
            <button onclick="SR5AdaptivePlaySheet.modNoise(1)" class="md-icon-btn w-7 h-7">+</button>
            ${deckNr > 0 ? `<span tabindex="0" data-tip="Vectored Signal Filter (Data Trails): Grants Noise Reduction +${deckNr}." class="md-badge-secondary px-1.5 py-0.5 text-[11px] font-semibold">NR +${deckNr}</span>` : ''}
          </div>
        </div>

        <div>
          <div class="md-body-sm mb-2">Click any two Matrix Attributes to swap ratings (Free Action):</div>
          <div class="grid grid-cols-4 gap-2 text-center">
            ${[
              { key: "attack", label: "ATK", tip: "Attack: Limit for brute-force & combat Matrix actions; sets Data Spike base DV. Click two attributes to swap (Free Action)." },
              { key: "sleaze", label: "SLZ", tip: "Sleaze: Limit for stealth hacking (Hack on the Fly) & Running Silent defense. Click two attributes to swap." },
              { key: "dataProc", label: "DP", tip: "Data Processing: Limit for Matrix Perception & Edit File; adds to Matrix Initiative. Click two attributes to swap." },
              { key: "firewall", label: "FW", tip: "Firewall: Added to Matrix Defense and Matrix Damage Soak tests. Click two attributes to swap." }
            ].map(slot => `
              <button onclick="SR5AdaptivePlaySheet.swapASDF('${slot.key}')" data-tip="${slot.tip}"
                class="p-3 rounded-xl border-0 cursor-pointer transition"
                style="${swapSlot === slot.key ? 'background-color: var(--md-primary); color: var(--md-on-primary);' : 'background-color: var(--md-surface-container); color: var(--md-on-surface);'}">
                <div class="text-xs font-semibold opacity-80">${slot.label}</div>
                <div class="mono text-xl font-bold mt-0.5">${asdf[slot.key]}</div>
              </button>
            `).join("")}
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div tabindex="0" data-tip="Hack on the Fly (Sleaze): Hacking + LOG [Sleaze] vs INT + Firewall. Places a Mark quietly; failure gives target a Mark on you." class="md-card-inner p-3 flex justify-between items-center gap-2">
            <div><div class="text-sm font-semibold">Hack on the Fly</div><div class="md-body-sm">Limit: Sleaze (${act.hackOnTheFly?.limit || 0})</div></div>
            <div class="md-badge-primary px-2.5 py-1 mono text-sm font-bold shrink-0">${act.hackOnTheFly?.pool || 0}d6</div>
          </div>
          <!-- BLOCK1B_SHEET_SPIKE_AND_SOAK -->
          <div tabindex="0" data-tip="Data Spike (Attack): Cybercombat + LOG [Attack] vs INT + Firewall. Deals Attack + net hits (+2/Mark) Matrix damage." class="md-card-inner p-3 flex justify-between items-center gap-2">
            <div><div class="text-sm font-semibold">Data Spike</div><div class="md-body-sm mono">${act.dataSpike?.baseDV || 'Attack'} | Lim ${act.dataSpike?.limit || 0}</div></div>
            <div class="md-badge-primary px-2.5 py-1 mono text-sm font-bold shrink-0">${act.dataSpike?.pool || 0}d6</div>
          </div>
          <div tabindex="0" data-tip="Matrix Perception: Computer + INT [Data Processing]. Reveals icon details, silent icons, Marks and IC." class="md-card-inner p-3 flex justify-between items-center gap-2">
            <div><div class="text-sm font-semibold">Matrix Perception</div><div class="md-body-sm">Limit: DP (${act.matrixPerception?.limit || 0})</div></div>
            <div class="md-badge-secondary px-2.5 py-1 mono text-sm font-bold shrink-0">${act.matrixPerception?.pool || 0}d6</div>
          </div>
          <div tabindex="0" data-tip="Matrix Defense (INT + Firewall), Matrix Damage Soak (Device Rating + Firewall) &amp; Biofeedback Soak (WIL + Firewall)." class="md-card-inner p-3 flex justify-between items-center gap-2">
            <div><div class="text-sm font-semibold">Matrix Defense / Soak</div><div class="md-body-sm mono">Soak: <b>${act.matrixDamageSoak?.pool || 0}d6</b> | Bio: ${act.biofeedbackSoak?.pool || 0}d6</div></div>
            <div class="md-badge-tertiary px-2.5 py-1 mono text-sm font-bold shrink-0">${act.matrixDefense?.pool || 0}d6</div>
          </div>
          <div tabindex="0" data-tip="Brute Force (Attack): Cybercombat + LOG [Attack] vs WIL + Firewall. Loud Mark placement + optional damage." class="md-card-inner p-3 flex justify-between items-center gap-2">
            <div><div class="text-sm font-semibold">Brute Force</div><div class="md-body-sm">Limit: Attack (${act.bruteForce?.limit || 0})</div></div>
            <div class="md-badge-primary px-2.5 py-1 mono text-sm font-bold shrink-0">${act.bruteForce?.pool || 0}d6</div>
          </div>
          <div tabindex="0" data-tip="Spoof Command (Sleaze): Hacking + INT [Sleaze] vs Pilot + Firewall. Issue 1 fake command to a device." class="md-card-inner p-3 flex justify-between items-center gap-2">
            <div><div class="text-sm font-semibold">Spoof Command</div><div class="md-body-sm">Limit: Sleaze (${act.spoofCommand?.limit || 0})</div></div>
            <div class="md-badge-secondary px-2.5 py-1 mono text-sm font-bold shrink-0">${act.spoofCommand?.pool || 0}d6</div>
          </div>
          <div tabindex="0" data-tip="Edit File (DP): Computer + LOG [Data Processing] vs INT + Firewall. Copy, alter, protect or delete a file." class="md-card-inner p-3 flex justify-between items-center gap-2">
            <div><div class="text-sm font-semibold">Edit File</div><div class="md-body-sm">Limit: DP (${act.editFile?.limit || 0})</div></div>
            <div class="md-badge-secondary px-2.5 py-1 mono text-sm font-bold shrink-0">${act.editFile?.pool || 0}d6</div>
          </div>
          <div tabindex="0" data-tip="Hide / Snoop (Sleaze): Electronic Warfare + INT [Sleaze]. Intercept traffic or hide from an icon." class="md-card-inner p-3 flex justify-between items-center gap-2">
            <div><div class="text-sm font-semibold">Hide / Snoop</div><div class="md-body-sm">Limit: Sleaze (${act.hideOrSnoop?.limit || 0})</div></div>
            <div class="md-badge-secondary px-2.5 py-1 mono text-sm font-bold shrink-0">${act.hideOrSnoop?.pool || 0}d6</div>
          </div>
          <div tabindex="0" data-tip="Jack Out (Firewall): Hardware + WIL [Firewall] vs CHA + Attack (if link-locked). Emergency disconnect." class="sm:col-span-2 md-card-inner p-3 flex justify-between items-center gap-2">
            <div><div class="text-sm font-semibold">Jack Out</div><div class="md-body-sm">Limit: Firewall (${act.jackOut?.limit || 0})</div></div>
            <div class="md-badge-tertiary px-2.5 py-1 mono text-sm font-bold shrink-0">${act.jackOut?.pool || 0}d6</div>
          </div>
        </div>

        <!-- NIVA2D_MATRIX_CM_AND_MARKS: Clickable Matrix Condition Monitor & Active Target Marks -->
        <div class="pt-3 border-t md-divider grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="md-card-inner p-3 space-y-2">
            <div class="flex justify-between items-center text-xs">
              <span class="font-semibold" style="color: var(--md-primary);">Matrix Device Damage <span class="mono">(${state.damage?.matrix || 0}/${mx.matrixCMMax || 10})</span></span>
            </div>
            <div class="flex flex-wrap gap-1">
              ${Array.from({ length: mx.matrixCMMax || 10 }, (_, i) => {
                const box = i + 1, filled = box <= (state.damage?.matrix || 0);
                return `<button onclick="SR5AdaptivePlaySheet.setDmg('matrix', ${filled && box === state.damage?.matrix ? box - 1 : box})"
                  class="w-6 h-6 rounded text-xs mono font-bold border-0 cursor-pointer"
                  style="${filled ? 'background-color: var(--md-error-container); color: var(--md-on-error-container);' : 'background-color: var(--md-surface-container-high); color: var(--md-on-surface-variant);'}">${box}</button>`;
              }).join("")}
            </div>
          </div>

          <div class="md-card-inner p-3 space-y-2">
            <div class="flex items-center justify-between text-xs">
              <span class="md-overline">Active Matrix Marks</span>
              <button onclick="SR5AdaptivePlaySheet.addMatrixMark()" class="md-btn-tonal py-0.5 px-2 text-xs">+ Target</button>
            </div>
            <div class="space-y-1">
              ${(state.matrixMarks || [{ target: "Host / Target Icon", marks: 0 }]).map((mk, idx) => `
                <div class="flex items-center justify-between gap-1 text-xs mono">
                  <span class="truncate">${escHtml(mk.target)}</span>
                  <div class="flex items-center gap-1 shrink-0">
                    ${[0, 1, 2, 3].map(mVal => `
                      <button onclick="SR5AdaptivePlaySheet.setMatrixMark(${idx}, ${mVal})"
                        class="w-6 h-6 rounded text-xs font-bold border-0 cursor-pointer"
                        style="${mk.marks === mVal ? 'background-color: var(--md-primary); color: var(--md-on-primary);' : 'background-color: var(--md-surface-container-high); color: var(--md-on-surface-variant);'}">${mVal}M</button>
                    `).join("")}
                    <button type="button" onclick="SR5PanMatrixView.removeMarkTarget(${idx})" data-tip="Remove target from Active Matrix Marks" class="md-icon-btn w-6 h-6 text-xs ml-0.5 shrink-0">&times;</button>
                  </div>
                </div>
              `).join("")}
            </div>
          </div>
        </div>

        ${progs.length > 0 ? `
          <div class="pt-3 border-t md-divider space-y-2">
            <div class="flex items-center justify-between text-xs">
              <span class="md-overline">Running Matrix Programs</span>
              <span class="${overSlots ? 'md-badge-error' : 'md-badge-secondary'} px-2 py-0.5 mono font-semibold">
                Slots: ${mx.runningProgramsCount || 0} / ${mx.maxProgramSlots || 3}
              </span>
            </div>
            <div class="flex flex-wrap gap-1.5">
              ${progs.map((pr, idx) => `
                <button onclick="SR5AdaptivePlaySheet.toggleProgram(${idx})" class="md-chip ${pr.running ? 'selected' : ''}">
                  ${pr.running ? '&#10003; ' : ''}${pr.name}
                </button>
              `).join("")}
            </div>
          </div>
        ` : ''}

        ${showTechno ? `
          <div class="pt-3 border-t md-divider space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span class="md-overline block">Technomancer // Complex Forms &amp; Sprites</span>
                ${(mx.paragon || mx.stream) ? `<div class="text-xs mono mt-0.5" style="color: var(--md-primary);">${mx.stream ? escHtml(mx.stream.name) : ''}${mx.stream && mx.paragon ? ' | ' : ''}${mx.paragon ? 'Paragon: ' + escHtml(mx.paragon.name) : ''}</div>` : ''}
              </div>
              <span class="md-badge-tertiary px-2.5 py-1 mono text-xs font-bold">FADING RESIST: ${mx.fadingResistancePool || 0}d6</span>
            </div>
            <div class="md-card-inner p-3 space-y-1.5">
              <div class="flex justify-between items-center text-xs">
                <span class="font-semibold">Selected Level: <b id="sheet-cf-val" class="mono text-base" style="color: var(--md-primary);">${mx.selectedComplexFormLevel || 6}</b></span>
                <span id="sheet-cf-badge" class="${isOverthread ? 'md-badge-error' : 'md-badge-secondary'} px-2 py-0.5 font-semibold">${isOverthread ? 'OVERTHREAD: PHYSICAL FADING' : 'Stun Fading'}</span>
              </div>
              <input type="range" min="1" max="12" value="${mx.selectedComplexFormLevel || 6}" oninput="SR5AdaptivePlaySheet.previewCFLevel(this.value)" onchange="SR5AdaptivePlaySheet.setCFLevel(this.value)" class="w-full accent-cyan-400" />
              <!-- BLOCK1B_SHEET_SUSTAINED_CF -->
              <div class="flex items-center justify-between pt-2 border-t md-divider text-xs">
                <span class="md-body-sm">Sustained Forms (<b class="mono">${mx.cfSustainPenalty || 0}d6</b>):</span>
                <div class="flex items-center gap-1.5 mono">
                  <button onclick="SR5AdaptivePlaySheet.modSustainedCF(-1)" class="md-icon-btn w-6 h-6">-</button>
                  <span class="w-6 text-center font-bold">${mx.sustainedCFCount || 0}</span>
                  <button onclick="SR5AdaptivePlaySheet.modSustainedCF(1)" class="md-icon-btn w-6 h-6">+</button>
                </div>
              </div>
            </div>
            <div class="space-y-1.5">
              ${(mx.complexForms || []).map(cf => `
                <div class="md-card-inner px-3 py-2 flex items-center justify-between gap-2">
                  <div><div class="text-sm font-semibold">${cf.name}</div><div class="md-body-sm mono">${cf.target} | Dur ${cf.duration}</div></div>
                  <div class="flex items-center gap-1.5 mono shrink-0">
                    <span class="${cf.fadingTrack === 'P' ? 'md-badge-error' : 'md-badge-tertiary'} px-2 py-0.5 text-xs font-bold">FV ${cf.fadingDisplay}</span>
                    <span class="md-badge-primary px-2 py-0.5 text-xs font-bold">${cf.dicePool}d6 [L${cf.levelLimit}]</span>
                  </div>
                </div>
              `).join("")}
              ${(mx.sprites || []).map((sp, idx) => `
                <div class="md-card-inner px-3 py-2 flex items-center justify-between gap-2 text-xs mono">
                  <span><b>${escHtml(sp.name)}</b> (L${sp.level})</span>
                  <div class="flex items-center gap-1.5">
                    <span class="md-body-sm">Tasks:</span>
                    <button onclick="SR5AdaptivePlaySheet.modSpriteTasks(${idx}, -1)" class="md-icon-btn w-6 h-6">-</button>
                    <span class="w-5 text-center font-bold" style="color: var(--md-primary);">${sp.tasks}</span>
                    <button onclick="SR5AdaptivePlaySheet.modSpriteTasks(${idx}, 1)" class="md-icon-btn w-6 h-6">+</button>
                  </div>
                </div>
              `).join("")}
            </div>
          </div>
        ` : ''}
      
        ${window.SR5PanMatrixView ? `
          <details class="swn-hud-fold">
            <summary class="swn-hud-fold-sum">
              <span class="swn-fold-left"><span class="swn-fold-chevron">&gt;</span><span>PAN &amp; Slaved Devices</span></span>
              <span class="swn-fold-meta">Master / Slave Grid</span>
            </summary>
            <div class="swn-hud-fold-body">${window.SR5PanMatrixView.renderPanel(state, sheet)}</div>
          </details>
        ` : ""}
      </section>
    `;
  }

  P.renderMatrixDashboard = renderMatrixDashboard;
})(window.SR5PlayPanels);
