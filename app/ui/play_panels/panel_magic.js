/**
 * SIXTH WORLD NEXUS UI - PLAY PANEL: MAGIC, ADEPT POWERS, SPIRITS, ASTRAL & FOCI
 * 100% Offline (file:///), zero external dependencies, no dice rollers.
 */
window.SR5PlayMagicPanel = (function() {
  function escAttr(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatSpellType(t) {
    const v = String(t || "").trim().toUpperCase();
    if (v === "M") return "Mana";
    if (v === "P") return "Physical";
    return t || "Mana";
  }

  function formatSpellRange(r) {
    const v = String(r || "").trim();
    if (!v) return "Line of Sight";
    return v
      .replace(/^LOS\s*\(A\)$/i, "Line of Sight (Area)")
      .replace(/^LOS$/i, "Line of Sight")
      .replace(/^T\s*\(A\)$/i, "Touch (Area)")
      .replace(/^T$/i, "Touch")
      .replace(/^S$/i, "Self");
  }

  function formatSpellDuration(d) {
    const v = String(d || "").trim().toUpperCase();
    if (v === "I") return "Instant";
    if (v === "S") return "Sustained (-2d6)";
    if (v === "P") return "Permanent";
    return d || "Instant";
  }

  function formatSpellMeta(sp) {
    return [
      sp.category || "Spell",
      formatSpellType(sp.type),
      formatSpellRange(sp.range),
      formatSpellDuration(sp.duration)
    ].filter(Boolean).join(" • ");
  }

  function renderMagicDashboard(state, sheet) {
    const st = state || {};
    const sh = sheet || {};
    const mg = sh.magic || {};
    const magVal = Number(sh.attrs?.MAG?.total ?? 0);
    const selForce = Number(mg.selectedForce ?? st.selectedForce ?? 6);
    const isOvercast = selForce > magVal;
    const foci = mg.foci || { list: [], overAddictionRisk: false, totalBondedForce: 0, addictionThreshold: 0 };
    const adept = mg.adeptPowers || { list: [], spent: 0, available: 0 };
    const spells = Array.isArray(mg.spells) ? mg.spells : [];
    const astralInit = sh.derived?.initiatives?.astral || sh.derived?.initiative?.display || "--";

    return `
      <section class="md-card p-5 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="min-w-0">
            <span class="md-overline block truncate">${escAttr(mg.tradition || "Hermetic")} (${escAttr(mg.spiritForm || "Materialization")}) ${mg.initiateGrade ? "| Init G" + escAttr(mg.initiateGrade) : ""}</span>
            <h3 class="md-title truncate">Magic, Adept Powers &amp; Spirits</h3>
          </div>
          <div class="flex flex-wrap items-center gap-1.5 mono text-xs shrink-0">
            <span tabindex="0" data-tip="Astral Initiative when perceiving or projecting on the Astral Plane." class="md-badge-secondary px-2.5 py-1 font-semibold">ASTRAL INIT ${escAttr(astralInit)}</span>
            <span tabindex="0" data-tip="Drain Resistance dice pool (${escAttr(mg.drainFormula || "WIL + LOG")} + modifiers). Each hit reduces Drain by 1." class="md-badge-tertiary px-3 py-1 font-bold">DRAIN ${Number(mg.drainResistancePool || 0)}d6</span>
          </div>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 mono text-xs">
          <div tabindex="0" data-tip="Counterspelling / Spell Defense pool per Combat Turn." class="md-card-inner p-2 text-center">
            <div class="md-overline">Counterspell</div>
            <div class="font-bold text-sm mt-0.5" style="color: var(--md-primary);">${Number(mg.counterspellingPool || 0)}d6</div>
          </div>
          <div tabindex="0" data-tip="Astral Combat dice pool and unarmed astral damage value." class="md-card-inner p-2 text-center">
            <div class="md-overline">Astral Cbt</div>
            <div class="font-bold text-sm mt-0.5">${Number(mg.astralCombatPool || 0)}d6 (${Number(mg.astralUnarmedDV || 1)}S)</div>
          </div>
          <div tabindex="0" data-tip="Astral Defense dice pool against astral attacks." class="md-card-inner p-2 text-center">
            <div class="md-overline">Astral Def</div>
            <div class="font-bold text-sm mt-0.5">${Number(mg.astralDefensePool || 0)}d6</div>
          </div>
          <div class="md-card-inner p-2 flex flex-col items-center justify-center gap-1">
            <div class="md-overline">Reagents (Drams)</div>
            <div class="flex items-center gap-1">
              <button type="button" onclick="SR5AdaptivePlaySheet.modReagents(-1)" class="md-icon-btn w-5 h-5 text-xs">-</button>
              <span class="w-7 text-center font-bold" style="color: var(--md-tertiary);">${Number(st.reagents || 0)}</span>
              <button type="button" onclick="SR5AdaptivePlaySheet.modReagents(1)" class="md-icon-btn w-5 h-5 text-xs">+</button>
              <button type="button" onclick="SR5AdaptivePlaySheet.modReagents(10)" class="md-btn-outlined py-0 px-1 text-[10px]">+10</button>
            </div>
          </div>
        </div>

        <details class="swn-hud-fold">
          <summary class="swn-hud-fold-sum">
            <span class="swn-fold-left"><span class="swn-fold-chevron">&gt;</span><span>Background Count</span></span>
            <span class="swn-fold-meta">BG ${Number(st.backgroundCount || 0)} ${st.bgCountAspected ? '(Aspected)' : ''}</span>
          </summary>
          <div class="swn-hud-fold-body flex flex-wrap items-center justify-between gap-2 text-xs mono">
            <div class="flex items-center gap-1.5">
              <span tabindex="0" data-tip="Background Count (-24 to +24, Street Grimoire p. 30): Penalizes magic pools unless aspected to your tradition (which adds to Limit)." class="md-overline">BG Count</span>
              <button type="button" onclick="SR5AdaptivePlaySheet.setBGC(${Number(st.backgroundCount || 0) - 1})" class="md-icon-btn w-6 h-6 text-xs">-</button>
              <input type="number" min="-24" max="24" value="${Number(st.backgroundCount || 0)}" onchange="SR5AdaptivePlaySheet.setBGC(this.value)" class="md-input w-12 py-0.5 text-center font-bold text-xs" />
              <button type="button" onclick="SR5AdaptivePlaySheet.setBGC(${Number(st.backgroundCount || 0) + 1})" class="md-icon-btn w-6 h-6 text-xs">+</button>
              ${Number(st.backgroundCount || 0) !== 0 ? `<button type="button" onclick="SR5AdaptivePlaySheet.setBGC(0)" class="md-btn-outlined py-0 px-1.5 text-[10px]">0</button>` : ''}
            </div>
            <div class="flex items-center gap-1.5">
              <button type="button" onclick="SR5AdaptivePlaySheet.toggleBgcAspected()" class="md-chip py-0 px-2.5 text-[11px] ${st.bgCountAspected ? 'selected' : ''}" style="height:24px;" title="Toggle whether the ambient mana (Mana Line / Alchera / Lodge) is Aspected to your Tradition">
                ${st.bgCountAspected ? `&#10003; Aspected (+${mg.bgCountLimitBonus || 0} Lim)` : `Unaligned (${mg.bgCountModifier || 0}d6)`}
              </button>
            </div>
          </div>
        </details>
        ${mg.mentor ? `
          <div class="md-card-inner p-3 space-y-1">
            <div class="text-xs font-semibold" style="color: var(--md-primary);">Mentor Spirit: ${escAttr(mg.mentor.name)}</div>
            <div class="md-body-sm"><b>+</b> ${escAttr(mg.mentor.advantage || "--")}</div>
            <div class="md-body-sm"><b>-</b> ${escAttr(mg.mentor.disadvantage || "--")}</div>
          </div>
        ` : ""}

        ${spells.length > 0 ? `
          <div class="md-card-inner p-3.5 space-y-3">
            <div>
              <div class="flex flex-wrap justify-between items-center gap-2 text-xs mb-1.5">
                <span class="font-semibold">Selected Force: <b id="ps-magic-force-val" class="mono text-base" style="color: var(--md-primary);">${selForce}</b></span>
                <span id="ps-magic-overcast-badge" data-mag="${magVal}" tabindex="0" data-tip="Casting at Force above Magic (MAG ${magVal}) overcasts Drain to Physical damage." class="${isOvercast ? "md-badge-error" : "md-badge-secondary"} px-2 py-0.5 font-semibold">${isOvercast ? "OVERCAST: PHYSICAL DRAIN" : "Standard (Stun Drain)"}</span>
              </div>
              <input type="range" min="1" max="12" value="${selForce}" oninput="SR5AdaptivePlaySheet.previewForce(this.value)" onchange="SR5AdaptivePlaySheet.setForce(this.value)" class="w-full accent-cyan-400" />
            </div>
            <div class="flex items-center justify-between pt-2 border-t md-divider text-xs">
              <span class="md-body-sm">Sustained Spells (<b class="mono">${Number(mg.sustainPenalty || 0)}d6</b>):</span>
              <div class="flex items-center gap-1.5 mono">
                <button type="button" onclick="SR5AdaptivePlaySheet.modSustained(-1)" class="md-icon-btn w-7 h-7">-</button>
                <span class="w-6 text-center font-bold">${Number(mg.sustainedCount ?? st.sustainedSpellsCount ?? 0)}</span>
                <button type="button" onclick="SR5AdaptivePlaySheet.modSustained(1)" class="md-icon-btn w-7 h-7">+</button>
              </div>
            </div>
          </div>

          <div class="space-y-2 max-h-64 overflow-y-auto pr-1">
            ${spells.map(sp => {
              const metaLine = formatSpellMeta(sp);
              const isMana = String(sp.type || "M").trim().toUpperCase() === "M";
              const drainTip = `Drain Value ${sp.drainValue}${sp.drainTrack} (Formula: ${sp.dvFormula || "F"}). ${sp.drainTrack === "P" ? "OVERCAST: Force exceeds Magic - Drain is Physical damage!" : "Standard cast: Drain is Stun damage (becomes Physical if hits exceed MAG)."} Resist with ${Number(mg.drainResistancePool || 0)}d6.`;
              const poolTip = `Spellcasting Pool: ${sp.dicePool}d6 | Limit: Force ${sp.forceLimit}. ${isMana ? "Mana spell: affects living/astral targets (resisted with WIL or LOG)." : "Physical spell: affects physical objects & targets (Dodged or resisted with BOD)."}`;
              return `
                <div class="md-card-inner p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div class="min-w-0 flex-1 space-y-1">
                    <div class="flex flex-wrap items-center gap-1.5">
                      <span class="text-sm font-bold">${escAttr(sp.name)}</span>
                      ${(sp.castForm && sp.castForm !== "Spell") ? `<span class="md-badge-tertiary px-2 py-0.5 text-xs font-bold mono">${escAttr(sp.castForm)}</span>` : ""}
                      ${sp.fetish ? `<span class="md-badge-primary px-2 py-0.5 text-xs font-bold mono">Fetish -2 DV</span>` : ""}
                    </div>
                    <div class="text-xs font-medium" style="color: var(--md-on-surface-variant);">${escAttr(metaLine)}</div>
                  </div>
                  <div class="flex items-center gap-2 mono shrink-0">
                    <span tabindex="0" data-spell-dv="${escAttr(sp.dvFormula || "F")}" data-spell-fetish="${sp.fetish ? "1" : "0"}" data-tip="${escAttr(drainTip)}" class="${sp.drainTrack === "P" ? "md-badge-error" : "md-badge-tertiary"} px-3 py-1 text-sm font-bold">DV ${escAttr(sp.drainValue)}${escAttr(sp.drainTrack)}</span>
                    <span tabindex="0" data-spell-pool="${Number(sp.dicePool || 0)}" data-tip="${escAttr(poolTip)}" class="md-badge-primary px-3 py-1 text-sm font-bold">${Number(sp.dicePool || 0)}d6 [L${Number(sp.forceLimit || selForce)}]</span>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        ` : ""}

        ${(adept.list || []).length > 0 ? `
          <div class="pt-3 border-t md-divider space-y-2">
            <div class="flex justify-between items-center text-xs">
              <span class="md-overline">Adept Powers</span>
              <span class="md-badge-tertiary px-2 py-0.5 mono font-semibold">${adept.spent} / ${adept.available} PP</span>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              ${adept.list.map(pw => `
                <div class="md-card-inner px-3 py-2 flex items-center justify-between gap-2">
                  <div class="min-w-0">
                    <div class="text-sm font-semibold truncate">${escAttr(pw.name)} ${pw.hasLevels ? "(R" + escAttr(pw.rating) + ")" : ""}</div>
                    <div class="md-body-sm">${escAttr(pw.action || "Passive")}</div>
                  </div>
                  <span class="mono text-xs font-bold shrink-0" style="color: var(--md-tertiary);">${escAttr(pw.pointsCost)} PP</span>
                </div>
              `).join("")}
            </div>
          </div>
        ` : ""}

        ${(foci.list || []).length > 0 ? `
          <div class="pt-3 border-t md-divider space-y-2">
            <div class="flex justify-between items-center text-xs">
              <span class="md-overline">Bonded Foci</span>
              ${foci.overAddictionRisk
                ? `<span class="md-badge-error px-2 py-0.5 font-semibold">FOCUS ADDICTION RISK (${foci.totalBondedForce}/${foci.addictionThreshold})</span>`
                : `<span class="md-body-sm mono">Force ${foci.totalBondedForce}/${foci.addictionThreshold}</span>`}
            </div>
            <div class="flex flex-wrap gap-1.5">
              ${foci.list.map((f, idx) => `
                <button type="button" onclick="SR5AdaptivePlaySheet.toggleFocusActive(${idx})" class="md-chip ${f.active ? "selected" : ""}">
                  ${f.active ? "&#10003; " : ""}${escAttr(f.name)} (F${escAttr(f.force)})
                </button>
              `).join("")}
            </div>
          </div>
        ` : ""}


        ${window.SR5AstralForensics ? `
          <details class="swn-hud-fold">
            <summary class="swn-hud-fold-sum">
              <span class="swn-fold-left"><span class="swn-fold-chevron">&gt;</span><span>Astral Forensics &amp; Assensing</span></span>
              <span class="swn-fold-meta">Signatures / Wards</span>
            </summary>
            <div class="swn-hud-fold-body">${window.SR5AstralForensics.renderPanel(st, sh)}</div>
          </details>
        ` : ""}
        ${window.SR5BoundEntitiesView ? `
          <details class="swn-hud-fold">
            <summary class="swn-hud-fold-sum">
              <span class="swn-fold-left"><span class="swn-fold-chevron">&gt;</span><span>Spirits &amp; Bound Entities</span></span>
              <span class="swn-fold-meta">${(st.spirits || []).length} tracked</span>
            </summary>
            <div class="swn-hud-fold-body">${window.SR5BoundEntitiesView.renderPanel(st, sh)}</div>
          </details>
        ` : ""}
        ${window.SR5Calculators?.renderInlineWidget ? window.SR5Calculators.renderInlineWidget("magic_calcs", "Alchemy, Ritual Spellcasting & Magical Healing", ["ritual", "healing"]) : ""}
      </section>
    `;
  }

  return { renderMagicDashboard };
})();

window.SR5PlayPanels = window.SR5PlayPanels || {};
window.SR5PlayPanels.renderMagicDashboard = window.SR5PlayMagicPanel.renderMagicDashboard;
