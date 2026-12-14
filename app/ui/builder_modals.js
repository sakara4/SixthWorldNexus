/**
 * SIXTH WORLD NEXUS UI - M3 FORM DIALOGS (window.SR5BuilderModals)
 * Replaces all blocking browser prompt() calls with non-blocking Material Design 3
 * form dialogs with full HTML escaping and keyboard (Enter / Escape) support.
 */
window.SR5BuilderModals = (function() {
  let activeSubmitCb = null;
  let activeFields = [];

  function ensureFormModalDOM() {
    if (document.getElementById("sr5-form-modal")) return;
    const m = document.createElement("div");
    m.id = "sr5-form-modal";
    m.className = "fixed inset-0 z-50 hidden flex items-center justify-center p-6";
    m.style.backgroundColor = "rgba(12, 14, 19, 0.82)";
    m.innerHTML = `
      <div class="md-dialog max-w-md w-full flex flex-col">
        <div class="px-6 py-4 flex items-center justify-between border-b md-divider" style="background-color: var(--md-surface-container);">
          <div>
            <span id="fm-subtitle" class="md-overline block">SIXTH WORLD NEXUS INPUT</span>
            <h3 id="fm-title" class="md-title">Add Entry</h3>
          </div>
          <button onclick="SR5BuilderModals.closeFormModal()" class="md-btn-outlined py-1 px-3">Cancel</button>
        </div>
        <form id="fm-form" novalidate onsubmit="SR5BuilderModals.submitForm(event)" class="p-6 space-y-4" style="background-color: var(--md-surface);">
          <div id="fm-fields" class="space-y-3"></div>
          <div class="flex justify-end gap-2 pt-2 border-t md-divider">
            <button type="button" onclick="SR5BuilderModals.closeFormModal()" class="md-btn-outlined">Cancel</button>
            <button type="submit" class="md-btn-filled">+ Confirm</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(m);
  }

  function openFormModal(cfg) {
    ensureFormModalDOM();
    const esc = window.escHtml || (s => String(s ?? ""));
    activeSubmitCb = cfg.onSubmit || null;
    activeFields = cfg.fields || [];

    document.getElementById("fm-title").textContent = cfg.title || "Add Entry";
    document.getElementById("fm-subtitle").textContent = cfg.subtitle || "RUNNER CONFIGURATION";

    const fieldsEl = document.getElementById("fm-fields");
    fieldsEl.innerHTML = activeFields.map((f, idx) => {
      const fId = `fm-input-${idx}`;
      if (f.type === "select") {
        return `
          <div>
            <label for="${fId}" class="md-overline block mb-1">${esc(f.label)}</label>
            <select id="${fId}" class="md-select w-full text-xs">
              ${(f.options || []).map(opt => `<option value="${esc(opt)}" ${f.value === opt ? 'selected' : ''}>${esc(opt)}</option>`).join("")}
            </select>
          </div>
        `;
      }
      if (f.type === "number") {
        return `
          <div>
            <label for="${fId}" class="md-overline block mb-1">${esc(f.label)}</label>
            <input id="${fId}" type="number" min="${f.min ?? 1}" max="${f.max ?? 99}" value="${esc(f.value ?? 1)}" class="md-input w-full mono font-bold" />
          </div>
        `;
      }
      return `
        <div>
          <label for="${fId}" class="md-overline block mb-1">${esc(f.label)}</label>
          <input id="${fId}" type="text" value="${esc(f.value ?? '')}" placeholder="${esc(f.placeholder ?? '')}" class="md-input w-full" />
        </div>
      `;
    }).join("");

    document.getElementById("sr5-form-modal").classList.remove("hidden");
    const firstInput = document.getElementById("fm-input-0");
    if (firstInput) firstInput.focus();
  }

  function closeFormModal() {
    const m = document.getElementById("sr5-form-modal");
    if (m) m.classList.add("hidden");
    activeSubmitCb = null;
  }

  function submitForm(ev) {
    if (ev && typeof ev.preventDefault === "function") ev.preventDefault();
    const values = {};
    activeFields.forEach((f, idx) => {
      const el = document.getElementById(`fm-input-${idx}`);
      if (!el) return;
      values[f.key] = f.type === "number" ? (parseInt(el.value, 10) || Number(f.value || 1)) : el.value.trim();
    });
    const cb = activeSubmitCb;
    closeFormModal();
    if (cb) cb(values);
  }


  let activeConfirmCb = null;

  function ensureConfirmModalDOM() {
    if (document.getElementById("sr5-confirm-modal")) return;
    const m = document.createElement("div");
    m.id = "sr5-confirm-modal";
    m.className = "fixed inset-0 hidden flex items-center justify-center p-4";
    m.style.zIndex = "var(--swn-z-modal)";
    m.style.backgroundColor = "rgba(12, 14, 19, 0.84)";
    m.addEventListener("click", (e) => { if (e.target === m) closeConfirmModal(); });
    m.innerHTML = `
      <div class="md-dialog max-w-md w-full flex flex-col" role="dialog" aria-modal="true" aria-labelledby="cm-title">
        <div class="px-5 py-3.5 flex items-center justify-between border-b md-divider" style="background-color: var(--md-surface-container);">
          <div>
            <span id="cm-subtitle" class="md-overline block">CONFIRM ACTION</span>
            <h3 id="cm-title" class="md-title">Are you sure?</h3>
          </div>
          <button type="button" onclick="SR5BuilderModals.closeConfirmModal()" class="md-btn-outlined py-1 px-3 text-xs">Cancel</button>
        </div>
        <div class="p-5 space-y-4" style="background-color: var(--md-surface);">
          <p id="cm-message" class="md-body-sm leading-relaxed"></p>
          <div class="flex justify-end gap-2 pt-2 border-t md-divider">
            <button type="button" id="cm-cancel-btn" onclick="SR5BuilderModals.closeConfirmModal()" class="md-btn-outlined py-1.5 px-4 text-xs">Cancel</button>
            <button type="button" id="cm-confirm-btn" onclick="SR5BuilderModals.acceptConfirm()" class="md-btn-error py-1.5 px-4 text-xs">Confirm</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(m);
  }

  function openConfirmModal(cfg) {
    ensureConfirmModalDOM();
    const o = cfg || {};
    activeConfirmCb = typeof o.onConfirm === "function" ? o.onConfirm : null;
    document.getElementById("cm-subtitle").textContent = o.subtitle || "CONFIRM ACTION";
    document.getElementById("cm-title").textContent = o.title || "Confirm Action";
    document.getElementById("cm-message").textContent = o.message || "Proceed with this action?";
    const okBtn = document.getElementById("cm-confirm-btn");
    const cancelBtn = document.getElementById("cm-cancel-btn");
    if (okBtn) {
      okBtn.textContent = o.confirmLabel || "Confirm";
      okBtn.className = (o.danger === false ? "md-btn-filled" : "md-btn-error") + " py-1.5 px-4 text-xs";
    }
    if (cancelBtn) cancelBtn.textContent = o.cancelLabel || "Cancel";
    document.getElementById("sr5-confirm-modal").classList.remove("hidden");
    okBtn?.focus();
  }

  function closeConfirmModal() {
    document.getElementById("sr5-confirm-modal")?.classList.add("hidden");
    activeConfirmCb = null;
  }

  function acceptConfirm() {
    const cb = activeConfirmCb;
    closeConfirmModal();
    if (cb) cb();
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      const cm = document.getElementById("sr5-confirm-modal");
      if (cm && !cm.classList.contains("hidden")) closeConfirmModal();
      const fm = document.getElementById("sr5-form-modal");
      if (fm && !fm.classList.contains("hidden")) closeFormModal();
    }
  });

  return { openFormModal, closeFormModal, submitForm, openConfirmModal, closeConfirmModal, acceptConfirm };
})();
