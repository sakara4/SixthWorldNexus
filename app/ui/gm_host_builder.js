/**
 * SIXTH WORLD NEXUS UI - PHASE 3: MATRIX HOST ARCHITECTURE BUILDER v2 (window.SR5GMHostBuilder)
 * Interactive inline-SVG node map with Subsystem nodes, Device/File linking,
 * Live Security Engine countermeasure sync, Nested Sub-Host links, SR5 WAN Mark
 * propagation alerts, and per-node Matrix Damage / Repair tracking.
 */
window.SR5GMHostBuilder = (function() {
  const STORAGE_KEY = "chummernext_gm_hosts_v1";

  const IC_CATALOG = {
    "Patrol IC":   { limit: "dataProc", effect: "Scans icons (Matrix Perception) to spot intruders & Silent icons; alerts Spider/Host." },
    "Probe IC":    { limit: "attack",   effect: "Places Host Marks on intruder persona (enables Track/Scramble/Killer combos)." },
    "Tar Baby IC": { limit: "attack",   effect: "Link-Locks intruder persona (cannot Jack Out without opposed test) or adds Mark." },
    "Track IC":    { limit: "dataProc", effect: "Requires 2+ Host Marks: locks intruder's exact physical GPS coordinates!" },
    "Acid IC":     { limit: "attack",   effect: "Reduces target's Firewall by 1 per net hit (or deals Matrix dmg if FW 0)." },
    "Binder IC":   { limit: "attack",   effect: "Reduces target's Data Processing by 1 per net hit." },
    "Jammer IC":   { limit: "attack",   effect: "Reduces target's Attack rating by 1 per net hit." },
    "Marker IC":   { limit: "attack",   effect: "Reduces target's Sleaze rating by 1 per net hit." },
    "Scramble IC": { limit: "attack",   effect: "Requires 3 Marks: forces instant Reboot & Dumpshock on target persona." },
    "Killer IC":   { limit: "attack",   effect: "Deals Attack + net hits (+2/Mark) Matrix damage directly to deck/persona." },
    "Sparky IC":   { limit: "attack",   effect: "Deals Matrix damage + Stun Biofeedback (even in Cold-Sim VR)." },
    "Blaster IC":  { limit: "attack",   effect: "Link-Locks target AND deals Stun Biofeedback + Matrix damage." },
    "Black IC":    { limit: "attack",   effect: "LETHAL: Link-Locks + Physical Biofeedback (Hot-Sim) + Matrix damage!" }
  };

  const ASDF_PRESETS = {
    balanced: { label: "Balanced",     offsets: { attack: 0, sleaze: 1, dataProc: 2, firewall: 3 } },
    combat:   { label: "Lethal IC",    offsets: { attack: 3, sleaze: 0, dataProc: 1, firewall: 2 } },
    tracker:  { label: "Surveillance", offsets: { attack: 1, sleaze: 2, dataProc: 3, firewall: 0 } },
    fortress: { label: "Fortress",     offsets: { attack: 2, sleaze: 0, dataProc: 1, firewall: 3 } }
  };

  const SEC_LINKS = [
    { id: "",          label: "None (Standalone)" },
    { id: "maglocks",  label: "Security: Maglock Lockdown" },
    { id: "turrets",   label: "Security: Automated Turrets / Drones" },
    { id: "hostIC",    label: "Security: Host Combat IC" },
    { id: "gasVents",  label: "Security: Neuro-Stun / Gas Vents" },
    { id: "jammer",    label: "Security: Area Signal Jammer (+4 Noise)" }
  ];

  const DEFAULT_HOSTS = [
    {
      id: "host_renraku_r6",
      name: "Renraku R&D Sculpted Host",
      sculpt: "Zen Digital Pagoda // Red Torii Gates",
      rating: 6,
      asdf: { attack: 7, sleaze: 6, dataProc: 8, firewall: 9 },
      subsystems: [
        { id: "sub_surv",   name: "Surveillance Grid", status: "Online", linkedSec: "",         matrixDmg: 0 },
        { id: "sub_access", name: "Access Control",    status: "Online", linkedSec: "maglocks", matrixDmg: 0 },
        { id: "sub_def",    name: "Defense Turrets",   status: "Online", linkedSec: "turrets",  matrixDmg: 0 },
        { id: "sub_vault",  name: "R&D Data Vault",    status: "Online", linkedSec: "",         matrixDmg: 0 }
      ],
      slavedDevices: [
        { name: "Main Lobby Security Cameras (4x)", type: "Camera",   rating: 3, status: "Online", subsystemId: "sub_surv",   matrixDmg: 0 },
        { name: "Cleanroom Maglock Doors",          type: "Maglock",  rating: 5, status: "Online", subsystemId: "sub_access", matrixDmg: 0 },
        { name: "Executive Biometric Elevator",     type: "Elevator", rating: 4, status: "Online", subsystemId: "sub_access", matrixDmg: 0 },
        { name: "Loading Bay Pop-Up Turrets",       type: "Turret",   rating: 4, status: "Online", subsystemId: "sub_def",    matrixDmg: 0 }
      ],
      icQueue: ["Patrol IC", "Tar Baby IC", "Track IC", "Killer IC", "Black IC"],
      paydataFiles: [
        { name: "Prototype_Cyberlimb_Schematics.enc", protection: 6, dataBomb: 4, value: 12000, status: "Encrypted", subsystemId: "sub_vault" },
        { name: "Facility_Patrol_Roster.dat",         protection: 3, dataBomb: 0, value: 2500,  status: "Encrypted", subsystemId: "sub_surv" }
      ],
      linkedHostIds: ["host_ares_r9"],
      notes: "Security Spider checks Patrol IC logs every 3 turns. Direct-wire access available via rooftop junction box."
    },
    {
      id: "host_stuffer_r2",
      name: "Stuffer Shack Local Node",
      sculpt: "Neon Vending Aisles & Floating Logos",
      rating: 2,
      asdf: { attack: 2, sleaze: 3, dataProc: 4, firewall: 5 },
      subsystems: [
        { id: "sub_pos",  name: "POS & Cameras",  status: "Online", linkedSec: "",         matrixDmg: 0 },
        { id: "sub_door", name: "Backroom Locks", status: "Online", linkedSec: "maglocks", matrixDmg: 0 }
      ],
      slavedDevices: [
        { name: "Counter POS & Cameras", type: "Camera",  rating: 2, status: "Online", subsystemId: "sub_pos",  matrixDmg: 0 },
        { name: "Backroom Maglock",      type: "Maglock", rating: 2, status: "Online", subsystemId: "sub_door", matrixDmg: 0 }
      ],
      icQueue: ["Patrol IC", "Probe IC"],
      paydataFiles: [
        { name: "Delivery_Manifest_Redmond.log", protection: 2, dataBomb: 0, value: 800, status: "Encrypted", subsystemId: "sub_pos" }
      ],
      linkedHostIds: ["host_renraku_r6"],
      notes: "Public grid accessible; slow automated alert to Knight Errant."
    },
    {
      id: "host_ares_r9",
      name: "Ares Zero-Zone Vault Host",
      sculpt: "Obsidian Military Citadel in Orbit",
      rating: 9,
      asdf: { attack: 12, sleaze: 9, dataProc: 10, firewall: 11 },
      subsystems: [
        { id: "sub_grid",   name: "Vault Laser Grid", status: "Online", linkedSec: "maglocks", matrixDmg: 0 },
        { id: "sub_htr",    name: "HTR & Jammer Hub", status: "Online", linkedSec: "jammer",   matrixDmg: 0 },
        { id: "sub_black",  name: "Black-Budget Core",status: "Online", linkedSec: "",         matrixDmg: 0 }
      ],
      slavedDevices: [
        { name: "Vault Laser Grid & Sensors", type: "Sensor",  rating: 6, status: "Online", subsystemId: "sub_grid", matrixDmg: 0 },
        { name: "Heavy Blast Door Maglock",   type: "Maglock", rating: 6, status: "Online", subsystemId: "sub_grid", matrixDmg: 0 },
        { name: "Automated HTR Beacon",       type: "Alarm",   rating: 6, status: "Online", subsystemId: "sub_htr",  matrixDmg: 0 }
      ],
      icQueue: ["Patrol IC", "Probe IC", "Tar Baby IC", "Track IC", "Black IC", "Scramble IC"],
      paydataFiles: [
        { name: "Project_Excalibur_BlackBudget.enc", protection: 9, dataBomb: 6, value: 45000, status: "Encrypted", subsystemId: "sub_black" }
      ],
      linkedHostIds: [],
      notes: "Active demi-GOD & twin Spiders on shift. Triggers immediate Zone AAA HTR dispatch on Track IC lock."
    }
  ];

  let hosts = JSON.parse(JSON.stringify(DEFAULT_HOSTS));
  let selectedId = hosts[0].id;
  let navStack = []; // Breadcrumb stack when jumping between linked Sub-Hosts
  let selectedNode = null; // { type: 'sub'|'dev'|'file'|'ic', idx: number }
  let swapSlot = null;

  let draftSub  = { name: "", linkedSec: "" };
  let draftDev  = { name: "", type: "Camera", rating: 3, subsystemId: "core" };
  let draftIc   = "Killer IC";
  let draftFile = { name: "", protection: 4, dataBomb: 0, value: 5000, subsystemId: "core" };
  let draftLinkHostId = "";

  function normalizeHost(h) {
    if (!h || typeof h !== "object") return h;
    if (!Array.isArray(h.subsystems)) {
      h.subsystems = [
        { id: "sub_access", name: "Access Control",    status: "Online", linkedSec: "maglocks", matrixDmg: 0 },
        { id: "sub_surv",   name: "Surveillance Grid", status: "Online", linkedSec: "",         matrixDmg: 0 },
        { id: "sub_def",    name: "Defense Turrets",   status: "Online", linkedSec: "turrets",  matrixDmg: 0 }
      ];
    }
    h.subsystems.forEach(s => {
      if (!s.status) s.status = "Online";
      if (s.linkedSec === undefined) s.linkedSec = "";
      if (s.matrixDmg === undefined) s.matrixDmg = 0;
    });
    if (!Array.isArray(h.slavedDevices)) h.slavedDevices = [];
    h.slavedDevices.forEach(d => {
      if (!d.subsystemId) {
        if (/maglock|elevator/i.test(d.type || d.name || "")) d.subsystemId = h.subsystems[0]?.id || "core";
        else if (/camera|sensor/i.test(d.type || d.name || "")) d.subsystemId = h.subsystems[1]?.id || "core";
        else if (/turret|drone/i.test(d.type || d.name || "")) d.subsystemId = h.subsystems[2]?.id || "core";
        else d.subsystemId = "core";
      }
      if (d.matrixDmg === undefined) d.matrixDmg = 0;
    });
    if (!Array.isArray(h.paydataFiles)) h.paydataFiles = [];
    h.paydataFiles.forEach(f => {
      if (!f.subsystemId) f.subsystemId = "core";
    });
    if (!Array.isArray(h.icQueue)) h.icQueue = ["Patrol IC"];
    if (!Array.isArray(h.linkedHostIds)) h.linkedHostIds = [];
    return h;
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          hosts = parsed.map(normalizeHost);
          selectedId = hosts[0].id;
        }
      }
    } catch (_) {}
  }

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(hosts)); } catch (_) {}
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

  function getActiveHost() {
    return hosts.find(h => h.id === selectedId) || hosts[0];
  }

  function selectHost(idx) {
    if (hosts[idx]) {
      selectedId = hosts[idx].id;
      navStack = [];
      selectedNode = null;
      swapSlot = null;
      rerender();
    }
  }

  function jumpToLinkedHost(targetHostId) {
    const cur = getActiveHost();
    const tgt = hosts.find(h => h.id === targetHostId);
    if (!tgt || tgt.id === cur?.id) return;
    if (cur) navStack.push({ id: cur.id, name: cur.name });
    selectedId = tgt.id;
    selectedNode = null;
    swapSlot = null;
    rerender();
  }

  function navBack() {
    const prev = navStack.pop();
    if (!prev) return;
    if (hosts.some(h => h.id === prev.id)) {
      selectedId = prev.id;
      selectedNode = null;
      rerender();
    }
  }

  function selectNode(type, idx) {
    if (selectedNode && selectedNode.type === type && selectedNode.idx === idx) {
      selectedNode = null;
    } else {
      selectedNode = { type, idx: Number(idx) };
    }
    rerender();
  }

  function clearSelectedNode() {
    selectedNode = null;
    rerender();
  }

  function createNewHost() {
    const h = normalizeHost({
      id: "host_" + Date.now(),
      name: "New Corporate Host (R5)",
      sculpt: "Minimalist Glass Tower",
      rating: 5,
      asdf: { attack: 5, sleaze: 6, dataProc: 7, firewall: 8 },
      subsystems: [
        { id: "sub_" + Date.now() + "_1", name: "Access Control",    status: "Online", linkedSec: "maglocks", matrixDmg: 0 },
        { id: "sub_" + Date.now() + "_2", name: "Surveillance Grid", status: "Online", linkedSec: "",         matrixDmg: 0 }
      ],
      slavedDevices: [],
      icQueue: ["Patrol IC", "Tar Baby IC", "Killer IC"],
      paydataFiles: [{ name: "Encrypted_Dossier.dat", protection: 5, dataBomb: 0, value: 4000, status: "Encrypted", subsystemId: "core" }],
      linkedHostIds: [],
      notes: ""
    });
    hosts.unshift(h);
    selectedId = h.id;
    navStack = [];
    selectedNode = null;
    rerender();
  }

  function deleteHost(idx) {
    if (hosts.length <= 1) return;
    const removed = hosts.splice(idx, 1)[0];
    if (removed) {
      hosts.forEach(h => {
        h.linkedHostIds = (h.linkedHostIds || []).filter(id => id !== removed.id);
      });
      if (removed.id === selectedId) selectedId = hosts[0].id;
    }
    selectedNode = null;
    rerender();
  }

  function cloneHost(idx) {
    const src = hosts[idx];
    if (!src) return;
    const copy = normalizeHost(JSON.parse(JSON.stringify(src)));
    copy.id = "host_" + Date.now();
    copy.name = `${src.name} (Copy)`;
    hosts.splice(idx + 1, 0, copy);
    selectedId = copy.id;
    selectedNode = null;
    if (window.SR5Toast) window.SR5Toast.success(`Cloned host '${src.name}'.`);
    rerender();
  }

  function setHostField(field, val) {
    const h = getActiveHost();
    if (!h) return;
    if (field === "rating") {
      const oldR = Number(h.rating || 5);
      const newR = Math.max(1, Math.min(12, parseInt(val, 10) || 1));
      const delta = newR - oldR;
      h.rating = newR;
      h.asdf = {
        attack: Math.max(1, Number(h.asdf.attack || oldR) + delta),
        sleaze: Math.max(1, Number(h.asdf.sleaze || oldR) + delta),
        dataProc: Math.max(1, Number(h.asdf.dataProc || oldR) + delta),
        firewall: Math.max(1, Number(h.asdf.firewall || oldR) + delta)
      };
      rerender();
    } else {
      h[field] = String(val ?? "");
      save();
    }
  }

  function applyAsdfPreset(presetKey) {
    const h = getActiveHost();
    const p = ASDF_PRESETS[presetKey];
    if (!h || !p) return;
    const r = Number(h.rating || 5);
    h.asdf = {
      attack: r + p.offsets.attack,
      sleaze: r + p.offsets.sleaze,
      dataProc: r + p.offsets.dataProc,
      firewall: r + p.offsets.firewall
    };
    swapSlot = null;
    rerender();
  }

  function swapAsdf(slot) {
    const h = getActiveHost();
    if (!h) return;
    if (!swapSlot) { swapSlot = slot; rerender(); }
    else {
      const tmp = h.asdf[swapSlot];
      h.asdf[swapSlot] = h.asdf[slot];
      h.asdf[slot] = tmp;
      swapSlot = null;
      rerender();
    }
  }

  function setDraft(group, field, val) {
    if (group === "sub") draftSub[field] = String(val ?? "");
    else if (group === "dev") draftDev[field] = field === "rating" ? Math.max(1, Math.min(6, parseInt(val, 10) || 1)) : String(val ?? "");
    else if (group === "ic") draftIc = String(val || "Patrol IC");
    else if (group === "file") draftFile[field] = ["protection", "dataBomb", "value"].includes(field) ? Math.max(0, parseInt(val, 10) || 0) : String(val ?? "");
    else if (group === "linkHost") draftLinkHostId = String(val || "");
  }

  // --- SUBSYSTEMS ---
  function addSubsystem() {
    const h = getActiveHost();
    if (!h) return;
    h.subsystems = h.subsystems || [];
    h.subsystems.push({
      id: "sub_" + Date.now(),
      name: (draftSub.name || "").trim() || `Subsystem #${h.subsystems.length + 1}`,
      status: "Online",
      linkedSec: draftSub.linkedSec || "",
      matrixDmg: 0
    });
    draftSub.name = "";
    rerender();
  }

  function syncSubsystemToSecurity(sub) {
    if (!sub || !sub.linkedSec || !window.SR5GMSecurityEngine?.setCountermeasureState) return;
    const isOffline = sub.status === "Spoofed / Off";
    window.SR5GMSecurityEngine.setCountermeasureState(
      sub.linkedSec,
      !isOffline,
      `Matrix Link (${sub.name}): ${isOffline ? "DISABLED via Host Override" : "Restored Online"}`
    );
  }

  function cycleSubsystemStatus(idx) {
    const h = getActiveHost();
    const s = h?.subsystems?.[idx];
    if (!s) return;
    const states = ["Online", "Marked", "Spoofed / Off"];
    s.status = states[(states.indexOf(s.status) + 1) % states.length];
    syncSubsystemToSecurity(s);
    rerender();
  }

  function setSubsystemSecLink(idx, secId) {
    const h = getActiveHost();
    const s = h?.subsystems?.[idx];
    if (!s) return;
    s.linkedSec = String(secId || "");
    rerender();
  }

  function modNodeMatrixDmg(type, idx, delta) {
    const h = getActiveHost();
    const target = type === "sub" ? h?.subsystems?.[idx] : h?.slavedDevices?.[idx];
    if (!target) return;
    const maxCm = type === "sub" ? (8 + Math.ceil((h.rating || 5) / 2)) : (8 + Math.ceil((target.rating || 3) / 2));
    if (delta <= -99) {
      target.matrixDmg = 0;
      if (target.status === "Spoofed / Off") {
        target.status = "Online";
        if (type === "sub") syncSubsystemToSecurity(target);
      }
    } else {
      target.matrixDmg = Math.max(0, Math.min(maxCm, Number(target.matrixDmg || 0) + Number(delta || 0)));
      if (target.matrixDmg >= maxCm) {
        target.status = "Spoofed / Off";
        if (type === "sub") syncSubsystemToSecurity(target);
      }
    }
    rerender();
  }

  function removeSubsystem(idx) {
    const h = getActiveHost();
    const sub = h?.subsystems?.[idx];
    if (!sub) return;
    const remId = sub.id;
    h.subsystems.splice(idx, 1);
    (h.slavedDevices || []).forEach(d => { if (d.subsystemId === remId) d.subsystemId = "core"; });
    (h.paydataFiles || []).forEach(f => { if (f.subsystemId === remId) f.subsystemId = "core"; });
    if (selectedNode?.type === "sub") selectedNode = null;
    rerender();
  }

  // --- SLAVED DEVICES ---
  function addSlavedDevice() {
    const h = getActiveHost();
    if (!h) return;
    h.slavedDevices = h.slavedDevices || [];
    h.slavedDevices.push({
      name: (draftDev.name || "").trim() || `${draftDev.type} #${h.slavedDevices.length + 1}`,
      type: draftDev.type || "Device",
      rating: draftDev.rating || 3,
      status: "Online",
      subsystemId: draftDev.subsystemId || "core",
      matrixDmg: 0
    });
    draftDev.name = "";
    rerender();
  }

  function setDeviceSubsystem(idx, subId) {
    const h = getActiveHost();
    if (h?.slavedDevices?.[idx]) {
      h.slavedDevices[idx].subsystemId = String(subId || "core");
      rerender();
    }
  }

  function cycleDeviceStatus(idx) {
    const h = getActiveHost();
    const d = h?.slavedDevices?.[idx];
    if (!d) return;
    const states = ["Online", "Marked", "Spoofed / Off"];
    d.status = states[(states.indexOf(d.status) + 1) % states.length];
    rerender();
  }

  function removeSlavedDevice(idx) {
    const h = getActiveHost();
    if (h?.slavedDevices) {
      h.slavedDevices.splice(idx, 1);
      if (selectedNode?.type === "dev") selectedNode = null;
      rerender();
    }
  }

  // --- PAYDATA FILES ---
  function addPaydataFile() {
    const h = getActiveHost();
    if (!h) return;
    h.paydataFiles = h.paydataFiles || [];
    h.paydataFiles.push({
      name: (draftFile.name || "").trim() || `Paydata_File_${h.paydataFiles.length + 1}.enc`,
      protection: draftFile.protection || 0,
      dataBomb: draftFile.dataBomb || 0,
      value: draftFile.value || 1000,
      status: "Encrypted",
      subsystemId: draftFile.subsystemId || "core"
    });
    draftFile.name = "";
    rerender();
  }

  function setFileSubsystem(idx, subId) {
    const h = getActiveHost();
    if (h?.paydataFiles?.[idx]) {
      h.paydataFiles[idx].subsystemId = String(subId || "core");
      rerender();
    }
  }

  function cycleFileStatus(idx) {
    const h = getActiveHost();
    const f = h?.paydataFiles?.[idx];
    if (!f) return;
    const states = ["Encrypted", "Decrypted", "Stolen"];
    f.status = states[(states.indexOf(f.status) + 1) % states.length];
    rerender();
  }

  function removePaydataFile(idx) {
    const h = getActiveHost();
    if (h?.paydataFiles) {
      h.paydataFiles.splice(idx, 1);
      if (selectedNode?.type === "file") selectedNode = null;
      rerender();
    }
  }

  // --- IC QUEUE ---
  function addIcToQueue() {
    const h = getActiveHost();
    if (!h) return;
    h.icQueue = h.icQueue || [];
    h.icQueue.push(draftIc || "Patrol IC");
    rerender();
  }

  function moveIc(idx, delta) {
    const h = getActiveHost();
    if (!h?.icQueue) return;
    const target = idx + delta;
    if (target < 0 || target >= h.icQueue.length) return;
    const tmp = h.icQueue[idx];
    h.icQueue[idx] = h.icQueue[target];
    h.icQueue[target] = tmp;
    rerender();
  }

  function removeIc(idx) {
    const h = getActiveHost();
    if (h?.icQueue) {
      h.icQueue.splice(idx, 1);
      if (selectedNode?.type === "ic") selectedNode = null;
      rerender();
    }
  }

  function launchIc(idx) {
    const h = getActiveHost();
    const icName = h?.icQueue?.[idx];
    if (!h || !icName || !window.SR5GMOverwatch?.spawnNpcEntry) return;
    const r = Number(h.rating || 5);
    const info = IC_CATALOG[icName] || { limit: "attack", effect: "Host Countermeasure" };
    const dp = Number(h.asdf?.dataProc || r);
    window.SR5GMOverwatch.spawnNpcEntry({
      name: `${icName} [${h.name.slice(0, 18)} R${r}]`,
      plane: "matrix",
      initScore: dp + r + 14,
      baseInit: `${dp + r}+4d6`,
      pool: r * 2,
      armor: r * 2,
      maxPhys: 8 + Math.ceil(r / 2),
      maxStun: 0,
      isGrunt: true,
      notes: `Limit ${h.asdf?.[info.limit] || r} | ${info.effect}`
    });
  }

  // --- LINKED SUB-HOSTS ---
  function addLinkedHost() {
    const h = getActiveHost();
    const tgtId = draftLinkHostId;
    if (!h || !tgtId || tgtId === h.id) return;
    h.linkedHostIds = h.linkedHostIds || [];
    if (!h.linkedHostIds.includes(tgtId)) h.linkedHostIds.push(tgtId);
    draftLinkHostId = "";
    rerender();
  }

  function removeLinkedHost(idx) {
    const h = getActiveHost();
    if (h?.linkedHostIds) { h.linkedHostIds.splice(idx, 1); rerender(); }
  }

  function syncHostToOverwatch() {
    const h = getActiveHost();
    if (!h || !window.SR5GMOverwatch?.setHostRating) return;
    window.SR5GMOverwatch.setHostRating(h.rating);
  }

  function exportJson() {
    const payload = { format: "SixthWorldNexus.Hosts.v2", exportedAt: new Date().toISOString(), hosts };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "sixthworldnexus_hosts.json";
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
        const list = Array.isArray(data.hosts) ? data.hosts : (Array.isArray(data) ? data : []);
        if (!list.length) throw new Error("No hosts array found.");
        list.forEach(item => {
          if (item && item.name) hosts.unshift(normalizeHost({ ...item, id: item.id || ("host_" + Date.now() + Math.random()) }));
        });
        selectedId = hosts[0].id;
        rerender();
      } catch (err) {
        window.SR5Toast ? window.SR5Toast.error("Could not import hosts JSON: " + err.message) : alert("Could not import hosts JSON: " + err.message);
      }
      inputEl.value = "";
    };
    reader.readAsText(file);
  }

  // =========================================================================
  // NIVÅ 4A.1: MATRIX HOST SVG MINDMAP v3 (90° ORTHOGONAL + UNIQUE SHAPES + CANVAS)
  // =========================================================================
  function renderNodeSvg(h) {
    return window.SR5HostMindmap.renderNodeSvg(h, { hosts, selectedNode });
  }

  // Quick Inspector Bar directly under SVG when a node is clicked
  function renderSelectedNodeInspector(h) {
    if (!selectedNode) return "";
    const { type, idx } = selectedNode;
    const r = Number(h.rating || 5);
    const subOpts = (curId, fnCall) => `
      <select onchange="${fnCall}" class="md-select py-1 text-xs mono">
        <option value="core" ${curId === 'core' ? 'selected' : ''}>Linked -> Host Core (Direct)</option>
        ${(h.subsystems || []).map(s => `<option value="${esc(s.id)}" ${curId === s.id ? 'selected' : ''}>Linked -> ${esc(s.name)}</option>`).join("")}
      </select>
    `;

    if (type === "sub" && h.subsystems?.[idx]) {
      const s = h.subsystems[idx];
      const maxCm = 8 + Math.ceil(r / 2);
      const linkedDevs = (h.slavedDevices || []).filter(d => d.subsystemId === s.id);
      const linkedFiles = (h.paydataFiles || []).filter(f => f.subsystemId === s.id);
      const childNames = [...linkedDevs.map(d => d.name), ...linkedFiles.map(f => f.name)];
      return `
        <div class="md-card-high p-3.5 flex flex-wrap items-start justify-between gap-3 text-xs mono" style="outline: 1px solid var(--md-primary);">
          <div class="space-y-1 min-w-0 flex-1">
            <div><span class="md-badge-primary px-2 py-0.5 font-bold mr-1.5">SUBSYSTEM</span><b class="text-sm">${esc(s.name)}</b> <span class="md-badge-secondary px-1.5 py-0.5 ml-1">${esc(s.status)}</span></div>
            <div class="md-body-sm">Matrix CM: <b>${s.matrixDmg || 0}/${maxCm}</b> | Host Defense: <b>${r + h.asdf.firewall}d6</b> | Security Link: <b>${esc(s.linkedSec || 'None')}</b></div>
            ${childNames.length > 0 ? `<div class="md-body-sm">Linked (${childNames.length}): <b>${esc(childNames.join(", "))}</b></div>` : `<div class="md-body-sm">No linked devices or files.</div>`}
          </div>
          <div class="flex flex-wrap items-center gap-1.5 shrink-0">
            <button type="button" onclick="SR5GMHostBuilder.cycleSubsystemStatus(${idx})" class="md-btn-tonal py-1 px-2.5 text-xs">Status: ${esc(s.status)}</button>
            <button type="button" onclick="SR5GMHostBuilder.modNodeMatrixDmg('sub', ${idx}, 2)" class="md-btn-error py-1 px-2 text-xs">+2 Dmg</button>
            <button type="button" onclick="SR5GMHostBuilder.modNodeMatrixDmg('sub', ${idx}, -99)" class="md-btn-outlined py-1 px-2 text-xs">Repair / Reboot</button>
            <button type="button" onclick="SR5GMHostBuilder.clearSelectedNode()" class="md-icon-btn w-7 h-7 text-xs">X</button>
          </div>
        </div>
      `;
    }

    if (type === "dev" && h.slavedDevices?.[idx]) {
      const d = h.slavedDevices[idx];
      const maxCm = 8 + Math.ceil((d.rating || 3) / 2);
      const isMarked = /mark/i.test(String(d.status || ""));
      return `
        <div class="md-card-high p-3.5 flex flex-wrap items-start justify-between gap-3 text-xs mono" style="outline: 1px solid var(--md-primary);">
          <div class="space-y-1 min-w-0 flex-1">
            <div><span class="md-badge-secondary px-2 py-0.5 font-bold mr-1.5">SLAVED DEVICE</span><b class="text-sm">${esc(d.name)}</b> (DR ${d.rating}) ${isMarked ? '<span class="md-badge-tertiary px-1.5 py-0.5 ml-1">WAN MARK ON HOST</span>' : ''}</div>
            <div class="md-body-sm">Matrix CM: <b>${d.matrixDmg || 0}/${maxCm}</b> | Direct Def: <b>${d.rating * 2}d6</b> | WAN Def: <b>${r + h.asdf.firewall}d6</b> | Status: <b>${esc(d.status)}</b></div>
            ${d.notes ? `<div class="md-body-sm">${esc(d.notes)}</div>` : ''}
          </div>
          <div class="flex flex-wrap items-center gap-1.5 shrink-0">
            ${subOpts(d.subsystemId, `SR5GMHostBuilder.setDeviceSubsystem(${idx}, this.value)`)}
            <button type="button" onclick="SR5GMHostBuilder.cycleDeviceStatus(${idx})" class="md-btn-tonal py-1 px-2.5 text-xs">${esc(d.status)}</button>
            <button type="button" onclick="SR5GMHostBuilder.modNodeMatrixDmg('dev', ${idx}, 2)" class="md-btn-error py-1 px-2 text-xs">+2 Dmg</button>
            <button type="button" onclick="SR5GMHostBuilder.modNodeMatrixDmg('dev', ${idx}, -99)" class="md-btn-outlined py-1 px-2 text-xs">Repair</button>
            <button type="button" onclick="SR5GMHostBuilder.clearSelectedNode()" class="md-icon-btn w-7 h-7 text-xs">X</button>
          </div>
        </div>
      `;
    }

    if (type === "file" && h.paydataFiles?.[idx]) {
      const f = h.paydataFiles[idx];
      return `
        <div class="md-card-high p-3.5 flex flex-wrap items-start justify-between gap-3 text-xs mono" style="outline: 1px solid var(--md-tertiary);">
          <div class="space-y-1 min-w-0 flex-1">
            <div><span class="md-badge-tertiary px-2 py-0.5 font-bold mr-1.5">PAYDATA FILE</span><b class="text-sm">${esc(f.name)}</b> <span class="md-badge-secondary px-1.5 py-0.5 ml-1">${esc(f.status)}</span></div>
            <div class="md-body-sm">Protection: <b>R${f.protection}</b> (Crack vs ${f.protection * 2}d6) | Data Bomb: <b>${f.dataBomb > 0 ? `R${f.dataBomb} (${f.dataBomb}d6 Matrix, Disarm vs ${f.dataBomb * 2}d6)` : 'None'}</b> | Value: <b>${Number(f.value || 0).toLocaleString()}&yen;</b></div>
            ${f.notes ? `<div class="md-body-sm">${esc(f.notes)}</div>` : ''}
          </div>
          <div class="flex flex-wrap items-center gap-1.5 shrink-0">
            ${subOpts(f.subsystemId, `SR5GMHostBuilder.setFileSubsystem(${idx}, this.value)`)}
            <button type="button" onclick="SR5GMHostBuilder.cycleFileStatus(${idx})" class="md-btn-tonal py-1 px-2.5 text-xs">${esc(f.status)}</button>
            <button type="button" onclick="SR5GMHostBuilder.clearSelectedNode()" class="md-icon-btn w-7 h-7 text-xs">X</button>
          </div>
        </div>
      `;
    }

    if (type === "ic" && h.icQueue?.[idx]) {
      const icName = h.icQueue[idx];
      const info = IC_CATALOG[icName] || { limit: "attack", effect: "" };
      const icInit = (h.asdf.dataProc || r) + r;
      const icCm = 8 + Math.ceil(r / 2);
      return `
        <div class="md-card-high p-3.5 flex flex-wrap items-start justify-between gap-3 text-xs mono" style="outline: 1px solid var(--md-error);">
          <div class="space-y-1 min-w-0 flex-1">
            <div><span class="md-badge-error px-2 py-0.5 font-bold mr-1.5">IC #${idx + 1}</span><b class="text-sm">${esc(icName)}</b></div>
            <div class="md-body-sm">Attack Pool: <b>${r * 2}d6</b> [Limit ${h.asdf[info.limit] || r}] | Init: <b>${icInit} + 4d6</b> | Matrix CM: <b>${icCm}</b> | Resist: <b>${r + h.asdf.firewall}d6</b></div>
            <div class="md-body-sm">${esc(info.effect)}</div>
          </div>
          <div class="flex flex-wrap items-center gap-1.5 shrink-0">
            <button type="button" onclick="SR5GMHostBuilder.launchIc(${idx})" class="md-btn-error py-1 px-3 text-xs">+ Launch into Matrix</button>
            <button type="button" onclick="SR5GMHostBuilder.clearSelectedNode()" class="md-icon-btn w-7 h-7 text-xs">X</button>
          </div>
        </div>
      `;
    }
    return "";
  }

  function renderPanel(gmState) {
    const h = getActiveHost();
    if (!h) return "";
    const r = Number(h.rating || 5);
    const wanDef = r + Number(h.asdf?.firewall || r);
    const icPool = r * 2;
    const icInit = `${Number(h.asdf?.dataProc || r) + r} + 4d6`;
    const totalPaydata = (h.paydataFiles || []).reduce((s, f) => s + Number(f.value || 0), 0);
    const hasMarkedSlave = (h.slavedDevices || []).some(d => d.status === "Marked");
    const otherHosts = hosts.filter(x => x.id !== h.id && !(h.linkedHostIds || []).includes(x.id));
    const subNameById = (id) => (h.subsystems || []).find(s => s.id === id)?.name || "Host Core";

    return `
      <div class="space-y-5">
        ${navStack.length > 0 ? `
          <div class="md-card p-3 flex flex-wrap items-center justify-between gap-2 text-xs mono" style="outline: 1px solid var(--md-primary);">
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="md-overline">Nested Host Path:</span>
              ${navStack.map(p => `<span class="md-badge-secondary px-2 py-0.5">${esc(p.name)}</span><span>&rarr;</span>`).join("")}
              <span class="md-badge-primary px-2 py-0.5 font-bold">${esc(h.name)}</span>
            </div>
            <button type="button" onclick="SR5GMHostBuilder.navBack()" class="md-btn-tonal py-1 px-3 text-xs">&larr; Back to ${esc(navStack[navStack.length - 1].name)}</button>
          </div>
        ` : ''}

        <div class="gm-split-main">
          <!-- LEFT: ACTIVE HOST ARCHITECTURE WORKSPACE -->
          <div class="min-w-0 space-y-5">
            <section class="md-card p-5 space-y-4">
              <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b md-divider">
                <div>
                  <span class="md-overline">Interactive Matrix Host Architecture</span>
                  <h2 class="md-headline">${esc(h.name)} (Rating ${r})</h2>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                  <button type="button" onclick="SR5GMHostBuilder.syncHostToOverwatch()" class="md-btn-filled py-1.5 px-3">Sync R${r} to GM Overwatch</button>
                  <button type="button" onclick="SR5GMHostBuilder.createNewHost()" class="md-btn-tonal py-1.5 px-3">+ New Host</button>
                </div>
              </div>

              ${hasMarkedSlave ? `
                <div class="md-badge-tertiary px-3.5 py-2 text-xs mono font-semibold">
                  WAN MARK PROPAGATION (SR5 Core p. 233): At least one Slaved Device is Marked - Deckers with a Direct Connection Mark on a Slave automatically gain a Mark on the Master Host Core!
                </div>
              ` : ''}

              <!-- INTERACTIVE INLINE SVG NODE GRAPH -->
              ${renderNodeSvg(h)}

              <!-- CLICKED NODE QUICK INSPECTOR -->
              ${renderSelectedNodeInspector(h)}

              <!-- HOST CORE SETTINGS & ASDF ARRAY -->
              <div class="gm-config-3 text-xs">
                <div class="min-w-0">
                  <label class="md-overline block mb-1">Host Name</label>
                  <input type="text" value="${esc(h.name)}" onchange="SR5GMHostBuilder.setHostField('name', this.value)" class="md-input w-full py-1.5" />
                </div>
                <div class="min-w-0">
                  <label class="md-overline block mb-1">Matrix Sculpting / Theme</label>
                  <input type="text" value="${esc(h.sculpt || '')}" onchange="SR5GMHostBuilder.setHostField('sculpt', this.value)" class="md-input w-full py-1.5" />
                </div>
                <div class="md-card-inner p-2.5 flex items-center justify-between gap-2 mono">
                  <span class="md-overline">Rating (1-12):</span>
                  <input type="number" min="1" max="12" value="${r}" onchange="SR5GMHostBuilder.setHostField('rating', this.value)" class="md-input w-16 py-1 text-center font-bold text-sm" />
                </div>
              </div>

              <!-- ASDF CLICK-TO-SWAP & PRESETS -->
              <div class="md-card-inner p-3.5 space-y-3 text-xs">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="md-overline">Host ASDF Array (Click 2 boxes to swap values)</span>
                  <div class="flex flex-wrap gap-1.5">
                    ${Object.entries(ASDF_PRESETS).map(([k, p]) => `
                      <button type="button" onclick="SR5GMHostBuilder.applyAsdfPreset('${k}')" class="md-btn-outlined py-0.5 px-2.5 text-[11px]">${esc(p.label)}</button>
                    `).join("")}
                  </div>
                </div>
                <div class="gm-grid-4 mono text-center">
                  ${[
                    { k: "attack", label: "ATTACK" },
                    { k: "sleaze", label: "SLEAZE" },
                    { k: "dataProc", label: "DATA PROC" },
                    { k: "firewall", label: "FIREWALL" }
                  ].map(s => `
                    <button type="button" onclick="SR5GMHostBuilder.swapAsdf('${s.k}')"
                      class="${swapSlot === s.k ? 'md-badge-primary' : 'md-card-high'} p-2.5 rounded-xl border-0 cursor-pointer">
                      <div class="md-overline text-[10px]">${s.label}</div>
                      <div class="text-lg font-bold mt-0.5">${h.asdf[s.k]}</div>
                    </button>
                  `).join("")}
                </div>
                <div class="flex flex-wrap items-center justify-between gap-2 mono md-body-sm pt-1 border-t md-divider">
                  <span>IC Attack Pool: <b style="color: var(--md-primary);">${icPool}d6</b> | IC Init: <b>${icInit}</b> | Max Active IC: <b>${r}</b></span>
                  <span>WAN Slave Defense (R+FW): <b style="color: var(--md-tertiary);">${wanDef}d6</b></span>
                </div>
              </div>
            </section>

            <!-- SUBSYSTEM NODES MANAGER (WITH SECURITY ENGINE LINKS & REPAIR) -->
            <section class="md-card p-5 space-y-3 text-xs">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span class="md-overline">Host Partitions &amp; Live Security Links</span>
                  <h3 class="md-title">Host Subsystems (${(h.subsystems || []).length})</h3>
                </div>
                <span class="md-body-sm">Setting a linked subsystem to <b>Spoofed / Off</b> automatically disables it in 6. Security &amp; HTR</span>
              </div>

              <div class="flex flex-wrap gap-1.5">
                <input type="text" value="${esc(draftSub.name)}" oninput="SR5GMHostBuilder.setDraft('sub', 'name', this.value)" placeholder="New subsystem (e.g. Life Support, Drone Bay)..." class="md-input flex-1 min-w-[160px] py-1" />
                <select onchange="SR5GMHostBuilder.setDraft('sub', 'linkedSec', this.value)" class="md-select py-1 text-xs">
                  ${SEC_LINKS.map(sl => `<option value="${esc(sl.id)}" ${draftSub.linkedSec === sl.id ? 'selected' : ''}>${esc(sl.label)}</option>`).join("")}
                </select>
                <button type="button" onclick="SR5GMHostBuilder.addSubsystem()" class="md-btn-filled py-1 px-3">+ Add Subsystem</button>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                ${(h.subsystems || []).map((s, idx) => {
                  const stCls = s.status === "Online" ? "md-badge-primary" : (s.status === "Marked" ? "md-badge-tertiary" : "md-badge-error");
                  const maxCm = 8 + Math.ceil(r / 2);
                  return `
                    <div class="md-card-inner p-3 space-y-2">
                      <div class="flex items-center justify-between gap-2">
                        <div class="min-w-0">
                          <div class="font-bold text-sm truncate">${esc(s.name)}</div>
                          <div class="md-body-sm mono">Matrix Dmg: <b>${s.matrixDmg || 0}/${maxCm}</b></div>
                        </div>
                        <div class="flex items-center gap-1 shrink-0">
                          <button type="button" onclick="SR5GMHostBuilder.cycleSubsystemStatus(${idx})" class="${stCls} px-2 py-0.5 mono text-[10px] font-bold border-0 cursor-pointer">${esc(s.status)}</button>
                          <button type="button" onclick="SR5GMHostBuilder.removeSubsystem(${idx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
                        </div>
                      </div>
                      <div class="flex flex-wrap items-center justify-between gap-1.5 pt-1.5 border-t md-divider">
                        <select onchange="SR5GMHostBuilder.setSubsystemSecLink(${idx}, this.value)" class="md-select py-0.5 px-1.5 text-[11px] flex-1 min-w-[140px]">
                          ${SEC_LINKS.map(sl => `<option value="${esc(sl.id)}" ${s.linkedSec === sl.id ? 'selected' : ''}>${esc(sl.label)}</option>`).join("")}
                        </select>
                        <div class="flex items-center gap-1 mono">
                          <button type="button" onclick="SR5GMHostBuilder.modNodeMatrixDmg('sub', ${idx}, 2)" class="md-btn-error py-0.5 px-1.5 text-[10px]">+2D</button>
                          <button type="button" onclick="SR5GMHostBuilder.modNodeMatrixDmg('sub', ${idx}, -99)" class="md-btn-outlined py-0.5 px-1.5 text-[10px]">Repair</button>
                        </div>
                      </div>
                    </div>
                  `;
                }).join("") || '<div class="md-body-sm">No subsystems configured yet.</div>'}
              </div>
            </section>

            <!-- SLAVED DEVICES & ENCRYPTED PAYDATA SIDE-BY-SIDE -->
            <div class="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
              <!-- SLAVED DEVICES -->
              <section class="md-card p-5 space-y-3 text-xs">
                <div class="flex items-center justify-between">
                  <div>
                    <span class="md-overline">Wide Area Network (WAN)</span>
                    <h3 class="md-title">Slaved Devices (${(h.slavedDevices || []).length})</h3>
                  </div>
                  <span class="md-badge-primary px-2 py-0.5 mono font-bold">Def ${wanDef}d6</span>
                </div>

                <div class="space-y-1.5">
                  <div class="flex flex-wrap gap-1.5">
                    <input type="text" value="${esc(draftDev.name)}" oninput="SR5GMHostBuilder.setDraft('dev', 'name', this.value)" placeholder="Device (e.g. Vault Maglock)..." class="md-input flex-1 min-w-[120px] py-1" />
                    <select onchange="SR5GMHostBuilder.setDraft('dev', 'type', this.value)" class="md-select py-1 text-xs">
                      ${["Camera", "Maglock", "Elevator", "Turret", "Sensor", "Alarm", "Drone"].map(t => `<option value="${t}" ${draftDev.type === t ? 'selected' : ''}>${t}</option>`).join("")}
                    </select>
                  </div>
                  <div class="flex flex-wrap gap-1.5">
                    <select onchange="SR5GMHostBuilder.setDraft('dev', 'subsystemId', this.value)" class="md-select flex-1 py-1 text-xs">
                      <option value="core">Link -> Host Core</option>
                      ${(h.subsystems || []).map(s => `<option value="${esc(s.id)}" ${draftDev.subsystemId === s.id ? 'selected' : ''}>Link -> ${esc(s.name)}</option>`).join("")}
                    </select>
                    <button type="button" onclick="SR5GMHostBuilder.addSlavedDevice()" class="md-btn-filled py-1 px-3">+ Add</button>
                  </div>
                </div>

                <div class="space-y-1.5">
                  ${(h.slavedDevices || []).map((d, idx) => {
                    const stCls = d.status === "Online" ? "md-badge-primary" : (d.status === "Marked" ? "md-badge-tertiary" : "md-badge-error");
                    const maxCm = 8 + Math.ceil((d.rating || 3) / 2);
                    return `
                      <div class="md-card-inner p-2.5 space-y-1.5">
                        <div class="flex items-center justify-between gap-2">
                          <div class="min-w-0">
                            <div class="font-semibold truncate">${esc(d.name)}</div>
                            <div class="md-body-sm mono">${esc(d.type)} DR ${d.rating} | Dmg ${d.matrixDmg || 0}/${maxCm} | &rarr; <b>${esc(subNameById(d.subsystemId))}</b></div>
                          </div>
                          <div class="flex items-center gap-1 shrink-0">
                            <button type="button" onclick="SR5GMHostBuilder.cycleDeviceStatus(${idx})" class="${stCls} px-2 py-0.5 mono text-[10px] font-bold border-0 cursor-pointer">${esc(d.status)}</button>
                            <button type="button" onclick="SR5GMHostBuilder.removeSlavedDevice(${idx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
                          </div>
                        </div>
                        <div class="flex flex-wrap items-center justify-between gap-1 pt-1 border-t md-divider">
                          <select onchange="SR5GMHostBuilder.setDeviceSubsystem(${idx}, this.value)" class="md-select py-0.5 px-1.5 text-[11px] flex-1 min-w-[120px]">
                            <option value="core" ${d.subsystemId === 'core' ? 'selected' : ''}>Host Core</option>
                            ${(h.subsystems || []).map(s => `<option value="${esc(s.id)}" ${d.subsystemId === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join("")}
                          </select>
                          <div class="flex gap-1 mono">
                            <button type="button" onclick="SR5GMHostBuilder.modNodeMatrixDmg('dev', ${idx}, 2)" class="md-btn-error py-0.5 px-1.5 text-[10px]">+2D</button>
                            <button type="button" onclick="SR5GMHostBuilder.modNodeMatrixDmg('dev', ${idx}, -99)" class="md-btn-outlined py-0.5 px-1.5 text-[10px]">Repair</button>
                          </div>
                        </div>
                      </div>
                    `;
                  }).join("") || '<div class="md-body-sm">No slaved devices configured.</div>'}
                </div>
              </section>

              <!-- ENCRYPTED PAYDATA FILES -->
              <section class="md-card p-5 space-y-3 text-xs">
                <div class="flex items-center justify-between">
                  <div>
                    <span class="md-overline">Host Data Vault</span>
                    <h3 class="md-title">Paydata Files (${(h.paydataFiles || []).length})</h3>
                  </div>
                  <span class="md-badge-tertiary px-2 py-0.5 mono font-bold">${totalPaydata.toLocaleString()}&yen;</span>
                </div>

                <div class="space-y-1.5">
                  <input type="text" value="${esc(draftFile.name)}" oninput="SR5GMHostBuilder.setDraft('file', 'name', this.value)" placeholder="Filename (e.g. Corp_Ledger.enc)..." class="md-input w-full py-1" />
                  <div class="flex flex-wrap items-center gap-1.5 mono">
                    <label class="flex items-center gap-1"><span>Prot:</span><input type="number" min="0" max="12" value="${draftFile.protection}" oninput="SR5GMHostBuilder.setDraft('file', 'protection', this.value)" class="md-input w-12 py-0.5 text-center font-bold text-xs" /></label>
                    <label class="flex items-center gap-1"><span>Bomb:</span><input type="number" min="0" max="12" value="${draftFile.dataBomb}" oninput="SR5GMHostBuilder.setDraft('file', 'dataBomb', this.value)" class="md-input w-12 py-0.5 text-center font-bold text-xs" /></label>
                    <label class="flex items-center gap-1"><span>&yen;:</span><input type="number" min="0" step="500" value="${draftFile.value}" oninput="SR5GMHostBuilder.setDraft('file', 'value', this.value)" class="md-input w-20 py-0.5 text-center font-bold text-xs" /></label>
                  </div>
                  <div class="flex flex-wrap gap-1.5">
                    <select onchange="SR5GMHostBuilder.setDraft('file', 'subsystemId', this.value)" class="md-select flex-1 py-1 text-xs">
                      <option value="core">Link -> Host Core</option>
                      ${(h.subsystems || []).map(s => `<option value="${esc(s.id)}" ${draftFile.subsystemId === s.id ? 'selected' : ''}>Link -> ${esc(s.name)}</option>`).join("")}
                    </select>
                    <button type="button" onclick="SR5GMHostBuilder.addPaydataFile()" class="md-btn-filled py-1 px-3">+ File</button>
                  </div>
                </div>

                <div class="space-y-1.5">
                  ${(h.paydataFiles || []).map((f, idx) => {
                    const stCls = f.status === "Stolen" ? "md-badge-error" : (f.status === "Decrypted" ? "md-badge-primary" : "md-badge-secondary");
                    return `
                      <div class="md-card-inner p-2.5 space-y-1.5">
                        <div class="flex items-center justify-between gap-2">
                          <div class="min-w-0">
                            <div class="font-semibold truncate mono">${esc(f.name)}</div>
                            <div class="md-body-sm mono">
                              Prot <b>R${f.protection}</b> |
                              ${f.dataBomb > 0 ? `<b style="color: var(--md-error);">BOMB R${f.dataBomb}</b>` : 'No Bomb'} |
                              <b style="color: var(--md-tertiary);">${Number(f.value || 0).toLocaleString()}&yen;</b>
                            </div>
                          </div>
                          <div class="flex items-center gap-1 shrink-0">
                            <button type="button" onclick="SR5GMHostBuilder.cycleFileStatus(${idx})" class="${stCls} px-2 py-0.5 mono text-[10px] font-bold border-0 cursor-pointer">${esc(f.status)}</button>
                            <button type="button" onclick="SR5GMHostBuilder.removePaydataFile(${idx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
                          </div>
                        </div>
                        <select onchange="SR5GMHostBuilder.setFileSubsystem(${idx}, this.value)" class="md-select w-full py-0.5 px-1.5 text-[11px]">
                          <option value="core" ${f.subsystemId === 'core' ? 'selected' : ''}>Linked -> Host Core</option>
                          ${(h.subsystems || []).map(s => `<option value="${esc(s.id)}" ${f.subsystemId === s.id ? 'selected' : ''}>Linked -> ${esc(s.name)}</option>`).join("")}
                        </select>
                      </div>
                    `;
                  }).join("") || '<div class="md-body-sm">No paydata files stored in this Host.</div>'}
                </div>
              </section>
            </div>

            <!-- IC DEPLOYMENT ORDER -->
            <section class="md-card p-5 space-y-3 text-xs">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span class="md-overline">Host Intrusion Countermeasures (Max ${r} Active, 1 Launch / Turn)</span>
                  <h3 class="md-title">Pre-Loaded IC Deployment Order (${(h.icQueue || []).length})</h3>
                </div>
                <div class="flex items-center gap-1.5">
                  <select onchange="SR5GMHostBuilder.setDraft('ic', 'name', this.value)" class="md-select py-1 text-xs">
                    ${Object.keys(IC_CATALOG).map(ic => `<option value="${esc(ic)}" ${draftIc === ic ? 'selected' : ''}>${esc(ic)}</option>`).join("")}
                  </select>
                  <button type="button" onclick="SR5GMHostBuilder.addIcToQueue()" class="md-btn-filled py-1 px-3">+ Queue IC</button>
                </div>
              </div>

              <div class="space-y-1.5">
                ${(h.icQueue || []).map((icName, idx) => {
                  const info = IC_CATALOG[icName] || { limit: "attack", effect: "" };
                  const limVal = h.asdf?.[info.limit] || r;
                  const isLethal = /black|killer|blaster|sparky/i.test(icName);
                  return `
                    <div class="md-card-inner px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div class="min-w-0 flex-1">
                        <div class="flex flex-wrap items-center gap-2">
                          <span class="${isLethal ? 'md-badge-error' : 'md-badge-secondary'} px-2 py-0.5 mono font-bold">#${idx + 1}</span>
                          <b class="text-sm">${esc(icName)}</b>
                          <span class="mono" style="color: var(--md-primary);">${icPool}d6 [Lim ${limVal}]</span>
                        </div>
                        <div class="md-body-sm mt-0.5">${esc(info.effect)}</div>
                      </div>
                      <div class="flex items-center gap-1 shrink-0">
                        <button type="button" onclick="SR5GMHostBuilder.moveIc(${idx}, -1)" ${idx === 0 ? 'disabled' : ''} class="md-icon-btn w-6 h-6 text-xs disabled:opacity-30">&uarr;</button>
                        <button type="button" onclick="SR5GMHostBuilder.moveIc(${idx}, 1)" ${idx === h.icQueue.length - 1 ? 'disabled' : ''} class="md-icon-btn w-6 h-6 text-xs disabled:opacity-30">&darr;</button>
                        <button type="button" onclick="SR5GMHostBuilder.launchIc(${idx})" class="${isLethal ? 'md-btn-error' : 'md-btn-tonal'} py-1 px-2.5 text-xs">+ Launch IC</button>
                        <button type="button" onclick="SR5GMHostBuilder.removeIc(${idx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
                      </div>
                    </div>
                  `;
                }).join("") || '<div class="md-body-sm">No IC queued.</div>'}
              </div>
            </section>
          </div>

          <!-- RIGHT: LINKED SUB-HOSTS, SAVED HOSTS LIBRARY & NOTES -->
          <aside class="min-w-0 space-y-4">
            <!-- LINKED SUB-HOSTS (NESTED ARCHITECTURE) -->
            <section class="md-card p-5 space-y-3 text-xs">
              <div>
                <span class="md-overline">Nested Architecture (Kill Code)</span>
                <h3 class="md-title">Linked Sub-Hosts (${(h.linkedHostIds || []).length})</h3>
              </div>
              <div class="flex gap-1.5">
                <select onchange="SR5GMHostBuilder.setDraft('linkHost', 'id', this.value)" class="md-select flex-1 min-w-0 py-1 text-xs">
                  <option value="">-- Link another Host --</option>
                  ${otherHosts.map(oh => `<option value="${esc(oh.id)}" ${draftLinkHostId === oh.id ? 'selected' : ''}>${esc(oh.name)} (R${oh.rating})</option>`).join("")}
                </select>
                <button type="button" onclick="SR5GMHostBuilder.addLinkedHost()" class="md-btn-filled py-1 px-3 shrink-0">+ Link</button>
              </div>
              <div class="space-y-1.5">
                ${(h.linkedHostIds || []).map((lid, lIdx) => {
                  const lh = hosts.find(x => x.id === lid);
                  if (!lh) return "";
                  return `
                    <div class="md-card-inner px-3 py-2 flex items-center justify-between gap-2">
                      <button type="button" onclick="SR5GMHostBuilder.jumpToLinkedHost('${esc(lh.id)}')" class="flex-1 min-w-0 text-left bg-transparent border-0 cursor-pointer p-0 text-inherit">
                        <div class="font-bold truncate" style="color: var(--md-primary);">&rarr; ${esc(lh.name)} (R${lh.rating})</div>
                        <div class="md-body-sm mono">Click to enter Sub-Host map</div>
                      </button>
                      <button type="button" onclick="SR5GMHostBuilder.removeLinkedHost(${lIdx})" class="md-icon-btn w-6 h-6 text-xs shrink-0">X</button>
                    </div>
                  `;
                }).join("") || '<div class="md-body-sm">No nested Sub-Hosts linked yet.</div>'}
              </div>
            </section>

            <!-- SAVED HOSTS LIBRARY -->
            <section class="md-card p-5 space-y-3 text-xs">
              <div class="flex items-center justify-between gap-2">
                <div>
                  <span class="md-overline">Host Library</span>
                  <h3 class="md-title">Saved Hosts (${hosts.length})</h3>
                </div>
                <button type="button" onclick="SR5GMHostBuilder.exportJson()" class="md-btn-outlined py-1 px-2.5 text-xs">Export</button>
              </div>
              <label class="md-btn-tonal w-full py-1.5 cursor-pointer">
                <span>Import Hosts (.json)</span>
                <input type="file" accept=".json" onchange="SR5GMHostBuilder.importJson(this)" class="hidden" />
              </label>

              <div class="space-y-2">
                ${hosts.map((item, idx) => {
                  const sel = item.id === h.id;
                  return `
                    <div class="${sel ? 'md-card-high' : 'md-card-inner'} p-3 flex items-center justify-between gap-2" style="${sel ? 'outline: 1px solid var(--md-primary);' : ''}">
                      <button type="button" onclick="SR5GMHostBuilder.selectHost(${idx})" class="flex-1 min-w-0 text-left bg-transparent border-0 cursor-pointer p-0 text-inherit">
                        <div class="font-bold text-sm truncate">${esc(item.name)}</div>
                        <div class="md-body-sm mono">R${item.rating} | A:${item.asdf.attack} S:${item.asdf.sleaze} D:${item.asdf.dataProc} F:${item.asdf.firewall}</div>
                      </button>
                      <div class="flex items-center gap-1 shrink-0">
                        <button type="button" onclick="SR5GMHostBuilder.cloneHost(${idx})" title="Clone Host" class="md-btn-outlined py-0.5 px-2 text-[10px]">Clone</button>
                        ${hosts.length > 1 ? `<button type="button" onclick="SR5GMHostBuilder.deleteHost(${idx})" class="md-icon-btn w-7 h-7 text-xs">X</button>` : ''}
                      </div>
                    </div>
                  `;
                }).join("")}
              </div>
            </section>

            <section class="md-card p-5 space-y-2.5 text-xs">
              <span class="md-overline block">Host Spider &amp; Architecture Notes</span>
              <textarea rows="5" onchange="SR5GMHostBuilder.setHostField('notes', this.value)" placeholder="Spider patrol schedule, direct-wire access points, hidden partitions..." class="md-input w-full text-xs">${esc(h.notes || "")}</textarea>
            </section>
          </aside>
        </div>
      </div>
    `;
  }

  return {
    selectHost,
    jumpToLinkedHost,
    navBack,
    selectNode,
    clearSelectedNode,
    createNewHost,
    deleteHost,
    cloneHost,
    setHostField,
    applyAsdfPreset,
    swapAsdf,
    setDraft,
    addSubsystem,
    cycleSubsystemStatus,
    setSubsystemSecLink,
    modNodeMatrixDmg,
    removeSubsystem,
    addSlavedDevice,
    setDeviceSubsystem,
    cycleDeviceStatus,
    removeSlavedDevice,
    addPaydataFile,
    setFileSubsystem,
    cycleFileStatus,
    removePaydataFile,
    addIcToQueue,
    moveIc,
    removeIc,
    launchIc,
    addLinkedHost,
    removeLinkedHost,
    syncHostToOverwatch,
    exportJson,
    importJson,
    renderPanel
  };
})();
