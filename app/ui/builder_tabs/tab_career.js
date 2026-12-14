/**
 * SIXTH WORLD NEXUS UI - BUILDER TAB 7: CAREER MODE, REPUTATION, DOSSIER & RUN LEDGER
 * Registered on window.SR5BuilderTabs.career (loaded before ui/omni_builder_view.js).
 */
window.SR5BuilderTabs = window.SR5BuilderTabs || {};

window.SR5BuilderTabs.career = function renderCareerLedgerTab(state, sheet) {
  const esc = window.escHtml || (s => String(s ?? ""));
  const ledger = state.careerLedger || [];
  const rep = sheet.reputation || { streetCred: 0, notoriety: 0, publicAwareness: 0, totalEarnedKarma: 0, totalEarnedNuyen: 0 };
  const today = (window.SR5Calendar && typeof window.SR5Calendar.getCurrentDate === "function" ? window.SR5Calendar.getCurrentDate() : null) || "2075-03-10";

  return `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <!-- LEFT: CAREER TRANSITION, REPUTATION, BIO & ADVANCEMENT COSTS (5 COLS) -->
      <div class="lg:col-span-5 space-y-5">
        <div class="md-card p-5 space-y-4">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h3 class="md-title">${state.careerMode ? 'Career Mode' : 'Character Creation'}</h3>
            </div>
            <span class="${state.careerMode ? 'md-badge-primary' : 'md-badge-tertiary'} px-3 py-1 text-xs font-bold mono">
              ${state.careerMode ? 'LOCKED / CAREER' : 'CHARGEN'}
            </span>
          </div>

          <p class="md-body-sm">
            ${state.careerMode
              ? 'This runner is active in Career Mode. Chargen Availability caps and Betaware/Deltaware locks are lifted. Log run payouts and expenses in the Ledger to track Karma and Nuyen.'
              : 'When your character is chargen-legal, lock them into Career Mode to unlock In-Game purchasing (no Availability cap) and track session Karma, Nuyen, and Street Cred.'}
          </p>

          <div class="flex flex-wrap gap-2">
            ${!state.careerMode ? `
              <button onclick="SR5OmniBuilder.lockIntoCareerMode()" class="md-btn-filled">Lock Character &amp; Enter Career Mode</button>
              <button type="button" onclick="if(window.SR5CampaignDowntime) SR5CampaignDowntime.openModal()" class="md-btn-tonal">Downtime &amp; Extended Tests</button>
              <button type="button" onclick="if(window.SR5CampaignLedger) SR5CampaignLedger.openModal()" class="md-btn-outlined">Group Fund &amp; Ledger</button>
            ` : `
              <button onclick="SR5OmniBuilder.unlockCreateMode()" class="md-btn-outlined">Unlock / Return to Create Mode</button>
              <button onclick="AppStore.update(c => { c.autoLogCareer = !(c.autoLogCareer !== false); })" class="md-chip ${state.autoLogCareer !== false ? 'selected' : ''}" title="Automatically log Nuyen & Karma purchases in Career Ledger">
                ${state.autoLogCareer !== false ? '&#10003; Auto-Log Purchases On' : 'Auto-Log Purchases Off'}
              </button>
            `}
          </div>
        </div>

        <!-- REPUTATION TRACKER -->
        <div class="md-card p-5 space-y-4">
          <div>
            <h3 class="md-title">Reputation</h3>
          </div>
          <div class="grid grid-cols-3 gap-2.5 text-center mono">
            <div class="md-card-inner p-3 space-y-1">
              <div class="md-overline">Street Cred</div>
              <div class="text-xl font-bold" style="color: var(--md-primary);">${rep.streetCred}</div>
              <div class="flex justify-center gap-1 pt-1">
                <button onclick="SR5OmniBuilder.modReputation('bonusStreetCred', -1)" class="md-icon-btn w-6 h-6 text-xs">-</button>
                <button onclick="SR5OmniBuilder.modReputation('bonusStreetCred', 1)" class="md-icon-btn w-6 h-6 text-xs">+</button>
              </div>
            </div>
            <div class="md-card-inner p-3 space-y-1">
              <div class="md-overline">Notoriety</div>
              <div class="text-xl font-bold" style="color: var(--md-error);">${rep.notoriety}</div>
              <div class="flex justify-center gap-1 pt-1">
                <button onclick="SR5OmniBuilder.modReputation('notoriety', -1)" class="md-icon-btn w-6 h-6 text-xs">-</button>
                <button onclick="SR5OmniBuilder.modReputation('notoriety', 1)" class="md-icon-btn w-6 h-6 text-xs">+</button>
              </div>
            </div>
            <div class="md-card-inner p-3 space-y-1">
              <div class="md-overline">Pub. Aware</div>
              <div class="text-xl font-bold" style="color: var(--md-tertiary);">${rep.publicAwareness}</div>
              <div class="flex justify-center gap-1 pt-1">
                <button onclick="SR5OmniBuilder.modReputation('publicAwareness', -1)" class="md-icon-btn w-6 h-6 text-xs">-</button>
                <button onclick="SR5OmniBuilder.modReputation('publicAwareness', 1)" class="md-icon-btn w-6 h-6 text-xs">+</button>
              </div>
            </div>
          </div>
          <div class="md-body-sm mono">Auto Street Cred from Earned Career Karma: +${Math.floor((rep.totalEarnedKarma || 0) / 10)} (1 per 10 Karma)</div>
        </div>

        <!-- RUNNER DOSSIER, BIOGRAPHY & PDF EXPORT -->
        <div class="md-card p-5 space-y-3">
          <div class="flex items-center justify-between">
            <div>
              <h3 class="md-title">Biography</h3>
            </div>
            <div class="flex items-center gap-1.5">
              <button onclick="AppStore.resetSection('bio', 'Dossier & Reputation')" class="md-btn-outlined py-1 px-2.5 text-xs">Reset</button>
              <button onclick="window.print()" class="md-btn-tonal py-1 px-3">Print / Save PDF</button>
            </div>
          </div>
          <div class="swn-dossier-grid grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div class="min-w-0">
              <label class="md-overline block mb-1">Age</label>
              <input type="text" value="${esc(state.bio?.age || '')}" placeholder="26" onchange="SR5OmniBuilder.setBio('age', this.value)" class="md-input w-full min-w-0 py-1 px-2" />
            </div>
            <div class="min-w-0">
              <label class="md-overline block mb-1">Sex / Gender</label>
              <input type="text" value="${esc(state.bio?.gender || '')}" placeholder="--" onchange="SR5OmniBuilder.setBio('gender', this.value)" class="md-input w-full min-w-0 py-1 px-2" />
            </div>
            <div class="min-w-0">
              <label class="md-overline block mb-1">Height</label>
              <input type="text" value="${esc(state.bio?.height || '')}" placeholder="182 cm" onchange="SR5OmniBuilder.setBio('height', this.value)" class="md-input w-full min-w-0 py-1 px-2" />
            </div>
            <div class="min-w-0">
              <label class="md-overline block mb-1">Weight</label>
              <input type="text" value="${esc(state.bio?.weight || '')}" placeholder="84 kg" onchange="SR5OmniBuilder.setBio('weight', this.value)" class="md-input w-full min-w-0 py-1 px-2" />
            </div>
          </div>
          <div>
            <label class="md-overline block mb-1">Background, Concept &amp; Campaign Notes</label>
            <textarea rows="4" placeholder="Enter runner backstory, physical appearance, safehouses, and campaign notes..."
              onchange="SR5OmniBuilder.setBio('notes', this.value)" class="md-input w-full text-xs">${esc(state.bio?.notes || '')}</textarea>
          </div>
        </div>

        <!-- SR5 CAREER KARMA ADVANCEMENT REFERENCE -->
        <div class="md-card p-5 space-y-3">
          <span class="md-overline block">SR5 Career Advancement Costs</span>
          <div class="grid grid-cols-2 gap-2 text-xs mono">
            <div class="md-card-inner px-3 py-2 flex justify-between"><span>Attribute</span><b>New x 5 K</b></div>
            <div class="md-card-inner px-3 py-2 flex justify-between"><span>Active Skill</span><b>New x 2 K</b></div>
            <div class="md-card-inner px-3 py-2 flex justify-between"><span>Skill Group</span><b>New x 5 K</b></div>
            <div class="md-card-inner px-3 py-2 flex justify-between"><span>Knowledge</span><b>New x 1 K</b></div>
            <div class="md-card-inner px-3 py-2 flex justify-between"><span>Specialization</span><b>7 K</b></div>
            <div class="md-card-inner px-3 py-2 flex justify-between"><span>Spell / Form</span><b>5 K / 4 K</b></div>
            <div class="md-card-inner px-3 py-2 flex justify-between"><span>Initiation</span><b>10 + Gx3 K</b></div>
            <div class="md-card-inner px-3 py-2 flex justify-between"><span>Quality (Pos/BuyOff)</span><b>Base x 2 K</b></div>
          </div>
        </div>
      </div>

      <!-- RIGHT: RUN & EXPENSE LEDGER (7 COLS) -->
      <div class="lg:col-span-7 md-card p-5 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="md-title">Career Ledger</h3>
          </div>
          <div class="flex gap-2 mono text-xs">
            <span class="md-badge-secondary px-2.5 py-1 font-semibold">Total Earned: +${rep.totalEarnedKarma || 0} K</span>
            <span class="md-badge-tertiary px-2.5 py-1 font-semibold">+${(rep.totalEarnedNuyen || 0).toLocaleString()}&yen;</span>
            <button onclick="AppStore.resetSection('ledger', 'Career Ledger')" class="md-btn-outlined py-1 px-2 text-xs">Reset</button>
          </div>
        </div>

        <!-- NEW LEDGER ENTRY FORM -->
        <div class="md-card-inner p-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
          <div class="sm:col-span-3">
            <label class="md-overline block mb-1">Date</label>
            <input id="ledger-date" type="text" value="${esc(today)}" class="md-input w-full mono text-xs py-1.5" />
          </div>
          <div class="sm:col-span-4">
            <label class="md-overline block mb-1">Run / Expense Note</label>
            <input id="ledger-note" type="text" placeholder="e.g. Run Payout or Training" class="md-input w-full text-xs py-1.5" />
          </div>
          <div class="sm:col-span-2">
            <label class="md-overline block mb-1">Karma (+/-)</label>
            <input id="ledger-karma" type="number" value="6" class="md-input w-full mono text-xs py-1.5 text-center font-bold" />
          </div>
          <div class="sm:col-span-3">
            <label class="md-overline block mb-1">Nuyen (+/-)</label>
            <div class="flex gap-1.5">
              <input id="ledger-nuyen" type="number" value="10000" step="500" class="md-input w-full mono text-xs py-1.5 text-center font-bold" />
              <button onclick="SR5OmniBuilder.addLedgerEntry()" class="md-btn-filled py-1.5 px-3 shrink-0">+ Log</button>
            </div>
          </div>
        </div>

        <!-- LEDGER HISTORY -->
        <div class="space-y-2 max-h-[460px] overflow-y-auto pr-1">
          ${ledger.map((entry, idx) => {
            const dK = entry.autoLogged ? (entry.displayKarma || 0) : (entry.karma || 0);
            const dN = entry.autoLogged ? (entry.displayNuyen || 0) : (entry.nuyen || 0);
            return `
              <div class="md-card-inner px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                <div class="min-w-0">
                  <div class="text-sm font-semibold flex items-center gap-1.5">
                    ${entry.autoLogged ? `<span class="md-badge-secondary px-1.5 py-0.5 text-[10px] font-bold mono">AUTO</span>` : ''}
                    <span>${esc(entry.note || 'Session Entry')}</span>
                  </div>
                  <div class="md-body-sm mono">${esc(entry.date || '--')}</div>
                </div>
                <div class="flex items-center gap-2 mono text-xs shrink-0">
                  ${dK ? `<span class="${dK > 0 ? 'md-badge-primary' : 'md-badge-error'} px-2.5 py-1 font-bold">${dK > 0 ? '+' : ''}${dK} K</span>` : ''}
                  ${dN ? `<span class="${dN > 0 ? 'md-badge-tertiary' : 'md-badge-error'} px-2.5 py-1 font-bold">${dN > 0 ? '+' : ''}${Number(dN).toLocaleString()}&yen;</span>` : ''}
                  <button onclick="SR5OmniBuilder.removeListIndex('careerLedger', ${idx})" class="md-icon-btn w-7 h-7 text-xs">X</button>
                </div>
              </div>
            `;
          }).join("") || '<div class="md-body-sm p-2">No runs or expenses logged yet. Add a session reward or expense above!</div>'}
        </div>
      </div>
    </div>
  `;
};
