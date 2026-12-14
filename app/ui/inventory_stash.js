/**
 * SIXTH WORLD NEXUS UI - PHASE 2 MODULE: INVENTORY CONTAINERS, STASH LOCATIONS & LOADOUT LINKS
 * 100% Offline (file:///), zero external dependencies.
 */
window.SR5InventoryStash = (function() {
  let isExpanded = true;
  let draftName = "";
  let draftKind = "location";
  let draftLink = "";
  let draftLoadout = "";
  let activeFilterLoc = "all";

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escJs(s) {
    return window.escJs ? window.escJs(s) : esc(String(s ?? "").replace(/\\/g, "\\\\").replace(/'/g, "\\'"));
  }

  function rerender() {
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  function ensureStore(state) {
    if (!state || typeof state !== "object") return { locations: [], itemAssignments: {} };
    if (!Array.isArray(state.stashLocations)) {
      state.stashLocations = [
        { id: "loc_backpack", name: "Backpack", kind: "backpack", link: "Carried / Pack", loadout: "" },
        { id: "loc_stash", name: "Safehouse / Stash", kind: "location", link: "", loadout: "" }
      ];
    }
    if (!state.stashAssignments || typeof state.stashAssignments !== "object") {
      state.stashAssignments = {};
    }
    return { locations: state.stashLocations, assignments: state.stashAssignments };
  }

  function getLinkOptions(state) {
    const opts = [];
    const lifestyles = Array.isArray(state?.lifestyles) ? state.lifestyles : [];
    lifestyles.forEach((ls, i) => {
      const nm = ls?.name || ls?.lifestyle || `Lifestyle #${i + 1}`;
      opts.push({ value: `lifestyle:${nm}`, label: `Lifestyle: ${nm}` });
    });
    const vehicles = Array.isArray(state?.vehicles) ? state.vehicles : [];
    vehicles.forEach((v, i) => {
      const nm = v?.customName || v?.name || `Vehicle #${i + 1}`;
      opts.push({ value: `vehicle:${nm}`, label: `Vehicle: ${nm}` });
    });
    return opts;
  }

  function getLoadoutNames(state) {
    const presets = ["Civil / Social", "Full Combat", "Stealth Infiltration"];
    const candidates = [
      state?.loadouts,
      state?.playLoadouts,
      state?.combatLoadouts,
      state?.quickLoadouts,
      state?.kits
    ];
    const found = [];
    for (const raw of candidates) {
      if (Array.isArray(raw)) {
        raw.forEach((x, i) => {
          const nm = typeof x === "string" ? x : (x?.label || x?.name || x?.title || `Loadout #${i + 1}`);
          if (nm && !found.includes(nm)) found.push(nm);
        });
      } else if (raw && typeof raw === "object") {
        Object.keys(raw).forEach(k => {
          if (k && !found.includes(k)) found.push(k);
        });
      }
    }
    for (const p of presets) {
      if (!found.includes(p)) found.push(p);
    }
    return found;
  }

  function collectItems(state) {
    const items = [];
    (state?.weapons || []).forEach((w, i) => {
      items.push({ key: `weapon:${i}`, name: w?.customName || w?.name || `Weapon #${i + 1}`, group: "Weapon" });
    });
    (state?.armors || []).forEach((a, i) => {
      items.push({ key: `armor:${i}`, name: a?.customName || a?.name || `Armor #${i + 1}`, group: "Armor" });
    });
    (state?.gear || []).forEach((g, i) => {
      items.push({ key: `gear:${i}`, name: g?.customName || g?.name || `Gear #${i + 1}`, group: "Gear" });
    });
    return items;
  }

  function togglePanel() {
    isExpanded = !isExpanded;
    rerender();
  }

  function setDraftField(field, val) {
    if (field === "name") draftName = String(val ?? "");
    else if (field === "kind") draftKind = String(val ?? "location");
    else if (field === "link") draftLink = String(val ?? "");
    else if (field === "loadout") draftLoadout = String(val ?? "");
  }

  function setFilterLoc(locId) {
    activeFilterLoc = String(locId || "all");
    rerender();
  }

  function addLocation() {
    const state = window.AppStore?.state;
    if (!state) return;
    const { locations } = ensureStore(state);
    const cleanName = String(draftName || "").trim();
    const fallbackName = draftLink ? draftLink.split(":")[1] || draftLink : `Place #${locations.length + 1}`;
    const finalName = cleanName || fallbackName;
    const id = "loc_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6);
    locations.push({
      id,
      name: finalName,
      kind: draftKind || "location",
      link: draftLink || "",
      loadout: draftLoadout || ""
    });
    draftName = "";
    rerender();
  }

  function removeLocation(locId) {
    const state = window.AppStore?.state;
    if (!state) return;
    const { locations, assignments } = ensureStore(state);
    const idx = locations.findIndex(l => l.id === locId);
    if (idx !== -1) locations.splice(idx, 1);
    Object.keys(assignments).forEach(k => {
      if (assignments[k]?.locId === locId) delete assignments[k];
    });
    if (activeFilterLoc === locId) activeFilterLoc = "all";
    rerender();
  }

  function setLocationLoadout(locId, loadoutName) {
    const state = window.AppStore?.state;
    if (!state) return;
    const { locations } = ensureStore(state);
    const loc = locations.find(l => l.id === locId);
    if (loc) {
      loc.loadout = String(loadoutName || "");
      rerender();
    }
  }

  function setLocationLink(locId, linkVal) {
    const state = window.AppStore?.state;
    if (!state) return;
    const { locations } = ensureStore(state);
    const loc = locations.find(l => l.id === locId);
    if (loc) {
      loc.link = String(linkVal || "");
      rerender();
    }
  }

  function assignItem(itemKey, locId, loadoutName) {
    const state = window.AppStore?.state;
    if (!state) return;
    const { assignments } = ensureStore(state);
    const prev = assignments[itemKey] || { locId: "", loadout: "" };
    assignments[itemKey] = {
      locId: locId !== undefined ? String(locId) : prev.locId,
      loadout: loadoutName !== undefined ? String(loadoutName) : prev.loadout
    };
    rerender();
  }

  function renderPanel(state) {
    const { locations, assignments } = ensureStore(state || {});
    const linkOpts = getLinkOptions(state || {});
    const loadouts = getLoadoutNames(state || {});
    const items = collectItems(state || {});

    const filteredItems = items.filter(it => {
      if (activeFilterLoc === "all") return true;
      if (activeFilterLoc === "unassigned") return !(assignments[it.key]?.locId);
      return assignments[it.key]?.locId === activeFilterLoc;
    });

    return `
      <div class="pt-3 mt-3 border-t md-divider space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onclick="SR5InventoryStash.togglePanel()" class="flex items-center gap-2.5 text-left bg-transparent border-0 cursor-pointer py-0.5 px-0 text-inherit min-w-0">
            <span class="md-icon-btn w-6 h-6 mono text-xs font-bold shrink-0 self-center">${isExpanded ? "v" : ">"}</span>
            <div class="min-w-0">
              <span class="md-overline block leading-tight">Storage, Stashes &amp; Loadouts</span>
              <div class="text-sm font-bold leading-snug">Inventory Places, Vehicles &amp; Lifestyles</div>
            </div>
          </button>
          <div class="flex flex-wrap items-center gap-2 mono text-xs shrink-0">
            <span class="md-badge-secondary px-2.5 py-1 font-semibold">${locations.length} Place${locations.length === 1 ? "" : "s"}</span>
            <span class="md-badge-primary px-2.5 py-1 font-bold">${items.length} Item${items.length === 1 ? "" : "s"}</span>
          </div>
        </div>

        ${isExpanded ? `
          <!-- SKAPA NY PLATS / BEHÅLLARE -->
          <div class="md-card-inner p-3.5 space-y-2.5 text-xs">
            <span class="md-overline block">Create Named Place or Linked Stash</span>
            <div class="flex flex-wrap items-center gap-2">
              <input type="text"
                     value="${esc(draftName)}"
                     oninput="SR5InventoryStash.setDraftField('name', this.value)"
                     placeholder="Place name (e.g. Backpack, Trunk, Safehouse)"
                     class="md-input py-1 px-2.5 text-xs flex-1 min-w-[180px]" />
              <select onchange="SR5InventoryStash.setDraftField('link', this.value)" class="md-select py-1 text-xs mono">
                <option value="">Standalone / Custom Place</option>
                ${linkOpts.map(o => `<option value="${esc(o.value)}" ${draftLink === o.value ? "selected" : ""}>${esc(o.label)}</option>`).join("")}
              </select>
              <select onchange="SR5InventoryStash.setDraftField('loadout', this.value)" class="md-select py-1 text-xs mono">
                <option value="">Any Loadout</option>
                ${loadouts.map(ld => `<option value="${esc(ld)}" ${draftLoadout === ld ? "selected" : ""}>Loadout: ${esc(ld)}</option>`).join("")}
              </select>
              <button type="button" onclick="SR5InventoryStash.addLocation()" class="md-btn-filled py-1 px-3 text-xs">+ Add Place</button>
            </div>

            <!-- AKTIVA PLATSER -->
            <div class="space-y-1.5 pt-2 border-t md-divider">
              ${locations.map(loc => {
                const count = items.filter(it => assignments[it.key]?.locId === loc.id).length;
                return `
                  <div class="md-card-high px-3 py-2 rounded-xl flex flex-wrap items-center justify-between gap-2 mono">
                    <div class="min-w-0">
                      <span class="font-bold" style="color: var(--md-primary);">${esc(loc.name)}</span>
                      <span class="md-badge-secondary px-2 py-0.5 text-[11px] ml-1.5">${count} items</span>
                      ${loc.link ? `<span class="md-badge-tertiary px-2 py-0.5 text-[11px] ml-1">${esc(loc.link)}</span>` : ""}
                      ${loc.loadout ? `<span class="md-badge-primary px-2 py-0.5 text-[11px] ml-1">${esc(loc.loadout)}</span>` : ""}
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5">
                      <select onchange="SR5InventoryStash.setLocationLink('${escJs(loc.id)}', this.value)" class="md-select py-0.5 text-[11px] mono">
                        <option value="">No Link</option>
                        ${linkOpts.map(o => `<option value="${esc(o.value)}" ${loc.link === o.value ? "selected" : ""}>${esc(o.label)}</option>`).join("")}
                      </select>
                      <select onchange="SR5InventoryStash.setLocationLoadout('${esc(loc.id)}', this.value)" class="md-select py-0.5 text-[11px] mono">
                        <option value="">All Loadouts</option>
                        ${loadouts.map(ld => `<option value="${esc(ld)}" ${loc.loadout === ld ? "selected" : ""}>${esc(ld)}</option>`).join("")}
                      </select>
                      <button type="button" onclick="SR5InventoryStash.removeLocation('${esc(loc.id)}')" class="md-icon-btn w-6 h-6 text-xs">X</button>
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          </div>

          <!-- TILLDELA UTRUSTNING TILL PLATS & LOADOUT -->
          <div class="md-card-inner p-3.5 space-y-2.5 text-xs">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="md-overline">Assign Gear to Place &amp; Loadout</span>
              <select onchange="SR5InventoryStash.setFilterLoc(this.value)" class="md-select py-1 text-xs mono">
                <option value="all" ${activeFilterLoc === "all" ? "selected" : ""}>Show All (${items.length})</option>
                <option value="unassigned" ${activeFilterLoc === "unassigned" ? "selected" : ""}>Unassigned</option>
                ${locations.map(l => `<option value="${esc(l.id)}" ${activeFilterLoc === l.id ? "selected" : ""}>${esc(l.name)}</option>`).join("")}
              </select>
            </div>

            ${filteredItems.length ? `
              <div class="space-y-1.5">
                ${filteredItems.map(it => {
                  const cur = assignments[it.key] || { locId: "", loadout: "" };
                  return `
                    <div class="md-card-high px-3 py-2 rounded-xl flex flex-wrap items-center justify-between gap-2 mono">
                      <div class="min-w-0">
                        <span class="font-semibold">${esc(it.name)}</span>
                        <span class="md-body-sm ml-1.5">[${esc(it.group)}]</span>
                      </div>
                      <div class="flex flex-wrap items-center gap-1.5">
                        <select onchange="SR5InventoryStash.assignItem('${esc(it.key)}', this.value, undefined)" class="md-select py-0.5 text-[11px] mono">
                          <option value="" ${!cur.locId ? "selected" : ""}>No Place</option>
                          ${locations.map(l => `<option value="${esc(l.id)}" ${cur.locId === l.id ? "selected" : ""}>${esc(l.name)}</option>`).join("")}
                        </select>
                        <select onchange="SR5InventoryStash.assignItem('${esc(it.key)}', undefined, this.value)" class="md-select py-0.5 text-[11px] mono">
                          <option value="" ${!cur.loadout ? "selected" : ""}>Any Loadout</option>
                          ${loadouts.map(ld => `<option value="${esc(ld)}" ${cur.loadout === ld ? "selected" : ""}>${esc(ld)}</option>`).join("")}
                        </select>
                      </div>
                    </div>
                  `;
                }).join("")}
              </div>
            ` : `<div class="md-body-sm">No gear items match the selected filter.</div>`}
          </div>
        ` : ""}
      </div>
    `;
  }

  return {
    renderPanel,
    togglePanel,
    setDraftField,
    setFilterLoc,
    addLocation,
    removeLocation,
    setLocationLoadout,
    setLocationLink,
    assignItem
  };
})();
