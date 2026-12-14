/**
 * SIXTH WORLD NEXUS UI - PHASE 3: CHASE & VEHICLE COMBAT TRACKER (window.SR5GMChaseTracker)
 * Tracks SR5 Range Categories (Close -> Extreme), Speed, Handling, Body/Armor,
 * Sensor Locks, Ramming DV reference, and Passenger Cover/Positions (no dice rollers).
 */
window.SR5GMChaseTracker = (function() {
  const STORAGE_KEY = "chummernext_gm_chase_v1";

  function escJs(s) {
    return window.escJs ? window.escJs(s) : String(s ?? "").replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/"/g, "&quot;");
  }

  const RANGE_BANDS = [
    { id: 0, label: "Close / Boarding", dist: "0–5m",     rangedNote: "Melee / Ram / Boarding" },
    { id: 1, label: "Short",            dist: "6–50m",    rangedNote: "Close Pursuit (Short)" },
    { id: 2, label: "Medium",           dist: "51–250m",  rangedNote: "Highway Range (Med -1)" },
    { id: 3, label: "Long",             dist: "251–500m", rangedNote: "Rifle / Sniper (Long -3)" },
    { id: 4, label: "Extreme / Escape", dist: "500m+",    rangedNote: "Edge of Sight (Ext -6 / Escaping)" }
  ];

  const TERRAINS = [
    { id: "highway", label: "Open Highway / Clear",        threshold: 1, hndMod: 0,  note: "High speed allowed; minimal obstacles." },
    { id: "urban",   label: "Urban Traffic / City Streets",threshold: 2, hndMod: -1, note: "Crosswalks, traffic lights & civilian cars." },
    { id: "barrens", label: "Rain-Slick / Barrens Off-Road",threshold: 3, hndMod: -2, note: "Potholes, debris, poor traction & dim light." },
    { id: "alleys",  label: "Tight Alleys / High-Speed",   threshold: 4, hndMod: -3, note: "Hairpin turns, narrow clearance, high crash risk." }
  ];

  const COVER_OPTS = [
    { id: "inside",  label: "Inside (+4 Good Cover)" },
    { id: "leaning", label: "Leaning Out (+2 Partial)" },
    { id: "exposed", label: "Exposed / Bike (0 Cover)" }
  ];

  const QUICK_PURSUERS = [
    { name: "KE Patrol Cruiser (Ares Roadmaster)", side: "NPC", rangeBand: 2, handling: "3/3", speed: 3, accel: 1, body: 18, armor: 18, pilot: 3, sensor: 3, pilotPool: 11, isDrone: false, passengers: [{ name: "KE Driver", role: "Driver", cover: "inside" }, { name: "KE Officer", role: "Gunner", cover: "leaning" }] },
    { name: "KE Interceptor Bike (Dodge Scoot/Mirage)", side: "NPC", rangeBand: 1, handling: "5/3", speed: 6, accel: 3, body: 5, armor: 6, pilot: 2, sensor: 2, pilotPool: 13, isDrone: false, passengers: [{ name: "KE Outrider", role: "Driver", cover: "exposed" }] },
    { name: "HTR Armored Van (GMC Bulldog)", side: "NPC", rangeBand: 2, handling: "3/3", speed: 3, accel: 1, body: 16, armor: 12, pilot: 2, sensor: 3, pilotPool: 12, isDrone: false, passengers: [{ name: "HTR Driver", role: "Driver", cover: "inside" }, { name: "HTR Squad (4x)", role: "Passenger", cover: "inside" }] },
    { name: "Go-Gang Combat Biker", side: "NPC", rangeBand: 1, handling: "4/3", speed: 5, accel: 2, body: 8, armor: 6, pilot: 1, sensor: 1, pilotPool: 10, isDrone: false, passengers: [{ name: "Ganger Rider", role: "Driver", cover: "exposed" }] },
    { name: "Pursuit Roto-Drone (Aerial)", side: "NPC", rangeBand: 1, handling: "4", speed: 4, accel: 2, body: 4, armor: 4, pilot: 3, sensor: 3, pilotPool: 9, isDrone: true, passengers: [] }
  ];

  let chaseState = {
    sceneName: "I-5 Downtown Pursuit",
    terrain: "urban",
    chaseTurn: 1,
    dbFilter: "",
    vehicles: [
      {
        id: 201, name: "Runner Getaway Van (GMC Bulldog)", side: "PC", rangeBand: 1,
        handling: "3/3", speed: 3, accel: 1, body: 16, armor: 12, pilot: 1, sensor: 2,
        damage: 0, maxCM: 16, pilotPool: 12, sensorLocked: false, isDrone: false,
        passengers: [
          { name: "Driver / Rigger", role: "Driver", cover: "inside" },
          { name: "Rear Gunner", role: "Gunner", cover: "leaning" }
        ]
      }
    ]
  };

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && Array.isArray(p.vehicles)) chaseState = { ...chaseState, ...p };
      }
    } catch (_) {}
  }

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(chaseState)); } catch (_) {}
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

  function calcMaxCM(body, isDrone) {
    return (isDrone ? 6 : 8) + Math.ceil(Math.max(1, Number(body || 4)) / 2);
  }

  function setSceneField(k, v) {
    chaseState[k] = v;
    if (k === "dbFilter") rerender();
    else save();
  }

  function setTerrain(t) {
    chaseState.terrain = TERRAINS.some(x => x.id === t) ? t : "urban";
    rerender();
  }

  function modTurn(d) {
    chaseState.chaseTurn = Math.max(1, Number(chaseState.chaseTurn || 1) + Number(d || 0));
    rerender();
  }

  function moveRange(vId, delta) {
    const v = chaseState.vehicles.find(x => x.id === vId);
    if (!v) return;
    v.rangeBand = Math.max(0, Math.min(4, Number(v.rangeBand || 0) + Number(delta || 0)));
    rerender();
  }

  function modDamage(vId, delta) {
    const v = chaseState.vehicles.find(x => x.id === vId);
    if (!v) return;
    v.damage = Math.max(0, Number(v.damage || 0) + Number(delta || 0));
    rerender();
  }

  function toggleSensorLock(vId) {
    const v = chaseState.vehicles.find(x => x.id === vId);
    if (!v) return;
    v.sensorLocked = !v.sensorLocked;
    rerender();
  }

  function setVehicleField(vId, field, val) {
    const v = chaseState.vehicles.find(x => x.id === vId);
    if (!v) return;
    if (["speed", "pilotPool", "body", "armor", "sensor"].includes(field)) {
      v[field] = Math.max(0, parseInt(val, 10) || 0);
      if (field === "body") v.maxCM = calcMaxCM(v.body, v.isDrone);
    } else {
      v[field] = String(val ?? "");
    }
    rerender();
  }

  function removeVehicle(vId) {
    chaseState.vehicles = chaseState.vehicles.filter(x => x.id !== vId);
    rerender();
  }

  function addPassenger(vId) {
    const v = chaseState.vehicles.find(x => x.id === vId);
    if (!v) return;
    v.passengers = v.passengers || [];
    v.passengers.push({ name: `Passenger #${v.passengers.length + 1}`, role: "Passenger", cover: "inside" });
    rerender();
  }

  function setPassengerField(vId, pIdx, field, val) {
    const v = chaseState.vehicles.find(x => x.id === vId);
    if (!v || !v.passengers?.[pIdx]) return;
    v.passengers[pIdx][field] = String(val ?? "");
    rerender();
  }

  function removePassenger(vId, pIdx) {
    const v = chaseState.vehicles.find(x => x.id === vId);
    if (!v || !v.passengers) return;
    v.passengers.splice(pIdx, 1);
    rerender();
  }

  function spawnQuickPursuer(idx) {
    const tpl = QUICK_PURSUERS[idx];
    if (!tpl) return;
    chaseState.vehicles.push({
      id: Date.now() + Math.random(),
      ...JSON.parse(JSON.stringify(tpl)),
      damage: 0,
      maxCM: calcMaxCM(tpl.body, tpl.isDrone),
      sensorLocked: false
    });
    rerender();
  }

  function syncPcVehicles() {
    const st = window.AppStore?.state;
    if (!st) return;
    const sh = window.SR5Calculator.compute(st);
    const list = sh.computedVehicles || [];
    let added = 0;
    for (const cv of list) {
      if (chaseState.vehicles.some(x => x.name === cv.name && x.side === "PC")) continue;
      chaseState.vehicles.push({
        id: Date.now() + Math.random(),
        name: `${cv.name} (${st.name || 'PC'})`,
        side: "PC",
        rangeBand: 1,
        handling: String(cv.stats.handling || "3"),
        speed: Number(cv.stats.speed || 3),
        accel: Number(cv.stats.accel || 1),
        body: Number(cv.stats.body || 6),
        armor: Number(cv.stats.armor || 6),
        pilot: Number(cv.stats.pilot || 1),
        sensor: Number(cv.stats.sensor || 2),
        damage: Number(cv.monitors?.physicalCurrent || 0),
        maxCM: Number(cv.monitors?.physicalMax || calcMaxCM(cv.stats.body, cv.isDrone)),
        pilotPool: Number(cv.activePools?.pilotPool || 10),
        sensorLocked: false,
        isDrone: Boolean(cv.isDrone),
        passengers: cv.isDrone ? [] : [{ name: st.name || "PC Driver", role: "Driver", cover: "inside" }]
      });
      added++;
    }
    if (added === 0 && list.length === 0) {
      chaseState.vehicles.push({
        id: Date.now() + Math.random(),
        name: `${st.name || 'Runner'}'s Ride`,
        side: "PC", rangeBand: 1, handling: "4/3", speed: 4, accel: 2, body: 10, armor: 8,
        pilot: 1, sensor: 2, damage: 0, maxCM: 13, pilotPool: 10, sensorLocked: false, isDrone: false,
        passengers: [{ name: st.name || "Driver", role: "Driver", cover: "inside" }]
      });
    }
    rerender();
  }

  function spawnFromDb(vName, side) {
    if (!vName) return;
    const vDef = window.SR5Registry.getByName("vehicles", "vehicles", vName);
    if (!vDef) return;
    const body = Number(vDef.body || 8);
    const isDrone = /drone/i.test(vDef.category || "");
    chaseState.vehicles.push({
      id: Date.now() + Math.random(),
      name: vDef.name,
      side: side === "PC" ? "PC" : "NPC",
      rangeBand: side === "PC" ? 1 : 2,
      handling: String(vDef.handling || "3"),
      speed: Number(vDef.speed || 3),
      accel: Number(vDef.accel || 1),
      body,
      armor: Number(Array.isArray(vDef.armor) ? vDef.armor[0] : (vDef.armor || 6)),
      pilot: Number(vDef.pilot || 2),
      sensor: Number(vDef.sensor || 2),
      damage: 0,
      maxCM: calcMaxCM(body, isDrone),
      pilotPool: isDrone ? (Number(vDef.pilot || 2) * 2) : 11,
      sensorLocked: false,
      isDrone,
      passengers: isDrone ? [] : [{ name: side === "PC" ? "PC Driver" : "NPC Driver", role: "Driver", cover: "inside" }]
    });
    rerender();
  }

  function clearNpcs() {
    chaseState.vehicles = chaseState.vehicles.filter(v => v.side === "PC");
    rerender();
  }

  function renderPanel(gmState) {
    const ter = TERRAINS.find(t => t.id === chaseState.terrain) || TERRAINS[1];
    const allDbVeh = window.SR5Registry ? window.SR5Registry.getCollection("vehicles", "vehicles") : [];
    const q = String(chaseState.dbFilter || "").toLowerCase();
    const filteredDb = allDbVeh.filter(v => !q || `${v.name} ${v.category || ""}`.toLowerCase().includes(q)).slice(0, 60);

    return `
      <div class="space-y-5">
        <!-- HEADER, TERRAIN & VISUAL 5-BAND RANGE TRACK -->
        <section class="md-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b md-divider">
            <div class="flex flex-wrap items-center gap-3">
              <div>
                <span class="md-overline">Vehicle Chase</span>
                <h2 class="md-headline">Turn ${chaseState.chaseTurn} // ${esc(chaseState.sceneName)}</h2>
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" onclick="SR5GMChaseTracker.syncPcVehicles()" class="md-btn-filled py-1.5 px-3">+ Sync PC Vehicles</button>
              <button type="button" onclick="SR5GMChaseTracker.modTurn(1)" class="md-btn-tonal py-1.5 px-3">Next Chase Turn &rarr;</button>
              <button type="button" onclick="SR5GMChaseTracker.clearNpcs()" class="md-btn-error py-1.5 px-3">Clear NPCs</button>
            </div>
          </div>

          <div class="gm-config-3 text-xs">
            <div class="min-w-0">
              <label class="md-overline block mb-1">Pursuit Scene Name</label>
              <input type="text" value="${esc(chaseState.sceneName)}" onchange="SR5GMChaseTracker.setSceneField('sceneName', this.value)" class="md-input w-full py-1.5" />
            </div>
            <div class="min-w-0">
              <label class="md-overline block mb-1">Terrain &amp; Traffic</label>
              <select onchange="SR5GMChaseTracker.setTerrain(this.value)" class="md-select w-full py-1.5 text-xs">
                ${TERRAINS.map(t => `<option value="${t.id}" ${chaseState.terrain === t.id ? 'selected' : ''}>${esc(t.label)} (Thresh ${t.threshold} | Hnd ${t.hndMod})</option>`).join("")}
              </select>
            </div>
            <div class="md-card-inner p-2.5 flex items-center justify-around text-center mono">
              <div><div class="md-overline text-[10px]">Base Thresh</div><b class="text-sm" style="color: var(--md-primary);">${ter.threshold}</b></div>
              <div><div class="md-overline text-[10px]">Hnd Mod</div><b class="text-sm" style="color: var(--md-tertiary);">${ter.hndMod}</b></div>
            </div>
          </div>

          <!-- 5-BAND RANGE CATEGORY BOARD -->
          <div class="gm-range-5">
            ${RANGE_BANDS.map(rb => {
              const inBand = chaseState.vehicles.filter(v => Number(v.rangeBand || 0) === rb.id);
              return `
                <div class="md-card-inner p-3 space-y-2">
                  <div class="pb-1.5 border-b md-divider">
                    <div class="text-xs font-bold" style="color: var(--md-primary);">${esc(rb.label)}</div>
                    <div class="md-body-sm mono text-[11px]">${esc(rb.dist)} | ${esc(rb.rangedNote)}</div>
                  </div>
                  <div class="space-y-1.5">
                    ${inBand.map(v => `
                      <div class="${v.side === 'PC' ? 'md-badge-primary' : 'md-badge-error'} px-2.5 py-1.5 text-xs mono flex items-center justify-between gap-1">
                        <span class="font-bold truncate">${esc(v.name)}</span>
                        <span class="shrink-0 opacity-90">Spd ${v.speed}</span>
                      </div>
                    `).join("") || '<div class="md-body-sm text-[11px] opacity-60">Empty</div>'}
                  </div>
                </div>
              `;
            }).join("")}
          </div>

          <!-- SR5 CHASE ACTIONS CHEAT BAR -->
          <div class="md-card-inner p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
            <div><b style="color: var(--md-primary);">Catch Up / Break Away:</b> Opposed Pilot + REA [Handling] (or +Speed diff); net hits shift 1 Range Band.</div>
            <div><b style="color: var(--md-primary);">Cut Off / Stunt:</b> Complex Action vs Terrain Threshold (${ter.threshold}); target loses control or -2 next test.</div>
            <div><b style="color: var(--md-tertiary);">Sensor Lock:</b> Electronic Warfare + INT [Sensor] vs Pilot + Sleaze; adds +Sensor to Gunnery &amp; ignores signature.</div>
            <div><b style="color: var(--md-error);">Ramming (Close Band):</b> DV = Body (Med), Body&times;2 (High), Body&times;3 (Very High), AP -6; rammer takes half DV.</div>
          </div>
        </section>

        <!-- ACTIVE VEHICLES & PURSUERS -->
        <div class="gm-split-main">
          <div class="min-w-0 space-y-3">
            ${chaseState.vehicles.map(v => {
              const rb = RANGE_BANDS[v.rangeBand] || RANGE_BANDS[0];
              const woundPen = -Math.floor(Number(v.damage || 0) / 3);
              const effPilot = Math.max(0, Number(v.pilotPool || 0) + woundPen);
              const ramMed = Number(v.body || 4);
              const ramHigh = ramMed * 2;
              return `
                <div class="md-card p-4 space-y-3 text-xs">
                  <div class="flex flex-wrap items-start justify-between gap-2 pb-2.5 border-b md-divider">
                    <div class="flex flex-wrap items-center gap-2 min-w-0">
                      <span class="${v.side === 'PC' ? 'md-badge-primary' : 'md-badge-error'} px-2.5 py-0.5 mono font-bold">${esc(v.side)}</span>
                      <span class="text-sm font-bold">${esc(v.name)}</span>
                      <span class="md-badge-secondary px-2 py-0.5 mono">${esc(rb.label)} (${esc(rb.dist)})</span>
                      ${v.sensorLocked ? '<span class="md-badge-tertiary px-2 py-0.5 mono font-bold">SENSOR LOCKED</span>' : ''}
                    </div>
                    <div class="flex items-center gap-1.5 mono shrink-0">
                      <button type="button" onclick="SR5GMChaseTracker.moveRange(${v.id}, -1)" ${v.rangeBand <= 0 ? 'disabled' : ''} class="md-btn-tonal py-1 px-2.5 disabled:opacity-30">&lt;&lt; Closer</button>
                      <button type="button" onclick="SR5GMChaseTracker.moveRange(${v.id}, 1)" ${v.rangeBand >= 4 ? 'disabled' : ''} class="md-btn-outlined py-1 px-2.5 disabled:opacity-30">Farther &gt;&gt;</button>
                      <button type="button" onclick="SR5GMChaseTracker.removeVehicle(${v.id})" class="md-icon-btn w-7 h-7 text-xs">X</button>
                    </div>
                  </div>

                  <div class="gm-stat-6 text-center mono">
                    <div class="md-card-inner p-2"><div class="md-overline text-[10px]">Handling</div><b>${esc(v.handling)}</b></div>
                    <div class="md-card-inner p-2"><div class="md-overline text-[10px]">Speed / Acc</div><b>${v.speed} / ${v.accel}</b></div>
                    <div class="md-card-inner p-2"><div class="md-overline text-[10px]">Body / Armor</div><b style="color: var(--md-tertiary);">${v.body} / ${v.armor}</b></div>
                    <div class="md-card-inner p-2"><div class="md-overline text-[10px]">Pilot / Sens</div><b>${v.pilot} / ${v.sensor}</b></div>
                    <div class="md-card-inner p-2"><div class="md-overline text-[10px]">Drive Pool</div><b style="color: var(--md-primary);">${effPilot}d6</b></div>
                    <div class="md-card-inner p-2"><div class="md-overline text-[10px]">Ram DV</div><b style="color: var(--md-error);">${ramMed}P / ${ramHigh}P</b></div>
                  </div>

                  <div class="flex flex-wrap items-center justify-between gap-2 mono">
                    <div class="flex flex-wrap items-center gap-2">
                      <span style="color: var(--md-error); font-weight: 700;">Hull Dmg ${v.damage}/${v.maxCM} ${woundPen < 0 ? `(${woundPen}d6)` : ''}</span>
                      <button type="button" onclick="SR5GMChaseTracker.modDamage(${v.id}, 1)" class="md-btn-error py-0.5 px-2">+1</button>
                      <button type="button" onclick="SR5GMChaseTracker.modDamage(${v.id}, 3)" class="md-btn-error py-0.5 px-2">+3</button>
                      <button type="button" onclick="SR5GMChaseTracker.modDamage(${v.id}, -1)" class="md-btn-outlined py-0.5 px-2">-1</button>
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                      <label class="flex items-center gap-1"><span>Drive Pool:</span><input type="number" value="${v.pilotPool}" onchange="SR5GMChaseTracker.setVehicleField(${v.id}, 'pilotPool', this.value)" class="md-input w-14 py-0.5 px-1 text-center font-bold text-xs" /></label>
                      <button type="button" onclick="SR5GMChaseTracker.toggleSensorLock(${v.id})" class="md-chip ${v.sensorLocked ? 'selected' : ''}" style="height:28px; padding:0 10px;">
                        ${v.sensorLocked ? '&#10003; Sensor Lock' : 'Sensor Lock'}
                      </button>
                    </div>
                  </div>

                  <!-- PASSENGERS & COVER POSITIONS -->
                  <div class="pt-2 border-t md-divider space-y-2">
                    <div class="flex items-center justify-between">
                      <span class="md-overline">Crew &amp; Passenger Cover (${(v.passengers || []).length})</span>
                      <button type="button" onclick="SR5GMChaseTracker.addPassenger(${v.id})" class="md-btn-outlined py-0.5 px-2.5 text-[11px]">+ Passenger</button>
                    </div>
                    <div class="space-y-1.5">
                      ${(v.passengers || []).map((p, pIdx) => `
                        <div class="md-card-inner px-3 py-1.5 flex flex-wrap items-center justify-between gap-2">
                          <div class="flex flex-wrap items-center gap-1.5 flex-1 min-w-[160px]">
                            <input type="text" value="${esc(p.name)}" onchange="SR5GMChaseTracker.setPassengerField(${v.id}, ${pIdx}, 'name', this.value)" class="md-input py-0.5 px-2 text-xs flex-1 min-w-[100px]" />
                            <select onchange="SR5GMChaseTracker.setPassengerField(${v.id}, ${pIdx}, 'role', this.value)" class="md-select py-0.5 px-1.5 text-[11px]">
                              ${["Driver", "Gunner", "Passenger", "Rigger (VR)"].map(r => `<option value="${r}" ${p.role === r ? 'selected' : ''}>${r}</option>`).join("")}
                            </select>
                          </div>
                          <div class="flex items-center gap-1.5 shrink-0">
                            <select onchange="SR5GMChaseTracker.setPassengerField(${v.id}, ${pIdx}, 'cover', this.value)" class="md-select py-0.5 px-1.5 text-[11px] mono">
                              ${COVER_OPTS.map(co => `<option value="${co.id}" ${p.cover === co.id ? 'selected' : ''}>${esc(co.label)}</option>`).join("")}
                            </select>
                            <button type="button" onclick="SR5GMChaseTracker.removePassenger(${v.id}, ${pIdx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
                          </div>
                        </div>
                      `).join("") || '<div class="md-body-sm">Unmanned / Drone.</div>'}
                    </div>
                  </div>
                </div>
              `;
            }).join("") || '<div class="md-card p-5 md-body-sm">No vehicles in chase. Sync PC vehicles or add pursuers on the right!</div>'}
          </div>

          <!-- RIGHT (4 COLS): QUICK PURSUERS + 380 VEHICLE DATABASE SPAWNER (FOLDABLE) -->
          <aside class="min-w-0 space-y-3">
            <details class="swn-hud-fold" data-fold-id="chase-quick-spawner">
              <summary class="swn-hud-fold-sum">
                <span class="swn-fold-left"><span class="swn-fold-chevron">&gt;</span><span>Quick Spawner</span></span>
                <span class="swn-fold-meta">${QUICK_PURSUERS.length} presets</span>
              </summary>
              <div class="swn-hud-fold-body space-y-2">
                ${QUICK_PURSUERS.map((qp, idx) => `
                  <button type="button" onclick="SR5GMChaseTracker.spawnQuickPursuer(${idx})" class="md-card-inner p-3 w-full text-left border-0 cursor-pointer hover:brightness-110 flex items-center justify-between gap-2">
                    <div class="min-w-0">
                      <div class="text-xs font-semibold truncate">+ ${esc(qp.name)}</div>
                      <div class="md-body-sm mono text-[11px]">Hnd ${esc(qp.handling)} | Spd ${qp.speed} | Bod ${qp.body} | Arm ${qp.armor}</div>
                    </div>
                    <span class="md-badge-error px-2 py-0.5 mono text-[10px] font-bold shrink-0">ADD</span>
                  </button>
                `).join("")}
              </div>
            </details>

            <details class="swn-hud-fold" data-fold-id="chase-vehicle-db" ${chaseState.dbFilter ? 'open' : ''}>
              <summary class="swn-hud-fold-sum">
                <span class="swn-fold-left"><span class="swn-fold-chevron">&gt;</span><span>Vehicle &amp; Drone Spawner</span></span>
                <span class="swn-fold-meta">${allDbVeh.length} vehicles</span>
              </summary>
              <div class="swn-hud-fold-body space-y-3">
                <input type="text" value="${esc(chaseState.dbFilter || '')}" placeholder="Search ${allDbVeh.length} vehicles (Mirage, Roadmaster, Eurocar)..."
                  oninput="SR5GMChaseTracker.setSceneField('dbFilter', this.value)" class="md-search-bar w-full" style="height:38px;" />
                <div class="space-y-1.5 max-h-64 overflow-y-auto pr-1 text-xs">
                  ${filteredDb.map(v => {
                    const safeN = escJs(v.name || "");
                    return `
                      <div class="md-card-inner px-3 py-2 flex items-center justify-between gap-2">
                        <div class="min-w-0">
                          <div class="font-semibold truncate">${esc(v.name)}</div>
                          <div class="md-body-sm mono text-[11px]">Spd ${v.speed || 0} | Bod ${v.body || 0} | Arm ${Array.isArray(v.armor) ? v.armor[0] : (v.armor || 0)}</div>
                        </div>
                        <div class="flex gap-1 shrink-0">
                          <button type="button" onclick="SR5GMChaseTracker.spawnFromDb('${safeN}', 'PC')" class="md-btn-tonal py-0.5 px-2 text-[11px]">+PC</button>
                          <button type="button" onclick="SR5GMChaseTracker.spawnFromDb('${safeN}', 'NPC')" class="md-btn-error py-0.5 px-2 text-[11px]">+NPC</button>
                        </div>
                      </div>
                    `;
                  }).join("")}
                </div>
              </div>
            </details>
          </aside>
        </div>
      </div>
    `;
  }

  return {
    setSceneField,
    setTerrain,
    modTurn,
    moveRange,
    modDamage,
    toggleSensorLock,
    setVehicleField,
    removeVehicle,
    addPassenger,
    setPassengerField,
    removePassenger,
    spawnQuickPursuer,
    syncPcVehicles,
    spawnFromDb,
    clearNpcs,
    renderPanel
  };
})();
