/**
 * SIXTH WORLD NEXUS UI - PHASE 2 MODULE: PAN, WIRELESS/BRICKED, NOISE/GRID, TRACE/DUMPSHOCK & MATRIX PERCEPTION
 * 100% Offline (file:///), zero external dependencies, no dice rollers.
 */
window.SR5PanMatrixView = (function() {
  let isExpanded = true;
  let activeTab = "pan"; // pan | noise | trace | perception

  const DIST_OPTIONS = [
    { val: 0, label: "Direct / <100m (0)" },
    { val: 1, label: "Up to 1 km (+1)" },
    { val: 3, label: "Up to 10 km (+3)" },
    { val: 5, label: "Up to 100 km (+5)" },
    { val: 8, label: ">100 km / Global (+8)" }
  ];

  const BARRIER_OPTIONS = [
    { val: 0, label: "Open / None (0)" },
    { val: 1, label: "Foliage / Heavy Rain (+1)" },
    { val: 2, label: "Faraday Mesh / WiFi Paint (+2)" },
    { val: 4, label: "Concrete / Underground (+4)" },
    { val: 6, label: "Saltwater / Deep Bunker (+6)" }
  ];

  const GRID_OPTIONS = [
    { id: "same", penalty: 0, label: "Same Grid (0)", tip: "Operating on the same grid as your target: no cross-grid penalty." },
    { id: "cross", penalty: 2, label: "Cross-Grid (-2)", tip: "Accessing a target on another Local or Global Grid imposes -2 dice (SR5 p.233)." },
    { id: "public", penalty: 2, label: "Public Grid (-2)", tip: "Using the Public Grid imposes -2 dice to all Matrix actions (SR5 p.233)." }
  ];

  const PERCEPTION_TABLE = [
    { hits: "1 Hit", title: "Basic Icon & Status", detail: "Identify icon type (Persona, Device, File, Host, IC), running programs count, or check if an icon is Running Silent within 100m." },
    { hits: "2 Hits", title: "Marks, OS & Silent Spot", detail: "Spot a specific Running Silent icon (opposed vs Logic + Sleaze), read active Marks on target, or detect the last Matrix action performed." },
    { hits: "3 Hits", title: "Ratings, ASDF & Protection", detail: "Read Device Rating, one Matrix Attribute (ATK/SLZ/DP/FW), whether a File is Encrypted/Data Bombed, or active Cyberdeck programs." },
    { hits: "4 Hits", title: "Physical Vector & Hidden Data", detail: "Determine rough physical direction/distance (within 100m), detect hidden files/IC inside a Host, or spot a Technomancer's resonance signature." },
    { hits: "5+ Hits", title: "Full Architecture & PAN Links", detail: "Identify Master-Slave PAN relationships, full Host/Persona details, active wireless bonuses, and subtle tampering or convergence proximity." }
  ];

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function ensurePanState(st) {
    if (!st.panState || typeof st.panState !== "object") {
      st.panState = {
        silentRunning: false,
        masterBricked: false,
        distanceNoise: 0,
        zoneNoise: 0,
        barrierNoise: 0,
        gridMode: "same",
        manualNR: 0,
        hostileMarks: 0,
        hostileSource: ""
      };
    }
    return st.panState;
  }

  function detectAutoNoiseReduction(state, sheet) {
    let nr = 0;
    const sources = [];

    const rccNr = Number(state?.rccConfig?.noiseReduction || 0);
    if (rccNr > 0) {
      nr += rccNr;
      sources.push(`RCC (${rccNr})`);
    }

    const progs = Array.isArray(state?.programs) ? state.programs : [];
    if (progs.some(p => p && p.running && /signal\s*scrub/i.test(String(p.name || "")))) {
      nr += 2;
      sources.push("Signal Scrub (+2)");
    }

    const deckNr = Number(sheet?.matrix?.deckNoiseReductionBonus || 0);
    if (deckNr > 0) {
      nr += deckNr;
      sources.push(`Vectored Signal Filter (+${deckNr})`);
    }

    let antennaeCount = 0;
    const scanList = [
      ...(Array.isArray(state?.augmentations) ? state.augmentations : []),
      ...(Array.isArray(state?.gear) ? state.gear : [])
    ];
    for (const it of scanList) {
      if (!it || it.bricked) continue;
      const nm = String(it.name || "");
      const rt = Number(it.rating || 1) || 1;
      if (/datajack/i.test(nm) && !sources.some(s => s.startsWith("Datajack"))) {
        nr += 1;
        sources.push("Datajack (+1)");
      }
      if (/antenna/i.test(nm)) {
        antennaeCount += Math.max(1, Number(it.qty || 1));
      }
      if (/fresnel|vector\s*signal/i.test(nm)) {
        nr += rt;
        sources.push(`${nm} (+${rt})`);
      }
      if (Array.isArray(it.children)) {
        for (const ch of it.children) {
          const cnm = String(ch?.name || "");
          if (/antenna/i.test(cnm)) antennaeCount += 1;
        }
      }
    }
    if (antennaeCount > 0) {
      const antBonus = Math.min(3, antennaeCount);
      nr += antBonus;
      sources.push(`Antennae (+${antBonus})`);
    }

    return { total: nr, sources };
  }

  function computeNoiseBreakdown(state, sheet) {
    const ps = ensurePanState(state || {});
    const dist = Number(ps.distanceNoise || 0);
    const zone = Number(ps.zoneNoise || 0);
    const barrier = Number(ps.barrierNoise || 0);
    const rawNoise = Math.max(0, dist + zone + barrier);
    const autoNR = detectAutoNoiseReduction(state, sheet);
    const totalNR = Math.max(0, autoNR.total + Number(ps.manualNR || 0));
    const netNoise = Math.max(0, rawNoise - totalNR);
    const gridObj = GRID_OPTIONS.find(g => g.id === ps.gridMode) || GRID_OPTIONS[0];
    const ignoreGrids = Boolean(window.SR5CampaignRules?.getRules?.()?.houseRules?.ignoreGridPenalties);
    const effGridPenalty = (ignoreGrids && gridObj.id === "cross") ? 0 : gridObj.penalty;
    const silentPenalty = ps.silentRunning ? 2 : 0;
    const totalMatrixPenalty = netNoise + effGridPenalty + silentPenalty;

    return {
      dist, zone, barrier, rawNoise,
      autoNR, totalNR, netNoise,
      gridPenalty: effGridPenalty,
      gridLabel: (ignoreGrids && gridObj.id === "cross") ? `${gridObj.label} (House Rule: 0)` : gridObj.label,
      silentPenalty,
      totalMatrixPenalty
    };
  }

  function resolveMasterDeviceRating(state, sheet) {
    const st = state || {};
    const mx = sheet?.matrix || {};
    const asdf = mx.asdf || {};

    if (Number(mx.deviceRating) > 0) return Number(mx.deviceRating);

    if (mx.isTechnomancer && !st?.cyberdeck?.active) {
      const resDr = Number(sheet?.attrs?.RES?.total || 0);
      if (resDr > 0) return resDr;
    }

    if (st?.cyberdeck?.active && Number(st.cyberdeck?.assignment?.deviceRating) > 0) {
      return Number(st.cyberdeck.assignment.deviceRating);
    }

    // Läs faktisk Device Rating från karaktärens Commlink i state.gear + SR5Registry
    const gearList = Array.isArray(st.gear) ? st.gear : [];
    const modelStr = String(mx.deckModel || "").toLowerCase();
    const reg = window.SR5Registry;
    let matchedCommlinkDr = 0;
    let highestCommlinkDr = 0;

    for (const it of gearList) {
      if (!it || it.bricked || !it.name) continue;
      const nm = String(it.name);
      const def = reg && typeof reg.getByName === "function"
        ? (reg.getById?.(it.id) || reg.getByName("gear", "gears", nm))
        : null;
      const cat = String(def?.category || it.category || "");
      const isCommlink = /commlink/i.test(cat) || /commlink|meta link|sony emperor|renraku sensei|erika elite|hermes ikon|transys avalon|fairlight caliban|nixdorf sekretar/i.test(nm);
      if (!isCommlink) continue;

      const drVal = parseInt(String(def?.devicerating ?? it.devicerating ?? it.rating ?? def?.rating ?? 0), 10) || 0;
      if (drVal > highestCommlinkDr) highestCommlinkDr = drVal;
      if (modelStr && modelStr.includes(nm.toLowerCase()) && drVal > matchedCommlinkDr) {
        matchedCommlinkDr = drVal;
      }
    }
    if (matchedCommlinkDr > 0) return matchedCommlinkDr;
    if (highestCommlinkDr > 0) return highestCommlinkDr;

    const dmMatch = String(mx.deckModel || "").match(/\(\s*DR\s*(\d+)\s*\)/i);
    if (dmMatch && Number(dmMatch[1]) > 0) return Number(dmMatch[1]);

    if (Number(st?.rccConfig?.deviceRating) > 0) return Number(st.rccConfig.deviceRating);

    const asdfMax = Math.max(Number(asdf.firewall || 0), Number(asdf.dataProc || 0));
    if (asdfMax > 0) return asdfMax;

    return 3;
  }

  function collectPanDevices(state) {
    const devices = [];
    const pushFrom = (listKey, catLabel) => {
      const arr = Array.isArray(state?.[listKey]) ? state[listKey] : [];
      arr.forEach((it, idx) => {
        if (!it || !it.name) return;
        // Skip purely mundane non-electronic items only if obvious, keep weapons/armor/augs/vehicles/electronics
        if (listKey === "gear" && /fake\s*sin|credstick|license/i.test(String(it.name))) return;
        devices.push({
          listKey,
          idx,
          catLabel,
          name: it.name,
          slaved: Boolean(it.slavedToPan),
          wireless: it.bricked ? false : (it.wireless !== false),
          bricked: Boolean(it.bricked)
        });
      });
    };

    pushFrom("weapons", "Weapon");
    pushFrom("armors", "Armor");
    pushFrom("augmentations", "Aug");
    pushFrom("gear", "Gear");
    pushFrom("vehicles", "Vehicle");
    return devices;
  }

  // --------------------------------------------------------------------------
  // ACTIONS
  // --------------------------------------------------------------------------
  function togglePanel() {
    isExpanded = !isExpanded;
    AppStore.update(() => {});
  }

  function setTab(tab) {
    activeTab = ["pan", "noise", "trace", "perception"].includes(tab) ? tab : "pan";
    AppStore.update(() => {});
  }

  function toggleSilent() {
    AppStore.update(st => {
      const ps = ensurePanState(st);
      ps.silentRunning = !ps.silentRunning;
    });
  }

  function toggleMasterBricked() {
    AppStore.update(st => {
      const ps = ensurePanState(st);
      ps.masterBricked = !ps.masterBricked;
    });
  }

  function toggleDeviceSlave(listKey, idx) {
    AppStore.update(st => {
      const it = st?.[listKey]?.[idx];
      if (!it) return;
      it.slavedToPan = !it.slavedToPan;
    });
  }

  function toggleDeviceWireless(listKey, idx) {
    AppStore.update(st => {
      const it = st?.[listKey]?.[idx];
      if (!it || it.bricked) return;
      it.wireless = (it.wireless === false) ? true : false;
    });
  }

  function toggleDeviceBricked(listKey, idx) {
    AppStore.update(st => {
      const it = st?.[listKey]?.[idx];
      if (!it) return;
      if (!it.bricked) {
        it._prevWireless = (it.wireless !== false);
        it.bricked = true;
        it.wireless = false;
      } else {
        it.bricked = false;
        it.wireless = (it._prevWireless !== false);
        delete it._prevWireless;
      }
    });
  }

  function setNoiseField(field, value) {
    AppStore.update(st => {
      const ps = ensurePanState(st);
      if (field === "gridMode") {
        ps.gridMode = GRID_OPTIONS.some(g => g.id === value) ? value : "same";
      } else {
        const n = parseInt(value, 10);
        ps[field] = isNaN(n) ? 0 : Math.max(0, Math.min(12, n));
      }
      // Sync net noise + grid penalty into live matrixNoise so pools update immediately
      const nb = computeNoiseBreakdown(st, null);
      st.matrixNoise = nb.netNoise + nb.gridPenalty;
    });
  }

  function modNoiseField(field, delta) {
    AppStore.update(st => {
      const ps = ensurePanState(st);
      const cur = Number(ps[field] || 0);
      ps[field] = Math.max(0, Math.min(12, cur + (Number(delta) || 0)));
      const nb = computeNoiseBreakdown(st, null);
      st.matrixNoise = nb.netNoise + nb.gridPenalty;
    });
  }

  function modHostileMarks(delta) {
    AppStore.update(st => {
      const ps = ensurePanState(st);
      ps.hostileMarks = Math.max(0, Math.min(3, Number(ps.hostileMarks || 0) + (Number(delta) || 0)));
    });
  }

  function setHostileSource(val) {
    AppStore.update(st => {
      const ps = ensurePanState(st);
      ps.hostileSource = String(val || "");
    });
  }

  function removeMarkTarget(idx) {
    AppStore.update(st => {
      if (Array.isArray(st.matrixMarks) && idx >= 0 && idx < st.matrixMarks.length) {
        st.matrixMarks.splice(idx, 1);
      }
    });
  }

  function triggerForcedReboot() {
    AppStore.update(st => {
      const ps = ensurePanState(st);
      st.overwatchScore = 0;
      if (st.cyberdeck) st.cyberdeck.overwatchScore = 0;
      ps.hostileMarks = 0;
      ps.silentRunning = false;
      st.vrMode = "ar";
    });
  }

  // --------------------------------------------------------------------------
  // RENDER
  // --------------------------------------------------------------------------
  function renderPanel(state, sheet) {
    const st = state || {};
    const ps = ensurePanState(st);
    const mx = sheet?.matrix || {};
    const asdf = mx.asdf || { attack: 0, sleaze: 0, dataProc: 0, firewall: 0 };
    const dr = resolveMasterDeviceRating(st, sheet);
    const maxSlaved = dr * 3;
    const devices = collectPanDevices(st);
    const slavedCount = devices.filter(d => d.slaved).length;
    const brickedCount = devices.filter(d => d.bricked).length;
    const nb = computeNoiseBreakdown(st, sheet);

    const wil = Number(sheet?.attrs?.WIL?.total ?? 1);
    const fw = Number(asdf.firewall ?? 0);
    const dumpshockPool = wil + fw;
    const vrMode = String(mx.vrMode || st.vrMode || "ar").toLowerCase();
    const dumpshockDmg = vrMode === "hotsim" ? "6P (Hot-Sim)" : (vrMode === "coldsim" ? "6S (Cold-Sim)" : "None (AR Safe)");
    const hostileMarks = Number(ps.hostileMarks || 0);
    const traceRisk = hostileMarks >= 2;
    const percPool = Number(mx.matrixActions?.matrixPerception?.pool ?? 0);
    const percLimit = Number(mx.matrixActions?.matrixPerception?.limit ?? asdf.dataProc ?? 0);

    return `
      <div class="pt-3 mt-3 border-t md-divider space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <button type="button" onclick="SR5PanMatrixView.togglePanel()" data-tip="Expand or collapse PAN, Wireless/Bricked, Noise/Grid, Trace/Dumpshock &amp; Matrix Perception tools." class="flex items-center gap-2 text-left bg-transparent border-0 cursor-pointer p-0 text-inherit min-w-0">
            <span class="md-icon-btn w-6 h-6 mono text-xs font-bold shrink-0">${isExpanded ? "v" : ">"}</span>
            <div class="min-w-0">
              <span class="md-overline block leading-tight">PAN, Noise &amp; Matrix Defense</span>
              <div class="text-sm font-bold leading-snug">Slaved Gear, Grid Noise, Trace &amp; Perception</div>
            </div>
          </button>
          <div class="flex flex-wrap items-center gap-2 mono text-sm shrink-0">
            ${ps.masterBricked ? '<span class="md-badge-error px-3 py-1.5 font-bold">MASTER BRICKED</span>' : ''}
            ${brickedCount > 0 ? `<span class="md-badge-error px-3 py-1.5 font-bold">${brickedCount} Bricked</span>` : ''}
            ${traceRisk ? `<span tabindex="0" class="md-badge-error px-3 py-1.5 font-bold" data-tip="2+ hostile Marks allow Trace Icon physical GPS lock!">TRACE (${hostileMarks}M)</span>` : ''}
            <span tabindex="0" class="${nb.totalMatrixPenalty > 0 ? 'md-badge-tertiary' : 'md-badge-secondary'} px-3 py-1.5 font-bold" data-tip="Net Noise (${nb.netNoise}) + Grid (${nb.gridPenalty}) + Silent (${nb.silentPenalty})">Pen -${nb.totalMatrixPenalty}d6</span>
          </div>
        </div>

        ${isExpanded ? `
          <div class="flex flex-wrap gap-1.5">
            ${[
              { id: "pan", label: `PAN (${slavedCount}/${maxSlaved})`, tip: "Manage Master device, Slaved gear, Silent Running & 1-click Bricked state." },
              { id: "noise", label: `Noise (-${nb.netNoise + nb.gridPenalty})`, tip: "Calculate Distance, Spam/Static, Shielding & Cross-Grid penalties minus Noise Reduction." },
              { id: "trace", label: `Trace (${hostileMarks}M)`, tip: "Track hostile Marks on your Persona, GPS Trace alerts & Dumpshock resistance." },
              { id: "perception", label: "Perception (1-5+)", tip: "SR5 Matrix Perception 1-5+ Hits lookup table." }
            ].map(t => `
              <button type="button" onclick="SR5PanMatrixView.setTab('${t.id}')" data-tip="${esc(t.tip)}" class="md-chip py-0.5 px-2.5 text-xs ${activeTab === t.id ? 'selected' : ''}">
                ${activeTab === t.id ? '<span>&#10003;</span>' : ''}<span>${esc(t.label)}</span>
              </button>
            `).join("")}
          </div>

          ${activeTab === "pan" ? `
            <div class="md-card-inner p-3 space-y-2.5 text-xs mono">
              <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b md-divider">
                <div class="min-w-0">
                  <div class="font-bold truncate" style="color: var(--md-primary);">${esc(mx.isTechnomancer ? "Living Persona" : (mx.deckModel || "Commlink / Cyberdeck"))}</div>
                  <div class="md-body-sm">DR ${dr} | FW ${fw} | Slaved: <b style="color: ${slavedCount > maxSlaved ? 'var(--md-error)' : 'var(--md-on-surface)'};">${slavedCount}/${maxSlaved}</b></div>
                </div>
                <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button type="button" onclick="SR5PanMatrixView.toggleSilent()" data-tip="Running Silent hides your icon (opposed vs Matrix Perception) but imposes -2 dice to all Matrix actions." class="md-chip py-0.5 px-2 text-xs ${ps.silentRunning ? 'selected' : ''}">
                    ${ps.silentRunning ? '&#10003; Silent (-2)' : 'Silent: Off'}
                  </button>
                  <button type="button" onclick="SR5PanMatrixView.toggleMasterBricked()" data-tip="Mark Master Commlink/Cyberdeck as Bricked (unusable until repaired)." class="${ps.masterBricked ? 'md-btn-error' : 'md-btn-outlined'} py-0.5 px-2 text-xs">
                    ${ps.masterBricked ? 'Master: BRICKED' : 'Brick Master'}
                  </button>
                </div>
              </div>

              ${slavedCount > maxSlaved ? `
                <div class="md-badge-error px-2.5 py-1.5 rounded-lg font-semibold">
                  PAN Limit Exceeded: ${slavedCount}/${maxSlaved} devices slaved (max DR x 3). Unslave excess gear.
                </div>
              ` : ''}

              ${devices.length ? `
                <div class="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  ${devices.map(dev => `
                    <div class="md-card-high px-2.5 py-1.5 rounded-lg flex flex-wrap items-center justify-between gap-2" style="${dev.bricked ? 'outline: 1px solid var(--md-error);' : ''}">
                      <div class="min-w-0 flex-1">
                        <span class="font-semibold ${dev.bricked ? 'line-through opacity-75' : ''}">${esc(dev.name)}</span>
                        <span class="md-body-sm ml-1">[${esc(dev.catLabel)}]</span>
                      </div>
                      <div class="flex items-center gap-1 shrink-0">
                        <button type="button" onclick="SR5PanMatrixView.toggleDeviceSlave('${dev.listKey}', ${dev.idx})" data-tip="Slave device to Master PAN so it defends with Master Firewall (${fw}) and DR (${dr})." class="md-chip py-0 px-2 text-[11px] ${dev.slaved ? 'selected' : ''}" style="height:24px;">
                          ${dev.slaved ? 'Slaved' : 'Slave'}
                        </button>
                        <button type="button" onclick="SR5PanMatrixView.toggleDeviceWireless('${dev.listKey}', ${dev.idx})" ${dev.bricked ? 'disabled' : ''} data-tip="Toggle wireless radio ON/OFF (live updates wireless bonuses on Play Sheet)." class="md-chip py-0 px-2 text-[11px] ${dev.wireless ? 'selected' : ''}" style="height:24px;">
                          ${dev.wireless ? 'WiFi ON' : 'WiFi OFF'}
                        </button>
                        <button type="button" onclick="SR5PanMatrixView.toggleDeviceBricked('${dev.listKey}', ${dev.idx})" data-tip="1-click Bricked state: disables wireless bonuses immediately until repaired." class="${dev.bricked ? 'md-btn-error' : 'md-btn-outlined'} py-0 px-2 text-[11px]" style="height:24px;">
                          ${dev.bricked ? 'BRICKED' : 'Brick'}
                        </button>
                      </div>
                    </div>
                  `).join("")}
                </div>
              ` : '<div class="md-body-sm">No wireless-capable gear, weapons, armor or augmentations found.</div>'}
            </div>
          ` : ''}

          ${activeTab === "noise" ? `
            <div class="md-card-inner p-3 space-y-2.5 text-xs mono">
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label class="block min-w-0" data-tip="Distance to target icon (SR5 p.230).">
                  <span class="md-overline block text-[10px] mb-0.5">Distance Noise</span>
                  <select onchange="SR5PanMatrixView.setNoiseField('distanceNoise', this.value)" class="md-select w-full py-1 text-xs mono">
                    ${DIST_OPTIONS.map(o => `<option value="${o.val}" ${nb.dist === o.val ? 'selected' : ''}>${esc(o.label)}</option>`).join("")}
                  </select>
                </label>

                <label class="block min-w-0" data-tip="Physical wireless-inhibiting barrier or Faraday shielding.">
                  <span class="md-overline block text-[10px] mb-0.5">Shielding / Barrier</span>
                  <select onchange="SR5PanMatrixView.setNoiseField('barrierNoise', this.value)" class="md-select w-full py-1 text-xs mono">
                    ${BARRIER_OPTIONS.map(o => `<option value="${o.val}" ${nb.barrier === o.val ? 'selected' : ''}>${esc(o.label)}</option>`).join("")}
                  </select>
                </label>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div class="md-card-high px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2" data-tip="Spam Zone (crowded urban ads) or Static Zone (Barrens/wilderness) rating.">
                  <span>Spam / Static</span>
                  <div class="flex items-center gap-1">
                    <button type="button" onclick="SR5PanMatrixView.modNoiseField('zoneNoise', -1)" class="md-icon-btn w-6 h-6 text-xs">-</button>
                    <span class="w-6 text-center font-bold">+${nb.zone}</span>
                    <button type="button" onclick="SR5PanMatrixView.modNoiseField('zoneNoise', 1)" class="md-icon-btn w-6 h-6 text-xs">+</button>
                  </div>
                </div>

                <div class="md-card-high px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2" data-tip="Extra manual Noise Reduction (e.g. directional antennae, custom mod).">
                  <span>Extra NR</span>
                  <div class="flex items-center gap-1">
                    <button type="button" onclick="SR5PanMatrixView.modNoiseField('manualNR', -1)" class="md-icon-btn w-6 h-6 text-xs">-</button>
                    <span class="w-6 text-center font-bold" style="color: var(--md-primary);">${Number(ps.manualNR || 0)}</span>
                    <button type="button" onclick="SR5PanMatrixView.modNoiseField('manualNR', 1)" class="md-icon-btn w-6 h-6 text-xs">+</button>
                  </div>
                </div>
              </div>

              <div class="flex flex-wrap gap-1.5">
                ${GRID_OPTIONS.map(g => `
                  <button type="button" onclick="SR5PanMatrixView.setNoiseField('gridMode', '${g.id}')" data-tip="${esc(g.tip)}" class="md-chip py-0.5 px-2 text-xs ${ps.gridMode === g.id ? 'selected' : ''}">
                    ${ps.gridMode === g.id ? '&#10003; ' : ''}${esc(g.label)}
                  </button>
                `).join("")}
              </div>

              <div class="md-card-high p-2.5 rounded-lg flex flex-wrap items-center justify-between gap-2">
                <div class="space-y-0.5">
                  <div>Raw Noise <b>${nb.rawNoise}</b> - NR <b style="color: var(--md-primary);">${nb.totalNR}</b> = Net Noise <b style="color: var(--md-error);">-${nb.netNoise}</b> | Grid <b>-${nb.gridPenalty}</b></div>
                  <div class="md-body-sm">Auto NR: ${nb.autoNR.sources.length ? esc(nb.autoNR.sources.join(", ")) : "None detected"} (Synced live to Matrix pools)</div>
                </div>
                <span class="md-badge-primary px-2.5 py-1 font-bold">Total -${nb.netNoise + nb.gridPenalty}d6</span>
              </div>
            </div>
          ` : ''}

          ${activeTab === "trace" ? `
            <div class="md-card-inner p-3 space-y-2.5 text-xs mono">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div class="md-overline text-[10px]">Hostile Marks on Your Persona</div>
                  <div class="text-sm font-bold mt-0.5" style="color: ${traceRisk ? 'var(--md-error)' : 'var(--md-on-surface)'};">${hostileMarks} / 3 Marks</div>
                </div>
                <div class="flex items-center gap-1.5">
                  <button type="button" onclick="SR5PanMatrixView.modHostileMarks(-1)" class="md-icon-btn w-7 h-7 text-xs">-</button>
                  <button type="button" onclick="SR5PanMatrixView.modHostileMarks(1)" class="md-btn-error py-1 px-2.5 text-xs">+1 Mark</button>
                </div>
              </div>

              <input type="text" value="${esc(ps.hostileSource || '')}" onchange="SR5PanMatrixView.setHostileSource(this.value)" placeholder="Attacker / Host / IC name (optional)..." class="md-input w-full py-1 text-xs" />

              ${hostileMarks >= 2 ? `
                <div class="md-badge-error px-3 py-2 rounded-lg font-semibold">
                  ${hostileMarks >= 3
                    ? "CRITICAL (3 Marks): Attacker can Trace Icon (GPS lock), Format Device, Reboot Device, or Control Device!"
                    : "TRACE ICON ALERT (2 Marks): Hostile hacker or Trace IC can lock your exact physical GPS location!"}
                </div>
              ` : `
                <div class="md-body-sm">0-1 Marks: Safe from Trace Icon (requires 2+ hostile Marks on your Persona).</div>
              `}

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t md-divider">
                <div class="md-card-high p-2.5 rounded-lg" data-tip="Dumpshock Damage Resistance Test: Willpower (${wil}) + Firewall (${fw}). Roll physical dice if forcibly disconnected from VR.">
                  <div class="md-overline text-[10px]">Dumpshock Soak (WIL + FW)</div>
                  <div class="text-base font-bold mt-0.5" style="color: var(--md-primary);">${dumpshockPool}d6</div>
                  <div class="md-body-sm">WIL ${wil} + FW ${fw}</div>
                </div>
                <div class="md-card-high p-2.5 rounded-lg" data-tip="Dumpshock deals 6S in Cold-Sim VR, 6P in Hot-Sim VR, or 0 in AR (SR5 p.229).">
                  <div class="md-overline text-[10px]">Dumpshock Biofeedback</div>
                  <div class="text-sm font-bold mt-0.5" style="color: ${vrMode === 'hotsim' ? 'var(--md-error)' : (vrMode === 'coldsim' ? 'var(--md-tertiary)' : 'var(--md-secondary)')};">${dumpshockDmg}</div>
                  <div class="md-body-sm">Mode: ${esc(vrMode.toUpperCase())}</div>
                </div>
              </div>

              <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span class="md-body-sm">Forced reboot clears OS &amp; hostile Marks and drops to AR.</span>
                <button type="button" onclick="SR5PanMatrixView.triggerForcedReboot()" data-tip="Reset Overwatch Score to 0, clear hostile Marks, turn off Silent Running, and drop to AR." class="md-btn-tonal py-1 px-3 text-xs">
                  Forced Reboot / Jack Out
                </button>
              </div>
            </div>
          ` : ''}

          ${activeTab === "perception" ? `
            <div class="md-card-inner p-3 space-y-2 text-xs">
              <div class="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b md-divider mono">
                <span class="md-overline">Matrix Perception (SR5 p.235)</span>
                <span class="md-badge-primary px-2.5 py-0.5 font-bold" data-tip="Computer + INT [Data Processing] adjusted for current Noise &amp; modifiers.">Pool ${percPool}d6 [Lim ${percLimit}]</span>
              </div>
              <div class="space-y-1.5">
                ${PERCEPTION_TABLE.map(row => `
                  <div class="md-card-high px-2.5 py-2 rounded-lg flex items-start gap-2.5">
                    <span class="md-badge-secondary px-2 py-0.5 mono font-bold shrink-0">${esc(row.hits)}</span>
                    <div class="min-w-0">
                      <div class="font-semibold">${esc(row.title)}</div>
                      <div class="md-body-sm">${esc(row.detail)}</div>
                    </div>
                  </div>
                `).join("")}
              </div>
            </div>
          ` : ''}
        ` : ''}
      </div>
    `;
  }

  return {
    renderPanel,
    computeNoiseBreakdown,
    resolveMasterDeviceRating,
    togglePanel,
    setTab,
    toggleSilent,
    toggleMasterBricked,
    toggleDeviceSlave,
    toggleDeviceWireless,
    toggleDeviceBricked,
    setNoiseField,
    modNoiseField,
    modHostileMarks,
    setHostileSource,
    triggerForcedReboot,
    removeMarkTarget
  };
})();
