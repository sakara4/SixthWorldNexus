/**
 * SIXTH WORLD NEXUS UI - MISSION TACTICAL VECTOR STUDIO & HANDOUT RENDERER
 * Pure stateless SVG blueprint presets, shape/handle rendering & Player-Safe HTML handout export.
 * Exposed globally on window.SR5MissionVectorStudio (loaded before ui/gm_mission_briefing.js).
 */
window.SR5MissionVectorStudio = (function() {
  const esc = (s) => (window.escHtml
    ? window.escHtml(s)
    : String(s ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;"));

  const BASE_W = 680;
  const BASE_H = 280;

  const DRAW_TOOLS = [
    { id: "pan",      label: "Pan",      tip: "Click & drag to pan the map (or hold Alt / Middle-click from any tool)" },
    { id: "move",     label: "Select / Move", tip: "Click to select & resize walls/rooms/zones, or drag to move" },
    { id: "pin",      label: "Pin",      tip: "Click map to place tactical pins" },
    { id: "wall",     label: "Wall",     tip: "Click & drag to draw a straight wall" },
    { id: "room",     label: "Room",     tip: "Click & drag to draw a room box" },
    { id: "zone",     label: "Zone",     tip: "Click & drag to mark a shaded tactical zone" },
    { id: "door",     label: "Door",     tip: "Click map to place a door/maglock (toggle H/V)" },
    { id: "freehand", label: "Freehand", tip: "Click & drag to sketch freehand (auto-compressed)" },
    { id: "text",     label: "Text",     tip: "Click map to place a text label" },
    { id: "erase",    label: "Erase",    tip: "Click any drawn shape or pin to delete it" }
  ];

  const DRAW_COLORS = [
    { id: "#7AD4E6", label: "Cyan (Matrix / Access)" },
    { id: "#F0C06E", label: "Amber (Objective / Ward)" },
    { id: "#FFB4AB", label: "Red (Threat / Security)" },
    { id: "#A6D8A8", label: "Green (Safe / Exfil)" },
    { id: "#C4C7D0", label: "Slate (Structure / Wall)" }
  ];

  const PIN_TYPES = {
    entry:  { label: "Entry Point",   short: "IN",   color: "#7AD4E6" },
    obj:    { label: "Objective",     short: "OBJ",  color: "#F0C06E" },
    guard:  { label: "Guard / Patrol",short: "GRD",  color: "#FFB4AB" },
    camera: { label: "Camera / Mag",  short: "CAM",  color: "#B4CBD6" },
    server: { label: "Server / Host", short: "SRV",  color: "#7AD4E6" },
    ward:   { label: "Astral Ward",   short: "WRD",  color: "#F0C06E" },
    exit:   { label: "Exfil / Exit",  short: "OUT",  color: "#A6D8A8" }
  };

  const BLUEPRINTS = {
    lab: {
      label: "Corporate R&D Lab Floor",
      shapes: [
        { t: "wall", x1: 40,  y1: 30,  x2: 640, y2: 30,  c: "#646B78" },
        { t: "wall", x1: 640, y1: 30,  x2: 640, y2: 250, c: "#646B78" },
        { t: "wall", x1: 640, y1: 250, x2: 40,  y2: 250, c: "#646B78" },
        { t: "wall", x1: 40,  y1: 250, x2: 40,  y2: 30,  c: "#646B78" },
        { t: "wall", x1: 210, y1: 30,  x2: 210, y2: 170, c: "#646B78" },
        { t: "wall", x1: 210, y1: 195, x2: 210, y2: 250, c: "#646B78" },
        { t: "wall", x1: 450, y1: 30,  x2: 450, y2: 120, c: "#646B78" },
        { t: "wall", x1: 450, y1: 150, x2: 450, y2: 250, c: "#646B78" },
        { t: "wall", x1: 210, y1: 135, x2: 450, y2: 135, c: "#646B78" },
        { t: "room", x1: 480, y1: 55,  x2: 615, y2: 145, c: "#7AD4E6" },
        { t: "text", x: 125,  y: 52,   txt: "LOBBY / RECEPTION",    c: "#B4CBD6" },
        { t: "text", x: 330,  y: 52,   txt: "CLEANROOM CORRIDOR",   c: "#B4CBD6" },
        { t: "text", x: 547,  y: 105,  txt: "SERVER VAULT",         c: "#7AD4E6" },
        { t: "text", x: 330,  y: 235,  txt: "LOADING BAY / GARAGE", c: "#B4CBD6" }
      ]
    },
    warehouse: {
      label: "Warehouse & Smuggling Dock",
      shapes: [
        { t: "wall", x1: 40,  y1: 30,  x2: 480, y2: 30,  c: "#646B78" },
        { t: "wall", x1: 480, y1: 30,  x2: 480, y2: 250, c: "#646B78" },
        { t: "wall", x1: 480, y1: 250, x2: 40,  y2: 250, c: "#646B78" },
        { t: "wall", x1: 40,  y1: 250, x2: 40,  y2: 30,  c: "#646B78" },
        { t: "zone", x1: 480, y1: 30,  x2: 640, y2: 250, c: "#7AD4E6" },
        { t: "room", x1: 90,  y1: 75,  x2: 180, y2: 120, c: "#646B78" },
        { t: "room", x1: 210, y1: 75,  x2: 300, y2: 120, c: "#646B78" },
        { t: "room", x1: 90,  y1: 155, x2: 220, y2: 205, c: "#646B78" },
        { t: "room", x1: 350, y1: 45,  x2: 460, y2: 120, c: "#8E9099" },
        { t: "text", x: 405,  y: 86,   txt: "OFFICE",       c: "#B4CBD6" },
        { t: "text", x: 560,  y: 145,  txt: "PUGET SOUND",  c: "#7AD4E6" },
        { t: "text", x: 155,  y: 185,  txt: "CRATE STACKS", c: "#B4CBD6" }
      ]
    },
    penthouse: {
      label: "Executive Penthouse & Helipad",
      shapes: [
        { t: "wall",   x1: 60,  y1: 35,  x2: 440, y2: 35,  c: "#646B78" },
        { t: "wall",   x1: 440, y1: 35,  x2: 440, y2: 245, c: "#646B78" },
        { t: "wall",   x1: 440, y1: 245, x2: 60,  y2: 245, c: "#646B78" },
        { t: "wall",   x1: 60,  y1: 245, x2: 60,  y2: 35,  c: "#646B78" },
        { t: "wall",   x1: 220, y1: 35,  x2: 220, y2: 245, c: "#646B78" },
        { t: "wall",   x1: 440, y1: 120, x2: 487, y2: 120, c: "#646B78" },
        { t: "wall",   x1: 440, y1: 160, x2: 487, y2: 160, c: "#646B78" },
        { t: "circle", x: 555,  y: 140,  r: 68,   txt: "H", c: "#7AD4E6" },
        { t: "text",   x: 140,  y: 60,   txt: "ELEVATOR FOYER",  c: "#B4CBD6" },
        { t: "text",   x: 330,  y: 60,   txt: "EXECUTIVE SUITE", c: "#B4CBD6" }
      ]
    },
    blank: {
      label: "Blank Tactical Grid (Custom Map)",
      shapes: []
    }
  };

  function cloneBlueprintShapes(key) {
    const bp = BLUEPRINTS[key];
    return (bp && Array.isArray(bp.shapes)) ? JSON.parse(JSON.stringify(bp.shapes)) : [];
  }

  function renderSelectionHandles(m, opts) {
    const { drawTool, selectedObj, scale } = opts || {};
    if (drawTool !== "move" || !selectedObj || selectedObj.kind !== "shape") return "";
    const sh = m.drawShapes?.[selectedObj.idx];
    if (!sh) return "";
    const r = Math.max(4, Math.min(7, 5.5 / Math.sqrt(scale || 1)));
    const hDot = (id, x, y, title) =>
      `<circle data-swn-handle="${id}" cx="${x}" cy="${y}" r="${r.toFixed(1)}" fill="#7AD4E6" stroke="#0B1116" stroke-width="1.6" class="swn-mb-handle" pointer-events="all"><title>${title}</title></circle>`;

    if (sh.t === "wall") {
      return hDot("p1", sh.x1, sh.y1, "Drag endpoint 1") + hDot("p2", sh.x2, sh.y2, "Drag endpoint 2");
    }
    if (sh.t === "room" || sh.t === "zone") {
      const x1 = Math.min(sh.x1, sh.x2), x2 = Math.max(sh.x1, sh.x2);
      const y1 = Math.min(sh.y1, sh.y2), y2 = Math.max(sh.y1, sh.y2);
      return (
        `<rect id="swn-mb-selbox" x="${x1}" y="${y1}" width="${x2 - x1}" height="${y2 - y1}" fill="none" stroke="#FFFFFF" stroke-opacity="0.7" stroke-width="1" stroke-dasharray="3 2" pointer-events="none" />` +
        hDot("nw", x1, y1, "Resize top-left") +
        hDot("ne", x2, y1, "Resize top-right") +
        hDot("sw", x1, y2, "Resize bottom-left") +
        hDot("se", x2, y2, "Resize bottom-right")
      );
    }
    if (sh.t === "circle") {
      const rad = Math.max(10, Number(sh.r || 48));
      return hDot("r", sh.x + rad, sh.y, "Drag to resize radius");
    }
    return "";
  }

  function renderShapeElement(sh, idx, interactive, opts) {
    const { drawTool, selectedObj } = opts || {};
    const col = sh.c || "#7AD4E6";
    const isMove = interactive && drawTool === "move";
    const isErase = interactive && drawTool === "erase";
    const isSel = isMove && selectedObj?.kind === "shape" && selectedObj.idx === idx;
    const strokeCol = isSel ? "#FFFFFF" : col;
    const dataAttrs = (interactive && idx >= 0) ? `data-swn-kind="shape" data-swn-idx="${idx}"` : "";
    const clsAttr = isMove ? 'class="swn-mb-movable"' : (isErase ? 'class="cursor-pointer"' : "");
    const eraseAttr = isErase ? `onclick="event.stopPropagation(); SR5GMMissionBriefing.removeShape(${idx})"` : "";
    const peAttr = (isMove || isErase) ? 'pointer-events="all"' : "";
    const wrapAttrs = `${dataAttrs} ${clsAttr} ${eraseAttr} ${peAttr}`.trim();

    if (sh.t === "wall") {
      const hitLine = (isMove || isErase)
        ? `<line x1="${sh.x1}" y1="${sh.y1}" x2="${sh.x2}" y2="${sh.y2}" stroke="rgba(0,0,0,0.001)" stroke-width="16" stroke-linecap="round" pointer-events="stroke" />`
        : "";
      return `<g ${wrapAttrs}>${hitLine}<line x1="${sh.x1}" y1="${sh.y1}" x2="${sh.x2}" y2="${sh.y2}" stroke="${strokeCol}" stroke-width="${isSel ? '3.5' : '3'}" stroke-linecap="square" /></g>`;
    }
    if (sh.t === "room") {
      const x = Math.min(sh.x1, sh.x2), y = Math.min(sh.y1, sh.y2);
      const w = Math.abs(sh.x2 - sh.x1), h = Math.abs(sh.y2 - sh.y1);
      return `<g ${wrapAttrs}><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#191C22" fill-opacity="0.72" stroke="${strokeCol}" stroke-width="${isSel ? '2.4' : '2'}" pointer-events="all" /></g>`;
    }
    if (sh.t === "zone") {
      const x = Math.min(sh.x1, sh.x2), y = Math.min(sh.y1, sh.y2);
      const w = Math.abs(sh.x2 - sh.x1), h = Math.abs(sh.y2 - sh.y1);
      return `<g ${wrapAttrs}><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${col}" fill-opacity="0.16" stroke="${strokeCol}" stroke-width="${isSel ? '2' : '1.4'}" stroke-dasharray="5 3" pointer-events="all" /></g>`;
    }
    if (sh.t === "circle") {
      const r = Math.max(10, Number(sh.r || 48));
      const lbl = sh.txt ? `<text x="${sh.x}" y="${sh.y + 6}" text-anchor="middle" fill="${col}" font-size="22" font-family="monospace" font-weight="bold">${esc(sh.txt)}</text>` : "";
      return `<g ${wrapAttrs}><circle cx="${sh.x}" cy="${sh.y}" r="${r}" fill="#191C22" fill-opacity="0.75" stroke="${strokeCol}" stroke-opacity="${isSel ? '1' : '0.65'}" stroke-width="${isSel ? '2.4' : '1.8'}" stroke-dasharray="6 4" pointer-events="all" />${lbl}</g>`;
    }
    if (sh.t === "door") {
      const len = 18;
      if (sh.v) {
        return `<g ${wrapAttrs}><rect x="${sh.x - 10}" y="${sh.y - len / 2 - 4}" width="20" height="${len + 8}" fill="rgba(0,0,0,0.001)" pointer-events="all" /><line x1="${sh.x}" y1="${sh.y - len / 2}" x2="${sh.x}" y2="${sh.y + len / 2}" stroke="#111318" stroke-width="5" /><rect x="${sh.x - 3}" y="${sh.y - len / 2}" width="6" height="${len}" rx="1" fill="${col}" stroke="${isSel ? '#FFFFFF' : '#111318'}" stroke-width="${isSel ? '1.5' : '1'}" /></g>`;
      }
      return `<g ${wrapAttrs}><rect x="${sh.x - len / 2 - 4}" y="${sh.y - 10}" width="${len + 8}" height="20" fill="rgba(0,0,0,0.001)" pointer-events="all" /><line x1="${sh.x - len / 2}" y1="${sh.y}" x2="${sh.x + len / 2}" y2="${sh.y}" stroke="#111318" stroke-width="5" /><rect x="${sh.x - len / 2}" y="${sh.y - 3}" width="${len}" height="6" rx="1" fill="${col}" stroke="${isSel ? '#FFFFFF' : '#111318'}" stroke-width="${isSel ? '1.5' : '1'}" /></g>`;
    }
    if (sh.t === "freehand" && Array.isArray(sh.pts) && sh.pts.length > 1) {
      const d = sh.pts.map((p, i) => `${i === 0 ? "M" : "L"}${p[0]} ${p[1]}`).join(" ");
      const hitPath = (isMove || isErase)
        ? `<path d="${d}" fill="none" stroke="rgba(0,0,0,0.001)" stroke-width="16" stroke-linecap="round" stroke-linejoin="round" pointer-events="stroke" />`
        : "";
      return `<g ${wrapAttrs}>${hitPath}<path d="${d}" fill="none" stroke="${strokeCol}" stroke-width="${isSel ? '2.8' : '2.2'}" stroke-linecap="round" stroke-linejoin="round" /></g>`;
    }
    if (sh.t === "text") {
      const lbl = String(sh.txt || "Label").slice(0, 28);
      const pw = Math.max(38, lbl.length * 6.5 + 12);
      return `<g ${wrapAttrs}><rect x="${Math.round(sh.x - pw / 2)}" y="${sh.y - 10}" width="${Math.round(pw)}" height="16" rx="4" fill="#111318" fill-opacity="0.86" stroke="${strokeCol}" stroke-opacity="${isSel ? '1' : '0.55'}" stroke-width="${isSel ? '1.6' : '1'}" pointer-events="all" /><text x="${sh.x}" y="${sh.y + 1}" text-anchor="middle" fill="${col}" font-size="9.5" font-family="monospace" font-weight="bold">${esc(lbl)}</text></g>`;
    }
    return "";
  }

  function renderMapSvg(m, opts) {
    const o = opts || {};
    const interactive = o.interactive !== false;
    const standalone = Boolean(o.standalone);
    const hideGmOnly = Boolean(o.hideGmOnly);
    const drawTool = o.drawTool || "pan";
    const selectedObj = o.selectedObj || null;
    const resolveLinkFn = o.resolveLinkFn || (() => null);

    const gridPatternId = standalone ? "swn-mb-grid-export" : "swn-mb-grid-live";
    const gridLayer = `
      <defs>
        <pattern id="${gridPatternId}-minor" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#292D36" stroke-width="0.45" />
        </pattern>
        <pattern id="${gridPatternId}" width="40" height="40" patternUnits="userSpaceOnUse">
          <rect width="40" height="40" fill="url(#${gridPatternId}-minor)" />
          <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#2F3542" stroke-width="0.9" />
        </pattern>
      </defs>
      <rect x="${standalone ? 0 : -4000}" y="${standalone ? 0 : -4000}" width="${standalone ? BASE_W : 9000}" height="${standalone ? BASE_H : 9000}" fill="url(#${gridPatternId})" pointer-events="none" />
    `;

    const shapesHtml = (m.drawShapes || []).map((sh, idx) => {
      if (hideGmOnly && sh.gmOnly) return "";
      const el = renderShapeElement(sh, idx, interactive, { drawTool, selectedObj });
      if (!el) return "";
      const tipParts = [];
      if (sh.name || sh.txt) tipParts.push(sh.name || sh.txt);
      if (sh.details) tipParts.push(sh.details);
      const lnk = resolveLinkFn(m, sh.linkRef, hideGmOnly);
      if (lnk) tipParts.push(`[${lnk.badge}] ${lnk.label}`);
      if (sh.gmOnly) tipParts.push("(GM ONLY)");
      if (!tipParts.length) return el;
      return el.replace("</g>", `<title>${esc(tipParts.join(" - "))}</title></g>`);
    }).join("");

    const pinsHtml = (m.mapPins || []).map((p, idx) => {
      if (hideGmOnly && p.gmOnly) return "";
      const info = PIN_TYPES[p.type] || PIN_TYPES.entry;
      const isMove = interactive && drawTool === "move";
      const isSel = isMove && selectedObj?.kind === "pin" && selectedObj.idx === idx;
      const canClickRemove = interactive && (drawTool === "erase" || drawTool === "pin");
      const pinAttrs = isMove
        ? `data-swn-kind="pin" data-swn-idx="${idx}" class="swn-mb-movable"`
        : (canClickRemove ? `data-swn-kind="pin" data-swn-idx="${idx}" class="cursor-pointer" onclick="event.stopPropagation(); SR5GMMissionBriefing.removeMapPin(${idx})"` : "");
      const lnk = resolveLinkFn(m, p.linkRef, hideGmOnly);
      const hasMeta = Boolean((p.details && p.details.trim()) || lnk);
      const tipParts = [`${p.label || info.label} (${info.label})`];
      if (p.details) tipParts.push(p.details);
      if (lnk) tipParts.push(`[${lnk.badge}] ${lnk.label}`);
      if (p.gmOnly) tipParts.push("(GM ONLY)");
      return `
        <g ${pinAttrs}>
          <title>${esc(tipParts.join(" - "))}</title>
          ${p.gmOnly ? `<circle cx="${p.x}" cy="${p.y}" r="14" fill="none" stroke="#FFB4AB" stroke-width="1.3" stroke-dasharray="3 2" />` : ''}
          <circle cx="${p.x}" cy="${p.y}" r="11" fill="#111318" stroke="${isSel ? '#FFFFFF' : info.color}" stroke-width="${isSel ? '2.6' : '2'}" />
          ${hasMeta ? `<circle cx="${p.x + 8}" cy="${p.y - 8}" r="3.2" fill="${lnk ? '#F0C06E' : '#7AD4E6'}" stroke="#111318" stroke-width="1" />` : ''}
          <text x="${p.x}" y="${p.y + 3.5}" text-anchor="middle" fill="${info.color}" font-size="8.5" font-family="monospace" font-weight="bold">${esc(info.short)}</text>
          <rect x="${p.x - 38}" y="${p.y + 13}" width="76" height="14" rx="4" fill="#111318" fill-opacity="0.88" />
          <text x="${p.x}" y="${p.y + 23}" text-anchor="middle" fill="${p.gmOnly ? '#FFB4AB' : '#E2E2E9'}" font-size="9" font-family="monospace">${esc(String(p.label || "").slice(0, 11))}</text>
        </g>
      `;
    }).join("");

    const cursorCls = !interactive ? "" : (drawTool === "pan" ? "cursor-grab" : (drawTool === "move" ? "" : (drawTool === "erase" ? "cursor-pointer" : "cursor-crosshair")));
    const events = interactive
      ? `id="swn-mb-svg" onwheel="SR5GMMissionBriefing.onMapWheel(event)" onpointerdown="SR5GMMissionBriefing.onMapPointerDown(event)" onpointermove="SR5GMMissionBriefing.onMapPointerMove(event)" onpointerup="SR5GMMissionBriefing.onMapPointerUp(event)" onpointercancel="SR5GMMissionBriefing.onMapPointerUp(event)"`
      : "";
    const xmlns = standalone ? ' xmlns="http://www.w3.org/2000/svg"' : "";
    const vbStr = interactive ? (o.viewBoxStr || `0 0 ${BASE_W} ${BASE_H}`) : `0 0 ${BASE_W} ${BASE_H}`;

    return `<svg${xmlns} viewBox="${vbStr}" class="swn-mb-svg w-full h-auto rounded-xl ${cursorCls}" ${events} style="background-color: #0C0E13; border: 1px solid ${interactive ? 'var(--md-primary)' : '#444750'};" role="img" aria-label="Mission Tactical Blueprint Sketch">
      ${standalone ? '<rect width="680" height="280" fill="#0C0E13" />' : ''}
      ${gridLayer}
      <g id="swn-mb-shapes">${shapesHtml}</g>
      ${interactive ? '<g id="swn-mb-preview" style="pointer-events:none; opacity:0.85;"></g>' : ''}
      <g id="swn-mb-pins">${pinsHtml}</g>
      ${interactive ? `<g id="swn-mb-handles">${renderSelectionHandles(m, { drawTool, selectedObj, scale: o.scale })}</g>` : ""}
    </svg>`;
  }

  function exportPlayerHandoutHtml(m, opts) {
    if (!m) return;
    const { pay, mapKey, svgSketch } = opts || {};
    const revealedClues = (m.clues || []).filter(c => c.revealed);
    const publicCustoms = (m.customEntries || []).filter(ce => !ce.gmOnly);

    const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(m.title)} // Mr. Johnson Briefing</title>
<style>
  body{font-family:system-ui,-apple-system,sans-serif;background:#111318;color:#E2E2E9;max-width:780px;margin:20px auto;padding:16px;line-height:1.5}
  .card{background:#191C22;border:1px solid #444750;border-radius:14px;padding:18px;margin-bottom:14px}
  .tag{display:inline-block;background:#0B5C6E;color:#E6FAFF;border-radius:6px;padding:3px 9px;font-size:12px;font-family:monospace;font-weight:700;margin-right:6px}
  .amber{background:#6E4E00;color:#FFF4D2}
  h1{margin:6px 0 4px 0;font-size:24px} h2{margin:0 0 10px 0;font-size:15px;text-transform:uppercase;letter-spacing:.06em;color:#7AD4E6}
  ul{margin:0;padding-left:18px} li{margin-bottom:6px}
  .meta{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;font-family:monospace;font-size:12px}
  .box{background:#1F2229;border-radius:10px;padding:10px}
  .key-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:8px;margin-top:12px}
  @media print{body{background:#fff;color:#111}.card,.box{background:#fff;border:1px solid #ccc}.tag{background:#eee;color:#111;border:1px solid #999}}
</style></head><body>
  <div class="card">
    <span class="tag">MR. JOHNSON RUN HANDOUT</span><span class="tag amber">${esc(m.status.toUpperCase())}</span>
    <h1>${esc(m.title)}</h1>
    <p>${esc(m.summary)}</p>
    <div class="meta">
      <div class="box"><b>Client:</b><br>${esc(m.johnson)}</div>
      <div class="box"><b>Meet:</b><br>${esc(m.meetLocation)}</div>
      <div class="box"><b>Deadline:</b><br>${esc(m.deadline)}</div>
      <div class="box"><b>Negotiated Pay:</b><br>${pay.total.toLocaleString()}&yen; / runner (${pay.upfront.toLocaleString()}&yen; upfront)</div>
    </div>
  </div>
  <div class="card">
    <h2>Objectives &amp; Sub-Goals</h2>
    <ul>${(m.objectives || []).map(o => `<li><b>[${esc(o.type)}]</b> ${esc(o.text)} <i>(${esc(o.status)})</i></li>`).join("")}</ul>
  </div>
  <div class="card">
    <h2>Known Intel &amp; Clues</h2>
    ${revealedClues.length ? `<ul>${revealedClues.map(c => `<li>${esc(c.text)}</li>`).join("")}</ul>` : '<p>No verified legwork intel attached yet.</p>'}
  </div>
  ${publicCustoms.length ? `<div class="card"><h2>Additional Briefing Dossiers</h2>${publicCustoms.map(ce => `<div class="box" style="margin-bottom:8px;"><b>${esc(ce.title)}</b><div style="margin-top:4px;">${esc(ce.body)}</div></div>`).join("")}</div>` : ''}
  <div class="card">
    <h2>Tactical Site Blueprint</h2>
    ${svgSketch}
    ${mapKey.length ? `
      <div class="key-grid">
        ${mapKey.map(e => `
          <div class="box" style="border-left:3px solid ${e.color};">
            <div><span class="tag">${esc(e.badge)}</span><b>${esc(e.title)}</b></div>
            ${e.details ? `<div style="margin-top:4px;font-size:13px;">${esc(e.details)}</div>` : ''}
            ${e.link ? `<div style="margin-top:4px;font-size:12px;color:#7AD4E6;">Linked: <b>[${esc(e.link.badge)}]</b> ${esc(e.link.label)}</div>` : ''}
          </div>
        `).join("")}
      </div>
    ` : ''}
  </div>
</body></html>`;

    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const a = document.createElement("a");
    const safe = String(m.title || "Mission").replace(/[^a-z0-9_-]+/gi, "_");
    a.href = URL.createObjectURL(blob);
    a.download = `${safe}_Player_Handout.html`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return {
    BASE_W,
    BASE_H,
    DRAW_TOOLS,
    DRAW_COLORS,
    PIN_TYPES,
    BLUEPRINTS,
    cloneBlueprintShapes,
    renderSelectionHandles,
    renderShapeElement,
    renderMapSvg,
    exportPlayerHandoutHtml
  };
})();