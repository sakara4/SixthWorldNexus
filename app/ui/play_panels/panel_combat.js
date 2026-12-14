window.SR5PlayPanels = window.SR5PlayPanels || {};
(function(P) {
  let isEquippedSectionExpanded = true;
  let combatSubTab = "arsenal"; // arsenal | tactics

  function renderFiringButtons(w, idx) {
    const modeStr = String(w.mode || "SA").toUpperCase();
    const btns = [`<button onclick="SR5AdaptivePlaySheet.spendAmmo(${idx}, 1)" data-tip="Single Shot / Semi-Auto (Simple Action): 1 round, 0 target defense modifier." class="md-btn-outlined py-1 px-2.5 mono">-1</button>`];
    if (modeStr.includes("SA")) {
      btns.push(`<button onclick="SR5AdaptivePlaySheet.spendAmmo(${idx}, 3)" data-tip="Semi-Auto Burst (Complex Action): 3 rounds, -2 to target's Defense test." class="md-btn-outlined py-1 px-2.5 mono">-3 SB</button>`);
    }
    if (modeStr.includes("BF")) {
      btns.push(`<button onclick="SR5AdaptivePlaySheet.spendAmmo(${idx}, 3)" data-tip="Burst Fire (Simple Action): 3 rounds, -2 to target's Defense test." class="md-btn-outlined py-1 px-2.5 mono">-3 BF</button>`);
      btns.push(`<button onclick="SR5AdaptivePlaySheet.spendAmmo(${idx}, 6)" data-tip="Long Burst (Complex Action): 6 rounds, -5 to target's Defense test." class="md-btn-outlined py-1 px-2.5 mono">-6 BF</button>`);
    }
    if (modeStr.includes("FA")) {
      btns.push(`<button onclick="SR5AdaptivePlaySheet.spendAmmo(${idx}, 6)" data-tip="Full Auto Simple (Simple Action): 6 rounds, -5 to target's Defense test." class="md-btn-outlined py-1 px-2.5 mono">-6 FA</button>`);
      btns.push(`<button onclick="SR5AdaptivePlaySheet.spendAmmo(${idx}, 10)" data-tip="Full Auto Complex (Complex Action): 10 rounds, -9 to target's Defense test." class="md-btn-outlined py-1 px-2.5 mono">-10 FA</button>`);
    }
    btns.push(`<button onclick="SR5AdaptivePlaySheet.reloadAmmo(${idx})" data-tip="Reload weapon magazine back to full capacity." class="md-btn-tonal py-1 px-3">Reload</button>`);
    return btns.join("");
  }

  P.toggleEquippedSection = function() {
    isEquippedSectionExpanded = !isEquippedSectionExpanded;
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  };

  P.modDefended = function(delta) {
    window.AppStore?.update(c => {
      c.combatTactical = c.combatTactical || {};
      c.combatTactical.attacksDefended = delta <= -99 ? 0 : Math.max(0, Number(c.combatTactical.attacksDefended || 0) + Number(delta || 0));
    });
  };
  P.toggleCombatFlag = function(key) {
    window.AppStore?.update(c => {
      c.combatTactical = c.combatTactical || {};
      c.combatTactical[key] = !c.combatTactical[key];
    });
  };
  P.setCombatField = function(key, val) {
    window.AppStore?.update(c => {
      c.combatTactical = c.combatTactical || {};
      c.combatTactical[key] = key === "pitacBonus" ? Math.max(0, Math.min(3, parseInt(val, 10) || 0)) : String(val || "");
    });
  };
  P.endCombatReset = function() {
    window.AppStore?.update(c => {
      c.combatTactical = { ...(c.combatTactical || {}), progressiveRecoil: 0, attacksDefended: 0, surprised: false, blindFire: false };
      c.edgeBlitzActive = false;
    });
    if (window.SR5InterruptEconomy?.resetInit) window.SR5InterruptEconomy.resetInit();
    window.SR5Toast?.info("End of Combat: Cumulative Defense, Recoil, Surprise & Initiative reset.");
  };

  P.setCombatSubTab = function(tab) {
    combatSubTab = tab === "tactics" ? "tactics" : "arsenal";
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  };

  function renderCombatDashboard(state, sheet) {
    const d = sheet.derived;
    const ammoTypes = Object.keys(window.SR5EquipmentMechanics.AMMO_MODIFIERS);
    const hasMartialArts = Array.isArray(state.martialArts) && state.martialArts.length > 0;
    const hasDrugs = Array.isArray(state.drugs) && state.drugs.length > 0;
    const bio = d.biomonitor || {};
    const hasBioImplants = Boolean(bio.hasAny);
    const vitalAlert = Boolean(bio.hasBiomonitor && (state.toxinAlert || (Number(state.damage?.physical || 0) >= Number(d.monitors?.maxPhysical || 10)) || (Number(state.damage?.stun || 0) >= Number(d.monitors?.maxStun || 10))));

    return `
      <section class="md-card p-5 space-y-4">
        <div class="space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span class="md-overline">Weapons &amp; Arsenal</span>
              <h3 class="md-title">Weapons &amp; Defense Pools</h3>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              <button type="button" onclick="SR5PlayPanels.setCombatSubTab('arsenal')" data-tip="Initiative tracker, equipped weapons, ammo, recoil, drugs &amp; martial arts." class="md-chip ${combatSubTab === "arsenal" ? "selected" : ""}">
                ${combatSubTab === "arsenal" ? "<span>&#10003;</span>" : ""}<span>Arsenal</span>
              </button>
              <button type="button" onclick="SR5PlayPanels.setCombatSubTab('tactics')" data-tip="Cover defense bonuses, Suppressive Fire, Knockdown &amp; combat implant status." class="md-chip ${combatSubTab === "tactics" ? "selected" : ""}">
                ${combatSubTab === "tactics" ? "<span>&#10003;</span>" : ""}<span>${hasBioImplants ? "Tactics &amp; Vitals" : "Cover &amp; Tactics"}</span>
                ${vitalAlert ? '<span class="md-badge-error px-1.5 py-0 text-[10px] font-bold mono">!</span>' : (bio.painEditorActive ? '<span class="md-badge-tertiary px-1.5 py-0 text-[10px] font-bold mono">PE</span>' : '')}
              </button>
            </div>
          </div>

          <div class="grid grid-cols-3 gap-2 text-center mono">
            <div tabindex="0" class="md-card-inner p-2.5" data-tip="Defense Test: REA (${sheet.attrs.REA.total}) + INT (${sheet.attrs.INT.total}) + modifiers (Wound ${d.woundPenalty}, Enc ${d.armor.encumbrancePenalty}).">
              <div class="md-overline">Dodge</div>
              <div class="text-base font-bold mt-0.5" style="color: var(--md-primary);">${d.defensePool}d6</div>
            </div>
            <div tabindex="0" class="md-card-inner p-2.5" data-tip="Full Defense (-10 Init Interrupt): Adds WIL (${sheet.attrs.WIL.total}) to Defense tests until end of Combat Turn.">
              <div class="md-overline">Full Def</div>
              <div class="text-base font-bold mt-0.5" style="color: var(--md-secondary);">${d.fullDefensePool}d6</div>
            </div>
            <div tabindex="0" class="md-badge-error p-2.5 rounded-xl" data-tip="Damage Resistance (Soak): BOD (${sheet.attrs.BOD.total}) + Armor (${d.armor.total}) + modifiers. Subtract weapon AP from Armor before rolling.">
              <div class="text-[11px] font-semibold uppercase tracking-wider opacity-90">Soak</div>
              <div class="text-base font-bold mt-0.5">${d.soakPool}d6</div>
            </div>
          </div>
        </div>

        ${combatSubTab === "arsenal" ? `
          ${window.SR5InterruptEconomy ? window.SR5InterruptEconomy.renderDefenseInitInterruptCard(state, sheet) : ""}
          ${(() => {
            if (!window.SR5CombatMechanics) return "";
            const cm = window.SR5CombatMechanics.evaluateCombatModifiers(state, sheet);
            const vt = window.SR5CombatMechanics.evaluateVitalStatus(state, sheet);
            return `
              <div class="md-card-inner p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs mono">
                <div class="flex flex-wrap items-center gap-1.5">
                  <span tabindex="0" data-tip="Cumulative Defense Penalty (SR5 p.189): -1 die per previous attack defended against this pass." class="${cm.attacksDefended > 0 ? 'md-badge-error' : 'md-badge-secondary'} px-2 py-0.5 font-bold">Def: ${cm.effectiveDefense}d6 (${cm.cumulativeDefPenalty})</span>
                  <button type="button" onclick="SR5PlayPanels.modDefended(1)" class="md-btn-tonal py-0.5 px-2 text-[11px]" title="Record another incoming attack (-1 Defense)">+1 Atk</button>
                  <button type="button" onclick="SR5PlayPanels.modDefended(-99)" class="md-btn-outlined py-0.5 px-2 text-[11px]" title="Reset cumulative defense penalty">0</button>
                  <button type="button" onclick="SR5PlayPanels.toggleCombatFlag('surprised')" class="md-chip py-0 px-2 text-[11px] ${cm.surprised ? 'selected' : ''}" style="height:24px;" title="Surprise Test (REA+INT = ${cm.surprisePool}d6, Threshold 3). Surprised targets cannot defend on Turn 1.">
                    ${cm.surprised ? '&#9888; SURPRISED' : `Surprise ${cm.surprisePool}d6`}
                  </button>
                </div>
                <button type="button" onclick="SR5PlayPanels.endCombatReset()" class="md-btn-outlined py-0.5 px-2.5 text-[11px]" title="End of Combat: Reset cumulative defense, progressive recoil, Surprise &amp; Initiative">End Combat</button>
              </div>
              ${(vt.bleeding || vt.dead || vt.stunFull) ? `
                <div class="${vt.dead || vt.bleeding ? 'md-badge-error' : 'md-badge-tertiary'} px-3 py-1.5 text-xs mono font-semibold">
                  ${vt.dead ? 'CRITICAL: Physical Overflow exceeded. Character dying / dead.' : (vt.bleeding ? `BLEEDING OUT (Overflow ${vt.overflow}/${vt.maxOverflow}): Lose 1 Physical Overflow box every ${vt.bleedIntervalTurns} Combat Turns until stabilized.` : 'STUN FULL: Unconscious. Every 2 extra Stun boxes overflow to 1 Physical box (SR5 p. 170).')}
                </div>
              ` : ''}
            `;
          })()}

                    <div class="space-y-3">
            <div class="flex items-center justify-between gap-2 pt-1">
              <button type="button" onclick="SR5PlayPanels.toggleEquippedSection()" class="flex items-center gap-2 text-left bg-transparent border-0 cursor-pointer p-0 text-inherit">
                <span class="md-icon-btn w-6 h-6 mono text-xs font-bold shrink-0">${isEquippedSectionExpanded ? "v" : ">"}</span>
                <span class="md-overline">Equipped Weapons</span>
              </button>
              <span class="md-body-sm mono">${sheet.computedWeapons.length} Active</span>
            </div>
            ${isEquippedSectionExpanded ? `
              ${sheet.computedWeapons.map((w, idx) => {
                const isMelee = String(w.type || "").toLowerCase() === "melee" || (!w.mode && Number(w.ammoLoaded || 0) === 0 && String(w.ammoCapacity || "—") === "—");
                const catLabel = String(w.category || w.type || "Weapon");
                const safeCat = catLabel.replace(/'/g, "\\'");
                const isCardOpen = window.SR5MartialCalledShots ? window.SR5MartialCalledShots.isWeaponCardExpanded(idx) : true;
                return `
                  <div class="md-card-inner p-4 space-y-3">
                    <div class="flex items-start justify-between gap-3">
                      <div class="min-w-0">
                        <div class="text-sm font-semibold flex flex-wrap items-center gap-2">
                          <button type="button" onclick="SR5MartialCalledShots.toggleWeaponCard(${idx})" class="md-icon-btn w-6 h-6 mono text-xs font-bold shrink-0">${isCardOpen ? "v" : ">"}</button>
                          <span>${w.name}</span>
                          ${w.skillUsed ? `<span class="md-badge-secondary px-2 py-0.5 text-xs">${w.skillUsed}</span>` : ""}
                          ${catLabel.toLowerCase() !== String(w.skillUsed || "").toLowerCase() ? `<span class="md-badge-tertiary px-2 py-0.5 text-xs mono">${catLabel}</span>` : ""}
                        </div>
                        <div tabindex="0" class="text-xs mono mt-1.5" style="color: var(--md-on-surface-variant);" data-tip="DV = Base Damage Value | AP = Armor Penetration (modifies target Armor)${isMelee ? ` | Reach = Melee reach advantage` : ` | Mode = Firing modes | RC = Recoil Compensation`}">
                          DV <b style="color: var(--md-error);">${w.damage || "—"}</b> | AP <b style="color: var(--md-tertiary);">${w.ap ?? 0}</b>${isMelee ? ` | Reach <b>${w.reach ?? 0}</b>` : ` | Mode <b>${w.mode || "SA"}</b> | RC <b>${w.rc ?? 0}</b>`}
                        </div>
                      </div>
                      <div tabindex="0" class="md-badge-primary px-3.5 py-2 text-right mono shrink-0" data-tip="Attack Dice Pool (${w.skillUsed}): Roll ${w.dicePool}d6. Max kept hits capped at Accuracy Limit ${w.accuracy} unless spending Edge.">
                        <div class="text-[11px] uppercase font-semibold opacity-90">Pick Up</div>
                        <div class="text-base font-bold">${w.dicePool} DICE</div>
                        <div class="text-xs opacity-90">Limit ${w.accuracy}</div>
                      </div>
                    </div>

                    ${isCardOpen ? `
                      ${window.SR5MartialCalledShots && window.SR5MartialCalledShots.renderWeaponMartialBadge ? window.SR5MartialCalledShots.renderWeaponMartialBadge(w, state) : ""}
                      ${w.rangeDisplay ? `<div class="md-body-sm mono">${w.rangeDisplay}</div>` : ''}
                      ${(state.weapons?.[idx]?.accessories?.length > 0) ? `<div class="text-xs mono" style="color: var(--md-primary);">&rarr; ${state.weapons[idx].accessories.map(a => a.name).join(", ")}</div>` : ''}
                      ${w.underbarrel ? `
                        <div class="md-card-high px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs mono">
                          <div>
                            <div class="font-semibold">Underbarrel: ${w.underbarrel.name} <span class="md-badge-secondary px-1.5 py-0.5 text-[11px]">${w.underbarrel.skillUsed}</span></div>
                            <div class="md-body-sm">DV ${w.underbarrel.damage} | AP ${w.underbarrel.ap} | Ammo ${w.underbarrel.ammo} ${w.underbarrel.rangeDisplay ? '| ' + w.underbarrel.rangeDisplay : ''}</div>
                          </div>
                          <span class="md-badge-primary px-2.5 py-1 font-bold">${w.underbarrel.dicePool} DICE [Lim ${w.underbarrel.accuracy}]</span>
                        </div>
                      ` : ''}

                      ${!isMelee ? `
                        <div class="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t md-divider">
                          <select onchange="if (window.SR5AmmoRecoil) { SR5AmmoRecoil.bindCategoryAmmo(${idx}, '${safeCat}', this.value); } else { SR5OmniBuilder.setWeaponAmmo(${idx}, this.value); }" class="md-select py-1 text-xs">
                            ${ammoTypes.map(a => `<option value="${a}" ${w.ammoType === a ? 'selected' : ''}>${a} [${catLabel}]</option>`).join("")}
                          </select>
                          <div class="flex flex-wrap items-center gap-1.5">
                            <span class="md-body-sm mono mr-1"><b>${w.ammoLoaded ?? 0}</b>/${w.ammoCapacity ?? "—"}</span>
                            ${renderFiringButtons(w, idx)}
                          </div>
                        </div>
                        ${window.SR5AmmoRecoil ? window.SR5AmmoRecoil.renderRecoilBar(state, w.rc, w, idx) : ""}
                        ${window.SR5MartialCalledShots ? window.SR5MartialCalledShots.renderWeaponCardShotBar(w, idx, state) : ""}
                      ` : `
                        ${window.SR5MeleePositioning ? window.SR5MeleePositioning.renderMeleeCardBar(w, idx, sheet) : `<div class="pt-2 border-t md-divider"><span class="md-body-sm mono">Reach ${w.reach}</span></div>`}
                        ${window.SR5MartialCalledShots ? window.SR5MartialCalledShots.renderWeaponCardShotBar(w, idx, state) : ""}
                      `}
                    ` : ""}
                  </div>
                `;
              }).join("") || '<div class="md-body-sm">No weapons equipped.</div>'}
            ` : ''}
          </div>

          ${window.SR5EnvModifierMatrix ? `
            <details class="swn-hud-fold">
              <summary class="swn-hud-fold-sum">
                <span class="swn-fold-left"><span class="swn-fold-chevron">&gt;</span><span>Environment Modifiers</span></span>
                <span class="swn-fold-meta">Visibility / Wind / Glare</span>
              </summary>
              <div class="swn-hud-fold-body">${window.SR5EnvModifierMatrix.renderPanel(state, sheet)}</div>
            </details>
          ` : ""}

          ${hasDrugs ? `
            <details class="swn-hud-fold">
              <summary class="swn-hud-fold-sum">
                <span class="swn-fold-left"><span class="swn-fold-chevron">&gt;</span><span>Stimulants &amp; Drugs</span></span>
                <span class="swn-fold-meta">${state.drugs.filter(d => d.active).length} active / ${state.drugs.length}</span>
              </summary>
              <div class="swn-hud-fold-body flex flex-wrap gap-1.5">
                ${state.drugs.map((dr, idx) => `
                  <button onclick="SR5OmniBuilder.toggleDrugActive(${idx})" class="md-chip ${dr.active ? 'selected' : ''}">
                    ${dr.active ? '&#10003; ACTIVE: ' : ''}${escHtml(dr.name)} (x${dr.qty || 1})
                  </button>
                `).join("")}
              </div>
            </details>
          ` : ''}

          ${hasMartialArts && window.SR5MartialCalledShots ? `
            <details class="swn-hud-fold">
              <summary class="swn-hud-fold-sum">
                <span class="swn-fold-left"><span class="swn-fold-chevron">&gt;</span><span>Martial Arts &amp; Called Shots</span></span>
                <span class="swn-fold-meta">${(state.martialArts || []).length} style(s)</span>
              </summary>
              <div class="swn-hud-fold-body">${window.SR5MartialCalledShots.renderPanel(state, sheet)}</div>
            </details>
          ` : ""}
        ` : `
          <div class="space-y-3">
            ${window.SR5CoverSuppressionKnockdown ? window.SR5CoverSuppressionKnockdown.renderPanel(state, sheet) : ""}
            ${(() => {
              if (!window.SR5CombatMechanics) return "";
              const cm = window.SR5CombatMechanics.evaluateCombatModifiers(state, sheet);
              const topPool = sheet.computedWeapons?.[0]?.dicePool || 10;
              const dw = cm.dualWieldSplit(topPool);
              return `
                <div class="md-card-inner p-3.5 space-y-2.5 text-xs mono">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="md-overline">Combat Modes (Choke, Blind Fire, Dual-Wield &amp; PI-Tac)</span>
                    <button type="button" onclick="SR5PlayPanels.toggleCombatFlag('blindFire')" class="md-chip py-0 px-2.5 text-xs ${cm.blindFire ? 'selected' : ''}" style="height:26px;">
                      ${cm.blindFire ? '&#10003; Blind Fire (-6d6)' : 'Blind Fire (-6)'}
                    </button>
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <label class="block">
                      <span class="md-overline block text-[10px] mb-0.5">Shotgun Choke</span>
                      <select onchange="SR5PlayPanels.setCombatField('shotgunChoke', this.value)" class="md-select w-full py-1 text-xs">
                        ${Object.entries(window.SR5CombatMechanics.SHOTGUN_CHOKES).map(([k, v]) => `<option value="${k}" ${cm.chokeKey === k ? 'selected' : ''}>${v.label} (DV ${v.dvMod} / Def ${v.defMod})</option>`).join("")}
                      </select>
                    </label>
                    <label class="block">
                      <span class="md-overline block text-[10px] mb-0.5">Small-Unit / PI-Tac Bonus (0-3)</span>
                      <select onchange="SR5PlayPanels.setCombatField('pitacBonus', this.value)" class="md-select w-full py-1 text-xs">
                        ${[0,1,2,3].map(n => `<option value="${n}" ${cm.pitacBonus === n ? 'selected' : ''}>+${n} Tactical Bonus</option>`).join("")}
                      </select>
                    </label>
                  </div>
                  <div class="md-card-high p-2.5 rounded-xl flex flex-wrap items-center justify-between gap-2">
                    <span>Dual-Wield Split (${topPool}d6): <b>Main ${dw.mainHand}d6 / Off ${dw.offHand}d6</b> (Off-Hand ${cm.offHandPenalty})</span>
                    <span class="md-body-sm">${cm.choke.note}</span>
                  </div>
                </div>
              `;
            })()}
            ${window.SR5BiomonitorStatus ? window.SR5BiomonitorStatus.renderPanel(state, sheet) : ""}
          </div>
        `}

        ${window.SR5Calculators?.renderInlineWidget ? window.SR5Calculators.renderInlineWidget("combat_calcs", "Combat, Grenades, Barriers & Healing", ["grenade", "barrier", "healing", "hazards", "acoustic", "demo"]) : ""}
      </section>
    `;
  }

  P.renderFiringButtons = renderFiringButtons;
  P.renderCombatDashboard = renderCombatDashboard;
})(window.SR5PlayPanels);
