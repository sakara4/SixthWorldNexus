/**
 * SIXTH WORLD NEXUS UI - PHASE 2 MODULE: WEAPON EQUIP TOGGLE, LOADOUT LINKING & AUGMENTATION ALWAYS-EQUIPPED
 * 100% Offline (file:///), zero external dependencies.
 * Synced directly with SR5PlayLoadouts (state.loadouts) with uniform desktop/mobile weapon rows.
 */
window.SR5WeaponLoadoutEquip = (function() {
  let isExpanded = true;
  let selectedLoadout = "";

  const AUG_WEAPON_RE = /\b(spur|spurs|blade|blades|hand\s*blade|cyber\s*weapon|weapon|gun|pistol|rifle|smg|submachine|carbine|shotgun|cannon|claw|claws|talon|talons|fang|fangs|shock\s*hand|garrote|sword|knife|dagger|machete|axe|hammer)\b/i;

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escJs(s) { return window.escJs ? window.escJs(s) : esc(String(s ?? "").replace(/\\\\/g, "\\\\\\\\").replace(/'/g, "\\\\'")); }

  function getLoadouts(state) {
    if (window.SR5PlayLoadouts && typeof window.SR5PlayLoadouts.ensureKits === "function") {
      return window.SR5PlayLoadouts.ensureKits(state).map(k => k.label);
    }
    return ["Full Combat", "Civil / Social", "Stealth Infiltration"];
  }

  function isAugWeaponItem(aug) {
    if (!aug || typeof aug !== "object") return false;
    const blob = [
      aug.name, aug.customName, aug.category, aug.type, aug.subcategory, aug.damage, aug.dv
    ].filter(Boolean).join(" ");
    return AUG_WEAPON_RE.test(blob);
  }

  function getAugmentationWeapons(state) {
    const augs = Array.isArray(state?.augmentations) ? state.augmentations : [];
    const found = [];
    augs.forEach((aug, idx) => {
      if (isAugWeaponItem(aug)) {
        found.push({
          idx,
          name: aug.customName || aug.name || `Augmentation #${idx + 1}`,
          category: aug.category || aug.type || "Augmentation Weapon",
          rating: aug.rating || 0,
          alwaysEquipped: true
        });
      }
      const children = Array.isArray(aug?.children) ? aug.children : (Array.isArray(aug?.mods) ? aug.mods : []);
      children.forEach((ch, cIdx) => {
        if (isAugWeaponItem(ch)) {
          found.push({
            idx: `${idx}.${cIdx}`,
            name: `${ch.customName || ch.name || `Mod #${cIdx + 1}`} (${aug.customName || aug.name || "Aug"})`,
            category: ch.category || ch.type || "Cyber/Bio Weapon",
            rating: ch.rating || aug.rating || 0,
            alwaysEquipped: true
          });
        }
      });
    });
    return found;
  }

  function togglePanel() {
    isExpanded = !isExpanded;
    AppStore.update(() => {});
  }

  function setSelectedLoadout(name) {
    selectedLoadout = String(name || "");
    AppStore.update(() => {});
  }

  function toggleWeaponEquipped(wIdx) {
    AppStore.update(st => {
      const w = st.weapons?.[wIdx];
      if (!w) return;
      w.equipped = (w.equipped === false) ? true : false;
    });
  }

  function toggleWeaponInLoadout(wIdx, loadoutName) {
    if (!loadoutName) return;
    AppStore.update(st => {
      const kits = window.SR5PlayLoadouts ? window.SR5PlayLoadouts.ensureKits(st) : [];
      const w = st.weapons?.[wIdx];
      if (!w) return;
      if (!Array.isArray(w.loadouts)) w.loadouts = [];
      const pos = w.loadouts.indexOf(loadoutName);
      const nowIn = pos === -1;
      if (nowIn) w.loadouts.push(loadoutName);
      else w.loadouts.splice(pos, 1);

      const kit = kits.find(k => k.label === loadoutName);
      if (kit) {
        if (!Array.isArray(kit.weapons)) kit.weapons = [];
        const existing = kit.weapons.find(x => x.idx === wIdx || (x.name && x.name === w.name));
        if (existing) existing.equipped = nowIn;
        else kit.weapons.push({ idx: wIdx, name: w.name, equipped: nowIn });
        if (st.activeLoadoutId === kit.id) {
          w.equipped = nowIn;
        }
      }
    });
  }

  function applyLoadoutEquip(loadoutName) {
    const target = String(loadoutName || selectedLoadout || "").trim();
    if (!target) return;
    selectedLoadout = target;
    if (window.SR5PlayLoadouts && typeof window.SR5PlayLoadouts.applyKit === "function") {
      window.SR5PlayLoadouts.applyKit(target);
      return;
    }
    AppStore.update(st => {
      (st.weapons || []).forEach(w => {
        if (!w || typeof w !== "object") return;
        w.equipped = Array.isArray(w.loadouts) && w.loadouts.includes(target);
      });
    });
  }

  function renderPanel(state) {
    const st = state || {};
    const weapons = Array.isArray(st.weapons) ? st.weapons : [];
    const loadouts = getLoadouts(st);
    const activeLd = selectedLoadout || st.activeLoadoutLabel || loadouts[0] || "";
    const augWeapons = getAugmentationWeapons(st);
    const equippedCount = weapons.filter(w => w && w.equipped !== false).length + augWeapons.length;

    return `
      <div class="pt-3 mt-3 border-t md-divider space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onclick="SR5WeaponLoadoutEquip.togglePanel()" class="flex items-center gap-2.5 text-left bg-transparent border-0 cursor-pointer py-0.5 px-0 text-inherit min-w-0">
            <span class="md-icon-btn w-6 h-6 mono text-xs font-bold shrink-0 self-center">${isExpanded ? "v" : ">"}</span>
            <div class="min-w-0">
              <span class="md-overline block leading-tight">Weapon Equip &amp; Loadout Links</span>
              <div class="text-sm font-bold leading-snug">Manual Equip, Loadouts &amp; Always Equipped Augs</div>
            </div>
          </button>
          <div class="flex flex-wrap items-center gap-2 mono text-xs shrink-0">
            ${augWeapons.length > 0 ? `<span class="md-badge-secondary px-2.5 py-1 font-semibold">${augWeapons.length} Always Eq. Augs</span>` : ""}
            <span class="md-badge-primary px-2.5 py-1 font-bold">${equippedCount} Equipped</span>
          </div>
        </div>

        ${isExpanded ? `
          <div class="md-card-inner p-3.5 space-y-2.5 text-xs">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="md-overline">Loadout Weapon Linking</span>
              <div class="flex flex-wrap items-center gap-2">
                <select onchange="SR5WeaponLoadoutEquip.setSelectedLoadout(this.value)" class="md-select py-1 text-xs mono">
                  ${loadouts.map(ld => `<option value="${esc(ld)}" ${ld === activeLd ? "selected" : ""}>${esc(ld)}</option>`).join("")}
                </select>
                <button type="button" onclick="SR5WeaponLoadoutEquip.applyLoadoutEquip('${escJs(activeLd)}')" class="md-btn-tonal py-1 px-3 text-xs mono">
                  Equip Loadout
                </button>
              </div>
            </div>

            ${weapons.length ? `
              <div class="space-y-1.5">
                ${weapons.map((w, idx) => {
                  const isEq = w.equipped !== false;
                  const linkedLds = Array.isArray(w.loadouts) ? w.loadouts : [];
                  const wName = w.customName || w.name || `Weapon #${idx + 1}`;
                  return `
                    <div class="md-card-high ps-weapon-equip-row mono">
                      <div class="ps-weapon-equip-top">
                        <button type="button"
                                onclick="SR5WeaponLoadoutEquip.toggleWeaponEquipped(${idx})"
                                data-tip="Toggle whether ${esc(wName)} is actively equipped in Combat."
                                class="md-chip ps-equip-toggle ${isEq ? "selected" : ""}">
                          ${isEq ? "EQUIPPED" : "UNEQUIPPED"}
                        </button>
                        <span class="font-semibold truncate min-w-0 flex-1" data-tip="${esc(wName)}">${esc(wName)}</span>
                      </div>
                      <div class="ps-weapon-equip-kits">
                        ${loadouts.map(ld => {
                          const on = linkedLds.includes(ld);
                          return `
                            <button type="button"
                                    onclick="SR5WeaponLoadoutEquip.toggleWeaponInLoadout(${idx}, '${escJs(ld)}')"
                                    data-tip="Include or exclude ${esc(wName)} in the ${esc(ld)} loadout."
                                    class="md-chip ps-kit-chip ${on ? "selected" : ""}">
                              ${on ? "&#10003; " : ""}${esc(ld)}
                            </button>
                          `;
                        }).join("")}
                      </div>
                    </div>
                  `;
                }).join("")}
              </div>
            ` : `<div class="md-body-sm">No weapons in character inventory yet.</div>`}
          </div>

          ${augWeapons.length > 0 ? `
            <div class="md-card-inner p-3.5 space-y-2 text-xs">
              <div class="flex items-center justify-between">
                <span class="md-overline">Always Equipped (Augmentation Weapons)</span>
                <span class="md-body-sm mono">Locked Active</span>
              </div>
              <div class="space-y-1.5">
                ${augWeapons.map(aw => `
                  <div class="md-card-high px-3 py-2 rounded-xl flex flex-wrap items-center justify-between gap-2 mono">
                    <div class="min-w-0">
                      <span class="font-semibold" style="color: var(--md-primary);">${esc(aw.name)}</span>
                      <span class="md-body-sm ml-1.5">[${esc(aw.category)}]</span>
                    </div>
                    <span class="md-badge-primary px-2.5 py-0.5 text-[11px] font-bold">ALWAYS EQUIPPED</span>
                  </div>
                `).join("")}
              </div>
            </div>
          ` : ""}
        ` : ""}
      </div>
    `;
  }

  return {
    renderPanel,
    togglePanel,
    setSelectedLoadout,
    toggleWeaponEquipped,
    toggleWeaponInLoadout,
    applyLoadoutEquip,
    getAugmentationWeapons
  };
})();
