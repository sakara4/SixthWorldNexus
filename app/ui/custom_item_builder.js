/**
 * SIXTH WORLD NEXUS UI - PHASE 4: CUSTOM ITEM & HOMEBREW CREATOR (window.SR5CustomItemBuilder)
 * Offline form builder for custom weapons, armor, gear, qualities & campaign rewards
 * with live SR5Registry injection and custom_items.json export/import.
 */
window.SR5CustomItemBuilder = (function() {
  const STORAGE_KEY = "chummernext_custom_items_v1";

  function escJs(s) {
    return window.escJs ? window.escJs(s) : String(s ?? "").replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/"/g, "&quot;");
  }

  const WEAPON_CATS = ["Heavy Pistols", "Light Pistols", "Submachine Guns", "Assault Rifles", "Shotguns", "Sniper Rifles", "Heavy Weapons", "Blades", "Clubs", "Exotic Melee Weapon", "Exotic Ranged Weapon"];
  const GEAR_CATS   = ["Custom Gear", "Campaign Reward", "Electronics", "Tools", "Magical Supplies", "Survival Gear", "Security Devices"];

  let items = [];
  let activeKind = "weapon"; // weapon | armor | gear | quality
  let editingId = null;

  let draft = {
    name: "",
    // Weapon
    wType: "Ranged", wCategory: "Heavy Pistols", damage: "8P", ap: "-1", accuracy: "6", mode: "SA", rc: "1", ammo: "15(c)", reach: "0",
    // Armor
    armorVal: "12", capacity: "8",
    // Gear
    gCategory: "Campaign Reward", rating: "1",
    // Quality
    qCategory: "Positive", karma: "5", qBonusType: "none", qBonusVal: "1", qBonusTarget: "",
    // Common
    avail: "8R", cost: "1000", notes: ""
  };

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) items = parsed;
      }
    } catch (_) {}
  }

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch (_) {}
  }

  load();

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function mapKindToDb(kind) {
    if (kind === "weapon")  return { domain: "weapons",   col: "weapons",   stateKey: "weapons" };
    if (kind === "armor")   return { domain: "armor",     col: "armors",    stateKey: "armors" };
    if (kind === "quality") return { domain: "qualities", col: "qualities", stateKey: "qualities" };
    return { domain: "gear", col: "gears", stateKey: "gear" };
  }

  function toRegistryRecord(entry) {
    const base = {
      id: entry.id,
      name: entry.name,
      source: "HB",
      page: "Custom",
      _homebrew: true,
      notes: entry.notes || ""
    };
    if (entry.kind === "weapon") {
      return {
        ...base,
        type: entry.wType || "Ranged",
        category: entry.wCategory || "Heavy Pistols",
        damage: entry.damage || "8P",
        ap: String(entry.ap ?? "0"),
        accuracy: String(entry.accuracy || "5"),
        mode: entry.wType === "Melee" ? "0" : (entry.mode || "SA"),
        rc: String(entry.rc || "0"),
        ammo: entry.wType === "Melee" ? "0" : (entry.ammo || "15(c)"),
        reach: Number(entry.reach || 0),
        avail: String(entry.avail || "8R"),
        cost: Number(entry.cost || 0)
      };
    }
    if (entry.kind === "armor") {
      return {
        ...base,
        category: "Armor",
        armor: String(entry.armorVal || "12"),
        armorcapacity: String(entry.capacity || "8"),
        avail: String(entry.avail || "8"),
        cost: Number(entry.cost || 0)
      };
    }
    if (entry.kind === "quality") {
      const kAbs = Math.abs(Number(entry.karma || 5));
      const kVal = entry.qCategory === "Negative" ? -kAbs : kAbs;
      const bonus = {};
      const bv = Number(entry.qBonusVal || 1);
      if (entry.qBonusType === "armor") bonus.armor = bv;
      else if (entry.qBonusType === "init") bonus.initiative = bv;
      else if (entry.qBonusType === "phys_limit") bonus.physicallimit = bv;
      else if (entry.qBonusType === "ment_limit") bonus.mentallimit = bv;
      else if (entry.qBonusType === "soc_limit") bonus.sociallimit = bv;
      else if (entry.qBonusType === "skill" && entry.qBonusTarget) bonus.specificskill = { name: entry.qBonusTarget, bonus: bv };
      return {
        ...base,
        category: entry.qCategory || "Positive",
        karma: kVal,
        limit: 1,
        bonus
      };
    }
    return {
      ...base,
      category: entry.gCategory || "Custom Gear",
      rating: Number(entry.rating || 1),
      avail: String(entry.avail || "4"),
      cost: Number(entry.cost || 0)
    };
  }

  function syncAllToRegistry() {
    if (!window.SR5Registry?.registerCustomItem) return;
    for (const entry of items) {
      const m = mapKindToDb(entry.kind);
      window.SR5Registry.registerCustomItem(m.domain, m.col, toRegistryRecord(entry));
    }
  }

  // Register immediately if registry already initialized
  if (window.SR5Registry?.isReady) syncAllToRegistry();

  function ensureModalDOM() {
    if (document.getElementById("sr5-homebrew-modal")) return;
    const m = document.createElement("div");
    m.id = "sr5-homebrew-modal";
    m.className = "fixed inset-0 z-50 hidden flex items-center justify-center p-4";
    m.style.backgroundColor = "rgba(12, 14, 19, 0.84)";
    m.innerHTML = `
      <div class="md-dialog max-w-6xl w-full max-h-[88vh] flex flex-col">
        <div class="px-5 py-3.5 flex items-center justify-between border-b md-divider" style="background-color: var(--md-surface-container);">
          <div>
            <h3 class="md-headline">Homebrew Items</h3>
          </div>
          <button type="button" onclick="SR5CustomItemBuilder.close()" class="md-btn-outlined py-1 px-3">Close</button>
        </div>
        <div id="sr5-homebrew-body" class="p-5 overflow-y-auto" style="background-color: var(--md-surface);"></div>
      </div>
    `;
    document.body.appendChild(m);
  }

  function open() {
    ensureModalDOM();
    syncAllToRegistry();
    document.getElementById("sr5-homebrew-modal").classList.remove("hidden");
    renderModalBody();
  }

  function close() {
    const m = document.getElementById("sr5-homebrew-modal");
    if (m) m.classList.add("hidden");
  }

  function setKind(k) {
    activeKind = ["weapon", "armor", "gear", "quality"].includes(k) ? k : "weapon";
    editingId = null;
    renderModalBody();
  }

  function setDraft(field, val) {
    draft[field] = String(val ?? "");
    if (field === "wType" || field === "qBonusType" || field === "qCategory") renderModalBody();
  }

  function saveItem() {
    const nm = (draft.name || "").trim();
    if (!nm) return;
    const entry = {
      ...draft,
      id: editingId || ("hb_" + Date.now()),
      kind: activeKind,
      name: nm
    };
    const m = mapKindToDb(entry.kind);
    if (editingId) {
      const idx = items.findIndex(x => x.id === editingId);
      if (idx >= 0) items[idx] = entry;
      else items.unshift(entry);
      editingId = null;
    } else {
      items.unshift(entry);
    }
    if (window.SR5Registry?.registerCustomItem) {
      window.SR5Registry.registerCustomItem(m.domain, m.col, toRegistryRecord(entry));
    }
    draft.name = "";
    draft.notes = "";
    save();
    if (window.SR5QuickRules?.invalidateIndex) window.SR5QuickRules.invalidateIndex();
    renderModalBody();
    if (window.AppStore) window.AppStore.update(() => {});
  }

  function editItem(idx) {
    const it = items[idx];
    if (!it) return;
    activeKind = it.kind || "gear";
    editingId = it.id;
    draft = { ...draft, ...it };
    renderModalBody();
  }

  function deleteItem(idx) {
    const it = items[idx];
    if (!it) return;
    const m = mapKindToDb(it.kind);
    if (window.SR5Registry?.removeCustomItem) {
      window.SR5Registry.removeCustomItem(m.domain, m.col, it.id);
    }
    items.splice(idx, 1);
    if (editingId === it.id) editingId = null;
    save();
    if (window.SR5QuickRules?.invalidateIndex) window.SR5QuickRules.invalidateIndex();
    renderModalBody();
    if (window.AppStore) window.AppStore.update(() => {});
  }

  function giveToActiveRunner(idx) {
    const it = items[idx];
    if (!it || !window.AppStore) return;
    syncAllToRegistry();
    window.AppStore.update(c => {
      if (it.kind === "weapon") {
        (c.weapons = c.weapons || []).push({ id: it.id, name: it.name, ammoType: "Regular Ammo", wireless: true, accessories: [] });
      } else if (it.kind === "armor") {
        (c.armors = c.armors || []).push({ id: it.id, name: it.name, rating: 1, equipped: true, mods: [] });
      } else if (it.kind === "quality") {
        (c.qualities = c.qualities || []).push({ id: it.id, name: it.name, rating: 1 });
      } else {
        (c.gear = c.gear || []).push({ id: it.id, name: it.name, rating: Number(it.rating || 1), qty: 1, children: [] });
      }
    });
    renderModalBody();
  }

  function exportJson() {
    const payload = { format: "SixthWorldNexus.CustomItems.v1", exportedAt: new Date().toISOString(), items };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "custom_items.json";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function importJson(inputEl) {
    const file = inputEl?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(String(ev.target.result || "{}"));
        const list = Array.isArray(data.items) ? data.items : (Array.isArray(data) ? data : []);
        if (!list.length) throw new Error("No items array found.");
        list.forEach(entry => {
          if (!entry || !entry.name) return;
          const clean = { ...entry, id: entry.id || ("hb_" + Date.now() + Math.random()), kind: entry.kind || "gear" };
          const exIdx = items.findIndex(x => x.id === clean.id);
          if (exIdx >= 0) items[exIdx] = clean;
          else items.unshift(clean);
        });
        save();
        syncAllToRegistry();
        if (window.SR5QuickRules?.invalidateIndex) window.SR5QuickRules.invalidateIndex();
        renderModalBody();
        if (window.AppStore) window.AppStore.update(() => {});
      } catch (err) {
        alert("Could not import custom_items.json: " + err.message);
      }
      inputEl.value = "";
    };
    reader.readAsText(file);
  }

  function summarizeItem(it) {
    if (it.kind === "weapon") return `${it.wCategory} | DV ${it.damage} | AP ${it.ap} | Acc ${it.accuracy} | Avail ${it.avail} | ${Number(it.cost || 0).toLocaleString()}¥`;
    if (it.kind === "armor")  return `Armor ${it.armorVal} | Cap ${it.capacity} | Avail ${it.avail} | ${Number(it.cost || 0).toLocaleString()}¥`;
    if (it.kind === "quality") return `${it.qCategory} | ${it.karma}K${it.qBonusType !== 'none' ? ` | +${it.qBonusVal} ${it.qBonusType}` : ''}`;
    return `${it.gCategory} | R${it.rating} | Avail ${it.avail} | ${Number(it.cost || 0).toLocaleString()}¥`;
  }

  function renderModalBody() {
    const body = document.getElementById("sr5-homebrew-body");
    if (!body) return;
    const activeRunnerName = window.AppStore?.state?.name || "Active Runner";

    body.innerHTML = `
      <div class="gm-split-main">
        <!-- LEFT: FORM BUILDER -->
        <section class="min-w-0 md-card p-5 space-y-4 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b md-divider">
            <div class="flex flex-wrap gap-1.5">
              ${[
                { id: "weapon",  label: "Weapon" },
                { id: "armor",   label: "Armor" },
                { id: "gear",    label: "Gear / Reward" },
                { id: "quality", label: "Quality" }
              ].map(t => `
                <button type="button" onclick="SR5CustomItemBuilder.setKind('${escJs(t.id)}')" class="md-chip ${activeKind === t.id ? 'selected' : ''}">
                  ${activeKind === t.id ? '&#10003; ' : ''}${t.label}
                </button>
              `).join("")}
            </div>
            <span class="md-body-sm mono">Auto-synced into live SR5 Catalog!</span>
          </div>

          <div class="space-y-3">
            <div>
              <label class="md-overline block mb-1">Item Name</label>
              <input type="text" value="${esc(draft.name)}" oninput="SR5CustomItemBuilder.setDraft('name', this.value)" placeholder="e.g. Custom Smart-Katana, Renraku Prototype Jacket, Street Legend..." class="md-input w-full py-1.5" />
            </div>

            ${activeKind === "weapon" ? `
              <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <div>
                  <label class="md-overline block mb-1">Type</label>
                  <select onchange="SR5CustomItemBuilder.setDraft('wType', this.value)" class="md-select w-full py-1.5 text-xs">
                    <option value="Ranged" ${draft.wType === 'Ranged' ? 'selected' : ''}>Ranged</option>
                    <option value="Melee" ${draft.wType === 'Melee' ? 'selected' : ''}>Melee</option>
                  </select>
                </div>
                <div>
                  <label class="md-overline block mb-1">Category</label>
                  <select onchange="SR5CustomItemBuilder.setDraft('wCategory', this.value)" class="md-select w-full py-1.5 text-xs">
                    ${WEAPON_CATS.map(c => `<option value="${esc(c)}" ${draft.wCategory === c ? 'selected' : ''}>${esc(c)}</option>`).join("")}
                  </select>
                </div>
                <div>
                  <label class="md-overline block mb-1">Damage (e.g. 9P, 8S)</label>
                  <input type="text" value="${esc(draft.damage)}" oninput="SR5CustomItemBuilder.setDraft('damage', this.value)" class="md-input w-full py-1.5 mono font-bold" />
                </div>
                <div>
                  <label class="md-overline block mb-1">AP</label>
                  <input type="text" value="${esc(draft.ap)}" oninput="SR5CustomItemBuilder.setDraft('ap', this.value)" class="md-input w-full py-1.5 mono font-bold" />
                </div>
                <div>
                  <label class="md-overline block mb-1">Accuracy</label>
                  <input type="number" min="1" max="15" value="${esc(draft.accuracy)}" oninput="SR5CustomItemBuilder.setDraft('accuracy', this.value)" class="md-input w-full py-1.5 mono font-bold" />
                </div>
                ${draft.wType === "Melee" ? `
                  <div>
                    <label class="md-overline block mb-1">Reach</label>
                    <input type="number" min="0" max="5" value="${esc(draft.reach)}" oninput="SR5CustomItemBuilder.setDraft('reach', this.value)" class="md-input w-full py-1.5 mono font-bold" />
                  </div>
                ` : `
                  <div>
                    <label class="md-overline block mb-1">Mode (SA/BF/FA)</label>
                    <input type="text" value="${esc(draft.mode)}" oninput="SR5CustomItemBuilder.setDraft('mode', this.value)" class="md-input w-full py-1.5 mono" />
                  </div>
                  <div>
                    <label class="md-overline block mb-1">RC</label>
                    <input type="number" min="0" max="10" value="${esc(draft.rc)}" oninput="SR5CustomItemBuilder.setDraft('rc', this.value)" class="md-input w-full py-1.5 mono font-bold" />
                  </div>
                  <div>
                    <label class="md-overline block mb-1">Ammo (e.g. 30(c))</label>
                    <input type="text" value="${esc(draft.ammo)}" oninput="SR5CustomItemBuilder.setDraft('ammo', this.value)" class="md-input w-full py-1.5 mono" />
                  </div>
                `}
              </div>
            ` : ''}

            ${activeKind === "armor" ? `
              <div class="grid grid-cols-2 gap-2">
                <div>
                  <label class="md-overline block mb-1">Armor (e.g. 14 or +2)</label>
                  <input type="text" value="${esc(draft.armorVal)}" oninput="SR5CustomItemBuilder.setDraft('armorVal', this.value)" class="md-input w-full py-1.5 mono font-bold" />
                </div>
                <div>
                  <label class="md-overline block mb-1">Mod Capacity</label>
                  <input type="number" min="0" max="24" value="${esc(draft.capacity)}" oninput="SR5CustomItemBuilder.setDraft('capacity', this.value)" class="md-input w-full py-1.5 mono font-bold" />
                </div>
              </div>
            ` : ''}

            ${activeKind === "gear" ? `
              <div class="grid grid-cols-2 gap-2">
                <div>
                  <label class="md-overline block mb-1">Category</label>
                  <select onchange="SR5CustomItemBuilder.setDraft('gCategory', this.value)" class="md-select w-full py-1.5 text-xs">
                    ${GEAR_CATS.map(c => `<option value="${esc(c)}" ${draft.gCategory === c ? 'selected' : ''}>${esc(c)}</option>`).join("")}
                  </select>
                </div>
                <div>
                  <label class="md-overline block mb-1">Rating</label>
                  <input type="number" min="1" max="12" value="${esc(draft.rating)}" oninput="SR5CustomItemBuilder.setDraft('rating', this.value)" class="md-input w-full py-1.5 mono font-bold" />
                </div>
              </div>
            ` : ''}

            ${activeKind === "quality" ? `
              <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <div>
                  <label class="md-overline block mb-1">Quality Type</label>
                  <select onchange="SR5CustomItemBuilder.setDraft('qCategory', this.value)" class="md-select w-full py-1.5 text-xs">
                    <option value="Positive" ${draft.qCategory === 'Positive' ? 'selected' : ''}>Positive</option>
                    <option value="Negative" ${draft.qCategory === 'Negative' ? 'selected' : ''}>Negative</option>
                  </select>
                </div>
                <div>
                  <label class="md-overline block mb-1">Karma Value</label>
                  <input type="number" min="1" max="35" value="${esc(draft.karma)}" oninput="SR5CustomItemBuilder.setDraft('karma', this.value)" class="md-input w-full py-1.5 mono font-bold" />
                </div>
                <div>
                  <label class="md-overline block mb-1">Mechanical Bonus</label>
                  <select onchange="SR5CustomItemBuilder.setDraft('qBonusType', this.value)" class="md-select w-full py-1.5 text-xs">
                    <option value="none" ${draft.qBonusType === 'none' ? 'selected' : ''}>Narrative / Custom</option>
                    <option value="armor" ${draft.qBonusType === 'armor' ? 'selected' : ''}>+ Armor</option>
                    <option value="init" ${draft.qBonusType === 'init' ? 'selected' : ''}>+ Initiative</option>
                    <option value="phys_limit" ${draft.qBonusType === 'phys_limit' ? 'selected' : ''}>+ Physical Limit</option>
                    <option value="ment_limit" ${draft.qBonusType === 'ment_limit' ? 'selected' : ''}>+ Mental Limit</option>
                    <option value="soc_limit" ${draft.qBonusType === 'soc_limit' ? 'selected' : ''}>+ Social Limit</option>
                    <option value="skill" ${draft.qBonusType === 'skill' ? 'selected' : ''}>+ Dice to Specific Skill</option>
                  </select>
                </div>
              </div>
              ${draft.qBonusType !== "none" ? `
                <div class="grid grid-cols-2 gap-2">
                  <div>
                    <label class="md-overline block mb-1">Bonus Amount</label>
                    <input type="number" min="-4" max="6" value="${esc(draft.qBonusVal)}" oninput="SR5CustomItemBuilder.setDraft('qBonusVal', this.value)" class="md-input w-full py-1.5 mono font-bold" />
                  </div>
                  ${draft.qBonusType === "skill" ? `
                    <div>
                      <label class="md-overline block mb-1">Target Skill Name</label>
                      <input type="text" value="${esc(draft.qBonusTarget)}" oninput="SR5CustomItemBuilder.setDraft('qBonusTarget', this.value)" placeholder="e.g. Pistols, Hacking, Con..." class="md-input w-full py-1.5" />
                    </div>
                  ` : ''}
                </div>
              ` : ''}
            ` : ''}

            ${activeKind !== "quality" ? `
              <div class="grid grid-cols-2 gap-2">
                <div>
                  <label class="md-overline block mb-1">Availability (e.g. 8R, 12F)</label>
                  <input type="text" value="${esc(draft.avail)}" oninput="SR5CustomItemBuilder.setDraft('avail', this.value)" class="md-input w-full py-1.5 mono font-bold" />
                </div>
                <div>
                  <label class="md-overline block mb-1">Cost (&yen;)</label>
                  <input type="number" min="0" step="50" value="${esc(draft.cost)}" oninput="SR5CustomItemBuilder.setDraft('cost', this.value)" class="md-input w-full py-1.5 mono font-bold" />
                </div>
              </div>
            ` : ''}

            <div>
              <label class="md-overline block mb-1">Description / Special Rules</label>
              <textarea rows="2" oninput="SR5CustomItemBuilder.setDraft('notes', this.value)" placeholder="Lore, campaign origin, or special tabletop rules..." class="md-input w-full text-xs">${esc(draft.notes)}</textarea>
            </div>

            <button type="button" onclick="SR5CustomItemBuilder.saveItem()" class="md-btn-filled w-full py-2">
              ${editingId ? 'Save Changes to Custom Item' : '+ Create &amp; Register Custom Item'}
            </button>
          </div>
        </section>

        <!-- RIGHT: SAVED CUSTOM ITEMS LIBRARY & JSON EXPORT/IMPORT -->
        <aside class="min-w-0 md-card p-5 space-y-3 text-xs">
          <div class="flex items-center justify-between gap-2 pb-2 border-b md-divider">
            <div>
              <span class="md-overline">Local Homebrew Library</span>
              <h3 class="md-title">Custom Items (${items.length})</h3>
            </div>
            <button type="button" onclick="SR5CustomItemBuilder.exportJson()" class="md-btn-outlined py-1 px-2.5 text-xs">Export .json</button>
          </div>

          <label class="md-btn-tonal w-full py-1.5 cursor-pointer">
            <span>Import custom_items.json</span>
            <input type="file" accept=".json" onchange="SR5CustomItemBuilder.importJson(this)" class="hidden" />
          </label>

          <div class="space-y-2 max-h-[420px] overflow-y-auto pr-1">
            ${items.map((it, idx) => `
              <div class="md-card-inner p-3 space-y-2">
                <div class="flex items-start justify-between gap-2">
                  <div class="min-w-0">
                    <span class="md-badge-secondary px-1.5 py-0.5 mono text-[10px] font-bold uppercase mr-1">${esc(it.kind)}</span>
                    <b class="text-sm">${esc(it.name)}</b>
                    <div class="md-body-sm mono mt-0.5">${esc(summarizeItem(it))}</div>
                    ${it.notes ? `<div class="md-body-sm mt-0.5">${esc(it.notes)}</div>` : ''}
                  </div>
                  <button type="button" onclick="SR5CustomItemBuilder.deleteItem(${idx})" class="md-icon-btn w-6 h-6 text-xs shrink-0">X</button>
                </div>
                <div class="flex flex-wrap items-center justify-between gap-1.5 pt-1.5 border-t md-divider">
                  <button type="button" onclick="SR5CustomItemBuilder.editItem(${idx})" class="md-btn-outlined py-0.5 px-2.5 text-[11px]">Edit</button>
                  <button type="button" onclick="SR5CustomItemBuilder.giveToActiveRunner(${idx})" class="md-btn-filled py-0.5 px-2.5 text-[11px]">+ Give to ${esc(activeRunnerName.slice(0, 14))}</button>
                </div>
              </div>
            `).join("") || '<div class="md-body-sm">No custom items created yet. Build a homebrew weapon, armor, reward, or quality on the left!</div>'}
          </div>
        </aside>
      </div>
    `;
  }

  return {
    open,
    close,
    setKind,
    setDraft,
    saveItem,
    editItem,
    deleteItem,
    giveToActiveRunner,
    exportJson,
    importJson,
    syncAllToRegistry
  };
})();
