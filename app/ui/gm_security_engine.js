/**
 * SIXTH WORLD NEXUS UI - PHASE 3: FACILITY SECURITY & ALERT ESCALATION ENGINE
 * Exposed on window.SR5GMSecurityEngine. 100% offline, zero dice rollers.
 * Integrates directly with SR5GMOverwatch (Tri-Plane spawning, Noise, Turn ticks).
 */
window.SR5GMSecurityEngine = (function() {
  const STORAGE_KEY = "chummernext_gm_security_v1";

  const ZONES = {
    AAA: { label: "AAA (Corporate Enclave / Zero-Zone)", htrMins: 3,  guardPR: 5, hostR: 8, wardF: 6, maglockR: 6 },
    AA:  { label: "AA (High-Sec Commercial / Corp)",     htrMins: 5,  guardPR: 4, hostR: 6, wardF: 5, maglockR: 5 },
    A:   { label: "A (Upscale / Secure Corporate)",      htrMins: 8,  guardPR: 3, hostR: 5, wardF: 4, maglockR: 4 },
    B:   { label: "B (Middle-Class / Standard Patrol)",  htrMins: 12, guardPR: 3, hostR: 4, wardF: 3, maglockR: 4 },
    C:   { label: "C (Lower-Middle / Industrial)",       htrMins: 20, guardPR: 2, hostR: 3, wardF: 2, maglockR: 3 },
    D:   { label: "D (Slums / Minimal Patrol)",          htrMins: 35, guardPR: 2, hostR: 2, wardF: 0, maglockR: 2 },
    E:   { label: "E (Outer Fringe / Slow Response)",    htrMins: 60, guardPR: 1, hostR: 1, wardF: 0, maglockR: 2 },
    Z:   { label: "Z (Barrens / No Official HTR)",       htrMins: 0,  guardPR: 1, hostR: 0, wardF: 0, maglockR: 1 }
  };

  const STAGES = [
    { id: 0, name: "Normal Operations", badge: "md-badge-primary",   desc: "Routine patrols, passive sensors, standard access." },
    { id: 1, name: "Passive Alert",     badge: "md-badge-secondary", desc: "Anomaly flagged. Patrols investigate, Patrol IC scans actively." },
    { id: 2, name: "Active Alert",      badge: "md-badge-tertiary",  desc: "Intruders confirmed! On-site guards mobilize, Spider enters VR, HTR dispatched." },
    { id: 3, name: "Lockdown / HTR",    badge: "md-badge-error",     desc: "Full facility lockdown, blast doors sealed, lethal IC & HTR breach inbound!" }
  ];

  const COUNTERMEASURES = [
    { id: "maglocks",  label: "Maglock & Blast Door Lockdown", detail: "Seals all sector exits; doors require Maglock bypass or Barrier breach." },
    { id: "turrets",   label: "Automated Turrets / Drones",    detail: "Pop-up ceiling turrets & security drones armed on active corridors." },
    { id: "hostIC",    label: "Host Combat IC Active",         detail: "Killer / Tar Baby / Black IC queued in facility Host." },
    { id: "astralWard",label: "Astral Ward & Spirit Patrol",   detail: "Mana Barrier active around sensitive vaults; security spirit summoned." },
    { id: "gasVents",  label: "Neuro-Stun / Tear Gas Vents",   detail: "Inhalation hazard active in sealed rooms (Neuro-Stun VIII: 10S, Speed 1 Turn)." },
    { id: "jammer",    label: "Area Signal Jammer (+4 Noise)", detail: "Adds +4 Matrix Noise directly to GM Overwatch Scene Modifiers." }
  ];

  let secState = {
    facilityName: "Renraku Regional R&D Annex",
    zone: "AA",
    stage: 0,
    hostRating: 6,
    wardForce: 5,
    htrDispatched: false,
    htrTurnsLeft: 100, // 5 min * 20 turns/min (1 turn = 3 sec)
    htrArrived: false,
    countermeasures: { maglocks: false, turrets: false, hostIC: false, astralWard: true, gasVents: false, jammer: false },
    log: []
  };

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && typeof p === "object") {
          secState = { ...secState, ...p, countermeasures: { ...secState.countermeasures, ...(p.countermeasures || {}) } };
        }
      }
    } catch (_) {}
  }

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(secState)); } catch (_) {}
  }

  load();

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function addLog(msg) {
    const turn = window.SR5GMOverwatch?.getState?.()?.combatTurn || 1;
    secState.log = secState.log || [];
    secState.log.unshift({ turn, msg });
    if (secState.log.length > 25) secState.log.length = 25;
  }

  function rerender() {
    save();
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  function formatCountdown(turns) {
    const t = Math.max(0, Number(turns || 0));
    const secs = t * 3;
    const mins = Math.floor(secs / 60);
    const remS = secs % 60;
    return `${t} Turns (${mins}m ${String(remS).padStart(2, "0")}s)`;
  }

  function setFacilityName(val) {
    secState.facilityName = String(val || "").trim() || "Unnamed Facility";
    save();
  }

  function setZone(zoneCode) {
    const z = ZONES[zoneCode] ? zoneCode : "AA";
    const cfg = ZONES[z];
    secState.zone = z;
    secState.hostRating = cfg.hostR;
    secState.wardForce = cfg.wardF;
    secState.htrTurnsLeft = cfg.htrMins * 20;
    secState.htrArrived = false;
    if (z === "Z") secState.htrDispatched = false;
    addLog(`Security Zone set to ${z} (HTR ${cfg.htrMins > 0 ? cfg.htrMins + ' min' : 'None'}, Host R${cfg.hostR})`);
    rerender();
  }

  function setStage(stageIdx) {
    const next = Math.max(0, Math.min(3, parseInt(stageIdx, 10) || 0));
    const prev = secState.stage;
    secState.stage = next;
    const stObj = STAGES[next];
    addLog(`Alert Stage -> ${stObj.name}`);

    // Auto-trigger escalation protocols
    if (next >= 2 && prev < 2) {
      secState.countermeasures.hostIC = true;
      if (ZONES[secState.zone]?.htrMins > 0 && !secState.htrDispatched) {
        secState.htrDispatched = true;
        secState.htrTurnsLeft = ZONES[secState.zone].htrMins * 20;
        secState.htrArrived = false;
        addLog(`HTR Dispatched for Zone ${secState.zone} (${formatCountdown(secState.htrTurnsLeft)})`);
      }
    }
    if (next >= 3 && prev < 3) {
      secState.countermeasures.maglocks = true;
      secState.countermeasures.turrets = true;
      secState.countermeasures.hostIC = true;
      addLog("LOCKDOWN ENGAGED: Maglocks sealed, turrets armed, lethal IC active.");
    }
    if (next === 0) {
      secState.htrDispatched = false;
      secState.htrArrived = false;
      secState.htrTurnsLeft = (ZONES[secState.zone]?.htrMins || 0) * 20;
    }
    rerender();
  }

  function escalate() {
    if (secState.stage < 3) setStage(secState.stage + 1);
  }

  function toggleCountermeasure(cmId) {
    const cur = Boolean(secState.countermeasures[cmId]);
    secState.countermeasures[cmId] = !cur;
    const cm = COUNTERMEASURES.find(x => x.id === cmId);
    addLog(`${cm ? cm.label : cmId}: ${!cur ? "ACTIVATED" : "Deactivated"}`);

    // Live sync Area Signal Jammer (+4 / -4 Noise) with GM Overwatch Scene Modifiers
    if (cmId === "jammer" && window.SR5GMOverwatch?.modEnv) {
      window.SR5GMOverwatch.modEnv("noise", !cur ? 4 : -4);
      save();
      return;
    }
    rerender();
  }

  function setCountermeasureState(cmId, enabled, customReason) {
    if (!(cmId in secState.countermeasures)) return;
    const prev = Boolean(secState.countermeasures[cmId]);
    const next = Boolean(enabled);
    if (prev === next) return;
    secState.countermeasures[cmId] = next;
    const cm = COUNTERMEASURES.find(x => x.id === cmId);
    addLog(customReason || `${cm ? cm.label : cmId}: ${next ? "ACTIVATED" : "Deactivated"}`);
    if (cmId === "jammer" && window.SR5GMOverwatch?.modEnv) {
      window.SR5GMOverwatch.modEnv("noise", next ? 4 : -4);
      save();
      return;
    }
    save();
  }

  function toggleHtrDispatch() {
    if (secState.zone === "Z") return;
    secState.htrDispatched = !secState.htrDispatched;
    if (secState.htrDispatched && secState.htrTurnsLeft <= 0) {
      secState.htrTurnsLeft = (ZONES[secState.zone]?.htrMins || 5) * 20;
      secState.htrArrived = false;
    }
    addLog(secState.htrDispatched ? `HTR Dispatched (${formatCountdown(secState.htrTurnsLeft)})` : "HTR Dispatch stood down");
    rerender();
  }

  function tickHtr(deltaTurns) {
    if (!secState.htrDispatched) return;
    secState.htrTurnsLeft = Math.max(0, Number(secState.htrTurnsLeft || 0) + Number(deltaTurns || 0));
    if (secState.htrTurnsLeft === 0 && !secState.htrArrived) {
      secState.htrArrived = true;
      addLog("HTR ARRIVAL! High-Threat Response breach team is ON SITE!");
    } else if (secState.htrTurnsLeft > 0) {
      secState.htrArrived = false;
    }
    rerender();
  }

  function onCombatTurnAdvance() {
    if (!secState.htrDispatched || secState.htrTurnsLeft <= 0) return;
    secState.htrTurnsLeft = Math.max(0, secState.htrTurnsLeft - 1);
    if (secState.htrTurnsLeft === 0 && !secState.htrArrived) {
      secState.htrArrived = true;
      addLog("HTR ARRIVAL! Countdown hit 0 on Combat Turn advance!");
    }
    save();
  }

  function spawnWave(waveType) {
    if (!window.SR5GMOverwatch?.spawnNpcEntry) return;
    const z = ZONES[secState.zone] || ZONES.AA;
    const pr = z.guardPR || 3;
    const hr = Math.max(1, Number(secState.hostRating || z.hostR || 4));
    const wf = Math.max(2, Number(secState.wardForce || z.wardF || 4));

    if (waveType === "guards") {
      const pool = 6 + (pr * 2);
      const arm = 8 + (pr * 2);
      const ini = 9 + (pr * 2);
      for (let i = 1; i <= 2; i++) {
        window.SR5GMOverwatch.spawnNpcEntry({
          name: `${secState.zone} Security Guard #${i} (PR ${pr})`,
          plane: "meatspace", initScore: ini, baseInit: `${ini - 3}+1d6`,
          pool, armor: arm, maxPhys: 10, maxStun: 10, isGrunt: true,
          notes: `Zone ${secState.zone} on-site patrol | Maglock R${z.maglockR}`
        });
      }
      addLog(`Spawned Wave: 2x Security Guards (PR ${pr}) in Meatspace.`);
    } else if (waveType === "drones") {
      for (let i = 1; i <= 2; i++) {
        window.SR5GMOverwatch.spawnNpcEntry({
          name: `Security Steel Lynx / Turret #${i}`,
          plane: "meatspace", initScore: 14, baseInit: "6+4d6",
          pool: 10 + Math.min(4, pr), armor: 12, maxPhys: 10, maxStun: 0, isGrunt: true,
          notes: "Automated Facility Defense | LMG / Assault Rifle"
        });
      }
      addLog("Spawned Wave: 2x Automated Security Drones/Turrets in Meatspace.");
    } else if (waveType === "matrix") {
      const icName = secState.stage >= 3 ? "Black IC" : (secState.stage >= 2 ? "Killer IC" : "Patrol IC");
      window.SR5GMOverwatch.spawnNpcEntry({
        name: `Host ${icName} (R${hr})`,
        plane: "matrix", initScore: (hr * 2) + 14, baseInit: `${hr * 2 + 2}+4d6`,
        pool: hr * 2, armor: hr * 2, maxPhys: 8 + Math.ceil(hr / 2), maxStun: 0, isGrunt: true,
        notes: `Host Rating ${hr} Countermeasure (${icName})`
      });
      window.SR5GMOverwatch.spawnNpcEntry({
        name: `Facility Security Spider (VR)`,
        plane: "matrix", initScore: 22, baseInit: "10+4d6",
        pool: 10 + pr, armor: 9, maxPhys: 10, maxStun: 10, isGrunt: false,
        notes: `Hot-Sim VR Defender | Host R${hr}`
      });
      addLog(`Spawned Wave: Host ${icName} (R${hr}) + Security Spider in Matrix.`);
    } else if (waveType === "astral") {
      window.SR5GMOverwatch.spawnNpcEntry({
        name: `Facility Security Spirit (F${wf})`,
        plane: "astral", initScore: (wf * 2) + 7, baseInit: `${wf * 2}+2d6`,
        pool: wf * 2, armor: wf * 2, maxPhys: 8 + Math.ceil(wf / 2), maxStun: 8 + Math.ceil(wf / 2), isGrunt: false,
        notes: `Astral Patrol / Ward Guardian (Force ${wf})`
      });
      addLog(`Spawned Wave: Security Spirit (F${wf}) in Astral Space.`);
    } else if (waveType === "htr") {
      const htrPR = Math.min(6, Math.max(4, pr + 1));
      window.SR5GMOverwatch.spawnNpcEntry({
        name: `HTR Team Lead (PR ${htrPR})`,
        plane: "meatspace", initScore: 23, baseInit: "13+3d6",
        pool: 14 + Math.max(0, htrPR - 4) * 2, armor: 18, maxPhys: 12, maxStun: 11, isGrunt: false,
        notes: "HTR Commander | Ares Alpha (APDS) + Tactical Network"
      });
      for (let i = 1; i <= 2; i++) {
        window.SR5GMOverwatch.spawnNpcEntry({
          name: `HTR Breacher #${i} (PR ${htrPR})`,
          plane: "meatspace", initScore: 20, baseInit: "12+2d6",
          pool: 13 + Math.max(0, htrPR - 4) * 2, armor: 16, maxPhys: 11, maxStun: 10, isGrunt: true,
          notes: "HTR Strike Squad | Flash-Bangs, Heavy Armor, APDS"
        });
      }
      addLog(`BREACH! Spawned HTR Strike Team (Lead + 2x Breachers, PR ${htrPR}) into Meatspace.`);
    }
    save();
  }

  function clearLog() {
    secState.log = [];
    rerender();
  }

  function loadFacilityProfile(profile) {
    if (!profile || typeof profile !== "object") return;
    secState.facilityName = profile.name || secState.facilityName;
    if (profile.zone && ZONES[profile.zone]) setZone(profile.zone);
    if (profile.hostRating !== undefined) secState.hostRating = Number(profile.hostRating);
    if (profile.wardForce !== undefined) secState.wardForce = Number(profile.wardForce);
    addLog(`Loaded Location Profile: ${secState.facilityName} (Zone ${secState.zone})`);
    rerender();
  }

  function renderStatusPill() {
    const st = STAGES[secState.stage] || STAGES[0];
    if (secState.stage === 0 && !secState.htrDispatched) return "";
    const htrTxt = secState.htrArrived
      ? " | HTR ON SITE!"
      : (secState.htrDispatched ? ` | HTR ${secState.htrTurnsLeft}T` : "");
    return `<button type="button" onclick="SR5GMOverwatch.setGmSubTab('security')" class="${st.badge} px-2.5 py-1 mono text-xs font-bold border-0 cursor-pointer">${esc(secState.zone)}: ${esc(st.name)}${htrTxt}</button>`;
  }

  function renderPanel(gmState) {
    const z = ZONES[secState.zone] || ZONES.AA;
    const st = STAGES[secState.stage] || STAGES[0];

    return `
      <div class="space-y-5">
        <!-- HEADER & ESCALATION TRACK -->
        <section class="md-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b md-divider">
            <div>
              <span class="md-overline">Facility Security &amp; Escalation Engine</span>
              <h2 class="md-headline">${esc(secState.facilityName)}</h2>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <span class="${st.badge} px-3 py-1 mono text-xs font-bold">${esc(st.name.toUpperCase())}</span>
              <button type="button" onclick="SR5GMSecurityEngine.escalate()" ${secState.stage >= 3 ? 'disabled' : ''} class="md-btn-error py-1.5 px-3.5 disabled:opacity-40">Escalate Alert &rarr;</button>
            </div>
          </div>

          <!-- FACILITY CONFIG ROW -->
          <div class="gm-config-3 text-xs">
            <div class="min-w-0">
              <label class="md-overline block mb-1">Facility / Site Name</label>
              <input type="text" value="${esc(secState.facilityName)}" onchange="SR5GMSecurityEngine.setFacilityName(this.value)" class="md-input w-full py-1.5" />
            </div>
            <div class="min-w-0">
              <label class="md-overline block mb-1">Security Zone (AAA–Z)</label>
              <select onchange="SR5GMSecurityEngine.setZone(this.value)" class="md-select w-full py-1.5 text-xs">
                ${Object.entries(ZONES).map(([code, info]) => `<option value="${code}" ${secState.zone === code ? 'selected' : ''}>${esc(info.label)}</option>`).join("")}
              </select>
            </div>
            <div class="md-card-inner p-2.5 flex items-center justify-around text-center mono">
              <div><div class="md-overline text-[10px]">Guard PR</div><b class="text-sm">${z.guardPR}</b></div>
              <div><div class="md-overline text-[10px]">Host</div><b class="text-sm" style="color: var(--md-primary);">R${secState.hostRating}</b></div>
              <div><div class="md-overline text-[10px]">Ward</div><b class="text-sm" style="color: var(--md-tertiary);">F${secState.wardForce}</b></div>
              <div><div class="md-overline text-[10px]">Maglock</div><b class="text-sm">R${z.maglockR}</b></div>
            </div>
          </div>

          <!-- 4-STAGE ESCALATION BAR -->
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            ${STAGES.map(s => {
              const active = secState.stage === s.id;
              return `
                <button type="button" onclick="SR5GMSecurityEngine.setStage(${s.id})"
                  class="${active ? 'md-card-high' : 'md-card-inner'} p-3.5 text-left border-0 cursor-pointer space-y-1 transition"
                  style="${active ? 'outline: 2px solid var(--md-primary);' : 'opacity: 0.78;'}">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-sm font-bold">${s.id}. ${esc(s.name)}</span>
                    ${active ? `<span class="${s.badge} px-2 py-0.5 text-[10px] font-bold mono">ACTIVE</span>` : ''}
                  </div>
                  <div class="md-body-sm">${esc(s.desc)}</div>
                </button>
              `;
            }).join("")}
          </div>
        </section>

        <!-- MIDDLE GRID: HTR COUNTDOWN + REINFORCEMENT WAVES + COUNTERMEASURES -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <!-- LEFT (5 COLS): HTR COUNTDOWN & WAVE SPAWNER -->
          <div class="lg:col-span-5 space-y-5">
            <section class="md-card p-5 space-y-3.5">
              <div class="flex items-center justify-between gap-2">
                <div>
                  <div class="flex items-center gap-2 mb-1">
                    <span class="md-overline">High-Threat Response</span>
                    ${window.SR5Appearance?.renderZoneBadge ? window.SR5Appearance.renderZoneBadge(secState.zone) : `<span class="md-overline">(Zone ${esc(secState.zone)})</span>`}
                  </div>
                  <h3 class="md-title">HTR Arrival Countdown</h3>
                </div>
                <button type="button" onclick="SR5GMSecurityEngine.toggleHtrDispatch()" ${secState.zone === 'Z' ? 'disabled' : ''} class="${secState.htrDispatched ? 'md-btn-error' : 'md-btn-tonal'} py-1 px-3 text-xs disabled:opacity-40">
                  ${secState.zone === 'Z' ? 'No HTR (Zone Z)' : (secState.htrDispatched ? 'Stand Down' : 'Dispatch HTR')}
                </button>
              </div>

              <div class="${secState.htrArrived ? 'md-badge-error' : 'md-card-inner'} p-4 text-center mono space-y-1">
                <div class="md-overline">${secState.htrArrived ? 'HTR ON SITE' : (secState.htrDispatched ? 'ETA (Ticks on Next Turn)' : 'Standby (Base ETA)')}</div>
                <div class="text-xl font-bold" style="color: ${secState.htrArrived ? 'inherit' : 'var(--md-primary)'};">
                  ${secState.zone === 'Z' ? 'NONE (Barrens)' : (secState.htrArrived ? 'HTR ON SITE' : formatCountdown(secState.htrTurnsLeft))}
                </div>
              </div>

              ${secState.htrDispatched && secState.zone !== 'Z' ? `
                <div class="grid grid-cols-4 gap-1.5 mono text-xs">
                  <button type="button" onclick="SR5GMSecurityEngine.tickHtr(-1)" class="md-btn-outlined py-1.5">-1 Turn</button>
                  <button type="button" onclick="SR5GMSecurityEngine.tickHtr(-10)" class="md-btn-tonal py-1.5">-10T (30s)</button>
                  <button type="button" onclick="SR5GMSecurityEngine.tickHtr(-20)" class="md-btn-error py-1.5">-1 Min</button>
                  <button type="button" onclick="SR5GMSecurityEngine.tickHtr(20)" class="md-btn-outlined py-1.5">+1 Min</button>
                </div>
              ` : ''}
            </section>

            <!-- 1-CLICK REINFORCEMENT WAVE SPAWNER -->
            <section class="md-card p-5 space-y-3">
              <div>
                <span class="md-overline">Tri-Plane Auto-Spawn</span>
                <h3 class="md-title">Deploy Facility Reinforcements</h3>
              </div>
              <div class="space-y-2">
                <button type="button" onclick="SR5GMSecurityEngine.spawnWave('guards')" class="md-btn-tonal w-full justify-between py-2 px-3.5">
                  <span>+ On-Site Patrol (2x PR ${z.guardPR} Guards)</span><span class="mono text-[11px]">MEATSPACE</span>
                </button>
                <button type="button" onclick="SR5GMSecurityEngine.spawnWave('drones')" class="md-btn-outlined w-full justify-between py-2 px-3.5">
                  <span>+ Automated Turrets / Drones (2x)</span><span class="mono text-[11px]">MEATSPACE</span>
                </button>
                <button type="button" onclick="SR5GMSecurityEngine.spawnWave('matrix')" class="md-btn-tonal w-full justify-between py-2 px-3.5">
                  <span>+ Host IC (R${secState.hostRating}) &amp; Security Spider</span><span class="mono text-[11px]">MATRIX</span>
                </button>
                <button type="button" onclick="SR5GMSecurityEngine.spawnWave('astral')" class="md-btn-outlined w-full justify-between py-2 px-3.5">
                  <span>+ Facility Security Spirit (Force ${Math.max(2, secState.wardForce)})</span><span class="mono text-[11px]">ASTRAL</span>
                </button>
                <button type="button" onclick="SR5GMSecurityEngine.spawnWave('htr')" class="md-btn-error w-full justify-between py-2.5 px-3.5">
                  <span>+ DEPLOY HTR BREACH TEAM (Lead + 2x)</span><span class="mono text-[11px]">HTR BREACH</span>
                </button>
              </div>
            </section>
          </div>

          <!-- RIGHT (7 COLS): FACILITY COUNTERMEASURES + EVENT LOG -->
          <div class="lg:col-span-7 space-y-5">
            <section class="md-card p-5 space-y-3">
              <div class="flex items-center justify-between">
                <div>
                  <span class="md-overline">Automated Defenses</span>
                  <h3 class="md-title">Facility Countermeasures</h3>
                </div>
                <span class="md-body-sm mono">Synced with GM Scene Modifiers</span>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                ${COUNTERMEASURES.map(cm => {
                  const on = Boolean(secState.countermeasures[cm.id]);
                  return `
                    <button type="button" onclick="SR5GMSecurityEngine.toggleCountermeasure('${cm.id}')"
                      class="${on ? 'md-card-high' : 'md-card-inner'} p-3.5 text-left border-0 cursor-pointer flex items-start justify-between gap-2.5"
                      style="${on ? 'outline: 1px solid var(--md-error);' : ''}">
                      <div class="min-w-0">
                        <div class="text-sm font-semibold">${on ? '&#10003; ' : ''}${esc(cm.label)}</div>
                        <div class="md-body-sm mt-0.5">${esc(cm.detail)}</div>
                      </div>
                      <span class="${on ? 'md-badge-error' : 'md-badge-secondary'} px-2 py-0.5 mono text-[10px] font-bold shrink-0">${on ? 'ACTIVE' : 'OFF'}</span>
                    </button>
                  `;
                }).join("")}
              </div>
            </section>

            <section class="md-card p-5 space-y-3">
              <div class="flex items-center justify-between">
                <div>
                  <span class="md-overline">Security Timeline</span>
                  <h3 class="md-title">Escalation &amp; Response Log</h3>
                </div>
                <button type="button" onclick="SR5GMSecurityEngine.clearLog()" class="md-btn-outlined py-1 px-2.5 text-xs">Clear Log</button>
              </div>
              <div class="space-y-1.5 max-h-48 overflow-y-auto pr-1 text-xs mono">
                ${(secState.log || []).map(e => `
                  <div class="md-card-inner px-3 py-1.5 flex items-center gap-2">
                    <span class="md-badge-secondary px-1.5 py-0.5 text-[10px] font-bold shrink-0">T${e.turn}</span>
                    <span>${esc(e.msg)}</span>
                  </div>
                `).join("") || '<div class="md-body-sm">No security events triggered yet.</div>'}
              </div>
            </section>
          </div>
        </div>
      </div>
    `;
  }

  return {
    ZONES,
    setFacilityName,
    setZone,
    setStage,
    escalate,
    toggleCountermeasure,
    setCountermeasureState,
    toggleHtrDispatch,
    tickHtr,
    onCombatTurnAdvance,
    spawnWave,
    clearLog,
    loadFacilityProfile,
    renderStatusPill,
    renderPanel
  };
})();
