/**
 * SIXTH WORLD NEXUS ENGINE - BOOKS SUPPLEMENT (NIVÅ 4B.4)
 * Pure SR5 rule data & evaluators for:
 * - Kill Code (11 Matrix Actions, Odd Mods, Wild/Variant Hosts, 7 Streams, Tribes, E-Ghosts, Deep Runs)
 * - Rigger 5.0 (28 Maximum Pursuit Vehicle Actions & Drone/Vehicle Mod Categories)
 * - Howling Shadows & Run Faster (19 Infected Strains, Drakes, Chimerics, Warforms, Technocritters)
 * - Cutting Aces & Better Than Bad (Social Maneuvers, Grifting Bible, Empathic Listener, Master Debater, Hooding)
 * Exposed on window.SR5BooksSupplement. 100% Offline (file:///), zero DOM deps.
 */
window.SR5BooksSupplement = (function() {

  // 1. KILL CODE: 11 NEW MATRIX ACTIONS (KC p. 36-41)
  const KILL_CODE_ACTIONS = [
    { id: "calibration",  name: "Calibration",             type: "Simple",    skill: "Electronic Warfare", attr: "LOG", limit: "dataProc", opposed: "None (Thresh 2)",      os: false, note: "Boosts ally's next Matrix Action limit/pool (+1/+2)." },
    { id: "dos",          name: "Denial of Service (DoS)", type: "Complex",   skill: "Cybercombat",        attr: "LOG", limit: "attack",   opposed: "INT + Firewall",       os: true,  note: "Floods target device/host (-2 dice per net hit)." },
    { id: "gigo",         name: "Garbage In/Garbage Out",  type: "Complex",   skill: "Hacking",            attr: "LOG", limit: "sleaze",   opposed: "INT + Firewall",       os: true,  note: "Rewires device input->output mapping (Requires 2 Marks)." },
    { id: "iam_fw",       name: "I Am the Firewall",       type: "Interrupt", skill: "Computer",           attr: "INT", limit: "dataProc", opposed: "None (Team Defense)",  os: false, note: "(-5 Init) Add hits to PAN/teammate Matrix Defense." },
    { id: "interference", name: "Interference",            type: "Complex",   skill: "Electronic Warfare", attr: "LOG", limit: "attack",   opposed: "INT + Firewall",       os: true,  note: "Increases Noise against specific target by net hits." },
    { id: "masquerade",   name: "Masquerade",              type: "Complex",   skill: "Hacking",            attr: "LOG", limit: "sleaze",   opposed: "INT + Data Processing",os: true,  note: "Spoofs persona signature to impersonate another user." },
    { id: "nullify",      name: "Nullify",                 type: "Complex",   skill: "Cybercombat",        attr: "LOG", limit: "attack",   opposed: "WIL + Firewall",       os: true,  note: "Suppresses target's active Matrix program or wireless bonus." },
    { id: "popup",        name: "Popup",                   type: "Simple",    skill: "Hacking",            attr: "LOG", limit: "sleaze",   opposed: "INT + Firewall",       os: true,  note: "Floods target AR/VR feed with ads (-1/-2 Perception)." },
    { id: "search_hist",  name: "Search History",          type: "Complex",   skill: "Computer",           attr: "INT", limit: "dataProc", opposed: "LOG + Sleaze",         os: false, note: "Reads recent Matrix activity logs on a device/host (1 Mark)." },
    { id: "squib",        name: "Squib",                   type: "Complex",   skill: "Cybercombat",        attr: "LOG", limit: "attack",   opposed: "Device Rating + FW",   os: true,  note: "Forces weapon/device misfire or safety lock." },
    { id: "tag",          name: "Tag",                     type: "Simple",    skill: "Electronic Warfare", attr: "LOG", limit: "sleaze",   opposed: "INT + Sleaze",         os: true,  note: "Attaches stealth Matrix tracer to target icon." }
  ];

  const ODD_MODS = [
    { name: "Bootstrap",         cost: 500,  avail: "4",  note: "Allows firmware-level reboot/modding hooks." },
    { name: "Program Carrier",   cost: 1500, avail: "6",  note: "Runs 1 chosen Cyberprogram permanently without taking a slot." },
    { name: "Smoke-and-Mirrors", cost: 2000, avail: "8R", note: "Adds +Sleaze at the cost of Data Processing." },
    { name: "Stealth Tags (10x)",cost: 100,  avail: "6R", note: "Micro RFID tracking tags hidden from casual Matrix scans." },
    { name: "Biometric Lock",    cost: 400,  avail: "4",  note: "Prevents unauthorized physical login without biometric spoof." },
    { name: "Signal Amplifier",  cost: 1200, avail: "6R", note: "+2 Noise Reduction on deck/commlink." }
  ];

  const VARIANT_HOSTS = [
    { id: "wild",       name: "Wild Host",       note: "Disconnected/abandoned host with feral IC and unpatched paydata vaults." },
    { id: "hostile",    name: "Hostile Host",    note: "Immediate IC deployment on any unauthorized entry; +2 Host Patrol tests." },
    { id: "foundation", name: "Foundation / Deep Run", note: "Uses Mental/Social skills re-skinned as Matrix Logic; physical death if severed." },
    { id: "uv",         name: "Ultraviolet (UV) Host", note: "Hyper-real R10-12 Host; indistinguishable from meatspace without Assensing/Perception." }
  ];

  const STREAMS_7 = [
    "Cyberadept", "Dissonant", "Info-Savant", "Machinist", "Sourceror", "Technoshaman", "Wild"
  ];

  const VIRTUAL_TRIBES = [
    { name: "Nihilists",       focus: "Anti-corp sabotage & Cybercombat / Data Spike." },
    { name: "Digital Angels",  focus: "Matrix defense, healing & Resonance sanctuaries." },
    { name: "Data Brokers",    focus: "Paydata harvesting, Search History & Cryptography." },
    { name: "Void Dwellers",   focus: "Deep Runs, Foundations & dissonant exploration." }
  ];

  // 2. RIGGER 5.0: 28 VEHICLE & MAXIMUM PURSUIT ACTIONS (SR5 + R5 p. 176-182)
  const VEHICLE_ACTIONS_28 = [
    { id: "accelerate",       name: "Accelerate",               type: "Simple",    skill: "Pilot",  attr: "REA", limit: "Handling", thresh: "None" },
    { id: "break_away",       name: "Break Away",               type: "Complex",   skill: "Pilot",  attr: "REA", limit: "Handling", thresh: "Opposed (Chase)" },
    { id: "catch_up",         name: "Catch Up",                 type: "Complex",   skill: "Pilot",  attr: "REA", limit: "Handling", thresh: "Opposed (Chase)" },
    { id: "cut_off",          name: "Cut Off",                  type: "Complex",   skill: "Pilot",  attr: "REA", limit: "Handling", thresh: "Opposed (Chase)" },
    { id: "ram",              name: "Ram",                      type: "Complex",   skill: "Pilot",  attr: "REA", limit: "Handling", thresh: "Opposed (REA+INT)" },
    { id: "stunt",            name: "Stunt",                    type: "Complex",   skill: "Pilot",  attr: "REA", limit: "Handling", thresh: "Terrain (1-4)" },
    { id: "evasive_driving",  name: "Evasive Driving",          type: "Interrupt", skill: "Pilot",  attr: "INT", limit: "Handling", thresh: "-10 Init (Add Pil)" },
    { id: "bootleg_turn",     name: "Bootleg Turn (180)",       type: "Complex",   skill: "Pilot",  attr: "REA", limit: "Handling", thresh: "Thresh 2-3" },
    { id: "box_in",           name: "Box In",                   type: "Complex",   skill: "Pilot",  attr: "REA", limit: "Handling", thresh: "Opposed (Multi)" },
    { id: "brake_check",      name: "Brake Check",              type: "Simple",    skill: "Pilot",  attr: "REA", limit: "Handling", thresh: "Opposed" },
    { id: "bulldoze",         name: "Bulldoze Barrier",         type: "Complex",   skill: "Pilot",  attr: "REA", limit: "Handling", thresh: "Body+Arm vs Bar" },
    { id: "change_lanes",     name: "Weave / Change Lanes",     type: "Free",      skill: "Pilot",  attr: "REA", limit: "Handling", thresh: "Terrain 1-2" },
    { id: "drift",            name: "Power Slide / Drift",      type: "Simple",    skill: "Pilot",  attr: "REA", limit: "Handling", thresh: "Thresh 2" },
    { id: "fish_tail",        name: "Fishtail / PIT Maneuver",  type: "Complex",   skill: "Pilot",  attr: "REA", limit: "Handling", thresh: "Opposed" },
    { id: "hide_pursuit",     name: "Hide in Traffic / Cover",  type: "Complex",   skill: "Sneaking",attr:"INT", limit: "Handling", thresh: "Opposed Perc" },
    { id: "jump_ramp",        name: "Jump / Leap Gap",          type: "Complex",   skill: "Pilot",  attr: "REA", limit: "Speed",    thresh: "Thresh 2-4" },
    { id: "lose_pursuer",     name: "Lose Pursuer",             type: "Complex",   skill: "Pilot",  attr: "INT", limit: "Handling", thresh: "Opposed" },
    { id: "match_speed",      name: "Match Speed",              type: "Free",      skill: "Pilot",  attr: "REA", limit: "Handling", thresh: "None" },
    { id: "narrow_escape",    name: "Narrow Escape / Thread",   type: "Complex",   skill: "Pilot",  attr: "REA", limit: "Handling", thresh: "Thresh 3" },
    { id: "pedestrian_avoid", name: "Dodge Obstacles",          type: "Interrupt", skill: "Pilot",  attr: "REA", limit: "Handling", thresh: "-5 Init" },
    { id: "pull_alongside",   name: "Pull Alongside (Board)",   type: "Complex",   skill: "Pilot",  attr: "REA", limit: "Handling", thresh: "Opposed" },
    { id: "regain_control",   name: "Regain Control (Skid)",    type: "Complex",   skill: "Pilot",  attr: "REA", limit: "Handling", thresh: "Thresh 2-4" },
    { id: "reverse_drive",    name: "High-Speed Reverse",       type: "Simple",    skill: "Pilot",  attr: "REA", limit: "Handling", thresh: "Thresh 2 (-2)" },
    { id: "sensor_lock",      name: "Sensor Targeting Lock",    type: "Simple",    skill: "Electronic Warfare", attr: "INT", limit: "Sensor", thresh: "Opposed Sleaze" },
    { id: "sensor_sweep",     name: "Active Sensor Sweep",      type: "Simple",    skill: "Perception", attr: "INT", limit: "Sensor", thresh: "Thresh 1-3" },
    { id: "sideswipe",        name: "Sideswipe",                type: "Complex",   skill: "Pilot",  attr: "REA", limit: "Handling", thresh: "Opposed" },
    { id: "tailgate",         name: "Tail / Shadow Target",     type: "Complex",   skill: "Pilot",  attr: "INT", limit: "Handling", thresh: "Opposed Perc" },
    { id: "fire_mounted",     name: "Fire Mounted Weapon",      type: "Complex",   skill: "Gunnery",attr: "LOG", limit: "Sensor/Acc", thresh: "Opposed Def" }
  ];

  // 3. RUN FASTER: ALL 19 INFECTED (HMHVV) STRAINS (RF p. 133-147)
  const INFECTED_STRAINS_19 = [
    { name: "Banshee",       strain: "HMHVV I",   base: "Elf",   essMax: 12, regen: true,  allergy: "Sunlight (Sev), Wood (Mild)" },
    { name: "Dzoo-noo-qua",  strain: "HMHVV I",   base: "Troll", essMax: 12, regen: true,  allergy: "Sunlight (Sev)" },
    { name: "Goblin",        strain: "HMHVV I",   base: "Dwarf", essMax: 12, regen: true,  allergy: "Sunlight (Sev)" },
    { name: "Nosferatu",     strain: "HMHVV I",   base: "Human", essMax: 12, regen: true,  allergy: "Sunlight (Sev)" },
    { name: "Vampire",       strain: "HMHVV I",   base: "Human", essMax: 12, regen: true,  allergy: "Sunlight (Sev), Wood (Mod)" },
    { name: "Wendigo",       strain: "HMHVV I",   base: "Ork",   essMax: 12, regen: true,  allergy: "Ferrous Metal (Sev)" },
    { name: "Bandersnatch",  strain: "HMHVV II",  base: "Sasquatch", essMax: 6, regen: true, allergy: "Sunlight (Mild)" },
    { name: "Fomoraig",      strain: "HMHVV II",  base: "Troll", essMax: 6,  regen: true,  allergy: "Sunlight (Mod)" },
    { name: "Grendel",       strain: "HMHVV II",  base: "Ork",   essMax: 6,  regen: true,  allergy: "Sunlight (Mod)" },
    { name: "Harvester",     strain: "HMHVV II",  base: "Elf",   essMax: 6,  regen: true,  allergy: "Sunlight (Mod)" },
    { name: "Loup-Garou",    strain: "HMHVV II",  base: "Human", essMax: 6,  regen: true,  allergy: "Silver (Sev), Sunlight (Mild)" },
    { name: "Mutaqua",       strain: "HMHVV II",  base: "Troll", essMax: 6,  regen: true,  allergy: "Sunlight (Mod)" },
    { name: "Ghoul",         strain: "HMHVV III", base: "Any",   essMax: 6,  regen: false, allergy: "Sunlight (Mild)" },
    { name: "Banshee (Krieger)", strain: "HMHVV III", base: "Elf", essMax: 6, regen: false, allergy: "Sunlight (Mild)" },
    { name: "Gnawer",        strain: "HMHVV III", base: "Dwarf", essMax: 6,  regen: false, allergy: "Sunlight (Mild)" },
    { name: "Lich (Rare)",   strain: "HMHVV I+",  base: "Mage",  essMax: 12, regen: true,  allergy: "Sunlight (Sev)" },
    { name: "Piasma (Variant)", strain: "HMHVV II", base: "Critter", essMax: 6, regen: true, allergy: "Sunlight (Mod)" },
    { name: "Sasquatch Ghoul", strain: "HMHVV III", base: "Sasquatch", essMax: 6, regen: false, allergy: "Sunlight (Mild)" },
    { name: "Human-Variant Infected", strain: "HMHVV Ia", base: "Human", essMax: 12, regen: true, allergy: "Sunlight (Sev)" }
  ];

  // 4. CUTTING ACES & BETTER THAN BAD: SOCIAL MANEUVERS & HOODING
  const SOCIAL_MANEUVERS = [
    { id: "fast_talk",    name: "Fast Talk / Grift",        skill: "Con",          note: "Short-term deception (Opposed vs Con + CHA or Judge Intentions)." },
    { id: "cold_read",    name: "Cold Reading (Empathic)",  skill: "Perception",   note: "Read target's leverage & emotional tell; Empathic Listener adds +2." },
    { id: "debate_press", name: "Debate / Press Advantage", skill: "Negotiation",  note: "Master Debater adds +2 to Negotiation/Con tests when arguing terms." },
    { id: "blackmail",    name: "Leverage / Blackmail",     skill: "Intimidation", note: "+1 to +4 Circumstance Bonus depending on severity of dirt." },
    { id: "hooding",      name: "Hooding / Goodwill Rep",   skill: "Etiquette",    note: "Better Than Bad: Street/Community Goodwill adds +1..+3 on local legwork." }
  ];

  function evaluateKillCodeAction(actionId, sheet) {
    const act = KILL_CODE_ACTIONS.find(a => a.id === actionId) || KILL_CODE_ACTIONS[0];
    const attrs = sheet?.attrs || {};
    const sk = sheet?.skillRatings || {};
    const asdf = sheet?.matrix?.asdf || { attack: 4, sleaze: 4, dataProc: 4, firewall: 4 };
    const wound = Number(sheet?.derived?.woundPenalty || 0);
    const attrVal = Number(attrs[act.attr]?.total || 1);
    const skVal = Number(sk[act.skill.toLowerCase()] || 0);
    const pool = skVal > 0 ? Math.max(0, attrVal + skVal + wound) : Math.max(0, attrVal - 1 + wound);
    const limit = Number(asdf[act.limit] || 4);
    return { ...act, pool, limit };
  }

  function evaluateVehiclePursuitAction(actionId, sheet, opts) {
    const act = VEHICLE_ACTIONS_28.find(a => a.id === actionId) || VEHICLE_ACTIONS_28[0];
    const o = opts || {};
    const attrs = sheet?.attrs || {};
    const sk = sheet?.skillRatings || {};
    const wound = Number(sheet?.derived?.woundPenalty || 0);
    const rig = o.jumpedIn !== false ? Number(sheet?.controlRigRating || 0) : 0;

    let skKey = act.skill.toLowerCase();
    if (skKey === "pilot") {
      skKey = o.aircraft ? "pilot aircraft" : "pilot ground craft";
    }
    const attrVal = Number(attrs[act.attr]?.total || 1);
    const skVal = Number(sk[skKey] || 0);
    const pool = Math.max(0, (skVal > 0 ? (attrVal + skVal) : (attrVal - 1)) + rig + wound);
    const baseLim = Number(o.handling || o.sensor || 4);
    return { ...act, pool, limit: baseLim + rig, rigThresholdReduction: rig };
  }

  function evaluateSocialManeuver(maneuverId, state, sheet, opts) {
    const man = SOCIAL_MANEUVERS.find(m => m.id === maneuverId) || SOCIAL_MANEUVERS[0];
    const o = opts || {};
    const attrs = sheet?.attrs || {};
    const sk = sheet?.skillRatings || {};
    const wound = Number(sheet?.derived?.woundPenalty || 0);
    const quals = (state?.qualities || []).map(q => String(q.name || "").toLowerCase());

    const hasEmpathic = quals.some(q => /empathic listener/i.test(q));
    const hasDebater  = quals.some(q => /master debater/i.test(q));
    let qualBonus = 0;
    if (man.id === "cold_read" && hasEmpathic) qualBonus += 2;
    if (man.id === "debate_press" && hasDebater) qualBonus += 2;

    const goodwillBonus = man.id === "hooding" ? Math.max(0, Math.min(3, Number(o.goodwill || 0))) : 0;
    const attrKey = man.skill === "Perception" ? "INT" : "CHA";
    const attrVal = Number(attrs[attrKey]?.total || 1);
    const skVal = Number(sk[man.skill.toLowerCase()] || 0);
    const base = skVal > 0 ? (attrVal + skVal) : (attrVal - 1);
    const pool = Math.max(0, base + qualBonus + goodwillBonus + wound);
    const limit = Number(sheet?.derived?.limits?.Social || 4);
    return { ...man, pool, limit, qualBonus, goodwillBonus, hasEmpathic, hasDebater };
  }

  return {
    KILL_CODE_ACTIONS,
    ODD_MODS,
    VARIANT_HOSTS,
    STREAMS_7,
    VIRTUAL_TRIBES,
    VEHICLE_ACTIONS_28,
    INFECTED_STRAINS_19,
    SOCIAL_MANEUVERS,
    evaluateKillCodeAction,
    evaluateVehiclePursuitAction,
    evaluateSocialManeuver
  };
})();