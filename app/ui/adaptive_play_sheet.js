/**
 * SIXTH WORLD NEXUS UI - MODULE 4: M3 ADAPTIVE TABLETOP PLAY SHEETS (v4)
 * Strictly follows M3_DESIGN_SPEC.md: 3-Column Desktop Cockpit, Tonal Surfaces,
 * WCAG AAA Color Roles, Filter Chips, tabular-nums, zero digital dice roller.
 */
window.SR5AdaptivePlaySheet = (function() {
  let swapSlot = null;

  function render(state, sheet) {
    const d = sheet.derived;
    const mods = { combat: true, matrix: false, magic: false, rigger: false, social: true, gear: false, ...(state.activeModules || {}) };

    return `
      <div class="space-y-3">
        <!-- MOBILE-ONLY STICKY CONDITION MONITOR, EDGE & SECTION JUMP BAR (<= 768px) -->
        <div class="md:hidden sticky top-0 z-30 md-card p-2.5 space-y-2 shadow-lg" style="background-color: var(--md-surface-container-high); border-bottom: 1px solid var(--md-primary);">
          <div class="flex items-center justify-between gap-1.5 text-xs mono">
            <div class="flex items-center gap-1">
              <span style="color: var(--md-error); font-weight: 700;">P:${state.damage?.physical || 0}/${d.monitors.maxPhysical}</span>
              <button onclick="SR5AdaptivePlaySheet.setDmg('physical', ${(state.damage?.physical || 0) - 1})" class="md-btn-outlined px-2 py-1 text-xs">-1</button>
              <button onclick="SR5AdaptivePlaySheet.setDmg('physical', ${(state.damage?.physical || 0) + 1})" class="md-btn-tonal px-2 py-1 text-xs">+1</button>
            </div>
            <div class="flex items-center gap-1">
              <span style="color: var(--md-tertiary); font-weight: 700;">S:${state.damage?.stun || 0}/${d.monitors.maxStun}</span>
              <button onclick="SR5AdaptivePlaySheet.setDmg('stun', ${(state.damage?.stun || 0) - 1})" class="md-btn-outlined px-2 py-1 text-xs">-1</button>
              <button onclick="SR5AdaptivePlaySheet.setDmg('stun', ${(state.damage?.stun || 0) + 1})" class="md-btn-tonal px-2 py-1 text-xs">+1</button>
            </div>
            <div class="flex items-center gap-1">
              <span style="color: var(--md-primary); font-weight: 700;">EDG:${d.edge?.current ?? sheet.attrs.EDG.total}</span>
              <button onclick="SR5AdaptivePlaySheet.modEdge(-1)" class="md-btn-outlined px-2 py-1 text-xs">-1</button>
              <button onclick="SR5AdaptivePlaySheet.modEdge(1)" class="md-btn-tonal px-2 py-1 text-xs">+1</button>
            </div>
            <span class="${d.woundPenalty < 0 ? 'md-badge-error' : 'md-badge-secondary'} px-2 py-1 font-bold">W:${d.woundPenalty}</span>
            <button type="button" data-tip-inspect-btn="1" onclick="SR5Tooltip.toggleInspectMode()" class="md-btn-outlined px-2 py-1 text-xs font-bold shrink-0" aria-pressed="${window.SR5Tooltip?.isInspectMode?.() ? 'true' : 'false'}">?</button>
          </div>
          <div class="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-xs">
            ${[
              { id: "all", label: "All" },
              { id: "combat", label: "Combat" },
              { id: "skills", label: "Skills" },
              { id: "magic", label: "Magic" },
              { id: "matrix", label: "Matrix" },
              { id: "rigger", label: "Rigger" },
              { id: "social", label: "Social" },
              { id: "gear", label: "Gear" }
            ].map(tab => {
              const curTab = state.mobilePlayTab || "all";
              return `<button onclick="SR5AdaptivePlaySheet.setMobileTab('${tab.id}')" class="md-chip shrink-0 ${curTab === tab.id ? 'selected' : ''}" style="min-height: 32px;">${tab.label}</button>`;
            }).join("")}
          </div>
        </div>
        <!-- TOP BIOMETRICS, CONDITION MONITORS & M3 FILTER CHIPS -->
        <div class="md-card p-3.5 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b md-divider" data-tip="Combat status, Edge, active kit &amp; visible Play Sheet panels">
            <!-- NIVA2A_PLAY_TOP_BAR -->
            <div class="flex flex-wrap items-center gap-2 mono text-xs">
              <span tabindex="0" class="md-badge-primary px-3 py-1.5 font-semibold" data-tip="Initiative: ${d.initiative.display} (REA + INT + augmentations)" title="Initiative: ${d.initiative.display} (REA + INT + augmentations)">INIT ${d.initiative.display}</span>
              <span tabindex="0" class="md-badge-tertiary px-3 py-1.5 font-semibold" data-tip="Armor Rating: ${d.armor.total} (Soak pool = BOD ${sheet.attrs.BOD.total} + Armor ${d.armor.total} = ${d.soakPool}d6)" title="Armor Rating: ${d.armor.total} (Soak pool = BOD + Armor)">ARMOR ${d.armor.total}</span>
              <span tabindex="0" class="md-badge-secondary px-3 py-1.5 font-semibold" data-tip="Movement per Combat Turn (Walk AGI x2 / Run AGI x4 / Sprint)" title="Movement per Combat Turn (Walk / Run / Sprint)">MOVE ${d.movement?.display || '--'}</span>
              <span tabindex="0" class="md-badge-secondary px-3 py-1.5 font-semibold" data-tip="Inherent Limits (max kept hits unless spending Edge): Physical ${d.limits.Physical}, Mental ${d.limits.Mental}, Social ${d.limits.Social}, Astral ${d.limits.Astral}" title="Inherent Limits: Physical, Mental, Social, Astral">LIMITS P:${d.limits.Physical} M:${d.limits.Mental} S:${d.limits.Social} A:${d.limits.Astral}</span>
              <span tabindex="0" class="${d.woundPenalty < 0 ? 'md-badge-error' : (d.biomonitor?.painEditorActive && d.biomonitor?.rawWoundPenalty < 0 ? 'md-badge-tertiary' : 'md-badge-secondary')} px-3 py-1.5 font-semibold" data-tip="${d.biomonitor?.painEditorActive && d.biomonitor?.rawWoundPenalty < 0 ? `Pain Editor active: suppressing ${d.biomonitor.rawWoundPenalty} wound dice` : `Wound Modifier: ${d.woundPenalty} dice (-1 per 3 boxes on Physical or Stun monitor)`}" title="${d.biomonitor?.painEditorActive && d.biomonitor?.rawWoundPenalty < 0 ? `Pain Editor active (Raw ${d.biomonitor.rawWoundPenalty}d6)` : `Wound Modifier: ${d.woundPenalty} dice`}">
                WOUND MOD: ${d.woundPenalty} DICE${d.biomonitor?.painEditorActive && d.biomonitor?.rawWoundPenalty < 0 ? ' (PE)' : ''}
              </span>
              ${window.SR5PlayLoadouts && window.SR5PlayLoadouts.renderCompactSelector ? window.SR5PlayLoadouts.renderCompactSelector(state) : ""}
              <!-- INTERACTIVE EDGE MENU (PUSH THE LIMIT + BLITZ + TRACKER) -->
              <div class="md-card-high px-3 py-1.5 rounded-2xl flex flex-wrap items-center gap-1.5">
                <span style="color: var(--md-tertiary); font-weight: 700;">EDGE ${d.edge?.current ?? sheet.attrs.EDG.total}/${d.edge?.max ?? sheet.attrs.EDG.total}</span>
                <button onclick="SR5AdaptivePlaySheet.modEdge(-1)" class="md-btn-tonal py-0.5 px-2 text-xs" title="Spend 1 Edge">-1</button>
                <button onclick="SR5AdaptivePlaySheet.modEdge(1)" class="md-icon-btn w-6 h-6 text-xs" title="Recover 1 Edge">+</button>
                <button onclick="SR5AdaptivePlaySheet.modEdge(99)" class="md-btn-outlined py-0.5 px-2 text-xs" title="Reset Edge to Max">Refresh</button>
                <button onclick="SR5AdaptivePlaySheet.toggleEdgePush()" class="md-chip ${d.edge?.pushActive ? 'selected' : ''}" style="height:26px; padding:0 9px;" title="Push the Limit (SR5 p. 56): Add +EDG to dice pools, ignore Limits, exploding 6s">
                  ${d.edge?.pushActive ? `&#10003; Push Limit (+${d.edge.pushBonus}d6, No Lim)` : `Push Limit (+${d.edge?.max ?? sheet.attrs.EDG.total}d6)`}
                </button>
                <button onclick="SR5AdaptivePlaySheet.toggleEdgeBlitz()" class="md-chip ${d.edge?.blitzActive ? 'selected' : ''}" style="height:26px; padding:0 9px;" title="Blitz (SR5 p. 56): Roll 5d6 for Physical Initiative this turn">
                  ${d.edge?.blitzActive ? '&#10003; Blitz (5d6 Init)' : 'Blitz (5d6)'}
                </button>
                <button onclick="SR5AdaptivePlaySheet.toggleEdgeHelp()" class="md-icon-btn w-6 h-6 text-xs" title="Show all Edge Combat Actions">?</button>
              </div>
            </div>
            <!-- BLOCK3D_EDGE_HELP_PANEL -->
            ${d.edge?.pushActive ? `<div class="w-full md-badge-primary px-3 py-1 text-xs mono font-bold">PUSH THE LIMIT ACTIVE: +${d.edge.pushBonus} DICE ADDED TO POOLS | LIMITS IGNORED | RULE OF 6 (EXPLODING 6s)</div>` : ''}
            ${state.showEdgeHelp ? `
              <div class="w-full md-card-inner p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
                <div><b style="color: var(--md-primary);">Push the Limit (Before/After):</b> Add +EDG dice, ignore Limit, 6s explode.</div>
                <div><b style="color: var(--md-primary);">Second Chance (After):</b> Reroll all dice that did not score a hit once.</div>
                <div><b style="color: var(--md-primary);">Seize the Initiative:</b> Act first in the current Combat Turn regardless of score.</div>
                <div><b style="color: var(--md-primary);">Blitz / Dead Man's Trigger:</b> Roll 5d6 Init (Blitz), or take one final action before falling.</div>
              </div>
            ` : ''}
            ${(d.lightTouch?.level > 0 || d.giftedHealer?.bonus > 0 || d.calledShotBasePenalty === -2) ? `
              <div class="w-full flex flex-wrap items-center gap-1.5 pt-1 text-xs mono">
                <span class="md-overline">Active Rule Traits:</span>
                ${d.calledShotBasePenalty === -2 ? `<span tabindex="0" data-tip="Strive For Perfection (Assassin's Primer): Halves Called Shot penalties (-4 -> -2)." class="md-badge-tertiary px-2 py-0.5">Strive For Perfection (&frac12; CS)</span>` : ''}
                ${d.lightTouch?.level > 0 ? `<span tabindex="0" data-tip="Light Touch R${d.lightTouch.level} (Stolen Souls): Imposes ${d.lightTouch.observerPerceptionPenalty} Perception to observers/targets." class="md-badge-secondary px-2 py-0.5">Light Touch R${d.lightTouch.level} (${d.lightTouch.observerPerceptionPenalty} Perc)</span>` : ''}
                ${d.giftedHealer?.bonus > 0 ? `<span tabindex="0" data-tip="Gifted Healer (Bullets &amp; Bandages): +${d.giftedHealer.bonus} dice on ${escHtml(d.giftedHealer.selectedTest || 'Stabilization')} tests." class="md-badge-primary px-2 py-0.5">Gifted Healer: +${d.giftedHealer.bonus} ${escHtml(d.giftedHealer.selectedTest || 'Stabilization')}</span>` : ''}
              </div>
            ` : ''}
            ${(d.conditionalLimits && d.conditionalLimits.length > 0) ? `
              <div class="w-full flex flex-wrap items-center gap-1.5 pt-1 text-xs mono">
                <span class="md-overline">Limit Bonuses:</span>
                ${d.conditionalLimits.map(cl => `<span class="md-badge-primary px-2 py-0.5">+${cl.value} ${escHtml(cl.limit)} (${escHtml((window.fmtXmlText || (s=>s))(cl.source))})</span>`).join("")}
              </div>
            ` : ''}

            <!-- M3 FILTER CHIPS FOR ADAPTIVE ROLE VIEWS -->
            <div class="flex flex-wrap items-center gap-2">
              <!-- NIVA3_GAP_SHIFTER_TOGGLE -->
              ${sheet.shapeshifterInfo?.isShapeshifter ? `
                <div class="flex items-center gap-1 mr-3">
                  <span class="md-overline mr-1">Form:</span>
                  <button onclick="SR5AdaptivePlaySheet.setShifterForm('metahuman')" class="md-chip ${sheet.shapeshifterInfo.activeForm === 'metahuman' ? 'selected' : ''}">
                    ${sheet.shapeshifterInfo.activeForm === 'metahuman' ? '&#10003; ' : ''}${sheet.shapeshifterInfo.metahumanName}
                  </button>
                  <button onclick="SR5AdaptivePlaySheet.setShifterForm('animal')" class="md-chip ${sheet.shapeshifterInfo.activeForm === 'animal' ? 'selected' : ''}">
                    ${sheet.shapeshifterInfo.activeForm === 'animal' ? '&#10003; ' : ''}${sheet.shapeshifterInfo.animalName}
                  </button>
                </div>
              ` : ''}
              <span class="md-overline mr-1">Views:</span>
              ${[
                { id: "combat", label: "Combat" },
                { id: "matrix", label: "Matrix" },
                { id: "magic",  label: "Magic" },
                { id: "rigger", label: "Rigger" },
                { id: "social", label: "Social" },
              { id: "gear", label: "Gear" }
              ].map(chip => `
                <button onclick="SR5AdaptivePlaySheet.toggleMod('${chip.id}')" class="md-chip ${mods[chip.id] ? 'selected' : ''}">
                  ${mods[chip.id] ? '<span>&#10003;</span>' : ''}<span>${chip.label}</span>
                </button>
              `).join("")}
            </div>
          </div>

          <!-- ATTRIBUTES ROW + PHYSICAL & STUN MONITORS -->
          <div class="ps-bio-grid">
            <div class="ps-attr-grid">
              ${["BOD", "AGI", "REA", "STR", "WIL", "LOG", "INT", "CHA", "EDG", ...(sheet.isAI || (sheet.attrs.DEP?.total || 0) > 0 ? ["DEP"] : ["MAG", "RES"])].map(k => {
                const a = sheet.attrs[k] || { nat: 0, aug: 0, total: 0 };
                const names = { BOD: "Body", AGI: "Agility", REA: "Reaction", STR: "Strength", WIL: "Willpower", LOG: "Logic", INT: "Intuition", CHA: "Charisma", EDG: "Edge", MAG: "Magic", RES: "Resonance", DEP: "Depth (AI)" };
                const tip = `${names[k] || k}: Total ${a.total} (Natural ${a.nat}${a.aug > 0 ? ` + Aug ${a.aug}` : ""})`;
                return `
                  <div tabindex="0" class="md-card-inner py-1.5 px-1" data-tip="${tip}">
                    <div class="md-overline">${k}</div>
                    <div class="mono text-base font-bold mt-0.5" style="color: ${a.aug > 0 ? 'var(--md-primary)' : 'var(--md-on-surface)'};">${a.total}</div>
                    <div class="mono text-xs" style="color: var(--md-on-surface-variant);">${a.aug > 0 ? `${a.nat}+${a.aug}` : `Nat`}</div>
                  </div>
                `;
              }).join("")}
            </div>

            <div class="ps-monitors-grid">
              <!-- PHYSICAL MONITOR -->
              <div class="md-card-inner p-2.5 space-y-1.5">
                <div class="flex justify-between items-center text-xs">
                  <span class="font-semibold" style="color: var(--md-error);">Physical Damage <span class="mono">(${state.damage?.physical || 0}/${d.monitors.maxPhysical === null ? '?' : d.monitors.maxPhysical})</span></span>
                  <span class="md-body-sm mono">Overflow ${d.monitors.overflow === null ? '?' : d.monitors.overflow}</span>
                </div>
                <div class="flex flex-wrap gap-1">
                  ${d.monitors.maxPhysical === null
                    ? '<span class="md-badge-error px-2 py-0.5 text-xs mono">Monitor unresolved (fail-closed)</span>'
                    : (d.monitors.maxPhysical === 0
                      ? '<span class="md-body-sm mono">0/0 (No Physical monitor)</span>'
                      : Array.from({ length: d.monitors.maxPhysical }, (_, i) => {
                          const box = i + 1, filled = box <= (state.damage?.physical || 0);
                          return `<button onclick="SR5AdaptivePlaySheet.setDmg('physical', ${filled && box === state.damage?.physical ? box - 1 : box})"
                            class="ps-dmg-box mono"
                            style="${filled ? 'background-color: var(--md-error-container); color: var(--md-on-error-container);' : 'background-color: var(--md-surface-container-high); color: var(--md-on-surface-variant);'}">${box % 3 === 0 ? '-' + (box / 3) : box}</button>`;
                        }).join("")
                      + (Number(d.monitors.overflow || 0) > 0
                        ? `<span class="mono text-[10px] font-bold self-center px-1" style="color: var(--md-error);">OV</span>`
                          + Array.from({ length: Number(d.monitors.overflow) }, (_, j) => {
                              const ovTotal = d.monitors.maxPhysical + j + 1;
                              const isLast = j === Number(d.monitors.overflow) - 1;
                              const filled = ovTotal <= (state.damage?.physical || 0);
                              return `<button onclick="SR5AdaptivePlaySheet.setDmg('physical', ${filled && ovTotal === state.damage?.physical ? ovTotal - 1 : ovTotal})"
                                title="Physical Overflow ${j + 1}/${d.monitors.overflow}${isLast ? ' (Dead if filled)' : ''}"
                                class="ps-dmg-box mono"
                                style="border-color: var(--md-error); ${filled ? 'background-color: #b71c1c; color: #ffffff;' : 'background-color: rgba(183, 28, 28, 0.14); color: var(--md-error);'}">${isLast ? 'X' : 'O' + (j + 1)}</button>`;
                            }).join("")
                        : ""))}
                </div>
              </div>

              <!-- STUN MONITOR -->
              <div class="md-card-inner p-2.5 space-y-1.5">
                <div class="flex justify-between items-center text-xs">
                  <span class="font-semibold" style="color: var(--md-tertiary);">Stun Damage <span class="mono">(${state.damage?.stun || 0}/${d.monitors.maxStun === null ? '?' : d.monitors.maxStun})</span></span>
                  <button onclick="SR5AdaptivePlaySheet.healAll()" class="md-btn-outlined py-0.5 px-2.5 text-xs">Heal All</button>
                </div>
                <div class="flex flex-wrap gap-1">
                  ${d.monitors.maxStun === null
                    ? '<span class="md-badge-error px-2 py-0.5 text-xs mono">Monitor unresolved (fail-closed)</span>'
                    : (d.monitors.maxStun === 0
                      ? '<span class="md-body-sm mono">0/0 (No Stun monitor)</span>'
                      : Array.from({ length: d.monitors.maxStun }, (_, i) => {
                          const box = i + 1, filled = box <= (state.damage?.stun || 0);
                          return `<button onclick="SR5AdaptivePlaySheet.setDmg('stun', ${filled && box === state.damage?.stun ? box - 1 : box})"
                            class="ps-dmg-box mono"
                            style="${filled ? 'background-color: var(--md-tertiary-container); color: var(--md-on-tertiary-container);' : 'background-color: var(--md-surface-container-high); color: var(--md-on-surface-variant);'}">${box % 3 === 0 ? '-' + (box / 3) : box}</button>`;
                        }).join(""))}
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- PINNED FULL-WIDTH TRAINED SKILLS STRIP (UNDER STATS & MONITORS) -->
        ${(() => {
          const mTab = state.mobilePlayTab || "all";
          return (mTab === "all" || mTab === "skills") ? renderSkillsSummaryCard(state, sheet) : "";
        })()}

        <!-- STABLE ADAPTIVE COCKPIT COLUMNS (NO JUMPING ON EXPAND, PARENT + CHILD GROUPS LOCKED) -->
        ${(() => {
          const mTab = state.mobilePlayTab || "all";
          const show = (id, enabled) => (mTab === "all" ? enabled : mTab === id);
          const defaultOrder = ["combat", "matrix", "magic", "rigger", "social", "gear"];
          const savedOrder = Array.isArray(state.moduleOrder) ? state.moduleOrder : [];
          const orderedIds = [
            ...savedOrder.filter(id => defaultOrder.includes(id)),
            ...defaultOrder.filter(id => !savedOrder.includes(id))
          ];

          const groups = [];
          const buildGroup = (id, parts) => {
            const clean = parts.map(h => String(h || "").trim()).filter(Boolean);
            if (clean.length) {
              groups.push(`<div class="ps-domain-group" data-domain="${id}">${clean.join("")}</div>`);
            }
          };

          const foldExtra = (title, meta, html) => {
            const inner = String(html || "").trim();
            if (!inner) return "";
            return `<details class="swn-hud-fold"><summary class="swn-hud-fold-sum"><span class="swn-fold-left"><span class="swn-fold-chevron">&gt;</span><span>${title}</span></span>${meta ? `<span class="swn-fold-meta">${meta}</span>` : ""}</summary><div class="swn-hud-fold-body">${inner}</div></details>`;
          };

          for (const modId of orderedIds) {
            if (!show(modId, mods[modId])) continue;
            if (modId === "combat") {
              buildGroup("combat", [
                renderCombatDashboard(state, sheet),
                foldExtra("Chem & Addiction Tracker", "Doses / Crash", window.SR5ChemTracker ? window.SR5ChemTracker.renderPanel(state, sheet) : "")
              ]);
            } else if (modId === "matrix") {
              buildGroup("matrix", [renderMatrixDashboard(state, sheet)]);
            } else if (modId === "magic") {
              buildGroup("magic", [
                renderMagicDashboard(state, sheet),
                foldExtra("Metamagic & Pacts", "Initiation", window.SR5MetamagicLog ? window.SR5MetamagicLog.renderPanel(state, sheet) : ""),
                foldExtra("Ally Spirit & Homunculus", "Ritual", window.SR5AllyHomunculus ? window.SR5AllyHomunculus.renderPanel(state, sheet) : "")
              ]);
            } else if (modId === "rigger") {
              buildGroup("rigger", [
                renderRiggerDashboard(state, sheet),
                foldExtra("Rigger Console & Swarm", "RCC / Autosofts", window.SR5RiggerConsole ? window.SR5RiggerConsole.renderPanel(state, sheet) : "")
              ]);
            } else if (modId === "social") {
              buildGroup("social", [
                renderSocialDashboard(state, sheet),
                foldExtra("Paydata & Fence Calculator", "Negotiation", window.SR5PaydataFence ? window.SR5PaydataFence.renderPanel(state, sheet) : ""),
                foldExtra("Critters & Companions", "Animal / Pet", window.SR5CritterCompanions ? window.SR5CritterCompanions.renderPanel(state, sheet) : ""),
                foldExtra("Special Forms & Infected", "SURGE / HMHVV", window.SR5SpecialForms ? window.SR5SpecialForms.renderPanel(state, sheet) : "")
              ]);
            } else if (modId === "gear") {
              buildGroup("gear", [
                renderGearDashboard(state, sheet),
                foldExtra("Lifestyle & Safehouses", "Monthly Upkeep", window.SR5LifestyleSafehouse ? window.SR5LifestyleSafehouse.renderPanel(state, sheet) : "")
              ]);
            }
          }

          if (!groups.length) {
            return mTab === "skills" ? "" : `<div class="md-card p-5 md-body-sm">No Play Sheet modules active. Toggle a view chip above (Combat, Matrix, Magic, Rigger, Social, Gear).</div>`;
          }

          const vw = window.innerWidth || 1440;
          const maxColsForViewport = vw >= 1440 ? 3 : (vw >= 1024 ? 2 : 1);
          const colCount = Math.min(maxColsForViewport, Math.max(1, groups.length));
          const columns = Array.from({ length: colCount }, () => []);
          groups.forEach((gHtml, idx) => {
            columns[idx % colCount].push(gHtml);
          });

          return `
            <div class="ps-cockpit-cols" data-cols="${colCount}">
              ${columns.map(col => `<div class="ps-cockpit-col">${col.join("")}</div>`).join("")}
            </div>
          `;
        })()}
      </div>
    `;
  }

  // 1. WEAPONS & DEFENSE
  // Delegated to ui/play_panels/*.js (window.SR5PlayPanels)
  function renderCombatDashboard(state, sheet) { return window.SR5PlayPanels.renderCombatDashboard(state, sheet); }
  function renderMatrixDashboard(state, sheet) { return window.SR5PlayPanels.renderMatrixDashboard(state, sheet, swapSlot); }
  function renderMagicDashboard(state, sheet) { return window.SR5PlayPanels.renderMagicDashboard(state, sheet); }
  function renderRiggerDashboard(state, sheet) { return window.SR5PlayPanels.renderRiggerDashboard(state, sheet); }
  function renderSocialDashboard(state, sheet) { return window.SR5PlayPanels.renderSocialDashboard(state, sheet); }
  function renderGearDashboard(state, sheet) { return window.SR5PlayPanels.renderGearDashboard ? window.SR5PlayPanels.renderGearDashboard(state, sheet) : ""; }
  function renderSkillsSummaryCard(state, sheet) { return window.SR5PlayPanels.renderSkillsSummaryCard(state, sheet); }

  function setMobileTab(tab) { AppStore.update(c => { c.mobilePlayTab = tab; }); }
  function setShifterForm(form) { AppStore.update(c => { c.shapeshifterForm = form; }); }
  function toggleMod(m) {
    AppStore.update(c => {
      const defaults = { combat: true, matrix: false, magic: false, rigger: false, social: true, gear: false };
      c.activeModules = { ...defaults, ...(c.activeModules || {}) };
      const allIds = ["combat", "matrix", "magic", "rigger", "social", "gear"];
      if (!Array.isArray(c.moduleOrder)) {
        c.moduleOrder = allIds.filter(id => c.activeModules[id]);
      }
      const nextVal = !c.activeModules[m];
      c.activeModules[m] = nextVal;
      c.moduleOrder = c.moduleOrder.filter(id => id !== m);
      if (nextVal) c.moduleOrder.push(m);
    });
  }
  function setDmg(track, val) { AppStore.update(c => { c.damage = c.damage || {}; c.damage[track] = Math.max(0, val); }); }
  function healAll() { AppStore.update(c => { c.damage = { physical: 0, stun: 0, matrix: 0 }; }); }
  function toggleEdgePush() { AppStore.update(c => { c.edgePushActive = !c.edgePushActive; }); }
  function toggleEdgeBlitz() { AppStore.update(c => { c.edgeBlitzActive = !c.edgeBlitzActive; }); }
  function toggleEdgeHelp() { AppStore.update(c => { c.showEdgeHelp = !c.showEdgeHelp; }); }
  function modEdge(delta) {
    AppStore.update(c => {
      const sheet = window.SR5Calculator.compute(c);
      const maxE = sheet.attrs.EDG?.total || 1;
      const curE = Number(c.edgeCurrent ?? maxE);
      c.edgeCurrent = delta >= 50 ? maxE : Math.max(0, Math.min(maxE, curE + delta));
    });
  }
  function spendAmmo(idx, rounds) {
    AppStore.update(c => {
      const w = c.weapons?.[idx]; if (!w) return;
      const wDef = window.SR5Registry.getByName("weapons", "weapons", w.name || w.id);
      const maxCap = parseInt(String(wDef?.ammo || 15), 10) || 15;
      w.currentAmmo = Math.max(0, (w.currentAmmo ?? maxCap) - rounds);
    });
  }
  function reloadAmmo(idx) {
    AppStore.update(c => {
      const w = c.weapons?.[idx]; if (!w) return;
      const wDef = window.SR5Registry.getByName("weapons", "weapons", w.name || w.id);
      w.currentAmmo = parseInt(String(wDef?.ammo || 15), 10) || 15;
    });
  }
    function swapASDF(slot) {
    const dkName = AppStore.state?.cyberdeck?.name || AppStore.state?.cyberdeck?.model || "";
    const dkDef = dkName ? window.SR5Registry?.getByName?.("gear", "gears", dkName) : null;
    if (window.SR5MagicMatrixMechanics?.isAsdfSwapLocked?.(dkName, dkDef)) {
      window.SR5Toast?.warn("ASDF attributes are locked on this Specialty / Fixed-Array Cyberdeck.");
      swapSlot = null;
      return;
    }
    if (!swapSlot) { swapSlot = slot; AppStore.update(() => {}); }
    else {
      const first = swapSlot; swapSlot = null;
      AppStore.update(c => {
        c.cyberdeck = c.cyberdeck || { active: true, assignment: { attack: 6, sleaze: 5, dataProc: 4, firewall: 3, deviceRating: 3 } };
        const a = c.cyberdeck.assignment, tmp = a[first]; a[first] = a[slot]; a[slot] = tmp;
      });
    }
  }
  function setVR(mode) { AppStore.update(c => { c.vrMode = mode; }); }
  function modNoise(d) { AppStore.update(c => { c.matrixNoise = Math.max(0, (c.matrixNoise || 0) + d); }); }
  function modOS(d) { AppStore.update(c => { c.cyberdeck = c.cyberdeck || { overwatchScore: 0 }; c.cyberdeck.overwatchScore = Math.max(0, (c.cyberdeck.overwatchScore || 0) + d); }); }
  function modReagents(d) { AppStore.update(c => { c.reagents = Math.max(0, Number(c.reagents || 0) + d); }); }
  function previewForce(val) {
    const f = Math.max(1, Math.min(12, parseInt(val, 10) || 6));
    const el = document.getElementById("ps-magic-force-val");
    if (el) el.textContent = String(f);
    const badge = document.getElementById("ps-magic-overcast-badge");
    const mag = badge && badge.hasAttribute("data-mag")
      ? (parseInt(badge.getAttribute("data-mag"), 10) || 0)
      : Number(window.AppStore?.sheet?.attrs?.MAG?.total || 0);
    const over = f > mag;
    if (badge) {
      badge.className = `${over ? "md-badge-error" : "md-badge-secondary"} px-2 py-0.5 font-semibold`;
      badge.textContent = over ? "OVERCAST: PHYSICAL DRAIN" : "Standard (Stun Drain)";
    }
    const previewState = { ...(window.AppStore?.state || {}), selectedForce: f };
    const previewSheet = window.SR5Calculator && typeof window.SR5Calculator.compute === "function"
      ? window.SR5Calculator.compute(previewState)
      : null;
    const previewSpells = previewSheet?.magic?.spells || [];
    document.querySelectorAll("[data-spell-dv]").forEach((dvEl, idx) => {
      const sp = previewSpells[idx];
      if (!sp || typeof sp.drainValue !== "number") {
        dvEl.className = "md-badge-error px-3 py-1 text-sm font-bold";
        dvEl.textContent = "DV ?";
        return;
      }
      const isPhys = sp.drainTrack === "P";
      dvEl.className = `${isPhys ? "md-badge-error" : "md-badge-tertiary"} px-3 py-1 text-sm font-bold`;
      dvEl.textContent = `DV ${sp.drainValue}${sp.drainTrack}`;
    });
    document.querySelectorAll("[data-spell-pool]").forEach((pEl, idx) => {
      const sp = previewSpells[idx];
      const pool = sp ? sp.dicePool : (pEl.getAttribute("data-spell-pool") || "0");
      const lim = sp ? sp.forceLimit : f;
      pEl.textContent = `${pool}d6 [L${lim}]`;
    });
  }
  function previewCFLevel(val) {
    const lv = Math.max(1, Math.min(12, parseInt(val, 10) || 6));
    const el = document.getElementById("sheet-cf-val");
    if (el) el.textContent = String(lv);
    const badge = document.getElementById("sheet-cf-badge");
    const res = Number(window.AppStore?.sheet?.attrs?.RES?.total || 0);
    if (badge) {
      const over = lv > res;
      badge.className = `${over ? "md-badge-error" : "md-badge-secondary"} px-2 py-0.5 font-semibold`;
      badge.textContent = over ? "OVERTHREAD: PHYSICAL FADING" : "Stun Fading";
    }
  }
  function previewRccNoiseSplit(val) {
    const nBadge = document.getElementById("sheet-rcc-noise-badge");
    const dr = Number(nBadge?.dataset?.rccDr || 5);
    const n = Math.max(0, Math.min(dr, parseInt(val, 10) || 0));
    if (nBadge) nBadge.textContent = `Noise Red: -${n}`;
    const sBadge = document.getElementById("sheet-rcc-share-badge");
    if (sBadge) sBadge.textContent = `Shared Autosofts: ${Math.max(0, dr - n)}`;
  }
    function setBGC(val) { AppStore.update(c => { c.backgroundCount = Math.max(-24, Math.min(24, parseInt(val, 10) || 0)); }); }
  function toggleBgcAspected() { AppStore.update(c => { c.bgCountAspected = !c.bgCountAspected; }); }
  function setForce(val) { AppStore.update(c => { c.selectedForce = parseInt(val, 10) || 6; }); }
  function modSustained(d) { AppStore.update(c => { c.sustainedSpellsCount = Math.max(0, (c.sustainedSpellsCount || 0) + d); }); }
  function setRiggerMode(m) { AppStore.update(c => { c.riggerMode = m; }); }
  function modRccDR(delta) {
    AppStore.update(c => {
      c.rccConfig = c.rccConfig || { deviceRating: 5, noiseReduction: 3 };
      c.rccConfig.deviceRating = Math.max(1, Math.min(8, Number(c.rccConfig.deviceRating || 5) + delta));
      c.rccConfig.noiseReduction = Math.min(c.rccConfig.deviceRating, Number(c.rccConfig.noiseReduction || 0));
    });
  }
  function setRccNoiseSplit(val) {
    AppStore.update(c => {
      c.rccConfig = c.rccConfig || { deviceRating: 5, noiseReduction: 3 };
      c.rccConfig.noiseReduction = Math.max(0, Math.min(c.rccConfig.deviceRating, parseInt(val, 10) || 0));
    });
  }
  function toggleDroneSwarm(idx) { AppStore.update(c => { if (c.vehicles?.[idx]) c.vehicles[idx].inSwarm = !c.vehicles[idx].inSwarm; }); }
  function modVehicleDmg(idx, d) { AppStore.update(c => { if (c.vehicles?.[idx]) c.vehicles[idx].damage = Math.max(0, (c.vehicles[idx].damage || 0) + d); }); }
  function addMatrixMark() {
    window.SR5BuilderModals.openFormModal({
      title: "Place Matrix Mark on Target",
      subtitle: "MATRIX OVERWATCH // PLACE MARK",
      fields: [
        { key: "target", label: "Target Icon / Host / Device", type: "text", value: "Patrol IC" },
        { key: "marks", label: "Marks Placed (1-3)", type: "number", min: 1, max: 3, value: 1 }
      ],
      onSubmit: (v) => {
        if (!v.target) return;
        AppStore.update(c => {
          c.matrixMarks = c.matrixMarks || [];
          c.matrixMarks.push({ target: v.target, marks: Math.min(3, Math.max(1, v.marks)) });
        });
      }
    });
  }
  function setMatrixMark(idx, marks) {
    AppStore.update(c => {
      c.matrixMarks = c.matrixMarks || [{ target: "Host / Target Icon", marks: 0 }];
      if (c.matrixMarks[idx]) c.matrixMarks[idx].marks = marks;
    });
  }

  function toggleProgram(idx) { AppStore.update(c => { if (c.programs?.[idx]) c.programs[idx].running = !c.programs[idx].running; }); }
  function setCFLevel(val) { AppStore.update(c => { c.selectedComplexFormLevel = parseInt(val, 10) || 6; }); }
  function modSustainedCF(d) { AppStore.update(c => { c.sustainedComplexFormsCount = Math.max(0, (c.sustainedComplexFormsCount || 0) + d); }); }
  function modSpriteTasks(idx, d) { AppStore.update(c => { if (c.sprites?.[idx]) c.sprites[idx].tasks = Math.max(0, (c.sprites[idx].tasks || 0) + d); }); }
  function toggleFocusActive(idx) { AppStore.update(c => { if (c.foci?.[idx]) c.foci[idx].active = !c.foci[idx].active; }); }
  function modSpiritServices(idx, d) { AppStore.update(c => { if (c.spirits?.[idx]) c.spirits[idx].services = Math.max(0, (c.spirits[idx].services || 0) + d); }); }


  if (!window.__swnPlayColsResizeBound) {
    window.__swnPlayColsResizeBound = true;
    let lastColsBucket = (window.innerWidth || 1440) >= 1440 ? 3 : ((window.innerWidth || 1440) >= 1024 ? 2 : 1);
    window.addEventListener("resize", () => {
      const vw = window.innerWidth || 1440;
      const bucket = vw >= 1440 ? 3 : (vw >= 1024 ? 2 : 1);
      if (bucket !== lastColsBucket) {
        lastColsBucket = bucket;
        if (window.AppStore && window.AppStore.view === "play") {
          window.AppStore.update(() => {});
        }
      }
    });
  }

  return { render, setMobileTab, setShifterForm, toggleMod, modEdge, toggleEdgePush, toggleEdgeBlitz, toggleEdgeHelp, toggleProgram, previewCFLevel, setCFLevel, modSustainedCF, modSpriteTasks, toggleFocusActive, modSpiritServices, setDmg, healAll, spendAmmo, reloadAmmo, swapASDF, setVR, modNoise, modOS, previewForce, setForce, setBGC, toggleBgcAspected, modReagents, modSustained, setRiggerMode, modRccDR, previewRccNoiseSplit, setRccNoiseSplit, toggleDroneSwarm, modVehicleDmg, addMatrixMark, setMatrixMark };
})();
