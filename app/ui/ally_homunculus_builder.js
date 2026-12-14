/**
 * SIXTH WORLD NEXUS UI - PHASE 4: ALLY SPIRIT, HOMUNCULUS & WATCHER BUILDER (Street Grimoire)
 * Exposed on window.SR5AllyHomunculus. 100% offline, zero dice rollers.
 */
window.SR5AllyHomunculus = (function() {
  let isExpanded = false;
  let activeTab = "ally"; // ally | homunculus | watcher

  const ALLY_FORMS = ["Materialization", "Possession", "Inhabitation (Flesh)", "Inhabitation (Hybrid)", "Inhabitation (True)"];
  const VESSEL_MATERIALS = {
    clay:  { label: "Clay / Stone (+2 Arm)", armorBonus: 2 },
    wood:  { label: "Wood / Plastic (+1 Arm)", armorBonus: 1 },
    metal: { label: "Metal Vessel (+4 Arm)", armorBonus: 4 },
    flesh: { label: "Flesh / Organic (0 Arm)", armorBonus: 0 }
  };

  let draftAlly = { name: "", force: 4, form: "Materialization", extraForms: 0, skills: "Spellcasting, Sneaking", powers: "Concealment, Movement, Guard", spells: "" };
  let draftHom = { name: "", force: 4, material: "clay", task: "Guard lodge & fetch reagents" };
  let draftWatch = { label: "Alley Lookout Watcher", force: 3, hours: 4, task: "Alert me if any Awakened aura approaches" };

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function splitCsv(str) {
    return String(str || "").split(",").map(s => s.trim()).filter(Boolean);
  }

  function calcAllyKarma(a) {
    const f = Math.max(1, Number(a.force || 1));
    const extraForms = Math.max(0, Number(a.extraForms || 0));
    const skCount = (a.skills || []).length;
    const spCount = (a.spells || []).length;
    const pwrCount = (a.powers || []).length;
    const extraPowers = Math.max(0, pwrCount - f);
    return (f * 8) + extraForms + (skCount * 5) + (spCount * 5) + (extraPowers * 5);
  }

  function togglePanel() { isExpanded = !isExpanded; AppStore.update(() => {}); }
  function setTab(t) { activeTab = ["ally", "homunculus", "watcher"].includes(t) ? t : "ally"; AppStore.update(() => {}); }

  function setDraft(group, field, val) {
    if (group === "ally") {
      if (field === "force") draftAlly.force = Math.max(1, Math.min(12, parseInt(val, 10) || 1));
      else if (field === "extraForms") draftAlly.extraForms = Math.max(0, Math.min(6, parseInt(val, 10) || 0));
      else draftAlly[field] = String(val ?? "");
    } else if (group === "hom") {
      if (field === "force") draftHom.force = Math.max(1, Math.min(12, parseInt(val, 10) || 1));
      else draftHom[field] = String(val ?? "");
    } else if (group === "watch") {
      if (field === "force") draftWatch.force = Math.max(1, Math.min(12, parseInt(val, 10) || 1));
      else if (field === "hours") draftWatch.hours = Math.max(1, Math.min(24, parseInt(val, 10) || 1));
      else draftWatch[field] = String(val ?? "");
    }
  }

  function addAlly() {
    AppStore.update(st => {
      st.allySpirits = Array.isArray(st.allySpirits) ? st.allySpirits : [];
      st.allySpirits.unshift({
        id: "ally_" + Date.now(),
        name: (draftAlly.name || "").trim() || `Ally Spirit (F${draftAlly.force})`,
        force: draftAlly.force || 4,
        form: draftAlly.form || "Materialization",
        extraForms: draftAlly.extraForms || 0,
        skills: splitCsv(draftAlly.skills),
        powers: splitCsv(draftAlly.powers),
        spells: splitCsv(draftAlly.spells),
        damage: 0,
        edgeUsed: 0
      });
    });
    draftAlly.name = "";
  }

  function addHomunculus() {
    AppStore.update(st => {
      st.homunculi = Array.isArray(st.homunculi) ? st.homunculi : [];
      st.homunculi.unshift({
        id: "hom_" + Date.now(),
        name: (draftHom.name || "").trim() || `Homunculus (F${draftHom.force})`,
        force: draftHom.force || 4,
        material: VESSEL_MATERIALS[draftHom.material] ? draftHom.material : "clay",
        task: (draftHom.task || "").trim() || "Standby",
        damage: 0
      });
    });
    draftHom.name = "";
  }

  function addWatcher() {
    AppStore.update(st => {
      st.watchers = Array.isArray(st.watchers) ? st.watchers : [];
      st.watchers.unshift({
        id: "watch_" + Date.now(),
        label: (draftWatch.label || "").trim() || "Watcher Spirit",
        force: draftWatch.force || 3,
        hoursLeft: draftWatch.hours || 4,
        task: (draftWatch.task || "").trim() || "Astral lookout"
      });
    });
  }

  function modCounter(listKey, idx, field, delta, minV, maxV) {
    AppStore.update(st => {
      const item = st?.[listKey]?.[idx];
      if (!item) return;
      item[field] = Math.max(minV, Math.min(maxV, Number(item[field] || 0) + Number(delta || 0)));
      if (listKey === "watchers" && field === "hoursLeft" && item.hoursLeft <= 0) {
        st.watchers.splice(idx, 1);
      }
    });
  }

  function removeItem(listKey, idx) {
    AppStore.update(st => {
      if (Array.isArray(st?.[listKey])) st[listKey].splice(idx, 1);
    });
  }

  function renderPanel(state, sheet) {
    const st = state || {};
    const allies = Array.isArray(st.allySpirits) ? st.allySpirits : [];
    const homs = Array.isArray(st.homunculi) ? st.homunculi : [];
    const watchers = Array.isArray(st.watchers) ? st.watchers : [];
    const total = allies.length + homs.length + watchers.length;

    return `
      <section class="md-card p-5 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <button type="button" onclick="SR5AllyHomunculus.togglePanel()" class="flex items-center gap-2 text-left bg-transparent border-0 cursor-pointer p-0 text-inherit min-w-0">
            <span class="md-icon-btn w-6 h-6 mono text-xs font-bold shrink-0">${isExpanded ? "v" : ">"}</span>
            <div class="min-w-0">
              <span class="md-overline block leading-tight">Street Grimoire // Minions &amp; Constructs</span>
              <div class="text-sm font-bold leading-snug">Ally Spirits, Homunculi &amp; Watchers</div>
            </div>
          </button>
          <span class="${total > 0 ? 'md-badge-primary' : 'md-badge-secondary'} px-2.5 py-0.5 mono text-xs font-bold shrink-0">${total} Attached</span>
        </div>

        ${isExpanded ? `
          <div class="flex flex-wrap gap-1.5">
            ${[
              { id: "ally",       label: `Ally Spirits (${allies.length})` },
              { id: "homunculus", label: `Homunculi (${homs.length})` },
              { id: "watcher",    label: `Watchers (${watchers.length})` }
            ].map(t => `
              <button type="button" onclick="SR5AllyHomunculus.setTab('${t.id}')" class="md-chip py-0.5 px-2.5 text-xs ${activeTab === t.id ? 'selected' : ''}">
                ${activeTab === t.id ? '&#10003; ' : ''}${esc(t.label)}
              </button>
            `).join("")}
          </div>

          ${activeTab === "ally" ? `
            <div class="md-card-inner p-3.5 space-y-3 text-xs mono">
              <div class="space-y-1.5">
                <div class="flex flex-wrap gap-1.5">
                  <input type="text" value="${esc(draftAlly.name)}" oninput="SR5AllyHomunculus.setDraft('ally', 'name', this.value)" placeholder="Ally Spirit name (e.g. Aether)..." class="md-input flex-1 min-w-[130px] py-1 text-xs" />
                  <label class="flex items-center gap-1"><span>F:</span><input type="number" min="1" max="12" value="${draftAlly.force}" oninput="SR5AllyHomunculus.setDraft('ally', 'force', this.value)" class="md-input w-12 py-1 text-center font-bold text-xs" /></label>
                  <select onchange="SR5AllyHomunculus.setDraft('ally', 'form', this.value)" class="md-select py-1 text-xs">
                    ${ALLY_FORMS.map(fm => `<option value="${esc(fm)}" ${draftAlly.form === fm ? 'selected' : ''}>${esc(fm)}</option>`).join("")}
                  </select>
                </div>
                <input type="text" value="${esc(draftAlly.powers)}" oninput="SR5AllyHomunculus.setDraft('ally', 'powers', this.value)" placeholder="Powers (comma-separated, 1 free / Force)..." class="md-input w-full py-1 text-xs" />
                <div class="flex flex-wrap gap-1.5">
                  <input type="text" value="${esc(draftAlly.skills)}" oninput="SR5AllyHomunculus.setDraft('ally', 'skills', this.value)" placeholder="Extra Skills (+5K each)..." class="md-input flex-1 min-w-[120px] py-1 text-xs" />
                  <input type="text" value="${esc(draftAlly.spells)}" oninput="SR5AllyHomunculus.setDraft('ally', 'spells', this.value)" placeholder="Shared Spells (+5K each)..." class="md-input flex-1 min-w-[120px] py-1 text-xs" />
                  <button type="button" onclick="SR5AllyHomunculus.addAlly()" class="md-btn-filled py-1 px-3 text-xs">+ Bind Ally</button>
                </div>
              </div>

              <div class="space-y-2">
                ${allies.map((a, idx) => {
                  const f = Number(a.force || 1);
                  const maxCm = 8 + Math.ceil(f / 2);
                  const maxEdge = Math.max(1, Math.floor(f / 2));
                  const edgeLeft = Math.max(0, maxEdge - Number(a.edgeUsed || 0));
                  const karmaCost = calcAllyKarma(a);
                  return `
                    <div class="md-card-high p-3 rounded-lg space-y-2">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="min-w-0">
                          <b class="text-sm" style="color: var(--md-primary);">${esc(a.name)}</b>
                          <span class="md-badge-tertiary px-1.5 py-0.5 text-[10px] font-bold ml-1">F${f} | ${karmaCost}K</span>
                        </div>
                        <button type="button" onclick="SR5AllyHomunculus.removeItem('allySpirits', ${idx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
                      </div>
                      <div class="md-body-sm">
                        Form: <b>${esc(a.form)}</b> | All Attrs <b>${f}</b> | Hardened Arm <b>${f * 2}</b> | Init <b>${f * 2}+2d6</b> (Ast <b>${f * 2}+3d6</b>)
                      </div>
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="flex items-center gap-1">
                          <span style="color: var(--md-error);">Dmg ${a.damage || 0}/${maxCm}:</span>
                          <button type="button" onclick="SR5AllyHomunculus.modCounter('allySpirits', ${idx}, 'damage', -1, 0, ${maxCm})" class="md-icon-btn w-6 h-6 text-xs">-</button>
                          <button type="button" onclick="SR5AllyHomunculus.modCounter('allySpirits', ${idx}, 'damage', 1, 0, ${maxCm})" class="md-btn-error py-0 px-2 text-[10px]" style="height:24px;">+1</button>
                        </div>
                        <div class="flex items-center gap-1">
                          <span>Edge ${edgeLeft}/${maxEdge}:</span>
                          <button type="button" onclick="SR5AllyHomunculus.modCounter('allySpirits', ${idx}, 'edgeUsed', 1, 0, ${maxEdge})" class="md-icon-btn w-6 h-6 text-xs">-</button>
                          <button type="button" onclick="SR5AllyHomunculus.modCounter('allySpirits', ${idx}, 'edgeUsed', -1, 0, ${maxEdge})" class="md-icon-btn w-6 h-6 text-xs">+</button>
                        </div>
                      </div>
                      ${(a.powers || []).length ? `<div class="md-body-sm"><b>Powers:</b> ${esc(a.powers.join(", "))}</div>` : ''}
                      ${(a.skills || []).length ? `<div class="md-body-sm"><b>Skills (R${f}):</b> Assensing, Astral Cbt, Perception, Unarmed, ${esc(a.skills.join(", "))}</div>` : ''}
                      ${(a.spells || []).length ? `<div class="md-body-sm"><b>Spells:</b> ${esc(a.spells.join(", "))}</div>` : ''}
                    </div>
                  `;
                }).join("") || '<div class="md-body-sm">No permanent Ally Spirits bound yet (SG p. 200: Force x 8 Karma + extra skills/spells/powers).</div>'}
              </div>
            </div>
          ` : ''}

          ${activeTab === "homunculus" ? `
            <div class="md-card-inner p-3.5 space-y-3 text-xs mono">
              <div class="space-y-1.5">
                <div class="flex flex-wrap gap-1.5">
                  <input type="text" value="${esc(draftHom.name)}" oninput="SR5AllyHomunculus.setDraft('hom', 'name', this.value)" placeholder="Homunculus name..." class="md-input flex-1 min-w-[120px] py-1 text-xs" />
                  <label class="flex items-center gap-1"><span>F:</span><input type="number" min="1" max="12" value="${draftHom.force}" oninput="SR5AllyHomunculus.setDraft('hom', 'force', this.value)" class="md-input w-12 py-1 text-center font-bold text-xs" /></label>
                  <select onchange="SR5AllyHomunculus.setDraft('hom', 'material', this.value)" class="md-select py-1 text-xs">
                    ${Object.entries(VESSEL_MATERIALS).map(([k, m]) => `<option value="${k}" ${draftHom.material === k ? 'selected' : ''}>${esc(m.label)}</option>`).join("")}
                  </select>
                </div>
                <div class="flex flex-wrap gap-1.5">
                  <input type="text" value="${esc(draftHom.task)}" oninput="SR5AllyHomunculus.setDraft('hom', 'task', this.value)" placeholder="Command / Task..." class="md-input flex-1 min-w-[140px] py-1 text-xs" />
                  <button type="button" onclick="SR5AllyHomunculus.addHomunculus()" class="md-btn-filled py-1 px-3 text-xs">+ Create</button>
                </div>
              </div>

              <div class="space-y-2">
                ${homs.map((hm, idx) => {
                  const f = Number(hm.force || 1);
                  const mat = VESSEL_MATERIALS[hm.material] || VESSEL_MATERIALS.clay;
                  const maxCm = 8 + Math.ceil(f / 2);
                  const arm = f + mat.armorBonus;
                  return `
                    <div class="md-card-high p-3 rounded-lg space-y-1.5">
                      <div class="flex items-center justify-between gap-2">
                        <div><b class="text-sm" style="color: var(--md-tertiary);">${esc(hm.name)}</b> <span class="md-badge-secondary px-1.5 py-0.5 text-[10px] ml-1">F${f} | Arm ${arm}</span></div>
                        <button type="button" onclick="SR5AllyHomunculus.removeItem('homunculi', ${idx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
                      </div>
                      <div class="md-body-sm">BOD/AGI/REA/STR/INT <b>${f}</b> | WIL/LOG/CHA <b>1</b> | Vessel: ${esc(mat.label)}</div>
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="md-body-sm">Task: <b>${esc(hm.task)}</b></span>
                        <div class="flex items-center gap-1">
                          <span style="color: var(--md-error);">Dmg ${hm.damage || 0}/${maxCm}:</span>
                          <button type="button" onclick="SR5AllyHomunculus.modCounter('homunculi', ${idx}, 'damage', -1, 0, ${maxCm})" class="md-icon-btn w-6 h-6 text-xs">-</button>
                          <button type="button" onclick="SR5AllyHomunculus.modCounter('homunculi', ${idx}, 'damage', 1, 0, ${maxCm})" class="md-btn-error py-0 px-2 text-[10px]" style="height:24px;">+1</button>
                        </div>
                      </div>
                    </div>
                  `;
                }).join("") || '<div class="md-body-sm">No Homunculi created yet (Street Grimoire p. 122).</div>'}
              </div>
            </div>
          ` : ''}

          ${activeTab === "watcher" ? `
            <div class="md-card-inner p-3.5 space-y-3 text-xs mono">
              <div class="space-y-1.5">
                <div class="flex flex-wrap gap-1.5">
                  <input type="text" value="${esc(draftWatch.label)}" oninput="SR5AllyHomunculus.setDraft('watch', 'label', this.value)" placeholder="Watcher label..." class="md-input flex-1 min-w-[120px] py-1 text-xs" />
                  <label class="flex items-center gap-1"><span>F:</span><input type="number" min="1" max="12" value="${draftWatch.force}" oninput="SR5AllyHomunculus.setDraft('watch', 'force', this.value)" class="md-input w-12 py-1 text-center font-bold text-xs" /></label>
                  <label class="flex items-center gap-1"><span>Hrs:</span><input type="number" min="1" max="24" value="${draftWatch.hours}" oninput="SR5AllyHomunculus.setDraft('watch', 'hours', this.value)" class="md-input w-12 py-1 text-center font-bold text-xs" /></label>
                </div>
                <div class="flex flex-wrap gap-1.5">
                  <input type="text" value="${esc(draftWatch.task)}" oninput="SR5AllyHomunculus.setDraft('watch', 'task', this.value)" placeholder="Watch area / instruction..." class="md-input flex-1 min-w-[140px] py-1 text-xs" />
                  <button type="button" onclick="SR5AllyHomunculus.addWatcher()" class="md-btn-filled py-1 px-3 text-xs">+ Summon</button>
                </div>
              </div>

              <div class="space-y-1.5">
                ${watchers.map((w, idx) => `
                  <div class="md-card-high p-2.5 rounded-lg flex flex-wrap items-center justify-between gap-2">
                    <div class="min-w-0 flex-1">
                      <div class="font-bold" style="color: var(--md-primary);">${esc(w.label)} <span class="md-badge-secondary px-1.5 py-0.5 text-[10px] ml-1">F${w.force} | Perc ${w.force * 2}d6</span></div>
                      <div class="md-body-sm">${esc(w.task)}</div>
                    </div>
                    <div class="flex items-center gap-1 shrink-0">
                      <span class="font-bold" style="color: var(--md-tertiary);">${w.hoursLeft}h</span>
                      <button type="button" onclick="SR5AllyHomunculus.modCounter('watchers', ${idx}, 'hoursLeft', -1, 0, 24)" class="md-btn-outlined py-0 px-2 text-[10px]" style="height:24px;">-1h</button>
                      <button type="button" onclick="SR5AllyHomunculus.removeItem('watchers', ${idx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
                    </div>
                  </div>
                `).join("") || '<div class="md-body-sm">No active Watchers (SG p. 124: lasts net hits hours, Assensing/Perception = Force x 2).</div>'}
              </div>
            </div>
          ` : ''}
        ` : ''}
      </section>
    `;
  }

  return {
    togglePanel,
    setTab,
    setDraft,
    addAlly,
    addHomunculus,
    addWatcher,
    modCounter,
    removeItem,
    renderPanel
  };
})();
