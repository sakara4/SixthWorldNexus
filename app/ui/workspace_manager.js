/**
 * SIXTH WORLD NEXUS UI - NIVÅ 2.3 & 2.4: WORKSPACE MANAGER
 * - Resizable Side Detail Drawer & Split View (2 workspaces side-by-side)
 * - Contextual / Overflow Menu (...)
 * - Workspace Customization (Normal/Compact density, Play Sheet order, Player/GM profiles)
 * - Global Ctrl+Z / Ctrl+Y Undo & Redo keyboard bridge
 * 100% Offline (file:///), M3 Design System v2.
 */
window.SR5Workspace = (function() {
  const PREFS_KEY = "swn_workspace_prefs_v1";

  let prefs = {
    density: "normal",      // normal | compact
    cardSize: "standard",   // standard | compact
    drawerWidth: 460,       // 320..780
    profile: "player"       // player | gm
  };

  let drawerOpen = false;
  let drawerTitle = "Workspace Panel";
  let drawerSubtitle = "SIDE PANEL";
  let drawerMode = "custom"; // custom | settings | split
  let splitTarget = "cheats"; // cheats | play | gm | run_planner

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && typeof p === "object") prefs = { ...prefs, ...p };
      }
    } catch (_) {}
  }

  function savePrefs() {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (_) {}
  }

  function applyBodyClasses() {
    if (!document.body) return;
    document.body.classList.toggle("swn-density-compact", prefs.density === "compact");
  }

  loadPrefs();

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  // --------------------------------------------------------------------------
  // RESIZABLE SIDE DRAWER & SPLIT VIEW
  // --------------------------------------------------------------------------
  function ensureDrawerDOM() {
    if (document.getElementById("swn-side-drawer")) return;
    const aside = document.createElement("aside");
    aside.id = "swn-side-drawer";
    aside.className = "swn-side-drawer hidden";
    aside.setAttribute("role", "complementary");
    aside.setAttribute("aria-label", "Side Workspace Panel");
    aside.innerHTML = `
      <div id="swn-drawer-resizer" class="swn-drawer-resizer" title="Drag to resize panel width"></div>
      <div class="swn-drawer-header">
        <div class="min-w-0">
          <span id="swn-drawer-sub" class="md-overline block truncate">SIDE PANEL</span>
          <h3 id="swn-drawer-title" class="md-title truncate">Panel</h3>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" onclick="SR5Workspace.openSettings()" class="md-btn-outlined py-1 px-2 text-xs" title="Workspace Layout Settings">Layout</button>
          <button type="button" onclick="SR5Workspace.closeDrawer()" class="md-btn-outlined py-1 px-2.5 text-xs">Close</button>
        </div>
      </div>
      <div id="swn-drawer-body" class="swn-drawer-body swn-scroll-region"></div>
    `;
    document.body.appendChild(aside);

    // Drag-to-resize handler
    const resizer = document.getElementById("swn-drawer-resizer");
    if (resizer) {
      let dragging = false;
      resizer.addEventListener("pointerdown", (e) => {
        dragging = true;
        resizer.setPointerCapture?.(e.pointerId);
        document.body.style.userSelect = "none";
      });
      window.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        const vw = window.innerWidth || 1280;
        const nextW = Math.max(320, Math.min(Math.min(780, vw - 120), vw - e.clientX));
        prefs.drawerWidth = Math.round(nextW);
        aside.style.width = prefs.drawerWidth + "px";
      });
      window.addEventListener("pointerup", () => {
        if (!dragging) return;
        dragging = false;
        document.body.style.userSelect = "";
        savePrefs();
      });
    }
  }

  function openDrawer(opts) {
    ensureDrawerDOM();
    const o = opts || {};
    drawerMode = o.mode || "custom";
    drawerTitle = o.title || "Side Panel";
    drawerSubtitle = o.subtitle || "WORKSPACE PANEL";
    drawerOpen = true;

    const aside = document.getElementById("swn-side-drawer");
    const tEl = document.getElementById("swn-drawer-title");
    const sEl = document.getElementById("swn-drawer-sub");
    const bEl = document.getElementById("swn-drawer-body");
    if (aside) {
      aside.style.width = (prefs.drawerWidth || 460) + "px";
      aside.classList.remove("hidden");
    }
    if (tEl) tEl.textContent = drawerTitle;
    if (sEl) sEl.textContent = drawerSubtitle;
    if (bEl && o.html !== undefined) bEl.innerHTML = o.html;
  }

  function closeDrawer() {
    drawerOpen = false;
    const aside = document.getElementById("swn-side-drawer");
    if (aside) aside.classList.add("hidden");
  }

  function renderSplitBody() {
    const st = window.AppStore?.state;
    const sh = (st && window.SR5Calculator) ? window.SR5Calculator.compute(st) : {};
    const switcher = `
      <div class="flex flex-wrap items-center gap-1.5 pb-3 mb-3 border-b md-divider">
        ${[
          { id: "cheats",      label: "Cheat Sheets" },
          { id: "play",        label: "Live Play Sheet" },
          { id: "gm",          label: "GM Tracker" },
          { id: "run_planner", label: "Run Planner" }
        ].map(t => `
          <button type="button" onclick="SR5Workspace.openSplitView('${t.id}')" class="md-chip py-0 px-2.5 text-xs ${splitTarget === t.id ? "selected" : ""}" style="height:28px;">
            ${t.label}
          </button>
        `).join("")}
      </div>
    `;

    let content = "";
    if (splitTarget === "play" && window.SR5AdaptivePlaySheet && st) {
      content = window.SR5AdaptivePlaySheet.render(st, sh);
    } else if (splitTarget === "gm" && window.SR5GMOverwatch) {
      content = window.SR5GMOverwatch.renderView("gm", st, sh);
    } else if (splitTarget === "run_planner" && window.SR5GMOverwatch) {
      content = window.SR5GMOverwatch.renderView("run_planner", st, sh);
    } else {
      content = `
        <div class="space-y-3 text-xs">
          <div class="md-card-inner p-3 space-y-1.5">
            <div class="font-bold" style="color: var(--md-primary);">Combat &amp; Interrupt Economy</div>
            <div><b>Block / Parry / Dodge (-5 Init):</b> Add Unarmed / Melee / Gymnastics to 1 Defense test.</div>
            <div><b>Full Defense (-10 Init):</b> Add +WIL to all Defense tests until end of Combat Turn.</div>
            <div><b>Called Shots (-4):</b> Vitals (+2 DV), Bullseye (x2/x3 AP), Shake Up (-5 Init), Bypass Armor.</div>
          </div>
          <div class="md-card-inner p-3 space-y-1.5">
            <div class="font-bold" style="color: var(--md-tertiary);">Magic &amp; Astral Quick-Ref</div>
            <div><b>Overcasting (F &gt; MAG):</b> Drain becomes Physical if kept hits exceed MAG.</div>
            <div><b>Sustaining:</b> -2 dice per sustained spell (waived by Focus / Focused Concentration).</div>
            <div><b>Reagents:</b> Spend drams equal to desired Limit to override spell Force limit.</div>
          </div>
          <div class="md-card-inner p-3 space-y-1.5">
            <div class="font-bold" style="color: var(--md-secondary);">Matrix &amp; Overwatch</div>
            <div><b>Hack on the Fly:</b> Hacking + LOG [Sleaze] vs INT + Firewall (quiet Mark).</div>
            <div><b>Data Spike:</b> Cybercombat + LOG [Attack] vs INT + Firewall (DV = ATK + hits + 2/Mark).</div>
            <div><b>Convergence (40 OS):</b> 12 Matrix DV + forced reboot + dumpshock + GPS trace!</div>
          </div>
          <button type="button" onclick="SR5QuickRules.open('cheats')" class="md-btn-tonal w-full py-1.5 text-xs">Open Full Quick Rules Drawer</button>
        </div>
      `;
    }
    return switcher + content;
  }

  function openSplitView(target) {
    if (target) splitTarget = target;
    openDrawer({
      mode: "split",
      subtitle: "SPLIT VIEW // SIDE-BY-SIDE WORKSPACE",
      title: "Split View Reference",
      html: renderSplitBody()
    });
  }

  // --------------------------------------------------------------------------
  // WORKSPACE CUSTOMIZATION (DENSITY, ORDER, PROFILES, RESET)
  // --------------------------------------------------------------------------
  function getPlayOrder() {
    const def = ["combat", "matrix", "magic", "rigger", "social", "gear"];
    const cur = Array.isArray(AppStore.state?.moduleOrder) ? AppStore.state.moduleOrder : [];
    return [...cur.filter(id => def.includes(id)), ...def.filter(id => !cur.includes(id))];
  }

  function movePlayModule(modId, delta) {
    AppStore.update(c => {
      const ord = getPlayOrder();
      const idx = ord.indexOf(modId);
      const next = idx + delta;
      if (idx < 0 || next < 0 || next >= ord.length) return;
      const tmp = ord[idx];
      ord[idx] = ord[next];
      ord[next] = tmp;
      c.moduleOrder = ord;
    });
    if (drawerOpen && drawerMode === "settings") openSettings();
  }

  function setDensity(mode) {
    prefs.density = mode === "compact" ? "compact" : "normal";
    savePrefs();
    applyBodyClasses();
    if (drawerOpen && drawerMode === "settings") openSettings();
  }

  function setCardSize(sz) {
    prefs.cardSize = sz === "compact" ? "compact" : "standard";
    savePrefs();
    applyBodyClasses();
    if (drawerOpen && drawerMode === "settings") openSettings();
  }

  function applyWorkspaceProfile(prof) {
    prefs.profile = prof === "gm" ? "gm" : "player";
    if (prefs.profile === "gm") {
      prefs.density = "compact";
      AppStore.setView("gm");
    } else {
      prefs.density = "normal";
      AppStore.setView("play");
    }
    savePrefs();
    applyBodyClasses();
    if (drawerOpen && drawerMode === "settings") openSettings();
  }

  function resetLayout() {
    prefs = { density: "normal", cardSize: "standard", drawerWidth: 460, profile: "player" };
    savePrefs();
    applyBodyClasses();
    AppStore.update(c => {
      c.moduleOrder = ["combat", "matrix", "magic", "rigger", "social", "gear"];
    });
    if (drawerOpen && drawerMode === "settings") openSettings();
  }

  function openSettings() {
    const order = getPlayOrder();
    const labels = { combat: "Combat & Arsenal", matrix: "Matrix & ASDF", magic: "Magic & Astral", rigger: "Rigger & Drones", social: "Social, SINs & Contacts", gear: "Gear, Loadouts & Body" };
    const html = `
      <div class="space-y-4 text-xs">
        <div class="md-card-inner p-3.5 space-y-2.5">
          <span class="md-overline block">UI Density</span>
          <div class="flex flex-wrap gap-1.5">
            <button type="button" onclick="SR5Workspace.setDensity('normal')" class="md-chip ${prefs.density === 'normal' ? 'selected' : ''}">Normal</button>
            <button type="button" onclick="SR5Workspace.setDensity('compact')" class="md-chip ${prefs.density === 'compact' ? 'selected' : ''}">Compact</button>
          </div>
          <p class="text-[11px] leading-snug" style="color: var(--md-on-surface-variant);">Tightens page padding and Play Sheet card spacing for smaller screens.</p>
        </div>

        <div class="md-card-inner p-3.5 space-y-2">
          <span class="md-overline block">Play Sheet Panel Order</span>
          <div class="space-y-1.5">
            ${order.map((id, i) => `
              <div class="md-card-high px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 mono">
                <span class="font-semibold">${i + 1}. ${esc(labels[id] || id)}</span>
                <div class="flex items-center gap-1">
                  <button type="button" onclick="SR5Workspace.movePlayModule('${id}', -1)" ${i === 0 ? "disabled" : ""} class="md-icon-btn w-6 h-6 text-xs disabled:opacity-30">&uarr;</button>
                  <button type="button" onclick="SR5Workspace.movePlayModule('${id}', 1)" ${i === order.length - 1 ? "disabled" : ""} class="md-icon-btn w-6 h-6 text-xs disabled:opacity-30">&darr;</button>
                </div>
              </div>
            `).join("")}
          </div>
        </div>

        <div class="md-card-inner p-3.5 space-y-2">
          <span class="md-overline block">History (Undo / Redo)</span>
          <div class="flex flex-wrap gap-2">
            <button type="button" onclick="AppStore.undo()" ${AppStore.canUndo?.() ? "" : "disabled"} class="md-btn-tonal py-1 px-3 text-xs disabled:opacity-40">Undo (Ctrl+Z)</button>
            <button type="button" onclick="AppStore.redo()" ${AppStore.canRedo?.() ? "" : "disabled"} class="md-btn-outlined py-1 px-3 text-xs disabled:opacity-40">Redo (Ctrl+Y)</button>
          </div>
        </div>

        <button type="button" onclick="SR5Workspace.resetLayout()" class="md-btn-outlined w-full py-2 text-xs">Reset to Default Layout</button>
      </div>
    `;
    openDrawer({
      mode: "settings",
      subtitle: "WORKSPACE CUSTOMIZATION",
      title: "Layout & Density Settings",
      html
    });
  }

  // --------------------------------------------------------------------------
  // CONTEXTUAL / OVERFLOW MENU (...)
  // --------------------------------------------------------------------------
  function ensureContextMenuDOM() {
    if (document.getElementById("swn-context-menu")) return;
    const m = document.createElement("div");
    m.id = "swn-context-menu";
    m.className = "swn-context-menu hidden";
    m.setAttribute("role", "menu");
    document.body.appendChild(m);
  }

  function closeContextMenu() {
    const m = document.getElementById("swn-context-menu");
    if (m) m.classList.add("hidden");
  }

  function openContextMenu(ev, items) {
    if (ev) { ev.preventDefault(); ev.stopPropagation(); }
    ensureContextMenuDOM();
    const m = document.getElementById("swn-context-menu");
    if (!m || !Array.isArray(items) || !items.length) return;
    window.__swnCtxActions = items.map(it => it.onClick || (() => {}));
    m.innerHTML = items.map((it, idx) => `
      <button type="button" role="menuitem" onclick="SR5Workspace.runCtx(${idx})" class="swn-menu-item ${it.danger ? 'is-danger' : ''}">
        <span>${esc(it.label)}</span>
        ${it.hint ? `<span class="mono text-[10px] opacity-70">${esc(it.hint)}</span>` : ""}
      </button>
    `).join("");
    m.classList.remove("hidden");

    const x = ev?.clientX ?? 200;
    const y = ev?.clientY ?? 80;
    if (window.SR5Overlays) {
      window.SR5Overlays.positionFloating(m, { x, y }, { pad: 8 });
    } else {
      const vw = window.innerWidth || 1024;
      const vh = window.innerHeight || 768;
      const r = m.getBoundingClientRect();
      m.style.left = Math.max(8, Math.min(vw - r.width - 8, x)) + "px";
      m.style.top = Math.max(8, Math.min(vh - r.height - 8, y)) + "px";
    }
  }

  function runCtx(idx) {
    const fn = window.__swnCtxActions?.[idx];
    closeContextMenu();
    if (typeof fn === "function") fn();
  }

  function openRunnerActionsMenu(ev) {
    openContextMenu(ev, [
      { label: "Clone Active Runner", hint: "Copy", onClick: () => AppStore.cloneCharacter() },
      { label: "Open Split View", hint: "Side", onClick: () => openSplitView("cheats") },
      { label: "Workspace & Layout Settings", onClick: () => openSettings() },
      { label: "Export Character (.swn.json)", onClick: () => AppStore.exportJson() },
      { label: "Print / Save A4 PDF", onClick: () => window.SR5PrintSheet?.openPreview() },
      { label: "Reset Active Runner", danger: true, onClick: () => AppStore.resetWholeCharacter() }
    ]);
  }

  // Global keyboard shortcuts for Undo/Redo & Escape
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeContextMenu();
      if (drawerOpen) closeDrawer();
      return;
    }
    const tag = String(document.activeElement?.tagName || "").toUpperCase();
    const isTyping = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || document.activeElement?.isContentEditable;
    if (isTyping) return;

    if ((e.ctrlKey || e.metaKey) && String(e.key || "").toLowerCase() === "z") {
      e.preventDefault();
      if (e.shiftKey) AppStore.redo?.();
      else AppStore.undo?.();
    } else if ((e.ctrlKey || e.metaKey) && String(e.key || "").toLowerCase() === "y") {
      e.preventDefault();
      AppStore.redo?.();
    }
  });

  document.addEventListener("click", (e) => {
    const m = document.getElementById("swn-context-menu");
    if (m && !m.classList.contains("hidden") && !m.contains(e.target)) closeContextMenu();
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", applyBodyClasses);
  } else {
    applyBodyClasses();
  }

  if (window.AppStore?.subscribe) {
    window.AppStore.subscribe(() => {
      if (drawerOpen && drawerMode === "split") {
        const bEl = document.getElementById("swn-drawer-body");
        if (bEl) bEl.innerHTML = renderSplitBody();
      }
    });
  }

  return {
    openDrawer,
    closeDrawer,
    openSplitView,
    openSettings,
    setDensity,
    setCardSize,
    movePlayModule,
    applyWorkspaceProfile,
    resetLayout,
    openContextMenu,
    closeContextMenu,
    runCtx,
    openRunnerActionsMenu
  };
})();
