/**
 * SIXTH WORLD NEXUS UI - NIVÅ 4A.3: MR. JOHNSON MISSION FILES v2 (window.SR5GMMissionBriefing)
 * - Vector Drawing Studio (Walls, Rooms, Zones, Doors, Freehand, Text, Tactical Pins, Eraser, Undo/Redo, Grid Snap)
 * - Map Library & External Map Export/Import (.svg / .json)
 * - Custom Briefing Entries (with GM-Only / Player-Visible toggle)
 * - Storage Strategy: compressed vector geometry, live KB quota meter & safe localStorage guard
 */
window.SR5GMMissionBriefing = (function() {
  const STORAGE_KEY = "chummernext_gm_missions_v1";
  const MAP_LIB_KEY = "chummernext_gm_map_library_v1";

  const STATUS_OPTS = ["Briefing", "In Progress", "Completed", "Burned"];

  const { DRAW_TOOLS, DRAW_COLORS, PIN_TYPES, BLUEPRINTS, cloneBlueprintShapes } = window.SR5MissionVectorStudio;

  const DEFAULT_MISSIONS = [
    {
      id: "mis_glass_pagoda",
      title: "Operation: Glass Pagoda",
      status: "Briefing",
      johnson: "Mr. Takahashi (Silent Proxy)",
      meetLocation: "Club Penumbra - Private Booth #4 (Downtown)",
      deadline: "48 Hours (Before Friday Data Sync)",
      summary: "Infiltrate the Renraku Regional R&D Annex in Bellevue, extract the uncompiled prototype cyberlimb schematics from the air-gapped vault server, and leave no forensic trail linking back to the client.",
      basePay: 12000,
      bonusPerHit: 1000,
      negHits: 0,
      upfrontPct: 25,
      karmaReward: 6,
      objectives: [
        { text: "Acquire Prototype_Cyberlimb_Schematics.enc from Server Vault", type: "Primary", status: "Pending" },
        { text: "Zero civilian or Renraku executive fatalities (Clean Run Bonus +2,500¥)", type: "Sub-Goal", status: "Pending" },
        { text: "Plant false Evo corp signature inside Host access logs", type: "Sub-Goal", status: "Pending" }
      ],
      clues: [
        { text: "Shift change occurs at 02:00 - loading bay camera cycles offline for 90 seconds.", revealed: true },
        { text: "A direct-wire maintenance junction box sits behind the rooftop HVAC unit.", revealed: true },
        { text: "The vault is protected by a Force 5 Astral Ward and a Rating 4 Data Bomb.", revealed: false }
      ],
      customEntries: [
        { title: "Comms & Extraction Protocol", body: "Encrypted tac-net channel 4B. Exfil van waits 2 blocks south on Bellevue Way.", gmOnly: false }
      ],
      blueprint: "lab",
      mapPins: [
        { type: "entry",  label: "Roof HVAC", x: 115, y: 120 },
        { type: "camera", label: "Bay Cam",   x: 255, y: 205 },
        { type: "guard",  label: "2x Patrol", x: 325, y: 105 },
        { type: "server", label: "Vault R6",  x: 545, y: 80 },
        { type: "ward",   label: "Ward F5",   x: 545, y: 132 },
        { type: "exit",   label: "Bay Gate",  x: 410, y: 235 }
      ],
      drawShapes: [],
      gmSecrets: "Mr. Takahashi actually works for an internal Renraku rival faction. If the team trips Active Alert, he will claim deniability and withhold the clean-run bonus."
    }
  ];

  let missions = JSON.parse(JSON.stringify(DEFAULT_MISSIONS)).map(normalizeMission);
  let mapLibrary = [];
  let selectedId = missions[0].id;
  let playerSafeMode = true;

  // Vector drawing state
  let drawTool = "pin"; // pin | wall | room | zone | door | freehand | text | erase
  let drawColor = "#7AD4E6";
  let snapGrid = true;
  let doorVertical = false;
  let placePinMode = true; // Kept for backward compatibility
  let draftPinType = "entry";
  let draftPinLabel = "";
  let draftTextLabel = "";
  let draftMapName = "";

  // Briefing drafts
  let draftObjText = "";
  let draftObjType = "Primary";
  let draftClueText = "";
  let draftClueRevealed = true;
  let draftCustomTitle = "";
  let draftCustomBody = "";
  let draftCustomGmOnly = false;

  // Per-mission Undo / Redo stacks (in-memory only to save localStorage)
  const undoMap = new Map();
  const redoMap = new Map();

  // Active pointer drag state & smooth viewBox Zoom/Pan state (50% - 400%)
  const BASE_W = 680;
  const BASE_H = 280;
  let mapView = { scale: 1, vx: 0, vy: 0, _raf: 0 };
  let activeDrag = null;
  let dragRaf = 0;
  let selectedObj = null; // { kind: 'shape'|'pin', idx: number }

  function clampMapView() {
    mapView.scale = Math.max(0.5, Math.min(4.0, mapView.scale));
    const vw = BASE_W / mapView.scale;
    const vh = BASE_H / mapView.scale;
    const padX = Math.max(80, vw * 0.35);
    const padY = Math.max(50, vh * 0.35);
    mapView.vx = Math.max(-padX, Math.min(BASE_W - vw + padX, mapView.vx));
    mapView.vy = Math.max(-padY, Math.min(BASE_H - vh + padY, mapView.vy));
  }

  function currentViewBoxStr() {
    const vw = BASE_W / mapView.scale;
    const vh = BASE_H / mapView.scale;
    return `${mapView.vx.toFixed(1)} ${mapView.vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`;
  }

  function applyMapViewNow() {
    mapView._raf = 0;
    const svg = document.getElementById("swn-mb-svg");
    if (svg) svg.setAttribute("viewBox", currentViewBoxStr());
    const lbl = document.getElementById("swn-mb-zoom-lbl");
    if (lbl) lbl.textContent = `${Math.round(mapView.scale * 100)}%`;
  }

  function scheduleMapView() {
    if (mapView._raf) return;
    mapView._raf = requestAnimationFrame(applyMapViewNow);
  }

  function zoomMap(factor, anchorX, anchorY) {
    const prevScale = mapView.scale;
    const prevVw = BASE_W / prevScale;
    const prevVh = BASE_H / prevScale;
    const ax = anchorX !== undefined ? anchorX : (mapView.vx + prevVw / 2);
    const ay = anchorY !== undefined ? anchorY : (mapView.vy + prevVh / 2);
    const relX = (ax - mapView.vx) / prevVw;
    const relY = (ay - mapView.vy) / prevVh;

    mapView.scale = Math.max(0.5, Math.min(4.0, prevScale * factor));
    const nextVw = BASE_W / mapView.scale;
    const nextVh = BASE_H / mapView.scale;
    mapView.vx = ax - relX * nextVw;
    mapView.vy = ay - relY * nextVh;
    clampMapView();
    scheduleMapView();
  }

  function resetMapZoom() {
    mapView.scale = 1;
    mapView.vx = 0;
    mapView.vy = 0;
    scheduleMapView();
  }

  function fitMapToContent() {
    const m = getActive();
    if (!m) { resetMapZoom(); return; }
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    const addPt = (x, y) => {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    };
    for (const sh of (m.drawShapes || [])) {
      if (sh.t === "wall" || sh.t === "room" || sh.t === "zone") { addPt(sh.x1, sh.y1); addPt(sh.x2, sh.y2); }
      else if (sh.t === "circle") { const r = Number(sh.r || 48); addPt(sh.x - r, sh.y - r); addPt(sh.x + r, sh.y + r); }
      else if (sh.t === "door" || sh.t === "text") { addPt(sh.x - 24, sh.y - 12); addPt(sh.x + 24, sh.y + 12); }
      else if (sh.t === "freehand" && Array.isArray(sh.pts)) { for (const p of sh.pts) addPt(p[0], p[1]); }
    }
    for (const p of (m.mapPins || [])) { addPt(p.x - 24, p.y - 14); addPt(p.x + 24, p.y + 28); }
    if (!isFinite(minX) || maxX <= minX || maxY <= minY) { resetMapZoom(); return; }
    const pad = 28;
    const bw = (maxX - minX) + pad * 2;
    const bh = (maxY - minY) + pad * 2;
    mapView.scale = Math.max(0.5, Math.min(3.0, Math.min(BASE_W / bw, BASE_H / bh)));
    const vw = BASE_W / mapView.scale;
    const vh = BASE_H / mapView.scale;
    mapView.vx = (minX + maxX) / 2 - vw / 2;
    mapView.vy = (minY + maxY) / 2 - vh / 2;
    clampMapView();
    scheduleMapView();
  }

  function onMapWheel(evt) {
    evt.preventDefault();
    const svg = evt.currentTarget;
    if (!svg) return;
    const pt = getSvgPointRaw(evt, svg);
    const factor = evt.deltaY < 0 ? 1.16 : 0.86;
    zoomMap(factor, pt.x, pt.y);
  }

  function normalizeMission(m) {
    if (!m || typeof m !== "object") return m;
    if (!Array.isArray(m.objectives)) m.objectives = [];
    if (!Array.isArray(m.clues)) m.clues = [];
    if (!Array.isArray(m.mapPins)) m.mapPins = [];
    if (!Array.isArray(m.drawShapes)) m.drawShapes = [];
    if (!Array.isArray(m.customEntries)) m.customEntries = [];
    if (!m.blueprint) m.blueprint = "lab";
    if (m.linkedLocationId === undefined) m.linkedLocationId = "";
    if (m.linkedHostId === undefined) m.linkedHostId = "";
    if (!m.blueprintHydrated) {
      if (m.blueprint !== "blank" && m.drawShapes.length === 0) {
        m.drawShapes = cloneBlueprintShapes(m.blueprint);
      }
      m.blueprintHydrated = true;
    }
    return m;
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          missions = parsed.map(normalizeMission);
          selectedId = missions[0].id;
        }
      }
    } catch (_) {}
    try {
      const rawLib = localStorage.getItem(MAP_LIB_KEY);
      if (rawLib) {
        const parsedLib = JSON.parse(rawLib);
        if (Array.isArray(parsedLib)) mapLibrary = parsedLib;
      }
    } catch (_) {}
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(missions));
      localStorage.setItem(MAP_LIB_KEY, JSON.stringify(mapLibrary));
      return true;
    } catch (err) {
      if (window.SR5Toast) {
        window.SR5Toast.error("Storage limit near 5 MB! Export Map Library (.json) and prune old maps.");
      }
      return false;
    }
  }

  function getStorageStats() {
    let misBytes = 0, libBytes = 0;
    try {
      misBytes = new Blob([JSON.stringify(missions)]).size;
      libBytes = new Blob([JSON.stringify(mapLibrary)]).size;
    } catch (_) {
      misBytes = JSON.stringify(missions).length;
      libBytes = JSON.stringify(mapLibrary).length;
    }
    const totalKB = ((misBytes + libBytes) / 1024);
    const pctOf5MB = Math.min(100, (totalKB / 5120) * 100);
    return { misKB: (misBytes / 1024).toFixed(1), libKB: (libBytes / 1024).toFixed(1), totalKB: totalKB.toFixed(1), pct: pctOf5MB.toFixed(1) };
  }

  load();

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function rerender() {
    save();
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  function getActive() {
    return missions.find(m => m.id === selectedId) || missions[0];
  }

  function pushUndoSnapshot(m) {
    if (!m) return;
    const snap = JSON.stringify({ drawShapes: m.drawShapes || [], mapPins: m.mapPins || [] });
    const st = undoMap.get(m.id) || [];
    st.push(snap);
    if (st.length > 35) st.shift();
    undoMap.set(m.id, st);
    redoMap.set(m.id, []);
  }

  function undoDraw() {
    const m = getActive();
    if (!m) return;
    const st = undoMap.get(m.id) || [];
    if (!st.length) return;
    const rd = redoMap.get(m.id) || [];
    rd.push(JSON.stringify({ drawShapes: m.drawShapes || [], mapPins: m.mapPins || [] }));
    redoMap.set(m.id, rd);
    const prev = JSON.parse(st.pop());
    m.drawShapes = prev.drawShapes || [];
    m.mapPins = prev.mapPins || [];
    rerender();
  }

  function redoDraw() {
    const m = getActive();
    if (!m) return;
    const rd = redoMap.get(m.id) || [];
    if (!rd.length) return;
    const st = undoMap.get(m.id) || [];
    st.push(JSON.stringify({ drawShapes: m.drawShapes || [], mapPins: m.mapPins || [] }));
    undoMap.set(m.id, st);
    const next = JSON.parse(rd.pop());
    m.drawShapes = next.drawShapes || [];
    m.mapPins = next.mapPins || [];
    rerender();
  }

  // --- MISSION CRUD ---
  function selectMission(idx) {
    if (missions[idx]) { selectedId = missions[idx].id; selectedObj = null; rerender(); }
  }

  function createMission() {
    const m = normalizeMission({
      id: "mis_" + Date.now(),
      title: `Shadowrun Contract #${missions.length + 1}`,
      status: "Briefing",
      johnson: "Mr. Johnson",
      meetLocation: "Downtown Noodle Bar",
      deadline: "72 Hours",
      summary: "Describe the client's objective and mission parameters here.",
      basePay: 8000,
      bonusPerHit: 1000,
      negHits: 0,
      upfrontPct: 20,
      karmaReward: 5,
      objectives: [{ text: "Complete primary run objective", type: "Primary", status: "Pending" }],
      clues: [],
      customEntries: [],
      blueprint: "warehouse",
      mapPins: [],
      drawShapes: [],
      gmSecrets: ""
    });
    missions.unshift(m);
    selectedId = m.id;
    rerender();
  }

  function deleteMission(idx) {
    if (missions.length <= 1) return;
    const rem = missions.splice(idx, 1)[0];
    if (rem && rem.id === selectedId) selectedId = missions[0].id;
    rerender();
  }

  function cloneMission(idx) {
    const src = missions[idx];
    if (!src) return;
    const copy = normalizeMission(JSON.parse(JSON.stringify(src)));
    copy.id = "mis_" + Date.now();
    copy.title = `${src.title} (Copy)`;
    missions.splice(idx + 1, 0, copy);
    selectedId = copy.id;
    selectedObj = null;
    if (window.SR5Toast) window.SR5Toast.success(`Cloned mission '${src.title}'.`);
    rerender();
  }

  function getSavedLocationsList() {
    try {
      const raw = localStorage.getItem("chummernext_gm_locations_v1");
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter(l => l && l.id && l.name) : [];
    } catch (_) {
      return [];
    }
  }

  function launchRun() {
    const m = getActive();
    if (!m) return;
    const steps = [];

    // 1. Load linked Location (if any) into Overwatch Env & Security Engine
    if (m.linkedLocationId) {
      const locs = getSavedLocationsList();
      const locIdx = locs.findIndex(l => l.id === m.linkedLocationId);
      if (locIdx >= 0) {
        const loc = locs[locIdx];
        if (window.SR5GMLocationBuilder?.loadIntoEncounter) {
          window.SR5GMLocationBuilder.loadIntoEncounter(locIdx);
        } else {
          if (window.SR5GMOverwatch?.applyLocationEnv) {
            window.SR5GMOverwatch.applyLocationEnv(loc.noise, loc.bgCount, Math.max(1, loc.hostRating || 1));
          }
          if (window.SR5GMSecurityEngine?.loadFacilityProfile) {
            window.SR5GMSecurityEngine.loadFacilityProfile({ name: loc.name, zone: loc.zone, hostRating: loc.hostRating, wardForce: loc.wardForce });
          }
        }
        steps.push(`Site: ${loc.name}`);
      }
    }

    // 2. Load linked Matrix Host (if any) & sync Host Rating
    if (m.linkedHostId) {
      const hosts = getSavedHostsList();
      const hIdx = hosts.findIndex(h => h.id === m.linkedHostId);
      if (hIdx >= 0) {
        const host = hosts[hIdx];
        if (window.SR5GMHostBuilder?.selectHost) window.SR5GMHostBuilder.selectHost(hIdx);
        if (window.SR5GMOverwatch?.setHostRating) window.SR5GMOverwatch.setHostRating(host.rating || 6);
        steps.push(`Host: ${host.name} (R${host.rating || "?"})`);
      }
    }

    // 3. Sync all Roster PCs into Combat Tracker & jump to GM Mode
    if (window.SR5GMOverwatch?.syncAllRosterPCs) {
      window.SR5GMOverwatch.syncAllRosterPCs();
      steps.push("Roster PCs synced");
    }
    if (window.SR5GMOverwatch?.setGmSubTab) {
      window.SR5GMOverwatch.setGmSubTab("tracker");
    } else if (window.AppStore?.setView) {
      window.AppStore.setView("gm");
    }

    if (window.SR5Toast) {
      window.SR5Toast.success(`Launched '${m.title}' -> GM Mode (${steps.join(" | ") || "Ready"}).`);
    }
  }

  function setField(field, val) {
    const m = getActive();
    if (!m) return;
    if (["basePay", "bonusPerHit", "negHits", "upfrontPct", "karmaReward"].includes(field)) {
      const n = parseInt(val, 10) || 0;
      if (field === "upfrontPct") m.upfrontPct = Math.max(0, Math.min(100, n));
      else if (field === "negHits") m.negHits = Math.max(-5, Math.min(20, n));
      else m[field] = Math.max(0, n);
      rerender();
    } else if (field === "blueprint") {
      pushUndoSnapshot(m);
      m.blueprint = String(val || "blank");
      m.drawShapes = cloneBlueprintShapes(m.blueprint);
      m.blueprintHydrated = true;
      rerender();
    } else if (field === "status") {
      m[field] = String(val || "");
      rerender();
    } else {
      m[field] = String(val ?? "");
      save();
    }
  }

  function modNegHits(delta) {
    const m = getActive();
    if (!m) return;
    m.negHits = Math.max(-5, Math.min(20, Number(m.negHits || 0) + Number(delta || 0)));
    rerender();
  }

  function togglePlayerSafe() { playerSafeMode = !playerSafeMode; rerender(); }
  function togglePlacePinMode() {
    drawTool = (drawTool === "pin") ? "wall" : "pin";
    placePinMode = (drawTool === "pin");
    rerender();
  }

  function setDrawTool(t) {
    if (DRAW_TOOLS.some(x => x.id === t)) {
      drawTool = t;
      placePinMode = (t === "pin");
      if (t !== "move") selectedObj = null;
      rerender();
    }
  }

  function setDrawColor(c) { drawColor = String(c || "#7AD4E6"); rerender(); }
  function toggleSnapGrid() { snapGrid = !snapGrid; rerender(); }
  function toggleDoorOrient() { doorVertical = !doorVertical; rerender(); }

  function setDraft(key, val) {
    if (key === "pinType") draftPinType = String(val || "entry");
    else if (key === "pinLabel") draftPinLabel = String(val ?? "");
    else if (key === "textLabel") draftTextLabel = String(val ?? "");
    else if (key === "mapName") draftMapName = String(val ?? "");
    else if (key === "objText") draftObjText = String(val ?? "");
    else if (key === "objType") draftObjType = String(val || "Primary");
    else if (key === "clueText") draftClueText = String(val ?? "");
    else if (key === "clueRev") { draftClueRevealed = !draftClueRevealed; rerender(); }
    else if (key === "customTitle") draftCustomTitle = String(val ?? "");
    else if (key === "customBody") draftCustomBody = String(val ?? "");
    else if (key === "customGmOnly") { draftCustomGmOnly = !draftCustomGmOnly; rerender(); }
  }

  // --- OBJECTIVES, CLUES & CUSTOM ENTRIES ---
  function addObjective() {
    const m = getActive();
    if (!m || !draftObjText.trim()) return;
    m.objectives = m.objectives || [];
    m.objectives.push({ text: draftObjText.trim(), type: draftObjType || "Primary", status: "Pending" });
    draftObjText = "";
    rerender();
  }

  function cycleObjective(idx) {
    const m = getActive();
    const o = m?.objectives?.[idx];
    if (!o) return;
    const st = ["Pending", "Complete", "Failed"];
    o.status = st[(st.indexOf(o.status) + 1) % st.length];
    rerender();
  }

  function removeObjective(idx) {
    const m = getActive();
    if (m?.objectives) { m.objectives.splice(idx, 1); rerender(); }
  }

  function addClue() {
    const m = getActive();
    if (!m || !draftClueText.trim()) return;
    m.clues = m.clues || [];
    m.clues.push({ text: draftClueText.trim(), revealed: Boolean(draftClueRevealed) });
    draftClueText = "";
    rerender();
  }

  function toggleClueReveal(idx) {
    const m = getActive();
    if (m?.clues?.[idx]) {
      m.clues[idx].revealed = !m.clues[idx].revealed;
      rerender();
    }
  }

  function removeClue(idx) {
    const m = getActive();
    if (m?.clues) { m.clues.splice(idx, 1); rerender(); }
  }

  function addCustomEntry() {
    const m = getActive();
    if (!m || (!draftCustomTitle.trim() && !draftCustomBody.trim())) return;
    m.customEntries = m.customEntries || [];
    m.customEntries.push({
      title: draftCustomTitle.trim() || "Custom Note",
      body: draftCustomBody.trim(),
      gmOnly: Boolean(draftCustomGmOnly)
    });
    draftCustomTitle = "";
    draftCustomBody = "";
    rerender();
  }

  function toggleCustomEntryScope(idx) {
    const m = getActive();
    if (m?.customEntries?.[idx]) {
      m.customEntries[idx].gmOnly = !m.customEntries[idx].gmOnly;
      rerender();
    }
  }

  function removeCustomEntry(idx) {
    const m = getActive();
    if (m?.customEntries) { m.customEntries.splice(idx, 1); rerender(); }
  }

  // --- SELECTED OBJECT MANIPULATION ACTIONS ---
  function getSelectedItem(m) {
    if (!m || !selectedObj) return null;
    if (selectedObj.kind === "shape") return m.drawShapes?.[selectedObj.idx] || null;
    if (selectedObj.kind === "pin") return m.mapPins?.[selectedObj.idx] || null;
    return null;
  }

  function clearSelection() {
    selectedObj = null;
    rerender();
  }

  function recolorSelected(col) {
    const m = getActive();
    const item = getSelectedItem(m);
    if (!item || selectedObj?.kind !== "shape") return;
    pushUndoSnapshot(m);
    item.c = String(col || "#7AD4E6");
    rerender();
  }

  function rotateSelectedDoor() {
    const m = getActive();
    const item = getSelectedItem(m);
    if (!item || selectedObj?.kind !== "shape" || item.t !== "door") return;
    pushUndoSnapshot(m);
    item.v = !item.v;
    rerender();
  }

  function renameSelected(val) {
    const m = getActive();
    const item = getSelectedItem(m);
    if (!item) return;
    pushUndoSnapshot(m);
    const clean = String(val ?? "").trim();
    if (selectedObj.kind === "pin") item.label = clean || "PIN";
    else if (item.t === "text" || item.t === "circle") item.txt = clean;
    rerender();
  }

  function duplicateSelected() {
    const m = getActive();
    const item = getSelectedItem(m);
    if (!item) return;
    pushUndoSnapshot(m);
    const copy = JSON.parse(JSON.stringify(item));
    const off = 16;
    if (selectedObj.kind === "pin") {
      copy.x = Math.min(660, copy.x + off);
      copy.y = Math.min(260, copy.y + off);
      m.mapPins.push(copy);
      selectedObj = { kind: "pin", idx: m.mapPins.length - 1 };
    } else {
      if (copy.t === "wall" || copy.t === "room" || copy.t === "zone") {
        copy.x1 = Math.min(664, copy.x1 + off); copy.x2 = Math.min(664, copy.x2 + off);
        copy.y1 = Math.min(264, copy.y1 + off); copy.y2 = Math.min(264, copy.y2 + off);
      } else if (copy.t === "door" || copy.t === "text" || copy.t === "circle") {
        copy.x = Math.min(660, copy.x + off); copy.y = Math.min(260, copy.y + off);
      } else if (copy.t === "freehand" && Array.isArray(copy.pts)) {
        copy.pts = copy.pts.map(p => [Math.min(668, p[0] + off), Math.min(268, p[1] + off)]);
      }
      m.drawShapes.push(copy);
      selectedObj = { kind: "shape", idx: m.drawShapes.length - 1 };
    }
    rerender();
  }

  function deleteSelected() {
    if (!selectedObj) return;
    const { kind, idx } = selectedObj;
    selectedObj = null;
    if (kind === "pin") removeMapPin(idx);
    else removeShape(idx);
  }

  function getSavedHostsList() {
    try {
      const raw = localStorage.getItem("chummernext_gm_hosts_v1");
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter(h => h && h.id && h.name) : [];
    } catch (_) {
      return [];
    }
  }

  function resolveLinkMeta(m, linkRef, forPlayerSafe = false) {
    if (!linkRef || typeof linkRef !== "string") return null;
    const parts = linkRef.split(":");
    const kind = parts[0];
    const refVal = parts.slice(1).join(":");
    if (kind === "obj") {
      const idx = parseInt(refVal, 10);
      const o = m?.objectives?.[idx];
      if (!o) return null;
      return { kind: "obj", badge: `OBJ (${o.type})`, label: o.text, status: o.status };
    }
    if (kind === "clue") {
      const idx = parseInt(refVal, 10);
      const c = m?.clues?.[idx];
      if (!c || (forPlayerSafe && !c.revealed)) return null;
      return { kind: "clue", badge: c.revealed ? "CLUE" : "CLUE (HIDDEN)", label: c.text };
    }
    if (kind === "custom") {
      const idx = parseInt(refVal, 10);
      const ce = m?.customEntries?.[idx];
      if (!ce || (forPlayerSafe && ce.gmOnly)) return null;
      return { kind: "custom", badge: ce.gmOnly ? "ENTRY (GM)" : "ENTRY", label: ce.title };
    }
    if (kind === "host") {
      const h = getSavedHostsList().find(x => x.id === refVal);
      if (!h) return null;
      return { kind: "host", badge: `HOST R${h.rating || "?"}`, label: h.name, hostId: h.id };
    }
    return null;
  }

  function setSelectedField(field, val) {
    const m = getActive();
    const item = getSelectedItem(m);
    if (!item) return;
    pushUndoSnapshot(m);
    const v = String(val ?? "");
    if (field === "details") item.details = v.trim();
    else if (field === "linkRef") item.linkRef = v;
    else if (field === "name") {
      if (selectedObj.kind === "pin") item.label = v.trim() || "PIN";
      else if (item.t === "text" || item.t === "circle") item.txt = v.trim();
      else item.name = v.trim();
    }
    rerender();
  }

  function toggleSelectedGmOnly() {
    const m = getActive();
    const item = getSelectedItem(m);
    if (!item) return;
    pushUndoSnapshot(m);
    item.gmOnly = !item.gmOnly;
    rerender();
  }

  function selectMapItem(kind, idx) {
    drawTool = "move";
    placePinMode = false;
    selectedObj = { kind, idx: Number(idx) };
    rerender();
  }

  function openLinkedHost(hostId) {
    if (!hostId) return;
    if (window.SR5GMHostBuilder && typeof window.SR5GMHostBuilder.jumpToLinkedHost === "function") {
      window.SR5GMHostBuilder.jumpToLinkedHost(hostId);
      if (window.SR5Toast) window.SR5Toast.info("Linked Matrix Host loaded - open the Matrix Hosts tab to inspect it.");
    }
  }

  function buildLinkOptionsHtml(m, curRef) {
    const hosts = getSavedHostsList();
    let html = `<option value="">-- No Link --</option>`;
    if ((m.objectives || []).length) {
      html += `<optgroup label="Objectives">`;
      m.objectives.forEach((o, i) => {
        const val = `obj:${i}`;
        html += `<option value="${val}" ${curRef === val ? 'selected' : ''}>[${esc(o.type)}] ${esc(String(o.text || "").slice(0, 46))}</option>`;
      });
      html += `</optgroup>`;
    }
    if ((m.clues || []).length) {
      html += `<optgroup label="Clues / Intel">`;
      m.clues.forEach((c, i) => {
        const val = `clue:${i}`;
        html += `<option value="${val}" ${curRef === val ? 'selected' : ''}>${c.revealed ? '' : '[HIDDEN] '}${esc(String(c.text || "").slice(0, 46))}</option>`;
      });
      html += `</optgroup>`;
    }
    if ((m.customEntries || []).length) {
      html += `<optgroup label="Custom Entries">`;
      m.customEntries.forEach((ce, i) => {
        const val = `custom:${i}`;
        html += `<option value="${val}" ${curRef === val ? 'selected' : ''}>${ce.gmOnly ? '[GM] ' : ''}${esc(String(ce.title || "").slice(0, 46))}</option>`;
      });
      html += `</optgroup>`;
    }
    if (hosts.length) {
      html += `<optgroup label="Matrix Hosts">`;
      hosts.forEach(h => {
        const val = `host:${h.id}`;
        html += `<option value="${val}" ${curRef === val ? 'selected' : ''}>${esc(h.name)} (R${h.rating || "?"})</option>`;
      });
      html += `</optgroup>`;
    }
    return html;
  }

  function collectMapKeyEntries(m, forPlayerSafe = false) {
    const rows = [];
    (m.mapPins || []).forEach((p, idx) => {
      if (forPlayerSafe && p.gmOnly) return;
      const info = PIN_TYPES[p.type] || PIN_TYPES.entry;
      const link = resolveLinkMeta(m, p.linkRef, forPlayerSafe);
      rows.push({
        kind: "pin",
        idx,
        badge: info.short,
        color: info.color,
        title: p.label || info.label,
        details: p.details || "",
        gmOnly: Boolean(p.gmOnly),
        link
      });
    });
    (m.drawShapes || []).forEach((sh, idx) => {
      if (forPlayerSafe && sh.gmOnly) return;
      const hasMeta = Boolean((sh.details && sh.details.trim()) || sh.linkRef || (sh.name && sh.name.trim()) || sh.gmOnly);
      if (!hasMeta) return;
      const link = resolveLinkMeta(m, sh.linkRef, forPlayerSafe);
      rows.push({
        kind: "shape",
        idx,
        badge: String(sh.t || "OBJ").toUpperCase().slice(0, 4),
        color: sh.c || "#7AD4E6",
        title: sh.name || sh.txt || `${String(sh.t || "Shape").toUpperCase()} #${idx + 1}`,
        details: sh.details || "",
        gmOnly: Boolean(sh.gmOnly),
        link
      });
    });
    return rows;
  }

  function renderMapKeyPanel(m) {
    const entries = collectMapKeyEntries(m, playerSafeMode);
    if (!entries.length) return "";
    return `
      <div class="md-card-inner p-3 space-y-2 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="md-overline">Map Key &amp; Linked Details (${entries.length})</span>
          <span class="md-body-sm">Click any entry to select &amp; edit details on the map</span>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
          ${entries.map(e => {
            const isSel = drawTool === "move" && selectedObj && selectedObj.kind === e.kind && selectedObj.idx === e.idx;
            return `
              <div onclick="SR5GMMissionBriefing.selectMapItem('${e.kind}', ${e.idx})"
                class="${isSel ? 'md-card-high' : 'md-card'} p-2.5 rounded-lg cursor-pointer space-y-1"
                style="border-left: 3px solid ${e.gmOnly ? 'var(--md-error)' : e.color}; ${isSel ? 'outline: 1px solid var(--md-primary);' : ''}">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-1.5 min-w-0">
                    <span class="md-badge-secondary px-1.5 py-0.5 mono text-[10px] font-bold shrink-0" style="color:${e.color};">${esc(e.badge)}</span>
                    <b class="truncate">${esc(e.title)}</b>
                  </div>
                  ${e.gmOnly ? '<span class="md-badge-error px-1.5 py-0.5 mono text-[10px] font-bold shrink-0">GM ONLY</span>' : ''}
                </div>
                ${e.details ? `<div class="md-body-sm leading-snug">${esc(e.details)}</div>` : ''}
                ${e.link ? `
                  <div class="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t md-divider mono text-[11px]">
                    <span class="truncate"><span class="md-badge-primary px-1.5 py-0.5 text-[10px] font-bold mr-1">${esc(e.link.badge)}</span>${esc(e.link.label)}</span>
                    ${e.link.hostId ? `<button type="button" onclick="event.stopPropagation(); SR5GMMissionBriefing.openLinkedHost('${esc(e.link.hostId)}')" class="md-btn-tonal py-0 px-2 text-[10px] shrink-0">Open Host</button>` : ''}
                  </div>
                ` : ''}
              </div>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }

  function renderSelectionHandles(m) {
    return window.SR5MissionVectorStudio.renderSelectionHandles(m, { drawTool, selectedObj, scale: mapView.scale });
  }

  // --- VECTOR DRAWING & SMOOTH rAF MOVE/RESIZE ENGINE ---
  function getSvgPointRaw(evt, svgEl) {
    const rect = svgEl.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return { x: 0, y: 0 };
    const vw = BASE_W / mapView.scale;
    const vh = BASE_H / mapView.scale;
    const scale = Math.max(vw / rect.width, vh / rect.height);
    const offX = (rect.width - vw / scale) / 2;
    const offY = (rect.height - vh / scale) / 2;
    return {
      x: mapView.vx + (evt.clientX - rect.left - offX) * scale,
      y: mapView.vy + (evt.clientY - rect.top - offY) * scale
    };
  }

  function getSvgPoint(evt, svgEl) {
    const raw = getSvgPointRaw(evt, svgEl);
    let x = raw.x, y = raw.y;
    if (snapGrid && drawTool !== "freehand") {
      x = Math.round(x / 10) * 10;
      y = Math.round(y / 10) * 10;
    } else {
      x = Math.round(x);
      y = Math.round(y);
    }
    return {
      x: Math.max(8, Math.min(672, x)),
      y: Math.max(8, Math.min(272, y))
    };
  }

  function clampDelta(minVal, maxVal, delta, lo, hi) {
    let d = delta;
    if (minVal + d < lo) d = lo - minVal;
    if (maxVal + d > hi) d = hi - maxVal;
    return d;
  }

  function renderShapeElement(sh, idx, interactive) {
    return window.SR5MissionVectorStudio.renderShapeElement(sh, idx, interactive, { drawTool, selectedObj });
  }

  function applyActiveDragFrame() {
    dragRaf = 0;
    const drag = activeDrag;
    if (!drag) return;

    if (drag.tool === "move") {
      const tStr = `translate(${drag.dx.toFixed(2)}, ${drag.dy.toFixed(2)})`;
      if (drag.el) drag.el.setAttribute("transform", tStr);
      if (drag.handlesEl) drag.handlesEl.setAttribute("transform", tStr);
      return;
    }

    if (drag.tool === "resize") {
      const sh = drag.live;
      const el = drag.el;
      if (!sh || !el) return;
      if (sh.t === "wall") {
        el.querySelectorAll("line").forEach(ln => {
          ln.setAttribute("x1", sh.x1.toFixed(1));
          ln.setAttribute("y1", sh.y1.toFixed(1));
          ln.setAttribute("x2", sh.x2.toFixed(1));
          ln.setAttribute("y2", sh.y2.toFixed(1));
        });
        if (drag.handleEl) {
          const hx = drag.handle === "p1" ? sh.x1 : sh.x2;
          const hy = drag.handle === "p1" ? sh.y1 : sh.y2;
          drag.handleEl.setAttribute("cx", hx.toFixed(1));
          drag.handleEl.setAttribute("cy", hy.toFixed(1));
        }
      } else if (sh.t === "room" || sh.t === "zone") {
        const x1 = Math.min(sh.x1, sh.x2), x2 = Math.max(sh.x1, sh.x2);
        const y1 = Math.min(sh.y1, sh.y2), y2 = Math.max(sh.y1, sh.y2);
        const w = Math.max(8, x2 - x1), h = Math.max(8, y2 - y1);
        const rect = el.querySelector("rect");
        if (rect) {
          rect.setAttribute("x", x1.toFixed(1));
          rect.setAttribute("y", y1.toFixed(1));
          rect.setAttribute("width", w.toFixed(1));
          rect.setAttribute("height", h.toFixed(1));
        }
        const sb = document.getElementById("swn-mb-selbox");
        if (sb) {
          sb.setAttribute("x", x1.toFixed(1)); sb.setAttribute("y", y1.toFixed(1));
          sb.setAttribute("width", w.toFixed(1)); sb.setAttribute("height", h.toFixed(1));
        }
        const hWrap = document.getElementById("swn-mb-handles");
        if (hWrap) {
          const pos = { nw: [x1, y1], ne: [x2, y1], sw: [x1, y2], se: [x2, y2] };
          Object.entries(pos).forEach(([k, [hx, hy]]) => {
            const c = hWrap.querySelector(`[data-swn-handle="${k}"]`);
            if (c) { c.setAttribute("cx", hx.toFixed(1)); c.setAttribute("cy", hy.toFixed(1)); }
          });
        }
      } else if (sh.t === "circle") {
        const c = el.querySelector("circle");
        if (c) c.setAttribute("r", sh.r.toFixed(1));
        if (drag.handleEl) drag.handleEl.setAttribute("cx", (sh.x + sh.r).toFixed(1));
      }
      return;
    }

    const preview = document.getElementById("swn-mb-preview");
    if (!preview) return;
    if (drag.tool === "freehand") {
      preview.innerHTML = renderShapeElement({ t: "freehand", pts: drag.pts, c: drag.color }, -1, false);
    } else {
      preview.innerHTML = renderShapeElement({
        t: drag.tool,
        x1: drag.x1, y1: drag.y1, x2: drag.x2, y2: drag.y2, c: drag.color
      }, -1, false);
    }
  }

  function scheduleDragFrame() {
    if (dragRaf) return;
    dragRaf = requestAnimationFrame(applyActiveDragFrame);
  }

  function onMapPointerDown(evt) {
    const svg = evt.currentTarget;
    const m = getActive();
    if (!m || !svg) return;

    const wantsPan = (drawTool === "pan" && (evt.button === 0 || evt.pointerType !== "mouse"))
                  || evt.button === 1
                  || (evt.button === 0 && evt.altKey);
    if (wantsPan) {
      evt.preventDefault();
      const rect = svg.getBoundingClientRect();
      const vw = BASE_W / mapView.scale, vh = BASE_H / mapView.scale;
      const unitsPerPx = (rect.width && rect.height) ? Math.max(vw / rect.width, vh / rect.height) : 1;
      activeDrag = {
        tool: "pan",
        startClientX: evt.clientX,
        startClientY: evt.clientY,
        startVx: mapView.vx,
        startVy: mapView.vy,
        unitsPerPx,
        pointerId: evt.pointerId
      };
      svg.classList.add("is-dragging");
      try { svg.setPointerCapture(evt.pointerId); } catch (_) {}
      return;
    }

    if (evt.button !== 0 && evt.pointerType === "mouse") return;
    if (drawTool === "erase") return;

    if (drawTool === "move") {
      const rect = svg.getBoundingClientRect();
      const vw = BASE_W / mapView.scale, vh = BASE_H / mapView.scale;
      const unitsPerPx = (rect.width && rect.height) ? Math.max(vw / rect.width, vh / rect.height) : 1;

      // 1. Check if user grabbed a Resize / Endpoint Handle
      const handleEl = evt.target && evt.target.closest ? evt.target.closest("[data-swn-handle]") : null;
      if (handleEl && selectedObj?.kind === "shape") {
        const sh = m.drawShapes?.[selectedObj.idx];
        const shapeEl = svg.querySelector(`[data-swn-kind="shape"][data-swn-idx="${selectedObj.idx}"]`);
        if (sh && shapeEl) {
          const hId = handleEl.getAttribute("data-swn-handle");
          const orig = JSON.parse(JSON.stringify(sh));
          if (orig.t === "room" || orig.t === "zone") {
            const x1 = Math.min(orig.x1, orig.x2), x2 = Math.max(orig.x1, orig.x2);
            const y1 = Math.min(orig.y1, orig.y2), y2 = Math.max(orig.y1, orig.y2);
            orig.x1 = x1; orig.x2 = x2; orig.y1 = y1; orig.y2 = y2;
          }
          activeDrag = {
            tool: "resize",
            idx: selectedObj.idx,
            handle: hId,
            el: shapeEl,
            handleEl,
            orig,
            live: JSON.parse(JSON.stringify(orig)),
            startClientX: evt.clientX,
            startClientY: evt.clientY,
            unitsPerPx,
            moved: false,
            pointerId: evt.pointerId
          };
          svg.classList.add("is-dragging");
          try { svg.setPointerCapture(evt.pointerId); } catch (_) {}
          return;
        }
      }

      // 2. Check if user clicked/dragged a Shape or Pin
      const hitEl = evt.target && evt.target.closest ? evt.target.closest("[data-swn-kind]") : null;
      if (!hitEl) {
        if (selectedObj) { selectedObj = null; rerender(); }
        return;
      }
      const kind = hitEl.getAttribute("data-swn-kind");
      const idx = parseInt(hitEl.getAttribute("data-swn-idx"), 10);
      if (isNaN(idx) || idx < 0) return;

      const isSameSel = selectedObj && selectedObj.kind === kind && selectedObj.idx === idx;
      activeDrag = {
        tool: "move",
        kind,
        idx,
        el: hitEl,
        handlesEl: isSameSel ? document.getElementById("swn-mb-handles") : null,
        startClientX: evt.clientX,
        startClientY: evt.clientY,
        unitsPerPx,
        dx: 0,
        dy: 0,
        moved: false,
        pointerId: evt.pointerId
      };
      svg.classList.add("is-dragging");
      try { svg.setPointerCapture(evt.pointerId); } catch (_) {}
      return;
    }

    const pt = getSvgPoint(evt, svg);

    if (drawTool === "pin") {
      pushUndoSnapshot(m);
      const info = PIN_TYPES[draftPinType] || PIN_TYPES.entry;
      m.mapPins = m.mapPins || [];
      m.mapPins.push({
        type: draftPinType,
        label: (draftPinLabel || "").trim() || info.short,
        x: Math.max(20, Math.min(660, pt.x)),
        y: Math.max(20, Math.min(260, pt.y))
      });
      draftPinLabel = "";
      rerender();
      return;
    }

    if (drawTool === "door") {
      pushUndoSnapshot(m);
      m.drawShapes = m.drawShapes || [];
      m.drawShapes.push({ t: "door", x: pt.x, y: pt.y, v: Boolean(doorVertical), c: drawColor });
      rerender();
      return;
    }

    if (drawTool === "text") {
      const txt = (draftTextLabel || "").trim();
      if (!txt) {
        if (window.SR5Toast) window.SR5Toast.info("Type a label in the Text input first, then click the map.");
        return;
      }
      pushUndoSnapshot(m);
      m.drawShapes = m.drawShapes || [];
      m.drawShapes.push({ t: "text", x: pt.x, y: pt.y, txt, c: drawColor });
      draftTextLabel = "";
      rerender();
      return;
    }

    activeDrag = {
      tool: drawTool,
      color: drawColor,
      x1: pt.x,
      y1: pt.y,
      x2: pt.x,
      y2: pt.y,
      pts: [[pt.x, pt.y]],
      pointerId: evt.pointerId
    };
    svg.classList.add("is-dragging");
    try { svg.setPointerCapture(evt.pointerId); } catch (_) {}
  }

  function onMapPointerMove(evt) {
    if (!activeDrag) return;
    const svg = evt.currentTarget;
    if (!svg) return;

    if (activeDrag.tool === "pan") {
      mapView.vx = activeDrag.startVx - (evt.clientX - activeDrag.startClientX) * activeDrag.unitsPerPx;
      mapView.vy = activeDrag.startVy - (evt.clientY - activeDrag.startClientY) * activeDrag.unitsPerPx;
      clampMapView();
      scheduleMapView();
      return;
    }

    if (activeDrag.tool === "move") {
      let dx = (evt.clientX - activeDrag.startClientX) * activeDrag.unitsPerPx;
      let dy = (evt.clientY - activeDrag.startClientY) * activeDrag.unitsPerPx;
      if (snapGrid) {
        dx = Math.round(dx / 10) * 10;
        dy = Math.round(dy / 10) * 10;
      }
      if (Math.hypot(dx, dy) >= 1.5) activeDrag.moved = true;
      activeDrag.dx = dx;
      activeDrag.dy = dy;
      scheduleDragFrame();
      return;
    }

    if (activeDrag.tool === "resize") {
      let dx = (evt.clientX - activeDrag.startClientX) * activeDrag.unitsPerPx;
      let dy = (evt.clientY - activeDrag.startClientY) * activeDrag.unitsPerPx;
      const snapV = (v) => snapGrid ? Math.round(v / 10) * 10 : v;
      const clampX = (v) => Math.max(8, Math.min(672, v));
      const clampY = (v) => Math.max(8, Math.min(272, v));
      const o = activeDrag.orig;
      const l = activeDrag.live;

      if (o.t === "wall") {
        if (activeDrag.handle === "p1") { l.x1 = clampX(snapV(o.x1 + dx)); l.y1 = clampY(snapV(o.y1 + dy)); }
        else { l.x2 = clampX(snapV(o.x2 + dx)); l.y2 = clampY(snapV(o.y2 + dy)); }
      } else if (o.t === "room" || o.t === "zone") {
        if (activeDrag.handle.includes("w")) l.x1 = clampX(snapV(o.x1 + dx));
        if (activeDrag.handle.includes("e")) l.x2 = clampX(snapV(o.x2 + dx));
        if (activeDrag.handle.includes("n")) l.y1 = clampY(snapV(o.y1 + dy));
        if (activeDrag.handle.includes("s")) l.y2 = clampY(snapV(o.y2 + dy));
      } else if (o.t === "circle") {
        l.r = Math.max(12, Math.min(180, snapV(Number(o.r || 48) + dx)));
      }
      activeDrag.moved = true;
      scheduleDragFrame();
      return;
    }

    const pt = getSvgPoint(evt, svg);
    activeDrag.x2 = pt.x;
    activeDrag.y2 = pt.y;

    if (activeDrag.tool === "freehand") {
      const last = activeDrag.pts[activeDrag.pts.length - 1];
      if (!last || Math.hypot(pt.x - last[0], pt.y - last[1]) >= 5) {
        activeDrag.pts.push([pt.x, pt.y]);
      }
    }
    scheduleDragFrame();
  }

  function onMapPointerUp(evt) {
    if (!activeDrag) return;
    const svg = evt.currentTarget;
    const drag = activeDrag;
    activeDrag = null;
    if (dragRaf) { cancelAnimationFrame(dragRaf); dragRaf = 0; }
    if (svg) svg.classList.remove("is-dragging");
    try { svg.releasePointerCapture(drag.pointerId); } catch (_) {}

    const m = getActive();
    if (!m) return;

    if (drag.tool === "pan") return;

    if (drag.tool === "resize") {
      if (drag.moved && m.drawShapes?.[drag.idx]) {
        pushUndoSnapshot(m);
        const target = m.drawShapes[drag.idx];
        const l = drag.live;
        if (target.t === "wall" || target.t === "room" || target.t === "zone") {
          target.x1 = Math.round(l.x1); target.y1 = Math.round(l.y1);
          target.x2 = Math.round(l.x2); target.y2 = Math.round(l.y2);
        } else if (target.t === "circle") {
          target.r = Math.round(l.r);
        }
        rerender();
      }
      return;
    }

    if (drag.tool === "move") {
      selectedObj = { kind: drag.kind, idx: drag.idx };
      if (!drag.moved || (Math.abs(drag.dx) < 0.5 && Math.abs(drag.dy) < 0.5)) {
        if (drag.el) drag.el.removeAttribute("transform");
        if (drag.handlesEl) drag.handlesEl.removeAttribute("transform");
        rerender();
        return;
      }
      pushUndoSnapshot(m);
      const rDx = Math.round(drag.dx);
      const rDy = Math.round(drag.dy);
      if (drag.kind === "pin" && m.mapPins?.[drag.idx]) {
        const p = m.mapPins[drag.idx];
        p.x = Math.max(16, Math.min(664, Math.round(p.x + rDx)));
        p.y = Math.max(16, Math.min(264, Math.round(p.y + rDy)));
      } else if (drag.kind === "shape" && m.drawShapes?.[drag.idx]) {
        const sh = m.drawShapes[drag.idx];
        if (sh.t === "wall" || sh.t === "room" || sh.t === "zone") {
          const dX = Math.round(clampDelta(Math.min(sh.x1, sh.x2), Math.max(sh.x1, sh.x2), rDx, 8, 672));
          const dY = Math.round(clampDelta(Math.min(sh.y1, sh.y2), Math.max(sh.y1, sh.y2), rDy, 8, 272));
          sh.x1 += dX; sh.x2 += dX;
          sh.y1 += dY; sh.y2 += dY;
        } else if (sh.t === "door" || sh.t === "text" || sh.t === "circle") {
          sh.x = Math.max(8, Math.min(672, Math.round(sh.x + rDx)));
          sh.y = Math.max(8, Math.min(272, Math.round(sh.y + rDy)));
        } else if (sh.t === "freehand" && Array.isArray(sh.pts) && sh.pts.length) {
          let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
          for (const pt of sh.pts) {
            if (pt[0] < minX) minX = pt[0];
            if (pt[0] > maxX) maxX = pt[0];
            if (pt[1] < minY) minY = pt[1];
            if (pt[1] > maxY) maxY = pt[1];
          }
          const dX = Math.round(clampDelta(minX, maxX, rDx, 8, 672));
          const dY = Math.round(clampDelta(minY, maxY, rDy, 8, 272));
          sh.pts = sh.pts.map(pt => [pt[0] + dX, pt[1] + dY]);
        }
      }
      rerender();
      return;
    }

    const dist = Math.hypot(drag.x2 - drag.x1, drag.y2 - drag.y1);
    if (drag.tool === "freehand") {
      if (drag.pts.length >= 2) {
        pushUndoSnapshot(m);
        m.drawShapes = m.drawShapes || [];
        m.drawShapes.push({ t: "freehand", pts: drag.pts, c: drag.color });
        rerender();
      }
    } else if (dist >= 6) {
      pushUndoSnapshot(m);
      m.drawShapes = m.drawShapes || [];
      m.drawShapes.push({ t: drag.tool, x1: drag.x1, y1: drag.y1, x2: drag.x2, y2: drag.y2, c: drag.color });
      rerender();
    } else {
      const preview = document.getElementById("swn-mb-preview");
      if (preview) preview.innerHTML = "";
    }
  }

  function removeShape(idx) {
    const m = getActive();
    if (m?.drawShapes && idx >= 0 && idx < m.drawShapes.length) {
      pushUndoSnapshot(m);
      m.drawShapes.splice(idx, 1);
      rerender();
    }
  }

  function removeMapPin(idx) {
    const m = getActive();
    if (m?.mapPins && idx >= 0 && idx < m.mapPins.length) {
      pushUndoSnapshot(m);
      m.mapPins.splice(idx, 1);
      rerender();
    }
  }

  function clearMapPins() {
    const m = getActive();
    if (!m) return;
    pushUndoSnapshot(m);
    m.mapPins = [];
    rerender();
  }

  function clearDrawings() {
    const m = getActive();
    if (!m) return;
    pushUndoSnapshot(m);
    m.drawShapes = [];
    rerender();
  }

  // --- MAP LIBRARY & EXTERNAL EXPORT (.SVG / .JSON) ---
  function saveCurrentMapToLibrary() {
    const m = getActive();
    if (!m) return;
    const name = (draftMapName || "").trim() || `${m.title.slice(0, 24)} Map`;
    mapLibrary.unshift({
      id: "map_" + Date.now(),
      name,
      blueprint: m.blueprint || "blank",
      drawShapes: JSON.parse(JSON.stringify(m.drawShapes || [])),
      mapPins: JSON.parse(JSON.stringify(m.mapPins || [])),
      savedAt: new Date().toISOString().slice(0, 10)
    });
    draftMapName = "";
    if (save() && window.SR5Toast) window.SR5Toast.success(`Saved map '${name}' to Map Library.`);
    rerender();
  }

  function loadMapFromLibrary(idx) {
    const m = getActive();
    const tpl = mapLibrary[idx];
    if (!m || !tpl) return;
    pushUndoSnapshot(m);
    m.blueprint = tpl.blueprint || "blank";
    m.drawShapes = JSON.parse(JSON.stringify(tpl.drawShapes || []));
    m.mapPins = JSON.parse(JSON.stringify(tpl.mapPins || []));
    if (window.SR5Toast) window.SR5Toast.info(`Loaded map '${tpl.name}' into ${m.title}.`);
    rerender();
  }

  function deleteMapFromLibrary(idx) {
    if (idx >= 0 && idx < mapLibrary.length) {
      mapLibrary.splice(idx, 1);
      rerender();
    }
  }

  function exportMapSvg() {
    const m = getActive();
    if (!m) return;
    const svgStr = renderMapSvg(m, false, true, playerSafeMode);
    const blob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
    const a = document.createElement("a");
    const safe = String(m.title || "Tactical_Map").replace(/[^a-z0-9_-]+/gi, "_");
    a.href = URL.createObjectURL(blob);
    a.download = `${safe}_Map.svg`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function exportMapJson() {
    const m = getActive();
    if (!m) return;
    const payload = {
      format: "SixthWorldNexus.TacticalMap.v1",
      exportedAt: new Date().toISOString(),
      name: m.title,
      blueprint: m.blueprint || "blank",
      drawShapes: m.drawShapes || [],
      mapPins: m.mapPins || []
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    const safe = String(m.title || "Tactical_Map").replace(/[^a-z0-9_-]+/gi, "_");
    a.href = URL.createObjectURL(blob);
    a.download = `${safe}_Map.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function importMapJson(inputEl) {
    const file = inputEl?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(String(ev.target.result || "{}"));
        const m = getActive();
        if (!m) return;
        if (Array.isArray(data.mapLibrary)) {
          data.mapLibrary.forEach(item => { if (item && item.name) mapLibrary.unshift(item); });
          if (window.SR5Toast) window.SR5Toast.success(`Imported ${data.mapLibrary.length} map(s) into Map Library.`);
        } else {
          pushUndoSnapshot(m);
          if (data.blueprint) m.blueprint = data.blueprint;
          if (Array.isArray(data.drawShapes)) m.drawShapes = data.drawShapes;
          if (Array.isArray(data.mapPins)) m.mapPins = data.mapPins;
          if (window.SR5Toast) window.SR5Toast.success(`Loaded vector map '${data.name || file.name}'.`);
        }
        rerender();
      } catch (err) {
        if (window.SR5Toast) window.SR5Toast.error("Could not import map JSON: " + err.message);
      }
      inputEl.value = "";
    };
    reader.readAsText(file);
  }

  function exportMapLibraryArchive() {
    const payload = {
      format: "SixthWorldNexus.MapLibrary.v1",
      exportedAt: new Date().toISOString(),
      mapLibrary
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "sixthworldnexus_map_library.json";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // --- PAYOUT & EXPORT ---
  function calcPayout(m) {
    const total = Math.max(0, Number(m.basePay || 0) + (Number(m.negHits || 0) * Number(m.bonusPerHit || 0)));
    const upfront = Math.round(total * (Number(m.upfrontPct || 0) / 100));
    const onDelivery = Math.max(0, total - upfront);
    return { total, upfront, onDelivery };
  }

  function payActiveRunner() {
    const m = getActive();
    if (!m || !window.AppStore) return;
    const pay = calcPayout(m);
    window.AppStore.update(c => {
      c.careerLedger = c.careerLedger || [];
      c.careerLedger.unshift({
        date: new Date().toISOString().slice(0, 10),
        note: `Mission Payout: ${m.title}`,
        karma: Number(m.karmaReward || 0),
        nuyen: pay.total
      });
    });
    if (window.SR5Toast) window.SR5Toast.success(`Logged ${pay.total.toLocaleString()}¥ + ${m.karmaReward}K to Active Runner.`);
  }

  function renderMapSvg(m, interactive = true, standalone = false, hideGmOnly = false) {
    return window.SR5MissionVectorStudio.renderMapSvg(m, {
      interactive, standalone, hideGmOnly, drawTool, selectedObj,
      scale: mapView.scale, viewBoxStr: currentViewBoxStr(), resolveLinkFn: resolveLinkMeta
    });
  }

  function exportPlayerHandoutHtml() {
    const m = getActive();
    if (!m) return;
    window.SR5MissionVectorStudio.exportPlayerHandoutHtml(m, {
      pay: calcPayout(m),
      mapKey: collectMapKeyEntries(m, true).filter(e => e.details || e.link),
      svgSketch: renderMapSvg(m, false, true, true)
    });
  }

  function exportJson() {
    const payload = { format: "SixthWorldNexus.Missions.v2", exportedAt: new Date().toISOString(), missions, mapLibrary };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "sixthworldnexus_missions.json";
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
        const list = Array.isArray(data.missions) ? data.missions : (Array.isArray(data) ? data : []);
        if (!list.length) throw new Error("No missions array found.");
        list.forEach(item => {
          if (item && item.title) missions.unshift(normalizeMission({ ...item, id: "mis_" + Date.now() + Math.random() }));
        });
        if (Array.isArray(data.mapLibrary)) {
          data.mapLibrary.forEach(ml => { if (ml && ml.name) mapLibrary.unshift(ml); });
        }
        selectedId = missions[0].id;
        rerender();
      } catch (err) {
        if (window.SR5Toast) window.SR5Toast.error("Could not import missions JSON: " + err.message);
      }
      inputEl.value = "";
    };
    reader.readAsText(file);
  }

  function renderPanel(gmState) {
    const m = getActive();
    if (!m) return "";
    const pay = calcPayout(m);
    const doneObjs = (m.objectives || []).filter(o => o.status === "Complete").length;
    const totalObjs = (m.objectives || []).length;
    const visibleClues = (m.clues || []).map((c, idx) => ({ c, idx })).filter(({ c }) => !playerSafeMode || c.revealed);
    const visibleCustoms = (m.customEntries || []).map((ce, idx) => ({ ce, idx })).filter(({ ce }) => !playerSafeMode || !ce.gmOnly);
    const canUndo = (undoMap.get(m.id)?.length || 0) > 0;
    const canRedo = (redoMap.get(m.id)?.length || 0) > 0;
    const storage = getStorageStats();

    return `
      <div class="gm-split-main">
        <!-- LEFT: ACTIVE MISSION FILE & VECTOR STUDIO -->
        <div class="min-w-0 space-y-5">
          <!-- BRIEFING HEADER & CLIENT INFO -->
          <section class="md-card p-5 space-y-4 text-xs">
            <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b md-divider">
              <div>
                <span class="md-overline">Mr. Johnson Run Handout &amp; Map</span>
                <h2 class="md-headline">${esc(m.title)}</h2>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <button type="button" onclick="SR5GMMissionBriefing.togglePlayerSafe()" class="md-chip ${playerSafeMode ? 'selected' : ''}">
                  ${playerSafeMode ? '&#10003; Player-Safe View ON' : 'GM Full View'}
                </button>
                <button type="button" onclick="SR5GMMissionBriefing.exportPlayerHandoutHtml()" class="md-btn-filled py-1.5 px-3">Download Player Handout (.html)</button>
                <button type="button" onclick="SR5GMMissionBriefing.launchRun()" class="md-btn-filled py-1.5 px-3" title="Sync linked Location, Matrix Host &amp; Roster PCs and open GM Mode">Launch Run &rarr; GM Mode</button>
                <button type="button" onclick="SR5GMMissionBriefing.createMission()" class="md-btn-tonal py-1.5 px-3">+ New Run</button>
              </div>
            </div>

            <div class="gm-config-3">
              <div class="min-w-0">
                <label class="md-overline block mb-1">Mission Codename</label>
                <input type="text" value="${esc(m.title)}" onchange="SR5GMMissionBriefing.setField('title', this.value)" class="md-input w-full py-1.5" />
              </div>
              <div class="min-w-0">
                <label class="md-overline block mb-1">Mr. Johnson / Client</label>
                <input type="text" value="${esc(m.johnson)}" onchange="SR5GMMissionBriefing.setField('johnson', this.value)" class="md-input w-full py-1.5" />
              </div>
              <div class="min-w-0">
                <label class="md-overline block mb-1">Run Status</label>
                <select onchange="SR5GMMissionBriefing.setField('status', this.value)" class="md-select w-full py-1.5 text-xs">
                  ${STATUS_OPTS.map(s => `<option value="${s}" ${m.status === s ? 'selected' : ''}>${s}</option>`).join("")}
                </select>
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label class="md-overline block mb-1">Meet Location</label>
                <input type="text" value="${esc(m.meetLocation)}" onchange="SR5GMMissionBriefing.setField('meetLocation', this.value)" class="md-input w-full py-1.5" />
              </div>
              <div>
                <label class="md-overline block mb-1">Deadline / Window</label>
                <input type="text" value="${esc(m.deadline)}" onchange="SR5GMMissionBriefing.setField('deadline', this.value)" class="md-input w-full py-1.5" />
              </div>
            </div>

            <div class="md-card-inner p-3 grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div>
                <label class="md-overline block text-[10px] mb-1">Linked Encounter Location (for Launch Run)</label>
                <select onchange="SR5GMMissionBriefing.setField('linkedLocationId', this.value)" class="md-select w-full py-1 text-xs">
                  <option value="">-- No Linked Location --</option>
                  ${getSavedLocationsList().map(l => `<option value="${esc(l.id)}" ${m.linkedLocationId === l.id ? 'selected' : ''}>${esc(l.name)} (Zone ${esc(l.zone)} | Host R${l.hostRating})</option>`).join("")}
                </select>
              </div>
              <div>
                <label class="md-overline block text-[10px] mb-1">Linked Matrix Host (for Launch Run)</label>
                <select onchange="SR5GMMissionBriefing.setField('linkedHostId', this.value)" class="md-select w-full py-1 text-xs">
                  <option value="">-- No Linked Matrix Host --</option>
                  ${getSavedHostsList().map(h => `<option value="${esc(h.id)}" ${m.linkedHostId === h.id ? 'selected' : ''}>${esc(h.name)} (R${h.rating || "?"})</option>`).join("")}
                </select>
              </div>
            </div>

            <div>
              <label class="md-overline block mb-1">Mission Briefing Summary (Shown to Players)</label>
              <textarea rows="2" onchange="SR5GMMissionBriefing.setField('summary', this.value)" class="md-input w-full text-xs">${esc(m.summary || "")}</textarea>
            </div>

            <!-- PAYOUT & NEGOTIATION TRACKER -->
            <div class="md-card-inner p-4 space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="md-overline">Payout &amp; Mr. Johnson Negotiation (Per Runner)</span>
                <button type="button" onclick="SR5GMMissionBriefing.payActiveRunner()" class="md-btn-tonal py-1 px-3 text-xs">+ Log Payout to Active Runner Ledger</button>
              </div>

              <div class="gm-grid-4 mono">
                <div>
                  <label class="md-overline block text-[10px] mb-1">Base Offer (&yen;)</label>
                  <input type="number" step="500" min="0" value="${m.basePay}" onchange="SR5GMMissionBriefing.setField('basePay', this.value)" class="md-input w-full py-1 text-center font-bold text-xs" />
                </div>
                <div>
                  <label class="md-overline block text-[10px] mb-1">+&yen; / Net Hit</label>
                  <input type="number" step="100" min="0" value="${m.bonusPerHit}" onchange="SR5GMMissionBriefing.setField('bonusPerHit', this.value)" class="md-input w-full py-1 text-center font-bold text-xs" />
                </div>
                <div>
                  <label class="md-overline block text-[10px] mb-1">Upfront (%)</label>
                  <input type="number" step="5" min="0" max="100" value="${m.upfrontPct}" onchange="SR5GMMissionBriefing.setField('upfrontPct', this.value)" class="md-input w-full py-1 text-center font-bold text-xs" />
                </div>
                <div>
                  <label class="md-overline block text-[10px] mb-1">Karma Reward</label>
                  <input type="number" min="0" max="30" value="${m.karmaReward}" onchange="SR5GMMissionBriefing.setField('karmaReward', this.value)" class="md-input w-full py-1 text-center font-bold text-xs" />
                </div>
              </div>

              <div class="md-card-high p-3 rounded-xl flex flex-wrap items-center justify-between gap-3 mono">
                <div class="flex items-center gap-2">
                  <span class="md-body-sm">Negotiation Net Hits:</span>
                  <button type="button" onclick="SR5GMMissionBriefing.modNegHits(-1)" class="md-icon-btn w-6 h-6 text-xs">-</button>
                  <span class="w-7 text-center font-bold text-sm" style="color: var(--md-primary);">${m.negHits >= 0 ? '+' + m.negHits : m.negHits}</span>
                  <button type="button" onclick="SR5GMMissionBriefing.modNegHits(1)" class="md-icon-btn w-6 h-6 text-xs">+</button>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                  <span class="md-badge-secondary px-2.5 py-1">Upfront: <b>${pay.upfront.toLocaleString()}&yen;</b></span>
                  <span class="md-badge-secondary px-2.5 py-1">Delivery: <b>${pay.onDelivery.toLocaleString()}&yen;</b></span>
                  <span class="md-badge-tertiary px-3 py-1 font-bold text-sm">Total: ${pay.total.toLocaleString()}&yen; + ${m.karmaReward}K</span>
                </div>
              </div>
            </div>
          </section>

          <!-- OBJECTIVES & CLUES SIDE-BY-SIDE -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-5 items-start text-xs">
            <section class="md-card p-5 space-y-3">
              <div class="flex items-center justify-between">
                <div>
                  <span class="md-overline">Run Checklist</span>
                  <h3 class="md-title">Objectives &amp; Sub-Goals</h3>
                </div>
                <span class="md-badge-primary px-2.5 py-0.5 mono font-bold">${doneObjs}/${totalObjs}</span>
              </div>

              <div class="flex flex-wrap gap-1.5">
                <input type="text" value="${esc(draftObjText)}" oninput="SR5GMMissionBriefing.setDraft('objText', this.value)" placeholder="Add objective or bonus sub-goal..." class="md-input flex-1 min-w-[140px] py-1" />
                <select onchange="SR5GMMissionBriefing.setDraft('objType', this.value)" class="md-select py-1 text-xs">
                  <option value="Primary" ${draftObjType === 'Primary' ? 'selected' : ''}>Primary</option>
                  <option value="Sub-Goal" ${draftObjType === 'Sub-Goal' ? 'selected' : ''}>Sub-Goal</option>
                </select>
                <button type="button" onclick="SR5GMMissionBriefing.addObjective()" class="md-btn-filled py-1 px-3">+ Add</button>
              </div>

              <div class="space-y-1.5">
                ${(m.objectives || []).map((o, idx) => {
                  const stCls = o.status === "Complete" ? "md-badge-primary" : (o.status === "Failed" ? "md-badge-error" : "md-badge-secondary");
                  return `
                    <div class="md-card-inner p-2.5 flex items-start justify-between gap-2">
                      <div class="min-w-0 flex-1">
                        <span class="${o.type === 'Primary' ? 'md-badge-tertiary' : 'md-badge-secondary'} px-1.5 py-0.5 mono text-[10px] font-bold mr-1">${esc(o.type)}</span>
                        <span class="${o.status === 'Complete' ? 'line-through opacity-70' : ''}">${esc(o.text)}</span>
                      </div>
                      <div class="flex items-center gap-1 shrink-0">
                        <button type="button" onclick="SR5GMMissionBriefing.cycleObjective(${idx})" class="${stCls} px-2 py-0.5 mono text-[10px] font-bold border-0 cursor-pointer">${esc(o.status)}</button>
                        <button type="button" onclick="SR5GMMissionBriefing.removeObjective(${idx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
                      </div>
                    </div>
                  `;
                }).join("") || '<div class="md-body-sm">No objectives added yet.</div>'}
              </div>
            </section>

            <section class="md-card p-5 space-y-3">
              <div class="flex items-center justify-between">
                <div>
                  <span class="md-overline">Legwork &amp; Paydata Intel</span>
                  <h3 class="md-title">Known Clues (${visibleClues.length})</h3>
                </div>
                <span class="md-body-sm mono">Only Revealed clues export</span>
              </div>

              ${!playerSafeMode ? `
                <div class="space-y-1.5">
                  <input type="text" value="${esc(draftClueText)}" oninput="SR5GMMissionBriefing.setDraft('clueText', this.value)" placeholder="Add legwork clue or site intel..." class="md-input w-full py-1" />
                  <div class="flex items-center justify-between gap-2">
                    <button type="button" onclick="SR5GMMissionBriefing.setDraft('clueRev')" class="md-chip ${draftClueRevealed ? 'selected' : ''}" style="height:26px; padding:0 10px;">
                      ${draftClueRevealed ? '&#10003; Revealed to Players' : 'GM Hidden'}
                    </button>
                    <button type="button" onclick="SR5GMMissionBriefing.addClue()" class="md-btn-filled py-1 px-3">+ Add Clue</button>
                  </div>
                </div>
              ` : ''}

              <div class="space-y-1.5">
                ${visibleClues.map(({ c, idx }) => `
                  <div class="md-card-inner p-2.5 flex items-start justify-between gap-2">
                    <div class="min-w-0 flex-1 leading-relaxed">${esc(c.text)}</div>
                    ${!playerSafeMode ? `
                      <div class="flex items-center gap-1 shrink-0">
                        <button type="button" onclick="SR5GMMissionBriefing.toggleClueReveal(${idx})" class="${c.revealed ? 'md-badge-primary' : 'md-badge-secondary'} px-2 py-0.5 mono text-[10px] font-bold border-0 cursor-pointer">${c.revealed ? 'REVEALED' : 'HIDDEN'}</button>
                        <button type="button" onclick="SR5GMMissionBriefing.removeClue(${idx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
                      </div>
                    ` : ''}
                  </div>
                `).join("") || '<div class="md-body-sm">No clues revealed yet.</div>'}
              </div>
            </section>
          </div>

          <!-- CUSTOM BRIEFING ENTRIES -->
          <section class="md-card p-5 space-y-3 text-xs">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span class="md-overline">Custom Mission Modules</span>
                <h3 class="md-title">Custom Entries (${visibleCustoms.length})</h3>
              </div>
              <span class="md-body-sm">Add Comms, Security Rosters, Exfil Routes or NPC Hooks</span>
            </div>

            ${!playerSafeMode ? `
              <div class="md-card-inner p-3 space-y-2">
                <div class="flex flex-wrap gap-2">
                  <input type="text" value="${esc(draftCustomTitle)}" oninput="SR5GMMissionBriefing.setDraft('customTitle', this.value)" placeholder="Entry title (e.g. Security Shift Roster)..." class="md-input flex-1 min-w-[160px] py-1" />
                  <button type="button" onclick="SR5GMMissionBriefing.setDraft('customGmOnly')" class="md-chip ${draftCustomGmOnly ? 'selected' : ''}" style="height:28px;">
                    ${draftCustomGmOnly ? '&#128274; GM Only' : 'Player Visible'}
                  </button>
                  <button type="button" onclick="SR5GMMissionBriefing.addCustomEntry()" class="md-btn-filled py-1 px-3">+ Add Entry</button>
                </div>
                <textarea rows="2" oninput="SR5GMMissionBriefing.setDraft('customBody', this.value)" placeholder="Details, frequencies, passwords, patrol timing..." class="md-input w-full text-xs">${esc(draftCustomBody)}</textarea>
              </div>
            ` : ''}

            <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              ${visibleCustoms.map(({ ce, idx }) => `
                <div class="md-card-inner p-3 space-y-1.5" style="${ce.gmOnly ? 'border-left: 3px solid var(--md-error);' : ''}">
                  <div class="flex items-center justify-between gap-2">
                    <b class="text-sm truncate">${esc(ce.title)}</b>
                    ${!playerSafeMode ? `
                      <div class="flex items-center gap-1 shrink-0">
                        <button type="button" onclick="SR5GMMissionBriefing.toggleCustomEntryScope(${idx})" class="${ce.gmOnly ? 'md-badge-error' : 'md-badge-primary'} px-2 py-0.5 mono text-[10px] font-bold border-0 cursor-pointer">${ce.gmOnly ? 'GM ONLY' : 'PUBLIC'}</button>
                        <button type="button" onclick="SR5GMMissionBriefing.removeCustomEntry(${idx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
                      </div>
                    ` : ''}
                  </div>
                  <div class="md-body-sm leading-relaxed">${esc(ce.body)}</div>
                </div>
              `).join("") || '<div class="md-body-sm">No custom entries added yet.</div>'}
            </div>
          </section>

          <!-- INTERACTIVE VECTOR DRAWING STUDIO -->
          <section class="md-card p-5 space-y-3 text-xs">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 class="md-title">Site Map (${(m.drawShapes || []).length} Shapes &bull; ${(m.mapPins || []).length} Pins)</h3>
              </div>
              <div class="flex flex-wrap items-center gap-1.5">
                <select onchange="SR5GMMissionBriefing.setField('blueprint', this.value)" class="md-select py-1 text-xs">
                  ${Object.entries(BLUEPRINTS).map(([k, bp]) => `<option value="${k}" ${m.blueprint === k ? 'selected' : ''}>${esc(bp.label)}</option>`).join("")}
                </select>
                <button type="button" onclick="SR5GMMissionBriefing.exportMapSvg()" class="md-btn-tonal py-1 px-2.5 text-xs">Export .SVG</button>
                <button type="button" onclick="SR5GMMissionBriefing.exportMapJson()" class="md-btn-outlined py-1 px-2.5 text-xs">Export .JSON</button>
                <label class="md-btn-outlined py-1 px-2.5 text-xs cursor-pointer">
                  <span>Load .JSON</span>
                  <input type="file" accept=".json" onchange="SR5GMMissionBriefing.importMapJson(this)" class="hidden" />
                </label>
              </div>
            </div>

            <!-- VECTOR TOOL PALETTE -->
            <div class="swn-draw-bar">
              <div class="swn-draw-group">
                ${DRAW_TOOLS.map(t => `
                  <button type="button" onclick="SR5GMMissionBriefing.setDrawTool('${t.id}')" title="${esc(t.tip)}"
                    class="md-chip py-0.5 px-2.5 text-xs ${drawTool === t.id ? 'selected' : ''}" style="height:28px;">
                    ${esc(t.label)}
                  </button>
                `).join("")}
              </div>

              <div class="swn-draw-group">
                ${DRAW_COLORS.map(c => `
                  <button type="button" onclick="SR5GMMissionBriefing.setDrawColor('${c.id}')" title="${esc(c.label)}"
                    class="swn-color-dot ${drawColor === c.id ? 'is-active' : ''}" style="background-color:${c.id};"></button>
                `).join("")}
              </div>

              <div class="swn-draw-group">
                <button type="button" onclick="SR5GMMissionBriefing.toggleSnapGrid()" class="md-chip py-0.5 px-2 text-xs ${snapGrid ? 'selected' : ''}" style="height:28px;">Snap 10px</button>
                ${drawTool === "door" ? `<button type="button" onclick="SR5GMMissionBriefing.toggleDoorOrient()" class="md-btn-tonal py-0.5 px-2 text-xs" style="height:28px;">Door: ${doorVertical ? 'Vertical' : 'Horizontal'}</button>` : ''}
                <button type="button" onclick="SR5GMMissionBriefing.undoDraw()" ${canUndo ? '' : 'disabled'} class="md-btn-outlined py-0.5 px-2 text-xs disabled:opacity-35" style="height:28px;">Undo</button>
                <button type="button" onclick="SR5GMMissionBriefing.redoDraw()" ${canRedo ? '' : 'disabled'} class="md-btn-outlined py-0.5 px-2 text-xs disabled:opacity-35" style="height:28px;">Redo</button>
                <button type="button" onclick="SR5GMMissionBriefing.clearDrawings()" class="md-btn-outlined py-0.5 px-2 text-xs" style="height:28px;">Clear Shapes</button>
                <button type="button" onclick="SR5GMMissionBriefing.clearMapPins()" class="md-btn-outlined py-0.5 px-2 text-xs" style="height:28px;">Clear Pins</button>
              </div>

              <div class="swn-draw-group mono">
                <button type="button" onclick="SR5GMMissionBriefing.zoomMap(0.83)" title="Zoom Out" class="md-icon-btn w-7 h-7 text-xs">&minus;</button>
                <button type="button" onclick="SR5GMMissionBriefing.resetMapZoom()" id="swn-mb-zoom-lbl" title="Reset Zoom to 100%" class="md-btn-outlined py-0.5 px-2 text-[11px] font-bold" style="height:28px;">${Math.round(mapView.scale * 100)}%</button>
                <button type="button" onclick="SR5GMMissionBriefing.zoomMap(1.2)" title="Zoom In" class="md-icon-btn w-7 h-7 text-xs">+</button>
                <button type="button" onclick="SR5GMMissionBriefing.fitMapToContent()" title="Fit all map objects in view" class="md-btn-tonal py-0.5 px-2 text-xs" style="height:28px;">Fit</button>
              </div>
            </div>

            <!-- CONTEXTUAL INPUT FOR PIN OR TEXT TOOL -->
            ${drawTool === "pin" ? `
              <div class="md-card-inner p-2.5 flex flex-wrap items-center gap-2">
                <span class="md-overline">Pin Options:</span>
                <select onchange="SR5GMMissionBriefing.setDraft('pinType', this.value)" class="md-select py-1 text-xs">
                  ${Object.entries(PIN_TYPES).map(([k, info]) => `<option value="${k}" ${draftPinType === k ? 'selected' : ''}>${esc(info.label)} (${info.short})</option>`).join("")}
                </select>
                <input type="text" value="${esc(draftPinLabel)}" oninput="SR5GMMissionBriefing.setDraft('pinLabel', this.value)" placeholder="Pin label (e.g. Maglock R5)..." class="md-input flex-1 min-w-[140px] py-1 text-xs" />
                <span class="md-body-sm">Click empty map to place; click existing pin to remove.</span>
              </div>
            ` : (drawTool === "text" ? `
              <div class="md-card-inner p-2.5 flex flex-wrap items-center gap-2">
                <span class="md-overline">Text Label:</span>
                <input type="text" value="${esc(draftTextLabel)}" oninput="SR5GMMissionBriefing.setDraft('textLabel', this.value)" placeholder="Type room/zone label, then click map..." class="md-input flex-1 min-w-[180px] py-1 text-xs" />
              </div>
            ` : (drawTool === "pan" ? `
              <div class="md-card-inner p-2.5 flex flex-wrap items-center gap-2">
                <span class="md-overline">Pan &amp; Zoom:</span>
                <span class="md-body-sm">Drag to pan the blueprint, scroll mouse wheel to zoom toward cursor (50%&ndash;400%), or hold <b>Alt + Drag</b> / <b>Middle-Click</b> from any tool.</span>
              </div>
            ` : (drawTool === "move" ? (() => {
              const selItem = getSelectedItem(m);
              if (!selItem) {
                return `
                  <div class="md-card-inner p-2.5 flex flex-wrap items-center gap-2">
                    <span class="md-overline">Select / Move:</span>
                    <span class="md-body-sm">Click any wall, room, zone, circle, door, text or pin to edit details, link objectives/clues/hosts, resize handles, or drag to move.</span>
                  </div>
                `;
              }
              const isPin = selectedObj.kind === "pin";
              const typeLbl = isPin ? `PIN (${selItem.type})` : String(selItem.t || "shape").toUpperCase();
              const curName = isPin ? (selItem.label || "") : (selItem.t === "text" || selItem.t === "circle" ? (selItem.txt || "") : (selItem.name || ""));
              const curLink = selItem.linkRef || "";
              const resolvedLink = resolveLinkMeta(m, curLink, false);
              return `
                <div class="md-card-high p-3 rounded-lg space-y-2.5 text-xs" style="outline: 1px solid ${selItem.gmOnly ? 'var(--md-error)' : 'var(--md-primary)'};">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="md-badge-primary px-2 py-0.5 mono font-bold">${esc(typeLbl)}</span>
                      <input type="text" value="${esc(curName)}" onchange="SR5GMMissionBriefing.setSelectedField('name', this.value)" placeholder="${isPin ? 'Pin label...' : 'Object title (for Map Key)...'}" class="md-input py-0.5 px-2 text-xs w-44" />
                      ${!isPin ? DRAW_COLORS.map(c => `
                        <button type="button" onclick="SR5GMMissionBriefing.recolorSelected('${c.id}')" title="Recolor: ${esc(c.label)}"
                          class="swn-color-dot ${selItem.c === c.id ? 'is-active' : ''}" style="background-color:${c.id};"></button>
                      `).join("") : ""}
                      ${!isPin && selItem.t === "door" ? `<button type="button" onclick="SR5GMMissionBriefing.rotateSelectedDoor()" class="md-btn-tonal py-0.5 px-2 text-xs">Rotate (${selItem.v ? 'V' : 'H'})</button>` : ""}
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5">
                      <button type="button" onclick="SR5GMMissionBriefing.toggleSelectedGmOnly()" class="${selItem.gmOnly ? 'md-badge-error' : 'md-badge-secondary'} px-2 py-1 mono text-[10px] font-bold border-0 cursor-pointer" title="GM Only items are hidden in Player-Safe View &amp; Handout Export">
                        ${selItem.gmOnly ? '&#128274; GM ONLY' : 'Player Visible'}
                      </button>
                      <button type="button" onclick="SR5GMMissionBriefing.duplicateSelected()" class="md-btn-tonal py-0.5 px-2 text-xs">Duplicate</button>
                      <button type="button" onclick="SR5GMMissionBriefing.deleteSelected()" class="md-btn-error py-0.5 px-2 text-xs">Delete</button>
                      <button type="button" onclick="SR5GMMissionBriefing.clearSelection()" class="md-icon-btn w-6 h-6 text-xs">X</button>
                    </div>
                  </div>
                  <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
                    <input type="text" value="${esc(selItem.details || '')}" onchange="SR5GMMissionBriefing.setSelectedField('details', this.value)" placeholder="Details / rules / rating (e.g. Maglock R5, Ward F5, Patrol timing)..." class="md-input w-full py-1 px-2 text-xs" />
                    <div class="flex items-center gap-1.5">
                      <select onchange="SR5GMMissionBriefing.setSelectedField('linkRef', this.value)" class="md-select flex-1 min-w-0 py-1 text-xs">
                        ${buildLinkOptionsHtml(m, curLink)}
                      </select>
                      ${resolvedLink?.hostId ? `<button type="button" onclick="SR5GMMissionBriefing.openLinkedHost('${esc(resolvedLink.hostId)}')" class="md-btn-tonal py-1 px-2 text-xs shrink-0">Open Host</button>` : ''}
                    </div>
                  </div>
                </div>
              `;
            })() : '')))}

            ${renderMapSvg(m, true, false, playerSafeMode)}

            ${renderMapKeyPanel(m)}
          </section>

          ${!playerSafeMode ? `
            <section class="md-card p-5 space-y-2 text-xs" style="border-left: 3px solid var(--md-error);">
              <span class="md-overline block" style="color: var(--md-error);">GM Eyes Only // Twist, Double-Cross &amp; Hidden Agenda (Excluded from Handout)</span>
              <textarea rows="3" onchange="SR5GMMissionBriefing.setField('gmSecrets', this.value)" placeholder="Secret employer, double-cross trigger, rival team..." class="md-input w-full text-xs">${esc(m.gmSecrets || "")}</textarea>
            </section>
          ` : ''}
        </div>

        <!-- RIGHT: SAVED MISSION FILES, MAP LIBRARY & STORAGE GUARD -->
        <aside class="min-w-0 space-y-4">
          <!-- MAP LIBRARY & 5 MB STORAGE STRATEGY -->
          <section class="md-card p-5 space-y-3 text-xs">
            <div class="flex items-center justify-between gap-2">
              <div>
                <span class="md-overline">Reusable Blueprints</span>
                <h3 class="md-title">Map Library (${mapLibrary.length})</h3>
              </div>
              <button type="button" onclick="SR5GMMissionBriefing.exportMapLibraryArchive()" class="md-btn-outlined py-1 px-2 text-xs">Archive .JSON</button>
            </div>

            <div class="flex gap-1.5">
              <input type="text" value="${esc(draftMapName)}" oninput="SR5GMMissionBriefing.setDraft('mapName', this.value)" placeholder="Save current map as..." class="md-input flex-1 min-w-0 py-1 text-xs" />
              <button type="button" onclick="SR5GMMissionBriefing.saveCurrentMapToLibrary()" class="md-btn-filled py-1 px-2.5 shrink-0">Save</button>
            </div>

            <div class="space-y-1.5 max-h-44 overflow-y-auto pr-1">
              ${mapLibrary.map((ml, idx) => `
                <div class="md-card-inner p-2.5 flex items-center justify-between gap-2">
                  <div class="min-w-0 flex-1">
                    <div class="font-bold truncate">${esc(ml.name)}</div>
                    <div class="md-body-sm mono">${(ml.drawShapes || []).length} shapes | ${(ml.mapPins || []).length} pins</div>
                  </div>
                  <div class="flex items-center gap-1 shrink-0">
                    <button type="button" onclick="SR5GMMissionBriefing.loadMapFromLibrary(${idx})" class="md-btn-tonal py-0.5 px-2 text-[11px]">Load</button>
                    <button type="button" onclick="SR5GMMissionBriefing.deleteMapFromLibrary(${idx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
                  </div>
                </div>
              `).join("") || '<div class="md-body-sm">No saved maps yet. Sketch a site and click Save.</div>'}
            </div>

            <!-- STORAGE QUOTA METER (5 MB PROTECTION) -->
            <div class="md-card-high p-2.5 rounded-lg mono text-[11px] space-y-1">
              <div class="flex items-center justify-between">
                <span class="md-overline text-[10px]">Vector Storage Used</span>
                <span style="color: ${Number(storage.pct) > 65 ? 'var(--md-error)' : 'var(--md-primary)'};"><b>${storage.totalKB} KB</b> (${storage.pct}% of 5 MB)</span>
              </div>
              <div class="md-body-sm">Missions: ${storage.misKB} KB | Maps: ${storage.libKB} KB (auto-compressed)</div>
            </div>
          </section>

          <!-- SAVED MISSION FILES -->
          <section class="md-card p-5 space-y-3 text-xs">
            <div class="flex items-center justify-between gap-2">
              <div>
                <span class="md-overline">Campaign Contracts</span>
                <h3 class="md-title">Mission Files (${missions.length})</h3>
              </div>
              <div class="flex gap-1"><button type="button" onclick="if(window.SR5SyncBackup?.exportGmPrepPack) SR5SyncBackup.exportGmPrepPack()" title="Export full GM Prep Pack (.json)" class="md-btn-tonal py-1 px-2 text-xs">Prep Pack</button><button type="button" onclick="SR5GMMissionBriefing.exportJson()" class="md-btn-outlined py-1 px-2 text-xs">Export</button></div>
            </div>
            <label class="md-btn-tonal w-full py-1.5 cursor-pointer">
              <span>Import Missions (.json)</span>
              <input type="file" accept=".json" onchange="SR5GMMissionBriefing.importJson(this)" class="hidden" />
            </label>

            <div class="space-y-2">
              ${missions.map((item, idx) => {
                const sel = item.id === m.id;
                const p = calcPayout(item);
                return `
                  <div class="${sel ? 'md-card-high' : 'md-card-inner'} p-3 flex items-center justify-between gap-2" style="${sel ? 'outline: 1px solid var(--md-primary);' : ''}">
                    <button type="button" onclick="SR5GMMissionBriefing.selectMission(${idx})" class="flex-1 min-w-0 text-left bg-transparent border-0 cursor-pointer p-0 text-inherit">
                      <div class="font-bold text-sm truncate">${esc(item.title)}</div>
                      <div class="md-body-sm mono">${esc(item.status)} | ${p.total.toLocaleString()}&yen; | ${item.karmaReward}K</div>
                    </button>
                    <div class="flex items-center gap-1 shrink-0">
                      <button type="button" onclick="SR5GMMissionBriefing.cloneMission(${idx})" title="Clone Mission" class="md-btn-outlined py-0.5 px-2 text-[10px]">Clone</button>
                      ${missions.length > 1 ? `<button type="button" onclick="SR5GMMissionBriefing.deleteMission(${idx})" class="md-icon-btn w-7 h-7 text-xs">X</button>` : ''}
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          </section>
        </aside>
      </div>
    `;
  }

  return {
    selectMission,
    createMission,
    deleteMission,
    cloneMission,
    launchRun,
    setField,
    modNegHits,
    togglePlayerSafe,
    togglePlacePinMode,
    setDrawTool,
    setDrawColor,
    toggleSnapGrid,
    toggleDoorOrient,
    undoDraw,
    redoDraw,
    setDraft,
    addObjective,
    cycleObjective,
    removeObjective,
    addClue,
    toggleClueReveal,
    removeClue,
    addCustomEntry,
    toggleCustomEntryScope,
    removeCustomEntry,
    onMapWheel,
    zoomMap,
    resetMapZoom,
    fitMapToContent,
    onMapPointerDown,
    onMapPointerMove,
    onMapPointerUp,
    removeShape,
    removeMapPin,
    clearMapPins,
    clearDrawings,
    recolorSelected,
    rotateSelectedDoor,
    renameSelected,
    duplicateSelected,
    deleteSelected,
    clearSelection,
    setSelectedField,
    toggleSelectedGmOnly,
    selectMapItem,
    openLinkedHost,
    saveCurrentMapToLibrary,
    loadMapFromLibrary,
    deleteMapFromLibrary,
    exportMapSvg,
    exportMapJson,
    importMapJson,
    exportMapLibraryArchive,
    payActiveRunner,
    exportPlayerHandoutHtml,
    exportJson,
    importJson,
    renderPanel
  };
})();
