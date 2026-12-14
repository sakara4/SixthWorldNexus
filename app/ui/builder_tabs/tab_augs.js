/**
 * SIXTH WORLD NEXUS UI - BUILDER TAB 4: CYBERWARE (362), BIOWARE (213), CYBERLIMBS & ESSENCE HOLE
 * Registered on window.SR5BuilderTabs.augs (loaded before ui/omni_builder_view.js).
 */
window.SR5BuilderTabs = window.SR5BuilderTabs || {};

window.SR5BuilderTabs.augs = function renderAugmentationsTab(state, sheet) {
  const esc = window.escHtml || (s => String(s ?? ""));

  return `
    <div class="md-card p-5 space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 class="md-title">Cyberware &amp; Bioware</h3>
          <div class="md-body-sm">Supports all Augmentation Grades, Cybersuite subsystems, and [Capacity] Cyberlimb Workbench.</div>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <div class="md-card-inner px-3 py-1.5 flex items-center gap-2 text-xs mono">
            <span class="md-body-sm">Essence Hole:</span>
            <input type="number" step="0.05" min="0" max="5.9" value="${state.essenceHole || 0}"
              onchange="SR5OmniBuilder.setEssenceHole(this.value)" class="md-input w-16 py-0.5 text-center font-bold" />
          </div>
          <button onclick="SR5OmniBuilder.openAugCatalog('cyberware')" class="md-btn-filled">+ Browse Cyberware</button>
          <button onclick="SR5OmniBuilder.openAugCatalog('bioware')" class="md-btn-tonal">+ Browse Bioware</button>
          <button onclick="AppStore.resetSection('augs', 'Augmentations')" class="md-btn-outlined py-1.5 px-3 text-xs">Reset</button>
        </div>
      </div>

      ${window.SR5AugLinks ? window.SR5AugLinks.renderBuilderOverviewBar(state, sheet) : ""}

      <div class="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-3">
        ${(state.augmentations || []).map((aug, idx) => {
          const domain = aug.type === "bioware" ? "bioware" : "cyberware";
          const col = aug.type === "bioware" ? "biowares" : "cyberwares";
          const item = window.SR5Registry.getByName(domain, col, aug.name || aug.id);
          const grade = window.SR5Registry.getGrade(aug.type, aug.grade || "Standard");
          const compAug = sheet.computedAugmentations?.[idx];
          const ess = compAug ? compAug.essenceCost : 0;
          const hasInstallOrder = aug.installOrder !== undefined && aug.installOrder !== null && aug.installOrder !== "";
          const subs = item?.subsystems?.cyberware ? window.SR5Registry.ensureArray(item.subsystems.cyberware) : [];
          const isLimb = item?.category === "Cyberlimb";
          const hasCap = isLimb || (parseInt(String(item?.capacity || 0), 10) > 0 && !String(item?.capacity || "").includes("["));
          const plugins = aug.children || [];

          return `
            <div id="swn-aug-card-${idx}" class="${window.SR5AugLinks?.isHighlighted(idx) ? 'md-card-high' : 'md-card-inner'} p-4 flex flex-col justify-between gap-3" style="${window.SR5AugLinks?.isHighlighted(idx) ? 'outline: 2px solid var(--md-primary);' : ''}">
              <div>
                <div class="flex items-start justify-between gap-2">
                  <div>
                    <div class="text-sm font-semibold">${esc(aug.name)} ${aug.rating > 1 ? `(R${aug.rating})` : ''}</div>
                    <div class="md-body-sm mono">${esc(String(aug.type || 'cyberware').toUpperCase())} | ${esc(aug.grade || 'Standard')} | <span style="color: var(--md-primary);">-${ess} Ess</span></div>
                    <div class="mt-1 flex items-center gap-2 text-xs mono">
                      <label class="md-body-sm">Install Order:</label>
                      <input type="number" min="1" step="1" value="${hasInstallOrder ? esc(aug.installOrder) : ''}" placeholder="?" onchange="AppStore.update(c => { if (c.augmentations && c.augmentations[${idx}]) { const v = parseInt(this.value, 10); c.augmentations[${idx}].installOrder = Number.isFinite(v) && v >= 1 ? v : null; } })" class="md-input w-14 py-0.5 text-center text-xs" />
                      ${!hasInstallOrder ? '<span class="md-badge-error px-1.5 py-0 text-[11px]">Order missing</span>' : ''}
                    </div>
                  </div>
                  <button onclick="SR5OmniBuilder.removeListIndex('augmentations', ${idx})" class="md-icon-btn text-xs">X</button>
                </div>
                ${window.SR5OmniBuilder.renderSelectableControl('augmentations', idx, aug, item)}
                ${isLimb ? `<div class="mt-2 text-xs mono" style="color: var(--md-tertiary);">Limb: AGI ${Number(aug.customAgi||3)+Number(aug.enhancedAgi||0)} | STR ${Number(aug.customStr||3)+Number(aug.enhancedStr||0)} | Armor +${Number(aug.enhancedArmor||0)}</div>` : ''}
                ${plugins.length > 0 ? `<div class="mt-1.5 text-xs mono" style="color: var(--md-primary);">&rarr; Plugins: ${esc(plugins.map(p => `${p.name}${p.rating > 1 ? ' R'+p.rating : ''}`).join(", "))}</div>` : ''}
                ${subs.length > 0 ? `<div class="mt-1.5 text-xs mono" style="color: var(--md-secondary);">&rarr; Subsystems: ${esc(subs.map(s => `${s.name}${s.rating ? ' R'+s.rating : ''}`).join(", "))}</div>` : ''}
              </div>
                ${window.SR5AugLinks ? window.SR5AugLinks.renderBuilderCardLinks(aug, idx) : ""}
              <div class="flex items-center gap-2 pt-2 border-t md-divider">
                ${hasCap ? `<button onclick="SR5Workbench.open('aug', ${idx})" class="md-btn-tonal py-1.5 px-3">${isLimb ? 'Customize Limb' : 'Mod Capacity'}</button>` : ''}
                <button onclick="SR5OmniBuilder.toggleAugWireless(${idx})" class="md-chip ${aug.wireless ? 'selected' : ''}">${aug.wireless ? '&#10003; Wireless On' : 'Wireless Off'}</button>
              </div>
            </div>
          `;
        }).join("") || '<div class="md-body-sm">No augmentations installed (6.00 Essence).</div>'}
      </div>
    </div>
  `;
};
