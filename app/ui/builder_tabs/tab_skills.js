window.SR5SkillsTabFilter = (function() {
  const KEY = "swn_skills_tab_filter_v1";
  let st = { q: "", cat: "ALL", trainedOnly: false, payMode: "points" };
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) st = { ...st, ...JSON.parse(raw) };
  } catch (_) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (_) {} }
  return {
    get() { return st; },
    setQ(v) { st.q = String(v || ""); save(); AppStore.update(() => {}); },
    setCat(c) { st.cat = String(c || "ALL"); save(); AppStore.update(() => {}); },
    toggleTrained() { st.trainedOnly = !st.trainedOnly; save(); AppStore.update(() => {}); },
    setPayMode(m) { st.payMode = m === "karma" ? "karma" : "points"; save(); AppStore.update(() => {}); }
  };
})();

/**
 * SIXTH WORLD NEXUS UI - BUILDER TAB 3: SKILL GROUPS (15), KNOWLEDGE (195) & ACTIVE SKILLS (76)
 * Registered on window.SR5BuilderTabs.skills (loaded before ui/omni_builder_view.js).
 */
window.SR5BuilderTabs = window.SR5BuilderTabs || {};

window.SR5BuilderTabs.skills = function renderSkillsTab(state, sheet) {
  const esc = window.escHtml || (s => String(s ?? ""));
  const escJs = (s) => (window.escJs ? window.escJs(s) : esc(String(s ?? "").replace(/\\/g, "\\\\").replace(/'/g, "\\'")));
  const allSkills = window.SR5Registry.getCollection("skills", "skills");
  const allGroups = [
    "Acting", "Athletics", "Biotech", "Close Combat", "Conjuring",
    "Cracking", "Electronics", "Enchanting", "Engineering", "Firearms",
    "Influence", "Outdoors", "Sorcery", "Stealth", "Tasking"
  ];

  const sfTop = window.SR5SkillsTabFilter.get();
  const useKarma = Boolean(state.careerMode) || sfTop.payMode === "karma";

  return `
    <div class="space-y-5">
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <!-- SKILL GROUPS & KNOWLEDGE -->
        <div class="lg:col-span-4 space-y-5">
          <div class="md-card p-4 space-y-3">
            <div class="flex items-center justify-between">
              <h3 class="md-title">Skill Groups</h3>
              <div class="flex items-center gap-1.5">
                <span class="md-body-sm mono">${sheet.budgets.skillGroupPoints.remaining}/${sheet.budgets.skillGroupPoints.available} left</span>
                <button onclick="AppStore.resetSection('skillGroups', 'Skill Groups')" class="md-btn-outlined py-0 px-2 text-xs">Reset</button>
              </div>
            </div>
            <div class="space-y-1.5 max-h-64 overflow-y-auto pr-1">
              ${allGroups.map(g => {
                const pVal = Number(state.skillGroups?.[g] || 0);
                const kVal = Number(state.skillGroupKarma?.[g] || 0);
                const val = pVal + kVal;
                const safeG = escJs(g);
                const decFn = useKarma ? `SR5OmniBuilder.modSkillGroupKarma('${safeG}', -1)` : `SR5OmniBuilder.modSkillGroup('${safeG}', -1)`;
                const incFn = useKarma ? `SR5OmniBuilder.modSkillGroupKarma('${safeG}', 1)` : `SR5OmniBuilder.modSkillGroup('${safeG}', 1)`;
                const canDec = useKarma ? kVal > 0 : pVal > 0;
                return `
                  <div class="md-card-inner px-3 py-1.5 flex items-center justify-between gap-1">
                    <span class="text-sm font-medium truncate">${esc(g)} ${kVal > 0 ? `<span class="mono text-xs" style="color: var(--md-tertiary);">+${kVal}K</span>` : ''}</span>
                    <div class="flex items-center gap-1 mono shrink-0">
                      <button onclick="${decFn}" ${!canDec ? 'disabled' : ''} class="md-icon-btn w-6 h-6 text-xs disabled:opacity-30">-</button>
                      <span class="w-5 text-center font-bold" style="color: ${val > 0 ? 'var(--md-primary)' : 'var(--md-on-surface-variant)'};">${val}</span>
                      <button onclick="${incFn}" class="md-icon-btn w-6 h-6 text-xs">+</button>
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          </div>

          <div class="md-card p-4 space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 class="md-title">Knowledge &amp; Languages</h3>
                <div class="md-body-sm mono">Free: ${sheet.budgets.knowledgePoints.remaining} left</div>
              </div>
              <div class="flex gap-1.5">
                <button onclick="SR5OmniBuilder.openKnowledgeCatalog()" class="md-btn-filled py-1.5 px-3">+ Knowledge</button>
                <button onclick="SR5OmniBuilder.addCustomKnowledge()" class="md-btn-outlined py-1.5 px-3">+ Custom</button>
                <button onclick="AppStore.resetSection('knowledge', 'Knowledge Skills')" class="md-btn-outlined py-1.5 px-2 text-xs">Reset</button>
              </div>
            </div>
            <div class="space-y-1.5">
              ${(state.knowledgeSkills || []).map((k, idx) => `
                <div class="md-card-inner px-3 py-2 flex items-center justify-between gap-2">
                  <div class="min-w-0">
                    <div class="text-sm font-medium truncate">${esc(k.name)}</div>
                    <div class="md-body-sm">${esc(k.category || "Interest")}</div>
                  </div>
                  <div class="flex items-center gap-1 mono shrink-0">
                    <button onclick="SR5OmniBuilder.toggleNativeKnowledge(${idx})" class="${k.isNative ? 'md-badge-primary' : 'md-badge-secondary'} px-2 py-0.5 text-xs font-semibold border-0 cursor-pointer" title="Mark as Native Language (0 Skill Points)">
                      ${k.isNative ? 'NATIVE (N)' : 'Native?'}
                    </button>
                    ${!k.isNative ? `
                      <button onclick="SR5OmniBuilder.modKnowledge(${idx}, -1)" class="md-icon-btn w-7 h-7">-</button>
                      <span class="w-5 text-center font-bold" style="color: var(--md-tertiary);">${k.rating}</span>
                      <button onclick="SR5OmniBuilder.modKnowledge(${idx}, 1)" class="md-icon-btn w-7 h-7">+</button>
                    ` : ''}
                    <button onclick="SR5OmniBuilder.removeListIndex('knowledgeSkills', ${idx})" class="md-icon-btn w-7 h-7 text-xs">X</button>
                  </div>
                </div>
              `).join("")}
            </div>
          </div>
        </div>

        <!-- ALL 76 ACTIVE SKILLS (SEARCHABLE & FILTERABLE) -->
        ${(() => {
          const sf = window.SR5SkillsTabFilter.get();
          const qLow = (sf.q || "").trim().toLowerCase();
          const cats = ["ALL", "Combat", "Physical", "Social", "Technical", "Vehicle", "Magical", "Resonance"];
          const filteredSkills = allSkills.filter(sk => {
            const indiv = Number(state.skills?.[sk.name] || 0);
            const kRanks = Number(state.skillKarma?.[sk.name] || 0);
            const grpName = Array.isArray(sk.skillgroup) ? sk.skillgroup[0] : sk.skillgroup;
            const grpRank = grpName ? (Number(state.skillGroups?.[grpName] || 0) + Number(state.skillGroupKarma?.[grpName] || 0)) : 0;
            const compSk = sheet.computedSkills.find(c => c.name === sk.name);
            const total = indiv + kRanks + grpRank + (compSk ? (compSk.freeLevel || 0) : 0);
            if (sf.trainedOnly && total <= 0) return false;
            if (sf.cat !== "ALL" && !String(sk.category || "").toLowerCase().includes(sf.cat.toLowerCase())) return false;
            if (qLow && !`${sk.name} ${sk.category || ""} ${grpName || ""} ${sk.attribute || ""}`.toLowerCase().includes(qLow)) return false;
            return true;
          });
          return `
        <div class="lg:col-span-8 md-card p-4 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="md-title">Active Skills &amp; Specializations (${filteredSkills.length}/${allSkills.length})</h3>
            <div class="flex flex-wrap items-center gap-2">
              ${!state.careerMode ? `
                <div class="inline-flex items-center gap-1" role="group" aria-label="Skill Spending Mode">
                  <button type="button" onclick="SR5SkillsTabFilter.setPayMode('points')" class="md-chip py-0 px-2.5 text-xs ${!useKarma ? 'selected' : ''}" style="height:26px;">Points</button>
                  <button type="button" onclick="SR5SkillsTabFilter.setPayMode('karma')" class="md-chip py-0 px-2.5 text-xs ${useKarma ? 'selected' : ''}" style="height:26px;">Karma</button>
                </div>
              ` : '<span class="md-badge-tertiary px-2 py-0.5 mono text-[11px] font-bold">KARMA MODE</span>'}
              <span class="md-body-sm mono">Points: <b style="color: var(--md-primary);">${sheet.budgets.skillPoints.remaining}</b></span>
              <button onclick="AppStore.resetSection('skills', 'Active Skills')" class="md-btn-outlined py-0.5 px-2.5 text-xs">Reset</button>
            </div>
          </div>
          <div class="space-y-2">
            <div class="flex flex-wrap items-center gap-2">
              <input id="builder-skills-search" type="text" value="${esc(sf.q)}" oninput="SR5SkillsTabFilter.setQ(this.value)" placeholder="Filter 76 skills by name, attribute or group..." class="md-input flex-1 min-w-[180px] py-1 text-xs" />
              <button type="button" onclick="SR5SkillsTabFilter.toggleTrained()" class="md-chip py-0 px-2.5 text-xs ${sf.trainedOnly ? 'selected' : ''}" style="height:30px;">${sf.trainedOnly ? '&#10003; ' : ''}Trained Only</button>
            </div>
            <div class="flex flex-wrap gap-1.5">
              ${cats.map(c => `<button type="button" onclick="SR5SkillsTabFilter.setCat('${esc(c)}')" class="md-chip py-0 px-2 text-[11px] ${sf.cat === c ? 'selected' : ''}" style="height:26px;">${c}</button>`).join("")}
            </div>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-2.5 max-h-[600px] overflow-y-auto pr-1">
            ${filteredSkills.map(sk => {
              const indiv = Number(state.skills?.[sk.name] || 0);
              const kRanks = Number(state.skillKarma?.[sk.name] || 0);
              const specByK = Boolean(state.skillSpecKarma?.[sk.name]);
              const grpName = Array.isArray(sk.skillgroup) ? sk.skillgroup[0] : sk.skillgroup;
              const grpRank = grpName ? (Number(state.skillGroups?.[grpName] || 0) + Number(state.skillGroupKarma?.[grpName] || 0)) : 0;
              const compSk = sheet.computedSkills.find(c => c.name === sk.name);
              const freeTal = compSk ? (compSk.freeLevel || 0) : 0;
              const total = indiv + kRanks + grpRank + freeTal;
              const attrKey = Array.isArray(sk.attribute) ? sk.attribute[0] : sk.attribute;
              const attrVal = sheet.attrs[attrKey]?.total || 0;
              const curSpec = state.skillSpecs?.[sk.name] || "";
              const specsList = sk.specs?.spec ? window.SR5Registry.ensureArray(sk.specs.spec) : [];
              const pool = compSk ? compSk.pool : (sheet.defaultSkillPools?.[attrKey] ?? 0);
              const safeSk = escJs(sk.name);
              const hasAptitudeForSkill = (state.qualities || []).some(q => {
                if (!/aptitude/i.test(String(q?.name || ""))) return false;
                const t = String(q?.selectedTarget || q?.extra || "").trim().toLowerCase();
                return !t || t === String(sk.name || "").toLowerCase();
              });
              const chargenCap = hasAptitudeForSkill ? 7 : 6;
              const atChargenCap = !state.careerMode && total >= chargenCap;

              return `
                <div class="${total > 0 ? 'md-card-high' : 'md-card-inner'} p-3 space-y-2">
                  <div class="flex items-center justify-between gap-2">
                    <div class="min-w-0">
                      <div class="text-sm font-semibold truncate">${esc(sk.name)}</div>
                      <div class="md-body-sm mono">${esc(attrKey)} (${attrVal}) ${grpName ? '| ' + esc(grpName) : ''}</div>
                    </div>
                    <div class="flex flex-col items-end gap-1 mono shrink-0">
                      <div class="flex items-center gap-1">
                        <button onclick="${useKarma ? `SR5OmniBuilder.modSkillKarma('${safeSk}', -1)` : `SR5OmniBuilder.modSkill('${safeSk}', -1)`}" ${(!state.careerMode && grpRank > 0 && (useKarma ? kRanks <= 0 : indiv <= 0)) || (useKarma ? kRanks <= 0 : indiv <= 0) ? 'disabled' : ''} class="md-icon-btn w-6 h-6 text-xs disabled:opacity-30" title="${useKarma ? 'Refund Karma rank' : 'Decrease Skill Point'}">-</button>
                        <span class="w-6 text-center font-bold" style="color: ${total > 0 ? 'var(--md-primary)' : 'var(--md-on-surface-variant)'};">${total}</span>
                        <button onclick="${useKarma ? `SR5OmniBuilder.modSkillKarma('${safeSk}', 1)` : `SR5OmniBuilder.modSkill('${safeSk}', 1)`}" ${(!state.careerMode && (grpRank > 0 || atChargenCap)) ? `disabled title="${grpRank > 0 ? 'Cannot break Skill Group in Chargen' : `Chargen cap ${chargenCap}`}"` : `title="${useKarma ? 'Raise with Karma' : 'Increase Skill Point'}"`} class="md-icon-btn w-6 h-6 text-xs disabled:opacity-30">+</button>
                        <span class="w-10 text-right text-xs font-bold" style="color: ${total > 0 ? 'var(--md-primary)' : 'var(--md-on-surface-variant)'};">${pool}d6</span>
                      </div>
                      ${((!state.careerMode && grpRank > 0) || freeTal > 0 || kRanks > 0) ? `
                        <div class="flex items-center gap-1 text-xs">
                          ${(!state.careerMode && grpRank > 0) ? `<span class="md-badge-secondary px-1.5 py-0 text-[11px]">Grp R${grpRank}</span>` : ''}
                          ${freeTal > 0 ? `<span class="md-badge-primary px-1.5 py-0 text-[11px]">Free ${freeTal}</span>` : ''}
                          ${kRanks > 0 ? `<span class="md-badge-tertiary px-1.5 py-0 text-[11px]">+${kRanks}K</span>` : ''}
                        </div>
                      ` : ''}
                    </div>
                  </div>
                  ${(total > 0 && specsList.length > 0) ? `
                    <div class="flex items-center justify-between gap-1.5 pt-1.5 border-t md-divider">
                      <button onclick="SR5OmniBuilder.toggleSkillSpecKarma('${safeSk}')" class="${specByK ? 'md-badge-tertiary' : 'md-badge-secondary'} px-2 py-0.5 text-xs font-semibold mono border-0 cursor-pointer" title="Click to toggle paying Specialization with 1 Skill Point or 7 Karma">
                        ${specByK ? '7 Karma' : '1 Skill Pt'}
                      </button>
                      <select onchange="SR5OmniBuilder.setSkillSpec('${safeSk}', this.value)" class="md-select py-1 px-2 text-xs max-w-[145px]">
                        <option value="">-- Spec (+2d6) --</option>
                        ${specsList.map(sp => `<option value="${esc(sp)}" ${curSpec === sp ? 'selected' : ''}>${esc(sp)}</option>`).join("")}
                      </select>
                    </div>
                  ` : ''}
                  ${(total > 0 && sk.exotic) ? `
                    <div class="flex items-center justify-between gap-2 pt-1.5 border-t md-divider">
                      <span class="md-body-sm">Exotic Type:</span>
                      <input type="text" value="${esc(curSpec || '')}" placeholder="Specify weapon/vehicle..."
                        onchange="SR5OmniBuilder.setSkillSpec('${safeSk}', this.value)" class="md-input py-0.5 px-2 text-xs flex-1" />
                    </div>
                  ` : ''}
                </div>
              `;
            }).join("") || '<div class="col-span-full md-body-sm p-3">No skills match the current filter.</div>'}
          </div>
        </div>`;
        })()}
      </div>
    </div>
  `;
};
