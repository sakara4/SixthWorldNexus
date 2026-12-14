/**
 * SIXTH WORLD NEXUS UI - PHASE 4: RIGGER RCC, VEHICLE MODS, SENSOR ARRAY & DRONE CONSOLE
 * Exposed on window.SR5RiggerConsole. 100% offline, zero dice rollers.
 */
window.SR5RiggerConsole = (function() {
  let isExpanded = true;
  let activeTab = "rcc"; // rcc | sensors | mods | ramming
  let draftSoftName = "Targeting";
  let draftSoftRating = 6;
  let selectedVehIdx = 0;
  let ramSpeedBracket = 1; // 0: 1-10m, 1: 11-50m, 2: 51-200m, 3: 201+m
  let ramPlateOn = false;

  const AUTOSOFT_TYPES = [
    "Clearsight", "Electronic Warfare", "Evasion", "Maneuvering", "Stealth", "Targeting"
  ];

  const SENSOR_FUNCTIONS = [
    { id: "camera",      label: "Camera (Visual)",       note: "Optical feed; holds Vision Enhancements (Thermographic, Low-Light)." },
    { id: "laser_rf",    label: "Laser Range Finder",    note: "Exact distance measurement; -1 to environmental range modifiers when linked." },
    { id: "motion",      label: "Motion Sensor",         note: "Detects movement within 25m; auto-alerts Drone/Rigger." },
    { id: "olfactory",   label: "Olfactory Sensor",      note: "Detects chemical signatures, explosives, drugs & blood." },
    { id: "sig_scan",    label: "Radio Signal Scanner",  note: "Detects wireless broadcasts, bugs & hidden comms within 100m." },
    { id: "radar",       label: "Radar / Single-Sensor", note: "Sees through walls/smoke (rating-based penetration)." },
    { id: "ultrasound",  label: "Ultrasound",            note: "Active echolocation up to 50m; ignores darkness & invisibility." },
    { id: "mad",         label: "MAD Scanner",           note: "Magnetic Anomaly Detector: spots metallic weapons & heavy cyberware." },
    { id: "cyber_scan",  label: "Cyberware Scanner",     note: "Millimeter-wave scan identifying exact implants & grades." },
    { id: "atmos",       label: "Atmosphere Sensor",     note: "Detects toxins, gases, radiation & pressure changes." }
  ];

  const RAM_BRACKETS = [
    { id: 0, label: "1–10 m/turn (Slow)",       mult: 0.5, formula: "ceil(Body / 2) P" },
    { id: 1, label: "11–50 m/turn (City)",      mult: 1.0, formula: "Body P" },
    { id: 2, label: "51–200 m/turn (Highway)",  mult: 2.0, formula: "Body x 2 P" },
    { id: 3, label: "201+ m/turn (Supersonic)", mult: 3.0, formula: "Body x 3 P" }
  ];

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function ensureConsoleState(st) {
    if (!st.riggerConsole || typeof st.riggerConsole !== "object") {
      st.riggerConsole = {
        sharedAutosofts: [
          { name: "Targeting", rating: 6 },
          { name: "Clearsight", rating: 6 }
        ],
        sensors: ["camera", "laser_rf", "motion", "sig_scan"],
        jammerRating: 4
      };
    }
    if (!Array.isArray(st.riggerConsole.sharedAutosofts)) st.riggerConsole.sharedAutosofts = [];
    if (!Array.isArray(st.riggerConsole.sensors)) st.riggerConsole.sensors = [];
    return st.riggerConsole;
  }

  function togglePanel() { isExpanded = !isExpanded; AppStore.update(() => {}); }
  function setTab(t) { activeTab = ["rcc", "sensors", "mods", "ramming"].includes(t) ? t : "rcc"; AppStore.update(() => {}); }
  function setDraftSoft(field, val) {
    if (field === "name") draftSoftName = String(val || "Targeting");
    else draftSoftRating = Math.max(1, Math.min(6, parseInt(val, 10) || 6));
  }
  function setSelectedVeh(idx) { selectedVehIdx = Math.max(0, parseInt(idx, 10) || 0); AppStore.update(() => {}); }
  function setRamSpeed(id) { ramSpeedBracket = Math.max(0, Math.min(3, parseInt(id, 10) || 0)); AppStore.update(() => {}); }
  function toggleRamPlate() { ramPlateOn = !ramPlateOn; AppStore.update(() => {}); }

  function addSharedAutosoft() {
    AppStore.update(st => {
      const rc = ensureConsoleState(st);
      rc.sharedAutosofts.push({ name: draftSoftName || "Targeting", rating: draftSoftRating || 6 });
    });
  }

  function modSoftRating(idx, delta) {
    AppStore.update(st => {
      const rc = ensureConsoleState(st);
      const s = rc.sharedAutosofts[idx];
      if (s) s.rating = Math.max(1, Math.min(6, Number(s.rating || 1) + Number(delta || 0)));
    });
  }

  function removeSoft(idx) {
    AppStore.update(st => {
      const rc = ensureConsoleState(st);
      rc.sharedAutosofts.splice(idx, 1);
    });
  }

  function toggleSensor(sId) {
    AppStore.update(st => {
      const rc = ensureConsoleState(st);
      const pos = rc.sensors.indexOf(sId);
      if (pos >= 0) rc.sensors.splice(pos, 1);
      else if (rc.sensors.length < 8) rc.sensors.push(sId);
    });
  }

  function modJammerRating(delta) {
    AppStore.update(st => {
      const rc = ensureConsoleState(st);
      rc.jammerRating = Math.max(1, Math.min(12, Number(rc.jammerRating || 4) + Number(delta || 0)));
    });
  }

  function renderPanel(state, sheet) {
    const st = state || {};
    const sh = sheet || {};
    const rc = ensureConsoleState(st);
    const attrs = sh.attrs || {};
    const sk = sh.skillRatings || {};
    const wound = Number(sh.derived?.woundPenalty || 0);
    const rigRating = Number(sh.controlRigRating || 0);
    let detectedRcc = null;
    if (window.SR5Registry?.getByName) {
      if (st.cyberdeck?.name) {
        const dk = window.SR5Registry.getByName("gear", "gears", st.cyberdeck.name);
        if (dk && /rigger command console/i.test(String(dk.category || ""))) {
          detectedRcc = { name: dk.name, dr: parseInt(String(dk.devicerating || dk.rating || 3), 10) || 3 };
        }
      }
      if (!detectedRcc) {
        for (const g of (st.gear || [])) {
          const gd = window.SR5Registry.getByName("gear", "gears", g.name || g.id);
          if (gd && /rigger command console/i.test(String(gd.category || ""))) {
            detectedRcc = { name: gd.name, dr: parseInt(String(gd.devicerating || gd.rating || g.rating || 3), 10) || 3 };
            break;
          }
        }
      }
    }
    const rccDR = detectedRcc ? detectedRcc.dr : 0;
    const rccNR = detectedRcc ? Math.min(rccDR, Math.max(0, Number(st.rccConfig?.noiseReduction ?? Math.ceil(rccDR / 2)))) : 0;
    const maxSharedSlots = Math.max(0, rccDR - rccNR);
    const usedSharedSlots = rc.sharedAutosofts.length;
    const overSlots = usedSharedSlots > maxSharedSlots;
    const maxSwarm = rccDR * 3;
    const vehicles = Array.isArray(sh.computedVehicles) ? sh.computedVehicles : [];
    const safeVIdx = vehicles.length > 0 ? Math.min(selectedVehIdx, vehicles.length - 1) : 0;
    const activeV = vehicles[safeVIdx] || null;

    // Pre-calculated pools across AR, Cold VR, Hot VR & Jumped-In
    const rea = Number(attrs.REA?.total || 1);
    const log = Number(attrs.LOG?.total || 1);
    const intVal = Number(attrs.INT?.total || 1);
    const pilotSk = Math.max(Number(sk["pilot ground craft"] || 0), Number(sk["pilot aircraft"] || 0));
    const gunnerySk = Number(sk["gunnery"] || 0);
    const ewSk = Number(sk["electronic warfare"] || 0);
    const percSk = Number(sk["perception"] || 0);
    const netNoisePen = -Math.max(0, Number(st.matrixNoise || 0) - rccNR);

    const arPilot = Math.max(0, rea + pilotSk + wound + netNoisePen);
    const arGun = Math.max(0, log + gunnerySk + wound + netNoisePen);
    const coldJumpedPilot = Math.max(0, rea + pilotSk + rigRating + wound + netNoisePen);
    const coldJumpedGun = Math.max(0, log + gunnerySk + rigRating + wound + netNoisePen);
    const hotJumpedPilot = Math.max(0, coldJumpedPilot + 2);
    const hotJumpedGun = Math.max(0, coldJumpedGun + 2);

    const activeSensorRating = Number(activeV?.stats?.sensor || 3);
    const sensorTargetPool = Math.max(0, log + ewSk + rigRating + wound + netNoisePen);
    const sensorPercPool = Math.max(0, intVal + percSk + wound + netNoisePen);
    const ewJamPool = Math.max(0, log + ewSk + wound);
    const clearsightR = rc.sharedAutosofts.find(a => a.name === "Clearsight")?.rating || 0;
    const droneSensorPool = Number(activeV?.stats?.pilot || 3) + clearsightR;

    // Ramming calculations
    const ramBody = Number(activeV?.stats?.body || 10);
    const ramArmor = Number(activeV?.stats?.armor || 8);
    const rb = RAM_BRACKETS[ramSpeedBracket] || RAM_BRACKETS[1];
    const baseRamDv = Math.max(1, Math.ceil(ramBody * rb.mult)) + (ramPlateOn ? 2 : 0);
    const selfRamDv = Math.max(1, Math.floor((ramPlateOn ? (baseRamDv - 2) / 4 : baseRamDv / 2)));
    const vehSoak = ramBody + ramArmor;

    return `
      <section class="md-card p-5 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <button type="button" onclick="SR5RiggerConsole.togglePanel()" class="flex items-center gap-2 text-left bg-transparent border-0 cursor-pointer p-0 text-inherit min-w-0">
            <span class="md-icon-btn w-6 h-6 mono text-xs font-bold shrink-0">${isExpanded ? "v" : ">"}</span>
            <div class="min-w-0">
              <span class="md-overline block leading-tight">Rigger 5.0 // Drone &amp; Vehicle Console</span>
              <div class="text-sm font-bold leading-snug">RCC Autosofts, Sensors, Mod Slots &amp; Ramming</div>
            </div>
          </button>
          <div class="flex flex-wrap items-center gap-1.5 mono text-xs shrink-0">
            <span class="${detectedRcc ? 'md-badge-primary' : 'md-badge-secondary'} px-2.5 py-0.5 font-bold">${detectedRcc ? `RCC DR ${rccDR}` : 'No RCC'}</span>
            ${detectedRcc ? `<span class="${overSlots ? 'md-badge-error' : 'md-badge-secondary'} px-2.5 py-0.5 font-bold">Softs ${usedSharedSlots}/${maxSharedSlots}</span>` : ''}
          </div>
        </div>

        ${isExpanded ? `
          <div class="flex flex-wrap gap-1.5">
            ${[
              { id: "rcc",     label: `RCC & Softs (${usedSharedSlots}/${maxSharedSlots})` },
              { id: "sensors", label: `Sensors & EW (${rc.sensors.length}/8)` },
              { id: "mods",    label: "Mod Slots & Mounts" },
              { id: "ramming", label: "Ramming Calc" }
            ].map(t => `
              <button type="button" onclick="SR5RiggerConsole.setTab('${t.id}')" class="md-chip py-0.5 px-2.5 text-xs ${activeTab === t.id ? 'selected' : ''}">
                ${activeTab === t.id ? '&#10003; ' : ''}${esc(t.label)}
              </button>
            `).join("")}
          </div>

          ${activeTab === "rcc" ? `
            <div class="md-card-inner p-3.5 space-y-3 text-xs mono">
              <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 text-center">
                <div class="md-card-high p-2 rounded-lg">
                  <div class="md-overline text-[10px]">AR / Remote</div>
                  <div class="font-bold mt-0.5">Pil ${arPilot} | Gun ${arGun}</div>
                </div>
                <div class="md-card-high p-2 rounded-lg">
                  <div class="md-overline text-[10px]">Jumped (Cold VR)</div>
                  <div class="font-bold mt-0.5" style="color: var(--md-primary);">Pil ${coldJumpedPilot} | Gun ${coldJumpedGun}</div>
                </div>
                <div class="md-card-high p-2 rounded-lg">
                  <div class="md-overline text-[10px]">Jumped (Hot +2)</div>
                  <div class="font-bold mt-0.5" style="color: var(--md-tertiary);">Pil ${hotJumpedPilot} | Gun ${hotJumpedGun}</div>
                </div>
              </div>
              <div class="md-body-sm">Control Rig: <b>R${rigRating}</b> (+${rigRating} Dice &amp; Limits, -${rigRating} Thresholds) | Max Slaved Swarm: <b>${maxSwarm}</b> | RCC Noise Red: <b>-${rccNR}</b></div>

              ${overSlots ? `<div class="md-badge-error px-2.5 py-1.5 rounded-lg font-semibold">RCC SHARING EXCEEDED: Running ${usedSharedSlots} Shared Autosofts (max ${maxSharedSlots} with Noise Red -${rccNR}).</div>` : ''}

              <div class="pt-2 border-t md-divider space-y-2">
                <div class="flex flex-wrap items-center gap-1.5">
                  <select onchange="SR5RiggerConsole.setDraftSoft('name', this.value)" class="md-select flex-1 min-w-[120px] py-1 text-xs">
                    ${AUTOSOFT_TYPES.map(a => `<option value="${a}" ${draftSoftName === a ? 'selected' : ''}>${a}</option>`).join("")}
                  </select>
                  <input type="number" min="1" max="6" value="${draftSoftRating}" onchange="SR5RiggerConsole.setDraftSoft('rating', this.value)" class="md-input w-14 py-1 text-center font-bold text-xs" title="Autosoft Rating (1-6)" />
                  <button type="button" onclick="SR5RiggerConsole.addSharedAutosoft()" class="md-btn-filled py-1 px-3 text-xs">+ Share</button>
                </div>

                <div class="space-y-1.5">
                  ${rc.sharedAutosofts.map((sf, idx) => `
                    <div class="md-card-high px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2">
                      <span class="font-semibold">${esc(sf.name)} Autosoft</span>
                      <div class="flex items-center gap-1 shrink-0">
                        <button type="button" onclick="SR5RiggerConsole.modSoftRating(${idx}, -1)" class="md-icon-btn w-6 h-6 text-xs">-</button>
                        <span class="w-8 text-center font-bold" style="color: var(--md-primary);">R${sf.rating}</span>
                        <button type="button" onclick="SR5RiggerConsole.modSoftRating(${idx}, 1)" class="md-icon-btn w-6 h-6 text-xs">+</button>
                        <button type="button" onclick="SR5RiggerConsole.removeSoft(${idx})" class="md-icon-btn w-6 h-6 text-xs ml-1">X</button>
                      </div>
                    </div>
                  `).join("") || '<div class="md-body-sm">No Shared Autosofts running on RCC.</div>'}
                </div>
              </div>
            </div>
          ` : ''}

          ${activeTab === "sensors" ? `
            <div class="md-card-inner p-3.5 space-y-3 text-xs mono">
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 text-center">
                <div class="md-card-high p-2 rounded-lg">
                  <div class="md-overline text-[10px]">Active Sensor Lock</div>
                  <div class="text-sm font-bold mt-0.5" style="color: var(--md-primary);">${sensorTargetPool}d6 [Lim ${activeSensorRating}]</div>
                </div>
                <div class="md-card-high p-2 rounded-lg">
                  <div class="md-overline text-[10px]">Passive Perception</div>
                  <div class="text-sm font-bold mt-0.5">${sensorPercPool}d6 (Drone ${droneSensorPool}d6)</div>
                </div>
                <div class="md-card-high p-2 rounded-lg">
                  <div class="md-overline text-[10px]">EW / Area Jamming</div>
                  <div class="text-sm font-bold mt-0.5" style="color: var(--md-tertiary);">${ewJamPool}d6 | Jam R${rc.jammerRating || 4}</div>
                </div>
              </div>

              <div class="flex flex-wrap items-center justify-between gap-2 md-card-high px-3 py-2 rounded-lg">
                <span>Area Jammer Rating (Adds +Rating Noise within 100m):</span>
                <div class="flex items-center gap-1">
                  <button type="button" onclick="SR5RiggerConsole.modJammerRating(-1)" class="md-icon-btn w-6 h-6 text-xs">-</button>
                  <span class="w-8 text-center font-bold" style="color: var(--md-error);">R${rc.jammerRating || 4}</span>
                  <button type="button" onclick="SR5RiggerConsole.modJammerRating(1)" class="md-icon-btn w-6 h-6 text-xs">+</button>
                </div>
              </div>

              <div class="space-y-1.5">
                <div class="flex items-center justify-between">
                  <span class="md-overline">Sensor Array Functions (${rc.sensors.length}/8 Max)</span>
                  <span class="md-body-sm">Limit = Sensor ${activeSensorRating}</span>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  ${SENSOR_FUNCTIONS.map(sf => {
                    const on = rc.sensors.includes(sf.id);
                    return `
                      <button type="button" onclick="SR5RiggerConsole.toggleSensor('${sf.id}')" data-tip="${esc(sf.note)}"
                        class="${on ? 'md-card-high' : 'md-card'} p-2 text-left border-0 cursor-pointer rounded-lg flex items-start justify-between gap-1.5"
                        style="${on ? 'outline: 1px solid var(--md-primary);' : 'opacity: 0.72;'}">
                        <div class="min-w-0">
                          <div class="font-semibold truncate">${on ? '&#10003; ' : ''}${esc(sf.label)}</div>
                          <div class="md-body-sm text-[11px] truncate">${esc(sf.note)}</div>
                        </div>
                      </button>
                    `;
                  }).join("")}
                </div>
              </div>
            </div>
          ` : ''}

          ${activeTab === "mods" ? `
            <div class="md-card-inner p-3.5 space-y-3 text-xs mono">
              ${vehicles.length > 0 ? `
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <select onchange="SR5RiggerConsole.setSelectedVeh(this.value)" class="md-select flex-1 min-w-[160px] py-1 text-xs">
                    ${vehicles.map((v, i) => `<option value="${i}" ${i === safeVIdx ? 'selected' : ''}>${esc(v.name)} (Body ${v.stats.body})</option>`).join("")}
                  </select>
                  <button type="button" onclick="SR5Workbench.open('vehicle', ${safeVIdx})" class="md-btn-tonal py-1 px-3 text-xs">Open Mod Workbench</button>
                </div>

                ${(() => {
                  const maxMounts = Math.max(1, Math.floor(Number(activeV.stats.body || 3) / 3));
                  const usedMounts = (activeV.installedMods || []).filter(m => /mount/i.test(m.name || "") || m.category === "Weapons").length + (activeV.mountedWeaponInfo ? 1 : 0);
                  const mountOver = usedMounts > maxMounts;
                  return `
                    <div class="md-card-high p-2.5 rounded-lg flex flex-wrap items-center justify-between gap-2">
                      <span><b>Rigger 5.0 Weapon Mounts (floor(Body/3)):</b></span>
                      <span class="${mountOver ? 'md-badge-error' : 'md-badge-primary'} px-2 py-0.5 font-bold">${usedMounts} / ${maxMounts} Mounts</span>
                    </div>

                    <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      ${Object.entries(activeV.modSlots || {}).map(([cat, slot]) => {
                        const over = Number(slot.used || 0) > Number(slot.max || 0);
                        return `
                          <div class="${over ? 'md-badge-error' : 'md-card-high'} p-2 rounded-lg text-center">
                            <div class="md-overline text-[10px]">${esc(cat)}</div>
                            <div class="text-sm font-bold mt-0.5">${slot.used} / ${slot.max}</div>
                          </div>
                        `;
                      }).join("")}
                    </div>

                    ${(activeV.installedMods || []).length > 0 ? `
                      <div class="md-body-sm">Installed Mods: <b>${esc(activeV.installedMods.map(m => `${m.name} (${m.slots}s)`).join(", "))}</b></div>
                    ` : '<div class="md-body-sm">No vehicle modifications installed yet. Click "Open Mod Workbench" to add Rigger 5.0 mods.</div>'}
                  `;
                })()}
              ` : '<div class="md-body-sm">No vehicles or drones owned on this character yet. Add vehicles in Builder Tab 6.</div>'}
            </div>
          ` : ''}

          ${activeTab === "ramming" ? `
            <div class="md-card-inner p-3.5 space-y-3 text-xs mono">
              ${vehicles.length > 0 ? `
                <select onchange="SR5RiggerConsole.setSelectedVeh(this.value)" class="md-select w-full py-1 text-xs">
                  ${vehicles.map((v, i) => `<option value="${i}" ${i === safeVIdx ? 'selected' : ''}>${esc(v.name)} (Body ${v.stats.body} | Armor ${v.stats.armor})</option>`).join("")}
                </select>
              ` : '<div class="md-body-sm">Using default Body 10 / Armor 8 (add a vehicle in Builder Tab 6 to calculate owned rides).</div>'}

              <div class="flex flex-wrap items-center gap-2">
                <select onchange="SR5RiggerConsole.setRamSpeed(this.value)" class="md-select flex-1 min-w-[160px] py-1 text-xs">
                  ${RAM_BRACKETS.map(b => `<option value="${b.id}" ${ramSpeedBracket === b.id ? 'selected' : ''}>${esc(b.label)} - ${esc(b.formula)}</option>`).join("")}
                </select>
                <button type="button" onclick="SR5RiggerConsole.toggleRamPlate()" class="md-chip py-0.5 px-2.5 text-xs ${ramPlateOn ? 'selected' : ''}">
                  ${ramPlateOn ? '&#10003; Ram Plate (+2 DV / Half Self)' : 'Ram Plate'}
                </button>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 text-center">
                <div class="md-card-high p-2.5 rounded-lg">
                  <div class="md-overline text-[10px]">Target Collision DV</div>
                  <div class="text-base font-bold mt-0.5" style="color: var(--md-error);">${baseRamDv}P (AP -6)</div>
                </div>
                <div class="md-card-high p-2.5 rounded-lg">
                  <div class="md-overline text-[10px]">Self Collision DV</div>
                  <div class="text-base font-bold mt-0.5" style="color: var(--md-tertiary);">${selfRamDv}P</div>
                </div>
                <div class="md-card-high p-2.5 rounded-lg">
                  <div class="md-overline text-[10px]">Vehicle Soak Pool</div>
                  <div class="text-base font-bold mt-0.5" style="color: var(--md-primary);">${vehSoak}d6</div>
                </div>
              </div>
              <div class="md-body-sm">SR5 Core p. 203: Opposed Pilot + REA [Handling] vs Target REA + INT. Target resists ${baseRamDv}P (AP -6); ramming vehicle resists ${selfRamDv}P with Body + Armor (${vehSoak}d6).</div>
            </div>
          ` : ''}
        ` : ''}
      </section>
    `;
  }

  return {
    togglePanel,
    setTab,
    setDraftSoft,
    setSelectedVeh,
    setRamSpeed,
    toggleRamPlate,
    addSharedAutosoft,
    modSoftRating,
    removeSoft,
    toggleSensor,
    modJammerRating,
    renderPanel
  };
})();
