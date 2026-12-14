/**
 * SIXTH WORLD NEXUS UI - BUILDER TAB 1: HERITAGE, PRIORITIES, METAVARIANTS & LIFE MODULES
 * Registered on window.SR5BuilderTabs.heritage (loaded before ui/omni_builder_view.js).
 */
window.SR5BuilderTabs = window.SR5BuilderTabs || {};

window.SR5BuilderTabs.heritage = function renderHeritageTab(state, sheet) {
  const esc = window.escHtml || (s => String(s ?? ""));
  const escJs = (s) => (window.escJs ? window.escJs(s) : esc(String(s ?? "").replace(/\\/g, "\\\\").replace(/'/g, "\\'")));
  const p = state.priorities;
  const allMetas = window.SR5Registry.getCollection("metatypes", "metatypes");
  const allTrads = window.SR5Registry.getCollection("traditions", "traditions");
  const fmtXml = window.fmtXmlText || (s => String(s ?? ""));
  const glvl = state.gameplayLevel || "Standard";

  function describePriorityGrant(key, letter) {
    const catMap = { heritage: "Heritage", attributes: "Attributes", talent: "Talent", skills: "Skills", resources: "Resources" };
    const row = window.SR5Registry.getPriorityRow(catMap[key], letter, glvl);
    if (!row) return `Priority ${letter}`;
    if (key === "attributes") return `${row.attributes || 0} Core Attribute Pts`;
    if (key === "skills") return `${row.skills || 0} Skill Pts | ${row.skillgroups || 0} Group Pts`;
    if (key === "resources") return `${Number(row.resources || 0).toLocaleString()} Nuyen`;
    if (key === "talent") {
      const tList = row.talents ? window.SR5Registry.ensureArray(row.talents.talent) : [];
      if (tList.length === 0) return "Mundane (No Magic/Resonance)";
      return tList.map(t => t.name).join(" / ");
    }
    if (key === "heritage") {
      const mList = row.metatypes ? window.SR5Registry.ensureArray(row.metatypes.metatype) : [];
      return mList.map(m => `${m.name} (${m.value ?? 0} Spec)`).join(", ");
    }
    return `Priority ${letter}`;
  }

  return `
    <div class="space-y-5">
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div class="lg:col-span-5 md-card p-5 space-y-4">
          <div class="flex items-center justify-between">
            <h3 class="md-title">Priority Matrix</h3>
            <div class="flex items-center gap-1.5">
              <span class="mono text-xs font-semibold px-2.5 py-1 rounded-full ${sheet.sumToTenTotal === 10 ? 'md-badge-primary' : 'md-badge-error'}">Sum: ${sheet.sumToTenTotal}/10</span>
              <button onclick="AppStore.resetSection('priorities', 'Priorities')" class="md-btn-outlined py-0.5 px-2 text-xs">Reset</button>
            </div>
          </div>
          <div class="space-y-2">
            ${[
              { key: "heritage", label: "Metatype / Heritage" },
              { key: "attributes", label: "Attributes" },
              { key: "talent", label: "Magic / Resonance" },
              { key: "skills", label: "Skills" },
              { key: "resources", label: "Resources" }
            ].map(row => `
              <div class="md-card-inner px-3.5 py-2.5 space-y-1">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-sm font-medium">${row.label}</span>
                  <div class="flex gap-1 mono">
                    ${["A", "B", "C", "D", "E"].map(l => `
                      <button onclick="SR5OmniBuilder.setPriority('${row.key}', '${l}')"
                        title="${esc(describePriorityGrant(row.key, l))}"
                        class="w-8 h-8 rounded-full text-xs font-semibold border-0 cursor-pointer transition"
                        style="${p[row.key] === l ? 'background-color: var(--md-primary); color: var(--md-on-primary);' : 'background-color: var(--md-surface-container-high); color: var(--md-on-surface-variant);'}">${l}</button>
                    `).join("")}
                  </div>
                </div>
                <div class="md-body-sm mono " style="color: var(--md-primary);">${esc(describePriorityGrant(row.key, p[row.key]))}</div>
              </div>
            `).join("")}
          </div>

          <div class="md-card-inner p-3.5 flex items-center justify-between gap-2">
            <div>
              <div class="text-sm font-medium">Karma to Nuyen</div>
              <div class="md-body-sm mono">+${((state.karmaToNuyen || 0) * 2000).toLocaleString()}&yen; (2,000&yen;/K)</div>
            </div>
            <div class="flex items-center gap-1.5 mono">
              <button onclick="SR5OmniBuilder.modKarmaToNuyen(-5)" class="md-icon-btn text-xs">-5</button>
              <button onclick="SR5OmniBuilder.modKarmaToNuyen(-1)" class="md-icon-btn">-</button>
              <span class="w-8 text-center font-bold" style="color: var(--md-tertiary);">${state.karmaToNuyen || 0}</span>
              <button onclick="SR5OmniBuilder.modKarmaToNuyen(1)" class="md-icon-btn">+</button>
              <button onclick="SR5OmniBuilder.modKarmaToNuyen(5)" class="md-icon-btn text-xs">+5</button>
            </div>
          </div>
        </div>

        <div class="lg:col-span-7 md-card p-5 space-y-4">
          <h3 class="md-title">Metatype, Awakened Talent &amp; Tradition</h3>
          <div class="grid grid-cols-2 sm:grid-cols-3 2xl:grid-cols-4 gap-2 max-h-64 overflow-y-auto pr-1">
            ${allMetas.map(m => {
              const active = state.metatype.toLowerCase() === m.name.toLowerCase();
              return `
                <button onclick="SR5OmniBuilder.setMetatype('${escJs(m.name)}')"
                  class="p-3 rounded-xl text-left border-0 cursor-pointer transition"
                  style="${active ? 'background-color: var(--md-primary-container); color: var(--md-on-primary-container);' : 'background-color: var(--md-surface-container); color: var(--md-on-surface);'}">
                  <div class="text-sm font-semibold truncate">${esc(m.name)}</div>
                  <div class="text-xs mono opacity-80">${esc(m.category || "Metahuman")} | ${m.karma || 0}K</div>
                </button>
              `;
            }).join("")}
          </div>

          ${(sheet.metavariantOptions && sheet.metavariantOptions.length > 0) ? `
            <div class="pt-2 border-t md-divider space-y-2">
              <span class="md-overline block">Metavariants of ${esc(sheet.baseMetatypeName)}</span>
              <div class="flex flex-wrap gap-1.5">
                <button onclick="SR5OmniBuilder.setMetatype('${escJs(sheet.baseMetatypeName || 'Human')}')"
                  class="md-chip ${state.metatype.toLowerCase() === String(sheet.baseMetatypeName || '').toLowerCase() ? 'selected' : ''}">
                  Standard ${esc(sheet.baseMetatypeName)}
                </button>
                ${sheet.metavariantOptions.map(mv => {
                  const isShifterParent = /shapeshifter/i.test(sheet.baseMetatypeName || "");
                  const targetKey = isShifterParent ? `${sheet.baseMetatypeName} (${mv.name})` : mv.name;
                  const isSel = state.metatype.toLowerCase() === targetKey.toLowerCase();
                  return `
                    <button onclick="SR5OmniBuilder.setMetatype('${escJs(targetKey)}')"
                      class="md-chip ${isSel ? 'selected' : ''}">
                      ${esc(mv.name)} (${mv.karma || 0}K)
                    </button>
                  `;
                }).join("")}
              </div>
              ${(sheet.racialQualities && sheet.racialQualities.length > 0) ? `<div class="md-body-sm mono">Racial Traits: <b style="color: var(--md-primary);">${esc(sheet.racialQualities.join(", "))}</b></div>` : ''}
            </div>
          ` : ''}

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t md-divider">
            <div>
              <label class="md-overline block mb-1.5">Talent (Priority ${esc(p.talent)})</label>
              <select onchange="SR5OmniBuilder.setTalent(this.value)" class="md-select w-full">
                ${sheet.availTalents.map(t => `<option value="${esc(t.name)}" ${state.selectedTalent === t.name ? 'selected' : ''}>${esc(t.name)} (MAG/RES: ${t.magic || t.resonance || 0})</option>`).join("")}
              </select>
            </div>
            <div>
              <label class="md-overline block mb-1.5">Magical Tradition</label>
              <select onchange="SR5OmniBuilder.setTradition(this.value)" class="md-select w-full">
                ${allTrads.map(tr => `<option value="${esc(tr.name)}" ${state.tradition === tr.name ? 'selected' : ''}>${esc(tr.name)} (Drain: ${esc(fmtXml(tr.drain || 'WIL + LOG'))})</option>`).join("")}
              </select>
            </div>
          </div>

          ${(sheet.talentGrants && (sheet.talentGrants.skillQty > 0 || sheet.talentGrants.skillGroupQty > 0)) ? (() => {
            const tg = sheet.talentGrants;
            const allSk = window.SR5Registry.getCollection("skills", "skills");
            const validSk = allSk.filter(s => {
              if (tg.skillType === "magic") return /magical/i.test(s.category || "");
              if (tg.skillType === "resonance") return /resonance/i.test(s.category || "");
              return true;
            });
            return `
              <div class="md-card-inner p-3.5 space-y-2.5">
                <span class="md-overline block" style="color: var(--md-primary);">
                  Free Priority Talent Grants (${tg.skillQty > 0 ? `${tg.skillQty}x ${esc(tg.skillType)} skills @ Rating ${tg.skillVal}` : `${tg.skillGroupQty}x Skill Group @ Rating ${tg.skillGroupVal}`})
                </span>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  ${tg.skillQty > 0 ? Array.from({ length: tg.skillQty }, (_, slotIdx) => {
                    const curVal = state.talentFreeSkills?.[slotIdx] || "";
                    return `
                      <select onchange="SR5OmniBuilder.setTalentFreeSkill(${slotIdx}, this.value)" class="md-select text-xs">
                        <option value="">-- Pick Free Skill #${slotIdx + 1} (R${tg.skillVal}) --</option>
                        ${validSk.filter(s => s.name === curVal || !(state.talentFreeSkills || []).includes(s.name)).map(s => `<option value="${esc(s.name)}" ${curVal === s.name ? 'selected' : ''}>${esc(s.name)}</option>`).join("")}
                      </select>
                    `;
                  }).join("") : ''}
                  ${tg.skillGroupQty > 0 ? `
                    <select onchange="SR5OmniBuilder.setTalentFreeGroup(this.value)" class="md-select text-xs">
                      <option value="">-- Pick Free Group (R${tg.skillGroupVal}) --</option>
                      ${tg.skillGroupChoices.map(g => `<option value="${esc(g)}" ${state.talentFreeSkillGroup === g ? 'selected' : ''}>${esc(g)} (Rating ${tg.skillGroupVal})</option>`).join("")}
                    </select>
                  ` : ''}
                </div>
              </div>
            `;
          })() : ''}
        </div>
      </div>

      <!-- LIFE MODULES -->
      <div class="md-card p-5 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span class="md-overline">Run Faster Pathway</span>
            <h3 class="md-title">Life Modules (Nationality &rarr; Formative &rarr; Teen &rarr; Education &rarr; Career)</h3>
          </div>
          <div class="flex items-center gap-2">
            <button onclick="AppStore.resetSection('lifeModules', 'Life Modules')" class="md-btn-outlined py-1.5 px-3 text-xs">Reset</button>
            <button onclick="SR5OmniBuilder.openLifeModuleCatalog()" class="md-btn-filled">+ Browse 165 Life Modules</button>
          </div>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-3">
          ${(sheet.lifeModulesResolved || []).map((lm, idx) => `
            <div class="md-card-inner p-3.5 flex flex-col justify-between gap-2">
              <div class="flex items-start justify-between gap-2">
                <div>
                  <div class="text-sm font-semibold">${esc(lm.name)}</div>
                  <div class="md-body-sm mono">${esc(lm.stage)} | ${lm.karma} Karma</div>
                </div>
                <button onclick="SR5OmniBuilder.removeListIndex('lifeModules', ${idx})" class="md-icon-btn text-xs">X</button>
              </div>
              <div class="text-xs mono" style="color: var(--md-primary);">${esc(lm.grants.join(", ") || "Story / Knowledge Bonuses")}</div>
              ${lm.versions.length > 0 ? `
                <select onchange="SR5OmniBuilder.setLifeModuleVersion(${idx}, this.value)" class="md-select text-xs w-full">
                  ${lm.versions.map(v => `<option value="${esc(v)}" ${lm.versionName === v ? 'selected' : ''}>${esc(v)}</option>`).join("")}
                </select>
              ` : ''}
            </div>
          `).join("") || '<div class="md-body-sm">No Life Modules added. Click "+ Browse 165 Life Modules" to add Run Faster life stages.</div>'}
        </div>
      </div>
    </div>
  `;
};
