/**
 * SIXTH WORLD NEXUS UI - NIVÅ 2.5 & 2.6:
 * Global Toast Notifications, localStorage 5MB Quota Monitor, Save Status
 * & Global Keyboard Shortcuts (Ctrl+1..7, Ctrl+S, Ctrl+/).
 * 100% Offline (file:///), M3 Design System v2.
 */
window.SR5Toast = (function() {
  let toastSeq = 0;
  let quotaWarned = false;
  const QUOTA_BYTES = 5 * 1024 * 1024; // ~5 MB standard browser localStorage limit

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function ensureStack() {
    let stack = document.getElementById("swn-toast-stack");
    if (!stack && document.body) {
      stack = document.createElement("div");
      stack.id = "swn-toast-stack";
      stack.className = "swn-toast-stack";
      stack.setAttribute("aria-live", "polite");
      stack.setAttribute("aria-atomic", "false");
      document.body.appendChild(stack);
    }
    return stack;
  }

  function dismiss(id) {
    const el = document.getElementById("swn-toast-" + id);
    if (!el) return;
    el.classList.add("is-leaving");
    setTimeout(() => { el.remove(); }, 180);
  }

  function show(message, opts) {
    const o = opts || {};
    const type = ["success", "warning", "error", "info"].includes(o.type) ? o.type : "info";
    const duration = Number(o.duration ?? (type === "error" ? 5500 : 3400));
    const stack = ensureStack();
    if (!stack) return null;

    const id = ++toastSeq;
    const item = document.createElement("div");
    item.id = "swn-toast-" + id;
    item.className = `swn-toast is-${type}`;
    item.setAttribute("role", type === "error" ? "alert" : "status");

    const icons = { success: "&#10003;", warning: "!", error: "&#10005;", info: "i" };
    item.innerHTML = `
      <span class="swn-toast-icon mono" aria-hidden="true">${icons[type]}</span>
      <span class="swn-toast-msg">${esc(message)}</span>
      ${o.actionLabel ? `<button type="button" class="swn-toast-action">${esc(o.actionLabel)}</button>` : ""}
      <button type="button" class="swn-toast-close" aria-label="Dismiss notification">&times;</button>
    `;

    const closeBtn = item.querySelector(".swn-toast-close");
    if (closeBtn) closeBtn.addEventListener("click", () => dismiss(id));

    const actBtn = item.querySelector(".swn-toast-action");
    if (actBtn && typeof o.onAction === "function") {
      actBtn.addEventListener("click", () => {
        try { o.onAction(); } finally { dismiss(id); }
      });
    }

    stack.appendChild(item);
    while (stack.children.length > 4) {
      stack.firstElementChild.remove();
    }

    if (duration > 0) {
      setTimeout(() => dismiss(id), duration);
    }
    return id;
  }

  function getStorageUsage() {
    let chars = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i) || "";
        const v = localStorage.getItem(k) || "";
        chars += k.length + v.length;
      }
    } catch (_) {}
    const bytes = chars * 2; // UTF-16 in localStorage
    const pct = Math.min(100, Math.round((bytes / QUOTA_BYTES) * 100));
    return { bytes, kb: Math.round(bytes / 1024), mb: (bytes / (1024 * 1024)).toFixed(2), pct };
  }

  function updateSaveStatus() {
    const el = document.getElementById("topbar-save-status");
    const usage = getStorageUsage();
    const stamp = new Date().toTimeString().slice(0, 8);
    if (el) {
      el.textContent = `Saved ${stamp}`;
      el.setAttribute("data-tip", `Saved locally at ${stamp}. Browser storage used: ${usage.kb.toLocaleString()} KB (${usage.pct}% of 5 MB quota).`);
      el.classList.remove("is-unsaved");
      el.classList.toggle("is-warn", usage.pct >= 75);
    }
    if (usage.pct >= 75 && !quotaWarned) {
      quotaWarned = true;
      show(`Local storage is ${usage.pct}% full (${usage.mb} MB / 5 MB). Export a Campaign Backup soon!`, {
        type: "warning",
        duration: 7000,
        actionLabel: "Backup",
        onAction: () => window.SR5SyncBackup?.open()
      });
    }
    return usage;
  }

  return {
    show,
    dismiss,
    success: (m, o) => show(m, { ...(o || {}), type: "success" }),
    warn:    (m, o) => show(m, { ...(o || {}), type: "warning" }),
    error:   (m, o) => show(m, { ...(o || {}), type: "error" }),
    info:    (m, o) => show(m, { ...(o || {}), type: "info" }),
    getStorageUsage,
    updateSaveStatus,
    markUnsaved(reason) {
      const el = document.getElementById("topbar-save-status");
      if (el) {
        el.textContent = "Unsaved *";
        el.classList.add("is-unsaved");
        el.setAttribute("data-tip", reason || "Unsaved changes. Press Ctrl+S to save.");
      }
    }
  };
})();

window.SR5Shortcuts = (function() {
  const VIEW_KEYS = {
    "1": { view: "dashboard",      label: "Dashboard (Home)" },
    "2": { view: "builder",        label: "Character Builder" },
    "3": { view: "play",           label: "Play Sheet" },
    "4": { view: "gm",             label: "GM Mode" },
    "5": { view: "run_planner",    label: "Run Planner" },
    "6": { view: "group_overview", label: "Group Overview" },
    "7": { view: "world_overview", label: "World Overview" }
  };

  function ensureModalDOM() {
    if (document.getElementById("swn-shortcuts-modal")) return;
    const m = document.createElement("div");
    m.id = "swn-shortcuts-modal";
    m.className = "fixed inset-0 hidden flex items-center justify-center p-4";
    m.style.zIndex = "var(--swn-z-modal)";
    m.style.backgroundColor = "rgba(12, 14, 19, 0.82)";
    m.addEventListener("click", (e) => { if (e.target === m) closeModal(); });
    m.innerHTML = `
      <div class="md-dialog max-w-xl w-full flex flex-col" role="dialog" aria-modal="true" aria-label="Keyboard Shortcuts">
        <div class="px-5 py-3.5 flex items-center justify-between border-b md-divider" style="background-color: var(--md-surface-container);">
          <div>
            <span class="md-overline block">KEYBOARD NAVIGATION</span>
            <h3 class="md-title">Global Keyboard Shortcuts</h3>
          </div>
          <button type="button" onclick="SR5Shortcuts.closeModal()" class="md-btn-outlined py-1 px-3 text-xs">Close (Esc)</button>
        </div>
        <div class="p-5 space-y-4 text-xs overflow-y-auto" style="background-color: var(--md-surface);">
          <div class="space-y-1.5">
            <span class="md-overline block">Global Commands</span>
            <div class="swn-tactical-row"><span>Open Universal Command Palette</span><span class="md-badge-primary px-2 py-0.5 mono font-bold">Ctrl + K</span></div>
            <div class="swn-tactical-row"><span>Save Local Snapshot Now</span><span class="md-badge-secondary px-2 py-0.5 mono font-bold">Ctrl + S</span></div>
            <div class="swn-tactical-row"><span>Undo / Redo Last Change</span><span class="md-badge-secondary px-2 py-0.5 mono font-bold">Ctrl + Z / Ctrl + Y</span></div>
            <div class="swn-tactical-row"><span>Show This Shortcuts Guide</span><span class="md-badge-secondary px-2 py-0.5 mono font-bold">Ctrl + /</span></div>
            <div class="swn-tactical-row"><span>Close Top Modal / Drawer / Menu</span><span class="md-badge-secondary px-2 py-0.5 mono font-bold">Escape</span></div>
          </div>
          <div class="space-y-1.5">
            <span class="md-overline block">Primary Views (1 &ndash; 7)</span>
            <div class="swn-grid-2">
              ${Object.entries(VIEW_KEYS).map(([k, v]) => `
                <button type="button" onclick="SR5Shortcuts.closeModal(); AppStore.setView('${v.view}');" class="swn-tactical-row border-0 cursor-pointer text-inherit">
                  <span>${v.label}</span>
                  <span class="md-badge-tertiary px-2 py-0.5 mono font-bold">Ctrl + ${k}</span>
                </button>
              `).join("")}
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(m);
  }

  function openModal() {
    ensureModalDOM();
    document.getElementById("swn-shortcuts-modal")?.classList.remove("hidden");
  }

  function closeModal() {
    document.getElementById("swn-shortcuts-modal")?.classList.add("hidden");
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      const sm = document.getElementById("swn-shortcuts-modal");
      if (sm && !sm.classList.contains("hidden")) {
        e.preventDefault();
        closeModal();
      }
      return;
    }

    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const key = String(e.key || "");

    if (key.toLowerCase() === "s") {
      e.preventDefault();
      if (window.SR5SyncBackup?.saveAutoSnapshot) window.SR5SyncBackup.saveAutoSnapshot();
      const usage = window.SR5Toast?.updateSaveStatus?.();
      window.SR5Toast?.success(`Saved locally (${usage ? usage.kb + " KB used" : "OK"}).`);
      return;
    }

    if (key === "/" || key === "?") {
      e.preventDefault();
      const sm = document.getElementById("swn-shortcuts-modal");
      if (sm && !sm.classList.contains("hidden")) closeModal();
      else openModal();
      return;
    }

    const tag = String(document.activeElement?.tagName || "").toUpperCase();
    const isTyping = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || document.activeElement?.isContentEditable;
    if (isTyping) return;

    if (VIEW_KEYS[key] && window.AppStore?.setView) {
      e.preventDefault();
      window.AppStore.setView(VIEW_KEYS[key].view);
      window.SR5Toast?.info(`Switched to ${VIEW_KEYS[key].label}`, { duration: 1600 });
    }
  });

  return { openModal, closeModal, VIEW_KEYS };
})();
