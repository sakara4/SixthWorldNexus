/**
 * SIXTH WORLD NEXUS UI - NIVÅ 2.6: UNIFIED OVERLAY, MODAL & SMART POSITIONING MANAGER
 * Centralizes Modal sizes (sm/md/lg/full), topmost-only Escape & backdrop closing across
 * all existing & future modals, body scroll-lock, and viewport-aware edge-flip positioning.
 * 100% Offline (file:///), zero external dependencies.
 */
window.SR5Overlays = (function() {
  const esc = (s) => (window.escHtml
    ? window.escHtml(s)
    : String(s ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;"));

  const OVERLAY_CLOSERS = {
    "swn-generic-modal":        () => closeModal(),
    "sr5-confirm-modal":        () => window.SR5BuilderModals?.closeConfirmModal?.(),
    "sr5-form-modal":           () => window.SR5BuilderModals?.closeFormModal?.(),
    "swn-command-palette":      () => window.SR5CommandPalette?.close?.(),
    "swn-appearance-modal":     () => window.SR5Appearance?.closeModal?.(),
    "swn-shortcuts-modal":      () => window.SR5Shortcuts?.closeModal?.(),
    "sr5-catalog-modal":        () => window.SR5CatalogModal?.close?.(),
    "sr5-workbench-modal":      () => window.SR5Workbench?.close?.(),
    "sr5-books-modal":          () => window.SR5OmniBuilder?.closeBooksModal?.(),
    "sr5-custom-drug-modal":    () => window.SR5OmniBuilder?.closeCustomDrugModal?.(),
    "sr5-rules-modal":          () => window.SR5RulesModal?.close?.(),
    "sr5-calcs-modal":          () => window.SR5Calculators?.close?.(),
    "sr5-homebrew-modal":       () => window.SR5CustomItemBuilder?.close?.(),
    "sr5-campaign-rules-modal": () => window.SR5CampaignRules?.closeModal?.(),
    "sr5-contacts-map-modal":   () => window.SR5CampaignContactsMap?.closeModal?.(),
    "sr5-downtime-modal":       () => window.SR5CampaignDowntime?.closeModal?.(),
    "sr5-group-ledger-modal":   () => window.SR5CampaignLedger?.closeModal?.(),
    "sr5-sync-modal":           () => window.SR5SyncBackup?.close?.(),
    "sr5-print-preview-modal":  () => window.SR5PrintSheet?.closePreview?.(),
    "sr5-quick-rules-drawer":   () => window.SR5QuickRules?.close?.(),
    "swn-side-drawer":          () => window.SR5Workspace?.closeDrawer?.()
  };

  let genericOnClose = null;

  function isVisible(el) {
    return Boolean(el && !el.classList.contains("hidden") && el.style.display !== "none");
  }

  function closeById(id) {
    const fn = OVERLAY_CLOSERS[id];
    if (typeof fn === "function") {
      fn();
      syncBodyScrollLock();
      return true;
    }
    const el = document.getElementById(id);
    if (el) {
      el.classList.add("hidden");
      syncBodyScrollLock();
      return true;
    }
    return false;
  }

  function getOpenOverlays() {
    const open = [];
    const seen = new Set();
    const check = (el) => {
      if (!el || !el.id || seen.has(el.id) || !isVisible(el)) return;
      seen.add(el.id);
      const z = parseInt(window.getComputedStyle(el).zIndex, 10) || 0;
      open.push({ el, id: el.id, z });
    };

    Object.keys(OVERLAY_CLOSERS).forEach(id => check(document.getElementById(id)));
    document.querySelectorAll(".swn-modal-backdrop").forEach(check);

    open.sort((a, b) => a.z - b.z);
    return open;
  }

  function syncBodyScrollLock() {
    if (!document.body) return;
    const hasModal = getOpenOverlays().some(o => o.id !== "swn-side-drawer");
    document.body.classList.toggle("swn-modal-open", hasModal);
  }

  function ensureGenericModalDOM() {
    if (document.getElementById("swn-generic-modal")) return;
    const wrap = document.createElement("div");
    wrap.id = "swn-generic-modal";
    wrap.className = "swn-modal-backdrop hidden";
    wrap.innerHTML = `
      <div id="swn-generic-dialog" class="md-dialog swn-modal-md" role="dialog" aria-modal="true" aria-labelledby="swn-gm-title">
        <div class="swn-modal-header">
          <div class="min-w-0">
            <span id="swn-gm-sub" class="md-overline block truncate">DIALOG</span>
            <h3 id="swn-gm-title" class="md-title truncate">Title</h3>
          </div>
          <button type="button" onclick="SR5Overlays.closeModal()" class="md-btn-outlined py-1 px-3 text-xs shrink-0">Close (Esc)</button>
        </div>
        <div id="swn-gm-body" class="swn-modal-body swn-scroll-region"></div>
        <div id="swn-gm-footer" class="swn-modal-footer hidden"></div>
      </div>
    `;
    document.body.appendChild(wrap);
  }

  function openModal(opts) {
    ensureGenericModalDOM();
    const o = opts || {};
    const size = ["sm", "md", "lg", "full"].includes(o.size) ? o.size : "md";
    genericOnClose = typeof o.onClose === "function" ? o.onClose : null;

    const wrap = document.getElementById("swn-generic-modal");
    const dlg = document.getElementById("swn-generic-dialog");
    const subEl = document.getElementById("swn-gm-sub");
    const titleEl = document.getElementById("swn-gm-title");
    const bodyEl = document.getElementById("swn-gm-body");
    const footerEl = document.getElementById("swn-gm-footer");

    if (dlg) dlg.className = `md-dialog swn-modal-${size}`;
    if (subEl) subEl.textContent = o.subtitle || "SIXTH WORLD NEXUS";
    if (titleEl) titleEl.textContent = o.title || "Dialog";
    if (bodyEl) bodyEl.innerHTML = o.bodyHtml !== undefined ? o.bodyHtml : `<div class="md-body-sm">${esc(o.message || "")}</div>`;
    if (footerEl) {
      if (o.footerHtml) {
        footerEl.innerHTML = o.footerHtml;
        footerEl.classList.remove("hidden");
      } else {
        footerEl.innerHTML = "";
        footerEl.classList.add("hidden");
      }
    }
    if (wrap) wrap.classList.remove("hidden");
    syncBodyScrollLock();
  }

  function closeModal() {
    const wrap = document.getElementById("swn-generic-modal");
    if (wrap) wrap.classList.add("hidden");
    const cb = genericOnClose;
    genericOnClose = null;
    syncBodyScrollLock();
    if (cb) cb();
  }

  function positionFloating(panelEl, anchorOrPoint, opts) {
    if (!panelEl) return;
    const o = opts || {};
    const vw = window.innerWidth || document.documentElement.clientWidth || 1024;
    const vh = window.innerHeight || document.documentElement.clientHeight || 768;

    if (o.mobileSheet && vw <= 768) {
      panelEl.style.left = "";
      panelEl.style.right = "";
      panelEl.style.top = "";
      panelEl.style.bottom = "";
      panelEl.dataset.placement = "bottom-sheet";
      return;
    }

    const pad = Number(o.pad ?? 8);
    const gap = Number(o.gap ?? 6);
    const rect = panelEl.getBoundingClientRect();
    const pw = rect.width || panelEl.offsetWidth || 240;
    const ph = rect.height || panelEl.offsetHeight || 200;

    let left = pad;
    let top = pad;
    let placement = "bottom";

    if (panelEl.parentElement && panelEl.parentElement !== document.body && !o.noPortal) {
      document.body.appendChild(panelEl);
    }
    if (anchorOrPoint && typeof anchorOrPoint.getBoundingClientRect === "function") {
      const ar = anchorOrPoint.getBoundingClientRect();
      const spaceBelow = vh - ar.bottom - gap - pad;
      const spaceAbove = ar.top - gap - pad;
      if (ph <= spaceBelow || spaceBelow >= spaceAbove) {
        top = ar.bottom + gap;
        placement = "bottom";
      } else {
        top = ar.top - gap - ph;
        placement = "top";
      }
      left = o.align === "right" ? (ar.right - pw) : ar.left;
    } else {
      const px = Number(anchorOrPoint?.x ?? anchorOrPoint?.clientX ?? 160);
      const py = Number(anchorOrPoint?.y ?? anchorOrPoint?.clientY ?? 80);
      left = (px + pw > vw - pad) ? (px - pw) : px;
      if (py + ph > vh - pad && py - ph >= pad) {
        top = py - ph;
        placement = "top";
      } else {
        top = py;
        placement = "bottom";
      }
    }

    left = Math.max(pad, Math.min(vw - pw - pad, left));
    top = Math.max(pad, Math.min(vh - ph - pad, top));

    panelEl.style.left = Math.round(left) + "px";
    panelEl.style.top = Math.round(top) + "px";
    panelEl.style.right = "auto";
    panelEl.style.bottom = "auto";
    panelEl.dataset.placement = placement;
  }

  document.addEventListener("click", (e) => {
    const target = e.target;
    if (!target || !target.id) return;
    if (Object.prototype.hasOwnProperty.call(OVERLAY_CLOSERS, target.id) && target.id !== "swn-side-drawer") {
      if (isVisible(target)) {
        closeById(target.id);
      }
    }
  });

  window.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;

    if (window.SR5Tooltip?.isInspectMode?.()) {
      e.preventDefault();
      e.stopImmediatePropagation();
      window.SR5Tooltip.toggleInspectMode(false);
      return;
    }

    const ctxMenu = document.getElementById("swn-context-menu");
    if (isVisible(ctxMenu)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      window.SR5Workspace?.closeContextMenu?.();
      return;
    }

    const toolsMenu = document.getElementById("swn-tools-menu");
    if (isVisible(toolsMenu)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      window.SWNShell?.closeToolsMenu?.();
      return;
    }

    const open = getOpenOverlays();
    if (open.length > 0) {
      const top = open[open.length - 1];
      e.preventDefault();
      e.stopImmediatePropagation();
      closeById(top.id);
    }
  }, true);

  function initObserver() {
    if (typeof MutationObserver === "undefined" || !document.body) return;
    const mo = new MutationObserver(() => syncBodyScrollLock());
    mo.observe(document.body, { attributes: true, attributeFilter: ["class"], subtree: true, childList: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initObserver);
  } else {
    initObserver();
  }

  return {
    openModal,
    closeModal,
    closeById,
    getOpenOverlays,
    positionFloating
  };
})();