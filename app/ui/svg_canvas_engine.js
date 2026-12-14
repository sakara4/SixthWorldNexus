/**
 * SIXTH WORLD NEXUS UI - NIVÅ 3.3: SHARED SVG CANVAS ENGINE (v3 DRAG-ANYWHERE)
 * - Drag ANYWHERE on the canvas (including over nodes) with 5px drag threshold
 * - Clicks (< 5px movement) pass cleanly through to nodes; drags (>= 5px) suppress click
 * - Smooth rAF pan with exact viewBox 1:1 mapping + pointer-centered wheel zoom
 * 100% Offline (file:///), Pointer + Touch + Wheel support, M3 Design System v2.
 */
window.SR5SvgCanvas = (function() {
  const instances = new Map();
  const DRAG_THRESHOLD_PX = 5;

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function renderToolbar(canvasId, opts) {
    const o = opts || {};
    const title = (window.escHtml || (s => String(s ?? "")))(o.title || "Interactive Map");
    const prev = instances.get(canvasId);
    const zoomPct = prev ? Math.round(prev.scale * 100) : 100;
    return `
      <div class="swn-svg-toolbar">
        <div class="flex items-center gap-2 min-w-0">
          <span class="md-overline truncate">${title}</span>
          <span id="${canvasId}-zoom-lbl" class="md-badge-secondary px-2 py-0.5 mono text-[11px] font-bold">${zoomPct}%</span>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <button type="button" onclick="SR5SvgCanvas.zoomBy('${canvasId}', 1.2)" class="md-icon-btn w-7 h-7 text-xs" title="Zoom In">+</button>
          <button type="button" onclick="SR5SvgCanvas.zoomBy('${canvasId}', 0.83)" class="md-icon-btn w-7 h-7 text-xs" title="Zoom Out">&minus;</button>
          <button type="button" onclick="SR5SvgCanvas.fit('${canvasId}')" class="md-btn-tonal py-1 px-2.5 text-xs" title="Fit All Content to View">Fit</button>
          <button type="button" onclick="SR5SvgCanvas.reset('${canvasId}')" class="md-btn-outlined py-1 px-2.5 text-xs" title="Reset Zoom to 100%">100%</button>
        </div>
      </div>
    `;
  }

  function renderShell(canvasId, innerSvgContent, opts) {
    const o = opts || {};
    const h = Number(o.height || 460);
    const w = Number(o.contentWidth || 1000);
    const ch = Number(o.contentHeight || 640);
    const prev = instances.get(canvasId);
    const initTransform = prev
      ? ` transform="translate(${prev.tx.toFixed(1)}, ${prev.ty.toFixed(1)}) scale(${prev.scale.toFixed(3)})"`
      : "";
    return `
      <div id="${canvasId}-wrap" class="swn-svg-wrap" data-swn-canvas="${canvasId}" data-cw="${w}" data-ch="${ch}">
        ${renderToolbar(canvasId, o)}
        <div id="${canvasId}-stage" class="swn-svg-stage swn-keep-scroll" style="height:${h}px;">
          <svg id="${canvasId}" class="swn-svg-root" width="100%" height="100%" viewBox="0 0 ${w} ${ch}" preserveAspectRatio="xMidYMid meet">
            <rect x="-4000" y="-4000" width="9000" height="9000" fill="transparent" />
            <g id="${canvasId}-vp" class="swn-svg-vp"${initTransform}>
              ${innerSvgContent || ""}
            </g>
          </svg>
        </div>
      </div>
    `;
  }

  function applyTransformNow(inst) {
    inst._raf = 0;
    const vp = inst._vp || document.getElementById(inst.id + "-vp");
    if (vp) {
      vp.setAttribute("transform", `translate(${inst.tx.toFixed(1)}, ${inst.ty.toFixed(1)}) scale(${inst.scale.toFixed(3)})`);
    }
    const lbl = inst._lbl || document.getElementById(inst.id + "-zoom-lbl");
    if (lbl) lbl.textContent = `${Math.round(inst.scale * 100)}%`;

    const miniRect = inst._miniRect || document.getElementById(inst.id + "-mini-rect");
    if (miniRect) {
      const vwPct = clamp(100 / inst.scale, 12, 100);
      const vhPct = clamp(100 / inst.scale, 12, 100);
      const leftPct = clamp((-inst.tx / (inst.cw * inst.scale)) * 100, 0, 100 - vwPct);
      const topPct = clamp((-inst.ty / (inst.ch * inst.scale)) * 100, 0, 100 - vhPct);
      miniRect.style.width = vwPct + "%";
      miniRect.style.height = vhPct + "%";
      miniRect.style.left = leftPct + "%";
      miniRect.style.top = topPct + "%";
    }
  }

  function scheduleApply(inst) {
    if (inst._raf) return;
    inst._raf = requestAnimationFrame(() => applyTransformNow(inst));
  }

  function getViewBoxMetrics(stage, cw, ch) {
    const r = stage.getBoundingClientRect();
    if (!r.width || !r.height) return { scale: 1, offX: 0, offY: 0, rect: r };
    const scale = Math.max(cw / r.width, ch / r.height);
    const renderedW = cw / scale;
    const renderedH = ch / scale;
    const offX = (r.width - renderedW) / 2;
    const offY = (r.height - renderedH) / 2;
    return { scale, offX, offY, rect: r };
  }

  function mount(canvasId, opts) {
    const stage = document.getElementById(canvasId + "-stage");
    const wrap = document.getElementById(canvasId + "-wrap");
    if (!stage || !wrap) return null;

    const cw = Number(wrap.getAttribute("data-cw") || opts?.contentWidth || 1000);
    const ch = Number(wrap.getAttribute("data-ch") || opts?.contentHeight || 640);
    const prev = instances.get(canvasId);
    const inst = {
      id: canvasId,
      scale: prev ? prev.scale : 1,
      tx: prev ? prev.tx : 0,
      ty: prev ? prev.ty : 0,
      cw,
      ch,
      selectedNodeId: prev ? prev.selectedNodeId : null,
      _raf: 0,
      _vp: document.getElementById(canvasId + "-vp"),
      _lbl: document.getElementById(canvasId + "-zoom-lbl"),
      _miniRect: document.getElementById(canvasId + "-mini-rect")
    };
    instances.set(canvasId, inst);

    if (stage.dataset.swnBound === "1") {
      applyTransformNow(inst);
      return inst;
    }
    stage.dataset.swnBound = "1";

    let pointerDown = false;
    let isDragging = false;
    let suppressNextClick = false;
    let activePointerId = null;
    let startX = 0, startY = 0;
    let lastX = 0, lastY = 0;
    let pxToVb = 1;

    stage.addEventListener("wheel", (e) => {
      e.preventDefault();
      const cur = instances.get(canvasId);
      if (!cur) return;
      const m = getViewBoxMetrics(stage, cur.cw, cur.ch);
      const vbX = (e.clientX - m.rect.left - m.offX) * m.scale;
      const vbY = (e.clientY - m.rect.top - m.offY) * m.scale;
      const factor = e.deltaY < 0 ? 1.14 : 0.88;
      zoomAt(canvasId, factor, vbX, vbY);
    }, { passive: false });

    stage.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      if (e.target.closest("button")) return;
      const cur = instances.get(canvasId);
      if (!cur) return;
      pointerDown = true;
      isDragging = false;
      activePointerId = e.pointerId;
      startX = lastX = e.clientX;
      startY = lastY = e.clientY;
      pxToVb = getViewBoxMetrics(stage, cur.cw, cur.ch).scale;
    });

    stage.addEventListener("pointermove", (e) => {
      if (!pointerDown || e.pointerId !== activePointerId) return;
      const cur = instances.get(canvasId);
      if (!cur) return;

      if (!isDragging) {
        const dist = Math.hypot(e.clientX - startX, e.clientY - startY);
        if (dist < DRAG_THRESHOLD_PX) return;
        isDragging = true;
        stage.classList.add("is-panning");
        try { stage.setPointerCapture(e.pointerId); } catch (_) {}
      }

      const dx = (e.clientX - lastX) * pxToVb;
      const dy = (e.clientY - lastY) * pxToVb;
      lastX = e.clientX;
      lastY = e.clientY;
      cur.tx += dx;
      cur.ty += dy;
      scheduleApply(cur);
    });

    const endPan = (e) => {
      if (!pointerDown) return;
      if (isDragging) {
        suppressNextClick = true;
        setTimeout(() => { suppressNextClick = false; }, 80);
        try { stage.releasePointerCapture(e.pointerId); } catch (_) {}
      }
      pointerDown = false;
      isDragging = false;
      activePointerId = null;
      stage.classList.remove("is-panning");
    };

    stage.addEventListener("pointerup", endPan);
    stage.addEventListener("pointercancel", endPan);

    // Block node onclick if the user just finished panning
    stage.addEventListener("click", (e) => {
      if (suppressNextClick) {
        e.stopPropagation();
        e.preventDefault();
        suppressNextClick = false;
      }
    }, true);

    stage.addEventListener("dblclick", (e) => {
      if (!e.target.closest("[data-swn-node]")) fit(canvasId);
    });

    applyTransformNow(inst);
    return inst;
  }

  function zoomAt(canvasId, factor, anchorX, anchorY) {
    const inst = instances.get(canvasId);
    if (!inst) return;
    const prevScale = inst.scale;
    const nextScale = clamp(prevScale * factor, 0.35, 3.2);
    inst.tx = anchorX - (anchorX - inst.tx) * (nextScale / prevScale);
    inst.ty = anchorY - (anchorY - inst.ty) * (nextScale / prevScale);
    inst.scale = nextScale;
    scheduleApply(inst);
  }

  function zoomBy(canvasId, factor) {
    const inst = instances.get(canvasId);
    if (!inst) return;
    zoomAt(canvasId, factor, inst.cw / 2, inst.ch / 2);
  }

  function reset(canvasId) {
    const inst = instances.get(canvasId);
    if (!inst) return;
    inst.scale = 1;
    inst.tx = 0;
    inst.ty = 0;
    scheduleApply(inst);
  }

  function fit(canvasId) {
    const inst = instances.get(canvasId);
    const vp = inst?._vp || document.getElementById(canvasId + "-vp");
    if (!inst || !vp) return;
    try {
      const box = vp.getBBox();
      if (box.width > 0 && box.height > 0) {
        const pad = 36;
        const sx = (inst.cw - pad * 2) / box.width;
        const sy = (inst.ch - pad * 2) / box.height;
        inst.scale = clamp(Math.min(sx, sy), 0.4, 2.0);
        inst.tx = (inst.cw - box.width * inst.scale) / 2 - box.x * inst.scale;
        inst.ty = (inst.ch - box.height * inst.scale) / 2 - box.y * inst.scale;
        scheduleApply(inst);
        return;
      }
    } catch (_) {}
    reset(canvasId);
  }

  function toggleMinimap(canvasId) {
    const mm = document.getElementById(canvasId + "-minimap");
    if (mm) mm.classList.toggle("hidden");
  }

  function selectNode(canvasId, nodeId) {
    const inst = instances.get(canvasId);
    if (inst) inst.selectedNodeId = nodeId;
    const svg = document.getElementById(canvasId);
    if (!svg) return;
    svg.querySelectorAll("[data-swn-node]").forEach(el => {
      el.classList.toggle("is-selected", el.getAttribute("data-swn-node") === String(nodeId));
    });
  }

  return { renderShell, renderToolbar, mount, zoomBy, reset, fit, toggleMinimap, selectNode };
})();
