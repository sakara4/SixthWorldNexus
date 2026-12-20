/**
 * SIXTH WORLD NEXUS UI - BUILDER TAB 2: ATTRIBUTES, QUALITIES (803) & MARTIAL ARTS (53/79)
 * Registered on window.SR5BuilderTabs.attributes (loaded before ui/omni_builder_view.js).
 */
window.SR5BuilderTabs = window.SR5BuilderTabs || {};
window.SR5BuilderTabs._attrPayMode = "points";
window.SR5BuilderTabs.setAttrPayMode = function(mode) {
  window.SR5BuilderTabs._attrPayMode = mode === "karma" ? "karma" : "points";
  if (window.AppStore && typeof window.AppStore.update === "function") window.AppStore.update(() => {});
};

window.SR5BuilderTabs.attributes = function renderAttributesQualitiesTab(state, sheet) {
  const esc = window.escHtml || (s => String(s ?? ""));
  const coreKeys = ["BOD", "AGI", "REA", "STR", "WIL", "LOG", "INT", "CHA"];
  const specKeys = (sheet.attrs.DEP?.total > 0 || /a\.i\./i.test(state.selectedTalent || "") || /a\.i\./i.test(state.metatype || ""))
    ? ["EDG", "DEP"]
    : ["EDG", "MAG", "RES"];
  const useKarma = Boolean(state.careerMode) || window.SR5BuilderTabs._attrPayMode === "karma";

  return `
    <div class="space-y-5">
      <div class="md-card p-5 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="md-title">Attributes (${esc(sheet.metatypeName)})</h3>
          <div class="flex flex-wrap items-center gap-2">
            ${!state.careerMode ? `
              <div class="inline-flex items-center gap-1" role="group" aria-label="Attribute Spending Mode">
                <button type="button" onclick="SR5BuilderTabs.setAttrPayMode('points')" class="md-chip py-0 px-2.5 text-xs ${!useKarma ? 'selected' : ''}" style="height:26px;">Points</button>
                <button type="button" onclick="SR5BuilderTabs.setAttrPayMode('karma')" class="md-chip py-0 px-2.5 text-xs ${useKarma ? 'selected' : ''}" style="height:26px;">Karma</button>
              </div>
            ` : '<span class="md-badge-tertiary px-2 py-0.5 mono text-[11px] font-bold">KARMA MODE</span>'}
            <span class="md-body-sm mono hidden sm:inline">Max 1 Core at Natural Cap</span>
            <button onclick="AppStore.resetSection('attributes', 'Attributes')" class="md-btn-outlined py-0.5 px-2 text-xs">Reset</button>
          </div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          ${coreKeys.map(k => {
            const a = sheet.attrs[k], isMax = a.nat >= a.max;
            const canDec = useKarma ? (a.karmaSpentRanks || 0) > 0 : (a.spent || 0) > 0;
            const decFn = useKarma ? `SR5OmniBuilder.modAttrKarma('${k}', -1, false)` : `SR5OmniBuilder.modAttr('${k}', -1, false)`;
            const incFn = useKarma ? `SR5OmniBuilder.modAttrKarma('${k}', 1, false)` : `SR5OmniBuilder.modAttr('${k}', 1, false)`;
            return `
              <div class="md-card-inner p-3.5 flex items-center justify-between gap-2">
                <div>
                  <div class="flex items-center gap-1.5">
                    <span class="text-sm font-bold mono">${k}</span>
                    ${isMax ? '<span class="md-badge-tertiary px-1.5 py-0.5 text-[11px] font-semibold mono">MAX</span>' : ''}
                    ${(a.karmaSpentRanks || 0) > 0 ? `<span class="mono text-[10px]" style="color: var(--md-tertiary);">+${a.karmaSpentRanks}K</span>` : ''}
                  </div>
                  <div class="md-body-sm mono">Range ${a.min}-${a.max}</div>
                </div>
                <div class="flex items-center gap-1.5 mono">
                  <button onclick="${decFn}" ${!canDec ? 'disabled' : ''} class="md-icon-btn w-7 h-7 disabled:opacity-30" title="${useKarma ? 'Refund Karma rank' : 'Decrease Point'}">-</button>
                  <span class="w-14 text-center text-base font-bold">${a.nat}${a.aug > 0 ? `<span style="color: var(--md-primary);">(${a.total})</span>` : ''}</span>
                  <button onclick="${incFn}" ${isMax ? 'disabled' : ''} class="md-icon-btn w-7 h-7 disabled:opacity-30" title="${isMax ? `${k} is at natural max (${a.max})` : (useKarma ? 'Raise with Karma' : 'Increase Point')}">+</button>
                </div>
              </div>
            `;
          }).join("")}
          ${specKeys.map(k => {
            const a = sheet.attrs[k];
            const isMax = a.max <= 0 || a.total >= a.max;
            const canDec = useKarma ? (a.karmaSpentRanks || 0) > 0 : (a.spent || 0) > 0;
            const decFn = useKarma ? `SR5OmniBuilder.modAttrKarma('${k}', -1, true)` : `SR5OmniBuilder.modAttr('${k}', -1, true)`;
            const incFn = useKarma ? `SR5OmniBuilder.modAttrKarma('${k}', 1, true)` : `SR5OmniBuilder.modAttr('${k}', 1, true)`;
            return `
              <div class="md-card-high p-3.5 flex items-center justify-between gap-2">
                <div>
                  <div class="flex items-center gap-1.5">
                    <span class="text-sm font-bold mono" style="color: var(--md-tertiary);">${k}</span>
                    ${a.max > 0 && a.total >= a.max ? '<span class="md-badge-tertiary px-1.5 py-0.5 text-[11px] font-semibold mono">MAX</span>' : ''}
                    ${(a.karmaSpentRanks || 0) > 0 ? `<span class="mono text-[10px]" style="color: var(--md-tertiary);">+${a.karmaSpentRanks}K</span>` : ''}
                  </div>
                  <div class="md-body-sm mono">${a.max > 0 ? `Special (${a.min}-${a.max})` : 'Special (N/A)'}</div>
                </div>
                <div class="flex items-center gap-1.5 mono">
                  <button onclick="${decFn}" ${!canDec ? 'disabled' : ''} class="md-icon-btn w-7 h-7 disabled:opacity-30">-</button>
                  <span class="w-14 text-center text-base font-bold" style="color: var(--md-tertiary);">${a.total}</span>
                  <button onclick="${incFn}" ${isMax ? 'disabled' : ''} class="md-icon-btn w-7 h-7 disabled:opacity-30">+</button>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <!-- QUALITIES -->
        <div class="md-card p-5 space-y-4">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h3 class="md-title">Qualities</h3>
              <div class="md-body-sm mono">Pos: -${sheet.budgets.karma.posQualityKarma}/25K | Neg: +${sheet.budgets.karma.effectiveNegGrant}/25K</div>
            </div>
            <div class="flex items-center gap-1.5">
              <button onclick="AppStore.resetSection('qualities', 'Qualities')" class="md-btn-outlined py-1.5 px-2.5 text-xs">Reset</button>
              <button onclick="SR5OmniBuilder.openQualityCatalog()" class="md-btn-filled">+ Browse Qualities</button>
            </div>
          </div>
          <div class="space-y-2">
            ${(state.qualities || []).map((q, idx) => {
              const qDef = window.SR5Registry.getByName("qualities", "qualities", q.name || q.id);
              const isNeg = qDef?.category === "Negative";
              const maxR = window.SR5QualityMechanics ? window.SR5QualityMechanics.getMaxRating(qDef) : 1;
              const curR = Math.min(Math.max(1, Number(q.rating || 1)), maxR);
              const effText = window.SR5QualityMechanics ? window.SR5QualityMechanics.describeEffect(qDef, curR, q.selectedTarget) : "";
              return `
                <div class="md-card-inner px-3.5 py-2.5 flex items-start justify-between gap-2">
                  <div class="flex-1 min-w-0">
                    <div class="text-sm font-semibold">${esc(q.name)} ${q.selectedTarget ? `<span style="color: var(--md-tertiary);">[${esc(q.selectedTarget)}]</span>` : ''} ${maxR > 1 ? `<span class="md-badge-primary px-1.5 py-0.5 text-xs mono ml-1">R${curR}/${maxR}</span>` : ''}</div>
                    <div class="text-xs mono" style="color: ${isNeg ? 'var(--md-error)' : 'var(--md-tertiary)'};">${esc(qDef?.category || 'Positive')} | ${Number(qDef?.karma || 0) * curR} Karma</div>
                    <div class="text-xs mt-1" style="color: var(--md-primary);">Effect: <b>${esc(effText)}</b></div>
                    ${window.SR5OmniBuilder.renderSelectableControl('qualities', idx, q, qDef)}
                  </div>
                  <div class="flex items-center gap-1 shrink-0 mono">
                    ${maxR > 1 ? `
                      <button onclick="SR5OmniBuilder.modEntryRating('qualities', ${idx}, -1)" ${curR <= 1 ? 'disabled' : ''} class="md-icon-btn w-6 h-6 text-xs disabled:opacity-30">-</button>
                      <span class="w-8 text-center text-xs font-bold">${curR}/${maxR}</span>
                      <button onclick="SR5OmniBuilder.modEntryRating('qualities', ${idx}, 1)" ${curR >= maxR ? 'disabled' : ''} class="md-icon-btn w-6 h-6 text-xs disabled:opacity-30">+</button>
                    ` : ''}
                    <button onclick="SR5OmniBuilder.removeListIndex('qualities', ${idx})" class="md-icon-btn w-7 h-7 text-xs">X</button>
                  </div>
                </div>
              `;
            }).join("") || '<div class="md-body-sm">No qualities added.</div>'}
          </div>
          ${(Array.isArray(sheet.freeGrantedQualities) && sheet.freeGrantedQualities.length > 0) ? `
            <div class="pt-2 border-t md-divider space-y-1.5">
              <span class="md-overline block">Bundled Free Qualities (0 Karma)</span>
              <div class="flex flex-wrap gap-1.5">
                ${sheet.freeGrantedQualities.map(fq => `
                  <span class="md-badge-primary px-2.5 py-0.5 text-xs mono font-semibold">
                    ${esc(fq.name)}${fq.selectedTarget ? ` [${esc(fq.selectedTarget)}]` : ''} &middot; Free via ${esc(fq.freeFrom || 'Quality')}
                  </span>
                `).join("")}
              </div>
            </div>
          ` : ''}
        </div>

        <!-- MARTIAL ARTS -->
        <div class="md-card p-5 space-y-4">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h3 class="md-title">Martial Arts</h3>
              <div class="md-body-sm mono">7 Karma per Style (includes 1 free technique)</div>
            </div>
            <div class="flex items-center gap-1.5">
              <button onclick="AppStore.resetSection('martialArts', 'Martial Arts')" class="md-btn-outlined py-1.5 px-2.5 text-xs">Reset</button>
              <button onclick="SR5OmniBuilder.openMartialArtsCatalog()" class="md-btn-tonal">+ Browse Martial Arts</button>
            </div>
          </div>
          <div class="space-y-2">
            ${(state.martialArts || []).map((ma, idx) => {
              const maDef = window.SR5Registry.getByName("martialarts", "martialarts", ma.name || ma.id);
              const allTechs = window.SR5Registry.getCollection("martialarts", "techniques");
              const allowedTechNames = (maDef && !("alltechniques" in maDef) && maDef.techniques?.technique)
                ? window.SR5Registry.ensureArray(maDef.techniques.technique).map(t => typeof t === "object" ? t.name : t)
                : allTechs.map(t => t.name);
              const learned = ma.techniques || [];
              const kCost = 7 + Math.max(0, learned.length - 1) * 5;
              return `
                <div class="md-card-inner p-3.5 space-y-2">
                  <div class="flex items-center justify-between gap-2">
                    <div>
                      <div class="text-sm font-semibold">${esc(ma.name)}</div>
                      <div class="md-body-sm mono">${kCost} Karma (Style 7K + 1 Free Tech, Extra Techs 5K)</div>
                    </div>
                    <button onclick="SR5OmniBuilder.removeListIndex('martialArts', ${idx})" class="md-icon-btn text-xs">X</button>
                  </div>
                  <div class="flex flex-wrap gap-1.5">
                    ${learned.map((tName, tIdx) => `
                      <span class="md-badge-primary px-2.5 py-1 text-xs font-medium flex items-center gap-1.5">
                        <span>${esc(tName)} (${tIdx === 0 ? 'Free' : '5K'})</span>
                        <button onclick="SR5OmniBuilder.removeMartialTech(${idx}, ${tIdx})" class="border-0 bg-transparent cursor-pointer font-bold" style="color: inherit;">x</button>
                      </span>
                    `).join("")}
                  </div>
                  <select onchange="SR5OmniBuilder.addMartialTech(${idx}, this.value); this.value='';" class="md-select text-xs w-full py-1">
                    <option value="">+ Add Technique (${learned.length === 0 ? '1st Free!' : '5 Karma'})...</option>
                    ${allowedTechNames.filter(tn => !learned.includes(tn)).map(tn => `<option value="${esc(tn)}">${esc(tn)}</option>`).join("")}
                  </select>
                </div>
              `;
            }).join("") || '<div class="md-body-sm">No Martial Arts styles learned.</div>'}
          </div>
        </div>
      </div>
    </div>
  `;
};
