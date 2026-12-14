/**
 * SIXTH WORLD NEXUS UI - PHASE 2 MODULE: SPIRITS, SPRITES & BOUND ENTITIES MANAGER
 * 100% Offline (file:///), zero external dependencies, no dice rollers.
 */
window.SR5BoundEntitiesView = (function() {
  let isExpanded = false;
  let draftType = "spirit"; // spirit | sprite
  let draftName = "Spirit of Fire";
  let draftForce = 6;
  let draftServices = 3;
  let draftBound = false;

  const SPIRIT_PRESETS = [
    "Spirit of Air", "Spirit of Beasts", "Spirit of Earth", "Spirit of Fire",
    "Spirit of Man", "Spirit of Water", "Watcher Spirit", "Guidance Spirit", "Task Spirit"
  ];
  const SPRITE_PRESETS = [
    "Courier Sprite", "Crack Sprite", "Data Sprite", "Fault Sprite", "Machine Sprite"
  ];

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function lookupEntityPowers(name) {
    const reg = window.SR5Registry;
    if (!reg || typeof reg.getByName !== "function") return [];
    const cr = reg.getByName("critters", "metatypes", name);
    if (!cr || !cr.powers?.power) return [];
    const arr = typeof reg.ensureArray === "function" ? reg.ensureArray(cr.powers.power) : [].concat(cr.powers.power);
    return arr.map(p => (typeof p === "object" ? String(p._val || p.name || "") : String(p || ""))).filter(Boolean).slice(0, 6);
  }

  function togglePanel() {
    isExpanded = !isExpanded;
    AppStore.update(() => {});
  }

  function setDraft(field, val) {
    if (field === "type") {
      draftType = val === "sprite" ? "sprite" : "spirit";
      draftName = draftType === "sprite" ? SPRITE_PRESETS[0] : SPIRIT_PRESETS[0];
    } else if (field === "name") {
      draftName = String(val || "");
    } else if (field === "force") {
      draftForce = Math.max(1, Math.min(15, parseInt(val, 10) || 6));
    } else if (field === "services") {
      draftServices = Math.max(1, Math.min(20, parseInt(val, 10) || 1));
    } else if (field === "bound") {
      draftBound = !draftBound;
    }
    AppStore.update(() => {});
  }

  function addEntity() {
    AppStore.update(st => {
      if (draftType === "sprite") {
        st.sprites = Array.isArray(st.sprites) ? st.sprites : [];
        st.sprites.push({
          name: draftName.trim() || "Fault Sprite",
          level: draftForce,
          tasks: draftServices,
          registered: draftBound,
          edgeUsed: 0
        });
      } else {
        st.spirits = Array.isArray(st.spirits) ? st.spirits : [];
        st.spirits.push({
          name: draftName.trim() || "Spirit of Fire",
          force: draftForce,
          services: draftServices,
          bound: draftBound,
          edgeUsed: 0
        });
      }
    });
  }

  function modCounter(listKey, idx, field, delta, minVal, maxVal) {
    AppStore.update(st => {
      const item = st?.[listKey]?.[idx];
      if (!item) return;
      const cur = Number(item[field] || 0);
      item[field] = Math.max(minVal, Math.min(maxVal, cur + (Number(delta) || 0)));
    });
  }

  function toggleFlag(listKey, idx, field) {
    AppStore.update(st => {
      const item = st?.[listKey]?.[idx];
      if (!item) return;
      item[field] = !item[field];
    });
  }

  function removeEntity(listKey, idx) {
    AppStore.update(st => {
      if (Array.isArray(st?.[listKey]) && idx >= 0 && idx < st[listKey].length) {
        st[listKey].splice(idx, 1);
      }
    });
  }

  function renderPanel(state, sheet) {
    const st = state || {};
    const spirits = Array.isArray(st.spirits) ? st.spirits : [];
    const sprites = Array.isArray(st.sprites) ? st.sprites : [];
    const totalCount = spirits.length + sprites.length;
    const cha = Number(sheet?.attrs?.CHA?.total ?? 1);
    const log = Number(sheet?.attrs?.LOG?.total ?? 1);
    const boundSpiritsCount = spirits.filter(s => s && s.bound).length;
    const regSpritesCount = sprites.filter(s => s && s.registered).length;
    const presets = draftType === "sprite" ? SPRITE_PRESETS : SPIRIT_PRESETS;

    return `
      <div class="pt-3 mt-3 border-t md-divider space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <button type="button" onclick="SR5BoundEntitiesView.togglePanel()" data-tip="Manage Bound/Unbound Spirits &amp; Registered/Compiled Sprites with Services/Tasks, Edge &amp; Powers." class="flex items-center gap-2 text-left bg-transparent border-0 cursor-pointer p-0 text-inherit min-w-0">
            <span class="md-icon-btn w-6 h-6 mono text-xs font-bold shrink-0">${isExpanded ? "v" : ">"}</span>
            <div class="min-w-0">
              <span class="md-overline block leading-tight">Conjuring &amp; Compiling</span>
              <div class="text-sm font-bold leading-snug">Spirits, Sprites &amp; Bound Entities</div>
            </div>
          </button>
          <div class="flex items-center gap-2 mono text-sm shrink-0">
            <span tabindex="0" class="${totalCount > 0 ? 'md-badge-primary' : 'md-badge-secondary'} px-3 py-1.5 font-bold" data-tip="Bound Spirits: ${boundSpiritsCount}/${cha} (max CHA) | Registered Sprites: ${regSpritesCount}/${log} (max LOG)">${totalCount} Active</span>
          </div>
        </div>

        ${isExpanded ? `
          <div class="md-card-inner p-3 space-y-2.5 text-xs mono">
            <div class="flex flex-wrap items-center gap-1.5">
              <button type="button" onclick="SR5BoundEntitiesView.setDraft('type', 'spirit')" class="md-chip py-0.5 px-2 text-xs ${draftType === 'spirit' ? 'selected' : ''}">Spirit</button>
              <button type="button" onclick="SR5BoundEntitiesView.setDraft('type', 'sprite')" class="md-chip py-0.5 px-2 text-xs ${draftType === 'sprite' ? 'selected' : ''}">Sprite</button>
              <select onchange="SR5BoundEntitiesView.setDraft('name', this.value)" class="md-select flex-1 min-w-[130px] py-1 text-xs">
                ${presets.map(p => `<option value="${esc(p)}" ${draftName === p ? 'selected' : ''}>${esc(p)}</option>`).join("")}
              </select>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              <label class="flex items-center gap-1"><span>${draftType === 'sprite' ? 'Lvl' : 'F'}:</span><input type="number" min="1" max="15" value="${draftForce}" onchange="SR5BoundEntitiesView.setDraft('force', this.value)" class="md-input w-12 py-0.5 text-center font-bold text-xs" /></label>
              <label class="flex items-center gap-1"><span>${draftType === 'sprite' ? 'Tasks' : 'Svc'}:</span><input type="number" min="1" max="20" value="${draftServices}" onchange="SR5BoundEntitiesView.setDraft('services', this.value)" class="md-input w-12 py-0.5 text-center font-bold text-xs" /></label>
              <button type="button" onclick="SR5BoundEntitiesView.setDraft('bound')" class="md-chip py-0 px-2 text-xs ${draftBound ? 'selected' : ''}" style="height:26px;">${draftType === 'sprite' ? (draftBound ? '&#10003; Registered' : 'Compiled') : (draftBound ? '&#10003; Bound' : 'Unbound')}</button>
              <button type="button" onclick="SR5BoundEntitiesView.addEntity()" class="md-btn-filled py-1 px-3 text-xs ml-auto">+ Add</button>
            </div>

            ${boundSpiritsCount > cha ? `<div class="md-badge-error px-2.5 py-1 rounded-lg font-semibold">Bound Spirits (${boundSpiritsCount}) exceed CHA (${cha}) limit!</div>` : ''}
            ${regSpritesCount > log ? `<div class="md-badge-error px-2.5 py-1 rounded-lg font-semibold">Registered Sprites (${regSpritesCount}) exceed LOG (${log}) limit!</div>` : ''}

            ${spirits.length ? `
              <div class="space-y-1.5 pt-1">
                <div class="md-overline">Spirits (${spirits.length})</div>
                ${spirits.map((sp, idx) => {
                  const f = Number(sp.force || 1);
                  const maxEdge = Math.max(1, Math.floor(f / 2));
                  const edgeLeft = Math.max(0, maxEdge - Number(sp.edgeUsed || 0));
                  const pwrs = lookupEntityPowers(sp.name);
                  return `
                    <div class="md-card-high p-2.5 rounded-lg space-y-1.5">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="min-w-0 flex-1">
                          <span class="font-bold" style="color: var(--md-primary);">${esc(sp.name)}</span>
                          <span class="md-body-sm ml-1">F${f} | Arm ${f * 2}</span>
                        </div>
                        <div class="flex items-center gap-1 shrink-0">
                          <button type="button" onclick="SR5BoundEntitiesView.toggleFlag('spirits', ${idx}, 'bound')" class="md-chip py-0 px-2 text-[11px] ${sp.bound ? 'selected' : ''}" style="height:22px;">${sp.bound ? 'Bound' : 'Unbound'}</button>
                          <button type="button" onclick="SR5BoundEntitiesView.removeEntity('spirits', ${idx})" class="md-icon-btn w-6 h-6 text-xs">&times;</button>
                        </div>
                      </div>
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="flex items-center gap-1">
                          <span>Services:</span>
                          <button type="button" onclick="SR5BoundEntitiesView.modCounter('spirits', ${idx}, 'services', -1, 0, 20)" class="md-icon-btn w-6 h-6 text-xs">-</button>
                          <span class="w-6 text-center font-bold">${Number(sp.services || 0)}</span>
                          <button type="button" onclick="SR5BoundEntitiesView.modCounter('spirits', ${idx}, 'services', 1, 0, 20)" class="md-icon-btn w-6 h-6 text-xs">+</button>
                        </div>
                        <div class="flex items-center gap-1" data-tip="Spirit Edge pool (Floor(Force/2) = ${maxEdge}).">
                          <span>Edge:</span>
                          <button type="button" onclick="SR5BoundEntitiesView.modCounter('spirits', ${idx}, 'edgeUsed', 1, 0, ${maxEdge})" class="md-icon-btn w-6 h-6 text-xs">-</button>
                          <span class="w-8 text-center font-bold">${edgeLeft}/${maxEdge}</span>
                          <button type="button" onclick="SR5BoundEntitiesView.modCounter('spirits', ${idx}, 'edgeUsed', -1, 0, ${maxEdge})" class="md-icon-btn w-6 h-6 text-xs">+</button>
                        </div>
                      </div>
                      ${pwrs.length ? `<div class="md-body-sm">Powers: ${esc(pwrs.join(", "))}</div>` : ''}
                    </div>
                  `;
                }).join("")}
              </div>
            ` : ''}

            ${sprites.length ? `
              <div class="space-y-1.5 pt-1">
                <div class="md-overline">Sprites (${sprites.length})</div>
                ${sprites.map((sr, idx) => {
                  const lvl = Number(sr.level || 1);
                  return `
                    <div class="md-card-high p-2.5 rounded-lg space-y-1.5">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="min-w-0 flex-1">
                          <span class="font-bold" style="color: var(--md-tertiary);">${esc(sr.name)}</span>
                          <span class="md-body-sm ml-1">Level ${lvl}</span>
                        </div>
                        <div class="flex items-center gap-1 shrink-0">
                          <button type="button" onclick="SR5BoundEntitiesView.toggleFlag('sprites', ${idx}, 'registered')" class="md-chip py-0 px-2 text-[11px] ${sr.registered ? 'selected' : ''}" style="height:22px;">${sr.registered ? 'Registered' : 'Compiled'}</button>
                          <button type="button" onclick="SR5BoundEntitiesView.removeEntity('sprites', ${idx})" class="md-icon-btn w-6 h-6 text-xs">&times;</button>
                        </div>
                      </div>
                      <div class="flex items-center gap-1">
                        <span>Tasks:</span>
                        <button type="button" onclick="SR5BoundEntitiesView.modCounter('sprites', ${idx}, 'tasks', -1, 0, 20)" class="md-icon-btn w-6 h-6 text-xs">-</button>
                        <span class="w-6 text-center font-bold">${Number(sr.tasks || 0)}</span>
                        <button type="button" onclick="SR5BoundEntitiesView.modCounter('sprites', ${idx}, 'tasks', 1, 0, 20)" class="md-icon-btn w-6 h-6 text-xs">+</button>
                      </div>
                    </div>
                  `;
                }).join("")}
              </div>
            ` : ''}

            ${totalCount === 0 ? '<div class="md-body-sm">No active Spirits or Sprites. Add one above or in Builder Tab 6.</div>' : ''}
          </div>
        ` : ''}
      </div>
    `;
  }

  return {
    renderPanel,
    togglePanel,
    setDraft,
    addEntity,
    modCounter,
    toggleFlag,
    removeEntity
  };
})();
