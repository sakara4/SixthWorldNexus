/**
 * SIXTH WORLD NEXUS UI - PHASE 2 MODULE: QUICK LOADOUT / KIT SWITCHER (ui/play_loadouts.js)
 * 100% Offline (file:///), zero external dependencies.
 * Single source of truth stored on state.loadouts, synced with SR5WeaponLoadoutEquip & SR5SinWallet.
 */
window.SR5PlayLoadouts = (function() {
  const LEGACY_STORAGE_KEY = "chummernext_loadouts_v1";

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

  function loadLegacyKits(state) {
    try {
      const map = JSON.parse(localStorage.getItem(LEGACY_STORAGE_KEY) || "{}") || {};
      const key = String(state?.uid || state?.name || "default_runner");
      return Array.isArray(map[key]) ? map[key] : null;
    } catch (_) {
      return null;
    }
  }

  function snapshotCurrentGear(state) {
    const equippedArmors = (state.armors || [])
      .map((a, idx) => ({ idx, name: a.name, equipped: a.equipped !== false }));
    const activeWeapons = (state.weapons || [])
      .map((w, idx) => ({ idx, name: w.name, equipped: w.equipped !== false }));
    return { equippedArmors, activeWeapons };
  }

  function syncWeaponTagsFromKits(state, kits) {
    const weapons = Array.isArray(state?.weapons) ? state.weapons : [];
    weapons.forEach((w, idx) => {
      if (!w || typeof w !== "object") return;
      if (!Array.isArray(w.loadouts)) {
        w.loadouts = [];
        kits.forEach(k => {
          const match = (k.weapons || []).find(x => x.idx === idx || (x.name && x.name === w.name));
          if (match ? match.equipped : w.equipped !== false) {
            if (!w.loadouts.includes(k.label)) w.loadouts.push(k.label);
          }
        });
      }
    });
  }

  function ensureKits(state) {
    if (!state || typeof state !== "object") return [];
    const wallet = window.SR5SinWallet ? window.SR5SinWallet.ensureWallet(state) : (state.sinWallet || { sins: [], activeSinId: "" });
    const defaultSinId = wallet.activeSinId || wallet.sins?.[0]?.id || "";

    if (!Array.isArray(state.loadouts) || state.loadouts.length === 0) {
      const legacy = loadLegacyKits(state);
      if (legacy && legacy.length > 0) {
        state.loadouts = legacy.map(k => ({
          id: k.id || "kit_" + Math.random().toString(36).slice(2, 6),
          label: k.label || k.name || "Loadout",
          concealNote: k.concealNote || "",
          sinId: k.sinId || defaultSinId,
          armors: Array.isArray(k.armors) ? k.armors : [],
          weapons: Array.isArray(k.weapons) ? k.weapons : []
        }));
      } else {
        const snap = snapshotCurrentGear(state);
        state.loadouts = [
          {
            id: "combat",
            label: "Full Combat",
            concealNote: "High visibility / Armor active",
            sinId: defaultSinId,
            armors: snap.equippedArmors.map(a => ({ ...a, equipped: true })),
            weapons: snap.activeWeapons.map(w => ({ ...w, equipped: true }))
          },
          {
            id: "civil",
            label: "Civil / Social",
            concealNote: "Concealed / Low-profile attire",
            sinId: defaultSinId,
            armors: snap.equippedArmors.map((a, i) => ({ ...a, equipped: i === 0 })),
            weapons: snap.activeWeapons.map((w, i) => ({ ...w, equipped: i === 0 }))
          },
          {
            id: "stealth",
            label: "Stealth Infiltration",
            concealNote: "Silent / Suppressed / Concealed",
            sinId: defaultSinId,
            armors: snap.equippedArmors.map((a, i) => ({ ...a, equipped: i === 0 })),
            weapons: snap.activeWeapons.map((w, i) => ({ ...w, equipped: i === 0 }))
          }
        ];
      }
    }

    syncWeaponTagsFromKits(state, state.loadouts);
    return state.loadouts;
  }

  function setKitSin(kitId, sinId) {
    AppStore.update(st => {
      const kits = ensureKits(st);
      const kit = kits.find(k => k.id === kitId);
      if (!kit) return;
      kit.sinId = String(sinId || "");
      if (st.activeLoadoutId === kit.id && kit.sinId && window.SR5SinWallet) {
        const w = window.SR5SinWallet.ensureWallet(st);
        const sin = w.sins.find(s => s.id === kit.sinId && !s.burned);
        if (sin) w.activeSinId = sin.id;
      }
    });
  }

  function saveCurrentIntoKit(kitId) {
    AppStore.update(st => {
      const kits = ensureKits(st);
      const kit = kits.find(k => k.id === kitId);
      if (!kit) return;
      const snap = snapshotCurrentGear(st);
      kit.armors = snap.equippedArmors;
      kit.weapons = snap.activeWeapons;
      if (st.sinWallet?.activeSinId) {
        kit.sinId = st.sinWallet.activeSinId;
      }
      (st.weapons || []).forEach(w => {
        if (!w || typeof w !== "object") return;
        if (!Array.isArray(w.loadouts)) w.loadouts = [];
        const isEq = w.equipped !== false;
        const idx = w.loadouts.indexOf(kit.label);
        if (isEq && idx === -1) w.loadouts.push(kit.label);
        else if (!isEq && idx !== -1) w.loadouts.splice(idx, 1);
      });
    });
  }

  function applyKit(kitIdOrLabel) {
    AppStore.update(st => {
      const kits = ensureKits(st);
      const kit = kits.find(k => k.id === kitIdOrLabel || k.label === kitIdOrLabel);
      if (!kit) return;

      st.activeLoadoutId = kit.id;
      st.activeLoadoutLabel = kit.label;

      if (Array.isArray(st.armors) && Array.isArray(kit.armors)) {
        st.armors.forEach((a, idx) => {
          const match = kit.armors.find(x => x.idx === idx || (x.name && x.name === a.name));
          if (match !== undefined) a.equipped = Boolean(match.equipped);
        });
      }

      if (Array.isArray(st.weapons)) {
        st.weapons.forEach((w, idx) => {
          if (!w || typeof w !== "object") return;
          if (Array.isArray(w.loadouts)) {
            w.equipped = w.loadouts.includes(kit.label);
          } else if (Array.isArray(kit.weapons)) {
            const match = kit.weapons.find(x => x.idx === idx || (x.name && x.name === w.name));
            if (match !== undefined) w.equipped = Boolean(match.equipped);
          }
        });
      }

      if (kit.sinId && window.SR5SinWallet) {
        const wallet = window.SR5SinWallet.ensureWallet(st);
        const sin = wallet.sins.find(s => s.id === kit.sinId && !s.burned);
        if (sin) wallet.activeSinId = sin.id;
      }
    });
  }

  function renderCompactSelector(state) {
    const kits = ensureKits(state || {});
    if (!kits.length) return "";
    const activeId = state?.activeLoadoutId || kits[0]?.id || "combat";
    return `
      <label class="md-card-high px-2.5 py-1 rounded-2xl inline-flex items-center gap-1.5 text-xs mono" title="Quickly switch active loadout (weapons, armor &amp; linked Fake SIN)">
        <span class="md-overline text-[10px]">Kit</span>
        <select onchange="SR5PlayLoadouts.applyKit(this.value)" class="bg-transparent border-0 text-xs mono font-bold outline-none cursor-pointer" style="color: var(--md-primary);">
          ${kits.map(k => `<option value="${esc(k.id)}" style="background-color: var(--md-surface-container-high); color: var(--md-on-surface);" ${k.id === activeId ? "selected" : ""}>${esc(k.label)}</option>`).join("")}
        </select>
      </label>
    `;
  }

  function renderCard(state, sheet, embedded) {
    const kits = ensureKits(state || {});
    const wallet = window.SR5SinWallet ? window.SR5SinWallet.ensureWallet(state || {}) : { sins: [], activeSinId: "" };
    const sins = Array.isArray(wallet.sins) ? wallet.sins : [];

    const activeId = state?.activeLoadoutId || kits[0]?.id || "combat";
    const activeKit = kits.find(k => k.id === activeId) || kits[0];
    const d = sheet?.derived || {};
    const limits = d.limits || {};
    const armorTotal = d.armor?.total ?? 0;
    const soakTotal = d.soakPool ?? 0;

    return `
      <div class="${embedded ? "space-y-3" : "md-card p-4 space-y-3"}">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span class="md-overline block">QUICK LOADOUT / KIT SWITCHER</span>
            <h3 class="md-title">Tabletop Equipment Presets</h3>
          </div>
          <div class="mono text-xs flex flex-wrap gap-1.5">
            <span class="md-badge-primary px-2.5 py-1 font-bold">Armor ${armorTotal}</span>
            <span class="md-badge-error px-2.5 py-1 font-bold">Soak ${soakTotal}d6</span>
            <span class="md-badge-secondary px-2.5 py-1">P.Lim ${limits.Physical ?? 1}</span>
            <span class="md-badge-secondary px-2.5 py-1">M.Lim ${limits.Mental ?? 1}</span>
            <span class="md-badge-secondary px-2.5 py-1">S.Lim ${limits.Social ?? 1}</span>
          </div>
        </div>

        <div class="${embedded ? 'ps-loadout-list' : 'grid grid-cols-1 md:grid-cols-3 gap-2.5'}">
          ${kits.map(k => {
            const isSel = k.id === activeId;
            const wCount = (state?.weapons || []).filter(w => Array.isArray(w?.loadouts) && w.loadouts.includes(k.label)).length;
            const aCount = (k.armors || []).filter(a => a.equipped).length;
            return `
              <div class="md-card-inner p-3 space-y-2" style="${isSel ? 'outline: 1px solid var(--md-primary);' : ''}">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="min-w-0 flex-1">
                    <div class="flex items-center gap-1.5">
                      <span class="text-sm font-bold truncate">${esc(k.label)}</span>
                      ${isSel ? '<span class="md-badge-primary px-1.5 py-0.5 text-[10px] font-bold mono shrink-0">ACTIVE</span>' : ''}
                    </div>
                    <div class="md-body-sm truncate">${esc(k.concealNote || "")} <span class="mono ml-1">(${wCount} Wpn | ${aCount} Armor)</span></div>
                  </div>
                  <div class="flex items-center gap-1.5 shrink-0">
                    <button type="button" onclick="SR5PlayLoadouts.applyKit('${esc(k.id)}')" data-tip="Switch to ${esc(k.label)} loadout, active SIN and recalculate Soak &amp; Limits" class="${isSel ? 'md-btn-filled' : 'md-btn-tonal'} py-1 px-3 text-xs">Equip</button>
                    <button type="button" onclick="SR5PlayLoadouts.saveCurrentIntoKit('${esc(k.id)}')" data-tip="Save current equipped weapons, armor and active SIN into ${esc(k.label)}" class="md-btn-outlined py-1 px-2.5 text-xs">Save</button>
                  </div>
                </div>
                <div class="flex items-center gap-2 text-xs mono">
                  <span class="md-overline text-[10px] shrink-0">SIN</span>
                  <select onchange="SR5PlayLoadouts.setKitSin('${escJs(k.id)}', this.value)"
                          data-tip="Fake SIN activated when equipping ${esc(k.label)}"
                          class="md-select flex-1 min-w-0 py-1 text-xs mono">
                    <option value="">No Linked SIN</option>
                    ${sins.map(s => `<option value="${esc(s.id)}" ${k.sinId === s.id ? 'selected' : ''}>${esc(s.alias)} (R${s.rating})${s.burned ? ' [BURNED]' : ''}</option>`).join("")}
                  </select>
                </div>
              </div>
            `;
          }).join("")}
        </div>

        ${activeKit ? `<div class="md-body-sm mono">Active Kit: <b>${esc(activeKit.label)}</b> - Weapons, Armor, Active SIN &amp; Limits synced live.</div>` : ""}
      </div>
    `;
  }

  return { renderCard, renderCompactSelector, applyKit, saveCurrentIntoKit, setKitSin, ensureKits, ensureDefaultKits: ensureKits };
})();
