/**
 * SIXTH WORLD NEXUS UI - NIVÅ 3.1 & 3.2:
 * Theme & Appearance Manager (Dark / Light / High Contrast, Accent, Text Scale,
 * Reduced Motion), Global Tooltips On/Off Toggle & Modal Focus Trap / Restoration.
 * 100% Offline (file:///), M3 Design System v2.
 */
window.SR5Appearance = (function() {
  const PREFS_KEY = "swn_appearance_v1";

  const HUD_STYLES = {
    "graphite":   { label: "Graphite",       desc: "Petrol Steel + Cyan (Default)",   swatch: "#4b797f", focus: "#7ad4e6" },
    "neo-mil":    { label: "Neo-Militarism", desc: "2077 Crimson Frame + Cyan Focus", swatch: "#d94b4a", focus: "#5ef6ff" },
    "entropism":  { label: "Entropism",      desc: "Olive-Gold + Mint (90° Corners)", swatch: "#c4ab62", focus: "#a3d9b1" },
    "neo-kitsch": { label: "Neo-Kitsch",     desc: "Royal Violet + Brushed Gold",     swatch: "#b695ff", focus: "#e8c766" },
    "kitsch":     { label: "Kitsch",         desc: "Teal + Cyber Yellow Neon",        swatch: "#14d8c4", focus: "#f3e600" }
  };

  const ACCENTS = {
    theme:   { label: "HUD Default",     primary: "#7ad4e6", onPrimary: "#061c22", container: "#004E5C", onContainer: "#B8EEFA", lightPrimary: "#00677A", lightOnPrimary: "#F2F5F9", lightContainer: "#BCEBF7", lightOnContainer: "#001F26" },
    cyan:    { label: "Cyan",            primary: "#7AD4E6", onPrimary: "#003640", container: "#004E5C", onContainer: "#B8EEFA", lightPrimary: "#00677A", lightOnPrimary: "#FFFFFF", lightContainer: "#BCEBF7", lightOnContainer: "#001F26" },
    emerald: { label: "Matrix Emerald",  primary: "#6CE0A8", onPrimary: "#003821", container: "#005233", onContainer: "#B9F6D8", lightPrimary: "#006C45", lightOnPrimary: "#FFFFFF", lightContainer: "#B6F2D4", lightOnContainer: "#002112" },
    amber:   { label: "Street Amber",    primary: "#F0C06E", onPrimary: "#422C00", container: "#5C4200", onContainer: "#FFE09E", lightPrimary: "#825500", lightOnPrimary: "#FFFFFF", lightContainer: "#FFDEA8", lightOnContainer: "#291800" },
    magenta: { label: "Neon Magenta",    primary: "#F2A7E8", onPrimary: "#4E1148", container: "#6B2763", onContainer: "#FFD7F6", lightPrimary: "#8B3A82", lightOnPrimary: "#FFFFFF", lightContainer: "#FFD7F6", lightOnContainer: "#370033" },
    crimson: { label: "Crimson Alert",   primary: "#FF9E96", onPrimary: "#5F110D", container: "#84201A", onContainer: "#FFDAD6", lightPrimary: "#A32A23", lightOnPrimary: "#FFFFFF", lightContainer: "#FFDAD6", lightOnContainer: "#410002" }
  };

  let prefs = {
    theme: "dark",           // dark | light | high-contrast
    hudStyle: "graphite",    // graphite | neo-mil | entropism | neo-kitsch | kitsch
    accent: "theme",         // theme | cyan | emerald | amber | magenta | crimson
    textScale: "normal",     // normal | large | xl
    reducedMotion: false,
    tooltipsEnabled: true
  };

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") prefs = { ...prefs, ...parsed };
      }
    } catch (_) {}
  }

  function savePrefs() {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (_) {}
  }

  function applyAll() {
    const root = document.documentElement;
    const body = document.body;
    if (!root) return;

    // 1. Theme classes & Cyberpunk HUD style attribute
    const styleKey = HUD_STYLES[prefs.hudStyle] ? prefs.hudStyle : "graphite";
    root.setAttribute("data-cp-theme", styleKey);
    const topSel = document.getElementById("cp-theme-select");
    if (topSel && topSel.value !== styleKey) topSel.value = styleKey;

    root.classList.remove("swn-theme-dark", "swn-theme-light", "swn-theme-hc", "dark");
    if (prefs.theme === "light") {
      root.classList.add("swn-theme-light");
    } else if (prefs.theme === "high-contrast") {
      root.classList.add("dark", "swn-theme-hc");
    } else {
      root.classList.add("dark", "swn-theme-dark");
    }

    // 2. Accent color tokens (defer to active HUD style unless user picks an override)
    const isLight = prefs.theme === "light";
    if (prefs.accent && prefs.accent !== "theme" && ACCENTS[prefs.accent]) {
      const acc = ACCENTS[prefs.accent];
      root.style.setProperty("--md-primary", isLight ? acc.lightPrimary : acc.primary);
      root.style.setProperty("--md-on-primary", isLight ? acc.lightOnPrimary : acc.onPrimary);
      root.style.setProperty("--md-primary-container", isLight ? acc.lightContainer : acc.container);
      root.style.setProperty("--md-on-primary-container", isLight ? acc.lightOnContainer : acc.onContainer);
      if (!isLight) {
        root.style.setProperty("--cp-focus", acc.primary);
        root.style.setProperty("--cp-focus-text", acc.onPrimary);
      } else {
        root.style.removeProperty("--cp-focus");
        root.style.removeProperty("--cp-focus-text");
      }
    } else {
      root.style.removeProperty("--md-primary");
      root.style.removeProperty("--md-on-primary");
      root.style.removeProperty("--md-primary-container");
      root.style.removeProperty("--md-on-primary-container");
      root.style.removeProperty("--cp-focus");
      root.style.removeProperty("--cp-focus-text");
    }

    // 3. Text scale
    root.classList.remove("ui-scale-large", "ui-scale-xl");
    if (prefs.textScale === "large") root.classList.add("ui-scale-large");
    else if (prefs.textScale === "xl") root.classList.add("ui-scale-xl");

    // 4. Reduced motion & Tooltips On/Off
    if (body) {
      body.classList.toggle("swn-reduced-motion", Boolean(prefs.reducedMotion));
      body.classList.toggle("swn-tooltips-off", !prefs.tooltipsEnabled);
    }

    // Hide active global tooltip immediately if turned off
    if (!prefs.tooltipsEnabled) {
      const tipEl = document.getElementById("m3-global-tooltip");
      if (tipEl) tipEl.classList.remove("visible");
    }

    // Sync any UI labels for the tooltips toggle button
    document.querySelectorAll("[data-tooltips-toggle-label]").forEach(el => {
      el.textContent = prefs.tooltipsEnabled ? "ON" : "OFF";
    });
  }

  // Suppress native browser title tooltips when tooltipsEnabled === false
  document.addEventListener("pointerover", (e) => {
    if (prefs.tooltipsEnabled) return;
    const target = e.target && e.target.closest ? e.target.closest("[title]") : null;
    if (target && target.hasAttribute("title")) {
      target.setAttribute("data-swn-stashed-title", target.getAttribute("title") || "");
      target.removeAttribute("title");
    }
  }, true);

  function restoreStashedTitles() {
    document.querySelectorAll("[data-swn-stashed-title]").forEach(el => {
      if (!el.hasAttribute("title")) {
        el.setAttribute("title", el.getAttribute("data-swn-stashed-title") || "");
      }
      el.removeAttribute("data-swn-stashed-title");
    });
  }

  function setTheme(t) {
    prefs.theme = ["dark", "light", "high-contrast"].includes(t) ? t : "dark";
    savePrefs();
    applyAll();
    renderModalIfOpen();
  }

  function setHudStyle(styleId) {
    prefs.hudStyle = HUD_STYLES[styleId] ? styleId : "graphite";
    if (prefs.theme === "light") prefs.theme = "dark";
    savePrefs();
    applyAll();
    renderModalIfOpen();
  }

  function renderZoneBadge(zoneCode, customLabel) {
    const esc = window.escHtml || (s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"));
    const code = String(zoneCode || "B").trim().toUpperCase();
    const label = customLabel ? String(customLabel) : `Zone ${code}`;
    let cls = "z-public";
    let ticks = 1;
    let icon = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16"/></svg>';
    if (code === "Z" || code === "E" || code === "D") {
      cls = "z-danger";
      ticks = 3;
      icon = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3L22 20H2Z"/></svg>';
    } else if (code === "C" || code === "B") {
      cls = "z-restricted";
      ticks = 2;
      icon = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3L21 12L12 21L3 12Z"/></svg>';
    } else if (code === "AAA" || code === "AA") {
      cls = "z-safe";
      ticks = 0;
      icon = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8"/></svg>';
    }
    return `<span class="cp-zone-badge ${cls}">${icon}<span>${esc(label)}</span><span class="cp-zone-ticks"><span class="cp-zone-tick ${ticks >= 1 ? "on" : ""}"></span><span class="cp-zone-tick ${ticks >= 2 ? "on" : ""}"></span><span class="cp-zone-tick ${ticks >= 3 ? "on" : ""}"></span></span></span>`;
  }

  function setAccent(a) {
    prefs.accent = ACCENTS[a] ? a : "theme";
    savePrefs();
    applyAll();
    renderModalIfOpen();
  }

  function setTextScale(s) {
    prefs.textScale = ["normal", "large", "xl"].includes(s) ? s : "normal";
    savePrefs();
    applyAll();
    renderModalIfOpen();
  }

  function toggleReducedMotion() {
    prefs.reducedMotion = !prefs.reducedMotion;
    savePrefs();
    applyAll();
    renderModalIfOpen();
  }

  function toggleTooltips() {
    prefs.tooltipsEnabled = !prefs.tooltipsEnabled;
    if (prefs.tooltipsEnabled) restoreStashedTitles();
    savePrefs();
    applyAll();
    renderModalIfOpen();
    window.SR5Toast?.info(`Tooltips ${prefs.tooltipsEnabled ? "enabled" : "disabled"}.`, { duration: 2000 });
  }

  function resetAppearance() {
    prefs = { theme: "dark", hudStyle: "graphite", accent: "theme", textScale: "normal", reducedMotion: false, tooltipsEnabled: true };
    restoreStashedTitles();
    savePrefs();
    applyAll();
    renderModalIfOpen();
    window.SR5Toast?.success("Appearance reset to default Graphite HUD.");
  }

  // --------------------------------------------------------------------------
  // APPEARANCE MANAGER MODAL
  // --------------------------------------------------------------------------
  function ensureModalDOM() {
    if (document.getElementById("swn-appearance-modal")) return;
    const m = document.createElement("div");
    m.id = "swn-appearance-modal";
    m.className = "fixed inset-0 hidden flex items-center justify-center p-4";
    m.style.zIndex = "var(--swn-z-modal)";
    m.style.backgroundColor = "rgba(12, 14, 19, 0.82)";
    m.addEventListener("click", (e) => { if (e.target === m) closeModal(); });
    m.innerHTML = `<div id="swn-appearance-dialog" class="md-dialog max-w-xl w-full flex flex-col" role="dialog" aria-modal="true" aria-label="Theme &amp; Appearance Manager"></div>`;
    document.body.appendChild(m);
  }

  function renderModalContent() {
    const dlg = document.getElementById("swn-appearance-dialog");
    if (!dlg) return;
    dlg.innerHTML = `
      <div class="px-5 py-3.5 flex items-center justify-between border-b md-divider" style="background-color: var(--md-surface-container);">
        <div>
          <span class="md-overline block">APPEARANCE &amp; ACCESSIBILITY</span>
          <h3 class="md-title">Theme, Text Scale &amp; Tooltips</h3>
        </div>
        <button type="button" onclick="SR5Appearance.closeModal()" class="md-btn-outlined py-1 px-3 text-xs">Close (Esc)</button>
      </div>
      <div class="p-5 space-y-4 text-xs overflow-y-auto" style="background-color: var(--md-surface);">
        <!-- CYBERPUNK / SIXTH WORLD HUD STYLE -->
        <div class="md-card-inner p-3.5 space-y-2">
          <span class="md-overline block">Cyberpunk / Sixth World HUD Theme</span>
          <div class="flex flex-wrap gap-2">
            ${Object.entries(HUD_STYLES).map(([id, st]) => `
              <button type="button" onclick="SR5Appearance.setHudStyle('${id}')" class="md-chip ${prefs.hudStyle === id ? "selected" : ""}" title="${st.desc}">
                <span style="display:inline-flex;gap:2px;align-items:center;">
                  <span style="display:inline-block;width:8px;height:8px;background:${st.swatch};"></span>
                  <span style="display:inline-block;width:8px;height:8px;background:${st.focus};"></span>
                </span>
                <span>${st.label}</span>
              </button>
            `).join("")}
          </div>
        </div>

        <!-- THEME -->
        <div class="md-card-inner p-3.5 space-y-2">
          <span class="md-overline block">Contrast Mode</span>
          <div class="flex flex-wrap gap-2">
            ${[
              { id: "dark",          label: "Dark (Default)" },
              { id: "light",         label: "Executive Light" },
              { id: "high-contrast", label: "High Contrast (AAA+)" }
            ].map(t => `
              <button type="button" onclick="SR5Appearance.setTheme('${t.id}')" class="md-chip ${prefs.theme === t.id ? "selected" : ""}">
                ${t.label}
              </button>
            `).join("")}
          </div>
        </div>

        <!-- ACCENT COLOR -->
        <div class="md-card-inner p-3.5 space-y-2">
          <span class="md-overline block">Primary Accent Color</span>
          <div class="flex flex-wrap gap-2">
            ${Object.entries(ACCENTS).map(([id, a]) => `
              <button type="button" onclick="SR5Appearance.setAccent('${id}')" class="md-chip ${prefs.accent === id ? "selected" : ""}">
                <span style="display:inline-block;width:10px;height:10px;border-radius:9999px;background:${a.primary};"></span>
                <span>${a.label}</span>
              </button>
            `).join("")}
          </div>
        </div>

        <!-- TEXT SCALE -->
        <div class="md-card-inner p-3.5 space-y-2">
          <span class="md-overline block">Text Size (Restored at Boot)</span>
          <div class="flex flex-wrap gap-2">
            ${[
              { id: "normal", label: "Normal (100%)" },
              { id: "large",  label: "Large (115%)" },
              { id: "xl",     label: "Extra Large (130%)" }
            ].map(s => `
              <button type="button" onclick="SR5Appearance.setTextScale('${s.id}')" class="md-chip ${prefs.textScale === s.id ? "selected" : ""}">
                ${s.label}
              </button>
            `).join("")}
          </div>
        </div>

        <!-- TOOLTIPS & MOTION -->
        <div class="swn-grid-2">
          <div class="md-card-inner p-3.5 flex items-center justify-between gap-2">
            <div>
              <div class="font-semibold">Global Tooltips</div>
              <div class="md-body-sm">Explanatory hints on hover/focus</div>
            </div>
            <button type="button" onclick="SR5Appearance.toggleTooltips()" class="md-chip shrink-0 ${prefs.tooltipsEnabled ? "selected" : ""}">
              ${prefs.tooltipsEnabled ? "ON" : "OFF"}
            </button>
          </div>
          <div class="md-card-inner p-3.5 flex items-center justify-between gap-2">
            <div>
              <div class="font-semibold">Reduced Motion</div>
              <div class="md-body-sm">Disable transitions &amp; animations</div>
            </div>
            <button type="button" onclick="SR5Appearance.toggleReducedMotion()" class="md-chip shrink-0 ${prefs.reducedMotion ? "selected" : ""}">
              ${prefs.reducedMotion ? "ON" : "OFF"}
            </button>
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t md-divider">
          <button type="button" onclick="SR5Appearance.closeModal(); window.SR5Workspace?.openSettings();" class="md-btn-tonal py-1.5 px-3 text-xs">Open Density &amp; Layout Settings</button>
          <button type="button" onclick="SR5Appearance.resetAppearance()" class="md-btn-outlined py-1.5 px-3 text-xs">Reset Defaults</button>
        </div>
      </div>
    `;
  }

  function renderModalIfOpen() {
    const m = document.getElementById("swn-appearance-modal");
    if (m && !m.classList.contains("hidden")) renderModalContent();
  }

  function openModal() {
    ensureModalDOM();
    renderModalContent();
    document.getElementById("swn-appearance-modal")?.classList.remove("hidden");
  }

  function closeModal() {
    document.getElementById("swn-appearance-modal")?.classList.add("hidden");
  }

  // --------------------------------------------------------------------------
  // NIVÅ 3.2: GLOBAL MODAL FOCUS TRAP & FOCUS RESTORATION
  // --------------------------------------------------------------------------
  const FOCUSABLE_SEL = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  let lastTriggerEl = null;
  let trackedModalEl = null;

  function findTopVisibleDialog() {
    const candidates = Array.from(document.querySelectorAll('[role="dialog"], .md-dialog'));
    for (let i = candidates.length - 1; i >= 0; i--) {
      const el = candidates[i];
      if (!el.offsetParent && getComputedStyle(el).position !== "fixed") continue;
      if (el.closest(".hidden")) continue;
      return el;
    }
    return null;
  }

  function syncFocusTrap() {
    const topDlg = findTopVisibleDialog();
    if (topDlg && topDlg !== trackedModalEl) {
      if (!trackedModalEl && document.activeElement && document.activeElement !== document.body) {
        lastTriggerEl = document.activeElement;
      }
      trackedModalEl = topDlg;
      if (!topDlg.contains(document.activeElement)) {
        const first = topDlg.querySelector(FOCUSABLE_SEL);
        if (first) setTimeout(() => first.focus?.(), 0);
      }
    } else if (!topDlg && trackedModalEl) {
      trackedModalEl = null;
      if (lastTriggerEl && document.contains(lastTriggerEl)) {
        const prev = lastTriggerEl;
        lastTriggerEl = null;
        setTimeout(() => prev.focus?.(), 0);
      }
    }
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      const m = document.getElementById("swn-appearance-modal");
      if (m && !m.classList.contains("hidden")) {
        e.preventDefault();
        closeModal();
        return;
      }
    }
    if (e.key !== "Tab") return;
    const topDlg = findTopVisibleDialog();
    if (!topDlg) return;
    const focusables = Array.from(topDlg.querySelectorAll(FOCUSABLE_SEL)).filter(el => el.offsetParent !== null);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey) {
      if (document.activeElement === first || !topDlg.contains(document.activeElement)) {
        e.preventDefault();
        last.focus();
      }
    } else {
      if (document.activeElement === last || !topDlg.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  // Observe modal open/close transitions for automatic Focus Trap & Restoration
  function initObservers() {
    applyAll();
    if (typeof MutationObserver !== "undefined" && document.body) {
      const mo = new MutationObserver(() => syncFocusTrap());
      mo.observe(document.body, { attributes: true, attributeFilter: ["class", "style"], childList: true, subtree: true });
    }
  }

  loadPrefs();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initObservers);
  } else {
    initObservers();
  }

  return {
    getPrefs: () => ({ ...prefs }),
    HUD_STYLES,
    setTheme,
    setHudStyle,
    setAccent,
    setTextScale,
    toggleReducedMotion,
    toggleTooltips,
    resetAppearance,
    renderZoneBadge,
    openModal,
    closeModal
  };
})();
