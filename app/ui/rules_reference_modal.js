/**
 * SIXTH WORLD NEXUS UI - ACTIONS CHEAT SHEET, RULEBOOK INDEX,
 * PLAYER GUIDE & GM GUIDE + GLOSSARIES
 * 100% offline (file:///), zero dice rollers.
 */
window.SR5RulesModal = (function() {
  let activeTab = "actions"; // 'actions' | 'rules' | 'guide' | 'gm_guide'
  let searchQuery = "";
  let actionTypeFilter = "ALL";
  let actionCatFilter = "ALL";
  let ruleTopicFilter = "ALL";

  const ACTION_EFFECTS = {
    // --- FREE ACTIONS ---
    "call a shot": "Declare a Called Shot modifier (e.g. Vitals +2 DV / -4 dice, Disarm, Knockdown) before rolling.",
    "change linked device mode": "Switch a wireless smartgun, cyberware, or gear mode via DNI.",
    "drop object": "Let go of a held item or weapon immediately.",
    "drop prone": "Go prone (+1 defense vs. ranged, -2 vs. melee).",
    "eject smartgun clip": "Pop the magazine out of a wireless smartgun mentally.",
    "gesture": "Communicate silently via hand signals or comms.",
    "multiple attacks": "Split your attack pool across multiple targets or dual-wielded weapons.",
    "run": "Switch from Walking (AGI x 2m) to Running (AGI x 4m); -2 on most attacks.",
    "speak/text/transmit phrase": "Speak a short sentence or send a brief message.",
    "sprint": "Roll Running + STR [Physical] to add extra meters to Running movement.",
    "activate/deactivate focus": "Switch a bonded magical focus on or off.",
    "dismiss spirit": "Release a summoned or bound spirit from service.",
    "shift perception": "Toggle between physical sight and Astral Perception.",

    // --- SIMPLE ACTIONS ---
    "activate focus": "Turn on a bonded focus to apply its Force bonus (becomes astrally active).",
    "call spirit": "Call a waiting bound spirit to appear beside you.",
    "change device mode": "Manually flip a switch or firing mode on gear.",
    "command spirit": "Issue a task or order to a summoned or bound spirit.",
    "fire single-shot": "Fire 1 round (SS); no recoil penalty.",
    "fire semi-auto": "Fire 1 round (SA); standard attack.",
    "fire burst fire": "Fire 3-round burst (BF); target takes -2 defense, +2 recoil.",
    "fire full-auto simple": "Fire 6-round short FA burst; target takes -5 defense, +5 recoil.",
    "fire bow": "Loose an arrow using Archery + AGI [Accuracy].",
    "fire weapon": "Fire a Single-Shot, Semi-Auto, Burst, or short Full-Auto attack.",
    "insert clip": "Seat a fresh magazine into a firearm.",
    "melee defense": "Standard defense against melee (REA + INT).",
    "ranged defense": "Standard defense against ranged attacks (REA + INT).",
    "observe in detail": "Roll Perception to spot hidden threats, clues, or astral details.",
    "pick up/put down object": "Grab an item within reach or set a held item down.",
    "quick draw": "Draw and fire a holstered weapon in one motion (Threshold 3).",
    "ready weapon": "Draw a firearm, unsheathe a blade, or ready a slung weapon.",
    "reckless spellcasting": "Cast a spell as a Simple Action at +3 Drain.",
    "remove clip": "Release and remove an empty magazine from a firearm.",
    "send message": "Send a short text, image, file, or voice clip over the Matrix.",
    "shift": "Shift between metahuman and animal form (Shapeshifters).",
    "stand up": "Rise from prone back to standing.",
    "take aim": "+1 dice pool and +1 Accuracy per consecutive Take Aim (max WIL/2).",
    "take cover": "Duck behind cover (+2 partial / +4 good cover to Defense).",
    "throw weapon (grenade)": "Throw a grenade at a target area (Threshold 3; scatter on miss).",
    "throw weapon (non-grenade)": "Throw a knife or weapon (Throwing Weapons + AGI).",
    "throw weapon": "Hurl a grenade or thrown weapon (Throwing Weapons + AGI).",
    "use simple device": "Trigger a simple item (medkit button, detonator, credstick).",

    // --- COMPLEX ACTIONS ---
    "astral projection": "Leave your body in a trance to travel the Astral Plane.",
    "banish spirit": "Disrupt a spirit (Banishing + MAG vs. Spirit Force).",
    "cast spell": "Cast a spell, then resist Drain.",
    "fire semi-auto burst": "Fire 3-round SA burst; target takes -2 defense, +2 recoil.",
    "fire long burst": "Fire 6-round Long Burst; target takes -5 defense, +5 recoil.",
    "fire full-auto complex": "Fire 10-round Full-Auto burst; target takes -9 defense, +9 recoil.",
    "fire full auto": "Fire 10-round Full-Auto burst; target takes -9 defense, +9 recoil.",
    "fire mounted weapon": "Fire a vehicle-mounted or turret weapon.",
    "melee attack": "Strike in close quarters (Blades, Clubs, or Unarmed).",
    "reload weapon": "Complete a full reload for revolvers, internal mags, or belts.",
    "rigger jump in": "Jump into a slaved vehicle or drone via Control Rig.",
    "sprint (complex)": "Push maximum speed during a chase or escape.",
    "summon spirit": "Summon a tradition spirit at chosen Force, then resist Drain.",
    "suppressive fire": "Spray 20 rounds across a zone; moving targets risk weapon DV.",
    "suppressive fire defense": "Resist Suppressive Fire (REA + EDG vs. attacker hits).",
    "use skill": "Perform a dedicated skill test (First Aid, Locksmith, Demolitions, etc.).",

    // --- INTERRUPT ACTIONS ---
    "block": "(-5 Init) Add Unarmed Combat to Defense against 1 melee attack.",
    "dodge": "(-5 Init) Add Gymnastics to Defense against 1 attack.",
    "full defense": "(-10 Init) Add Willpower to ALL Defense tests for the rest of the turn.",
    "hit the dirt": "(-5 Init) Drop prone immediately to avoid Suppressive Fire.",
    "intercept": "(-5 Init) Make a free melee attack against a foe moving past you.",
    "parry": "(-5 Init) Add Blades or Clubs to Defense against 1 melee attack.",
    "protect the principle": "(-5 Init) Step in to take an incoming attack for an adjacent ally.",
    "counterspelling": "Add Counterspelling dice to Spell Defense for yourself or allies.",
    "dive for cover": "(-5 Init) Dive out of a blast radius or behind nearby cover.",
    "run for your life": "(-5 Init) Spend remaining movement immediately to flee an area hazard.",
    "shadow block": "(-5 Init) Deflect a melee strike while repositioning.",

    // --- MATRIX ACTIONS ---
    "brute force": "Loudly place 1-3 Marks (Attack; raises Overwatch Score).",
    "change icon": "Change the Matrix appearance of your persona, file, or device.",
    "check overwatch score": "Check your exact Overwatch Score before Convergence at 40 (Sleaze).",
    "control device": "Remotely operate a slaved door, camera, turret, or device (needs Marks).",
    "crack file": "Remove Protection from a locked file so it can be read or copied.",
    "crash program": "Shut down a cyberprogram running on a target deck or persona.",
    "data spike": "Deal Matrix damage to a device, persona, or IC (+2 DV per Mark).",
    "disarm data bomb": "Defuse a Data Bomb on a file (failure detonates it).",
    "edit file": "Create, alter, copy, delete, or protect a Matrix file.",
    "enter/exit host": "Enter or leave a Host (requires 1 Mark or invite).",
    "erase mark": "Remove an enemy Mark from your persona or slaved gear.",
    "erase matrix signature": "Wipe a lingering Matrix or Resonance trail.",
    "format device": "Brick a device on next reboot (requires 3 Marks).",
    "full matrix defense": "(-10 Init) Add Willpower to all Matrix defense tests for the turn.",
    "grid hop": "Switch to another Matrix Grid (e.g. off Public Grid).",
    "hack on the fly": "Quietly place 1-3 Marks on a device, Host, or persona (Sleaze).",
    "hide": "Vanish from an enemy icon that spotted you on the Matrix.",
    "invite mark": "Voluntarily grant an ally Marks on your device or Host.",
    "jack out": "Emergency disconnect from the Matrix (dumpshock if link-locked/VR).",
    "jam signals": "Add Noise equal to net hits to local wireless traffic.",
    "jump into rigged device": "Enter VR control of a vehicle/drone (needs 3 Marks/ownership).",
    "matrix perception": "Spot hidden icons, inspect ratings, detect Data Bombs or Marks.",
    "matrix search": "Search public or Host databases for intel, maps, or records.",
    "reboot device": "Force a device to restart (clears Marks, 1 turn offline; 3 Marks).",
    "set data bomb": "Plant an explosive Matrix trap on a file.",
    "snoop": "Intercept and record Matrix traffic to/from a target device.",
    "spoof command": "Send a forged command to a drone, maglock, or camera.",
    "switch interface mode": "Switch between AR, Cold-Sim VR (+3d6), or Hot-Sim VR (+4d6, +2).",
    "trace icon": "Find the real-world GPS location of an icon (requires 2 Marks).",

    // --- TECHNOMANCER / RESONANCE ---
    "compile sprite": "Create a temporary Sprite at chosen Level, then resist Fading.",
    "decompile sprite": "Disrupt an enemy Sprite.",
    "kill complex form": "Disrupt a sustained Complex Form.",
    "register sprite": "Bind a compiled Sprite for long-term service.",
    "thread complex form": "Use a Complex Form via Resonance, then resist Fading.",

    // --- VEHICLE / CHASE ACTIONS ---
    "catch up / break away": "Close or widen distance bands during a vehicle chase.",
    "cut off": "Force a rival vehicle into a bad lane or obstacle.",
    "ram": "Slam your vehicle into a target for Body-based crash damage.",
    "stunt": "Pull a daring driving maneuver to shake pursuit."
  };

  function getActionNote(a) {
    const rawDesc = a.description || a.effect || a.summary || a.desc || a.notes || "";
    if (rawDesc) return typeof rawDesc === "object" ? JSON.stringify(rawDesc) : String(rawDesc);

    const nameKey = String(a.name || "").trim().toLowerCase();
    if (ACTION_EFFECTS[nameKey]) return ACTION_EFFECTS[nameKey];

    for (const [k, txt] of Object.entries(ACTION_EFFECTS)) {
      if (nameKey.includes(k)) return txt;
    }
    if (/called shot/i.test(nameKey)) {
      return "Precision attack trading dice pool penalties for extra DV, armor bypass, or status effects.";
    }
    return "";
  }

  function classifyActionDomain(a) {
    const hay = `${a.name || ""} ${a.category || ""} ${a.test || ""}`.toLowerCase();
    if (/matrix|attack|sleaze|data processing|firewall|icon|host|file|mark|overwatch|resonance|sprite|complex form/.test(hay)) return "Matrix";
    if (/magic|spell|astral|spirit|banish|summon|drain|focus|ritual|counterspell|alchem/.test(hay)) return "Magic";
    if (/vehicle|rigger|drone|pilot|chase|ram|stunt|sensor/.test(hay)) return "Vehicle";
    if (/combat|melee|ranged|fire|weapon|shot|dodge|parry|block|defense|cover|reload|draw|throw|aim|suppression|intercept|prone|sprint/.test(hay)) return "Combat";
    return "Other";
  }

  const NON_RULE_LORE_RE = /^(another night|introduction|the battle fought|life in the sixth world|everything has a price|magic: paying|megacorps: paying|'wares: paying|shadows: paying|where to run|north america|central america|south america|asia|europe|africa|australia|a day in your life|people you know|doing the dirty work|the meet|legwork|the plan|do it|wrap it up|what you might be doing|the opposition|the corps|the big ten|organized crime|gangs|academics|mana chasers|politicos|the law|beneath the surface|off the job|money|music|trideo|sports|food|sex|staying healthy|getting around|credits|table of contents|index|glossary)/i;

  function isActualRuleEntry(r) {
    const name = String(r?.name || "").trim();
    if (!name) return false;
    const src = String(r?.source || "SR5").trim().toUpperCase();
    const pg = parseInt(r?.page, 10);
    // SR5 Core p. 1-43 är noveller och världintro, inte regelmekanik
    if (src === "SR5" && !isNaN(pg) && pg > 0 && pg < 44) return false;
    if (NON_RULE_LORE_RE.test(name)) return false;
    return true;
  }

  function classifyRuleTopic(r) {
    const hay = `${r.name || ""} ${r.source || ""}`.toLowerCase();
    if (/matrix|deck|host|ic\b|overwatch|noise|grid|mark|technomancer|sprite|resonance|complex form|submersion|cybercombat|hacking|pan\b|wan\b|persona/.test(hay)) return "Matrix";
    if (/magic|spell|astral|spirit|drain|focus|foci|adept|initiation|metamagic|ritual|alchemy|mentor|tradition|mana|ward|summon|banish|bound|enchant/.test(hay)) return "Magic";
    if (/rigger|vehicle|drone|chase|ramming|sensor|control rig|rcc|pilot|autosoft|jumped in/.test(hay)) return "Rigging";
    if (/combat|attack|defense|initiative|damage|wound|recoil|cover|armor|called shot|melee|ranged|grenade|explosion|barrier|suppression|heal|first aid|toxin|drug|condition monitor/.test(hay)) return "Combat";
    if (/creation|priority|karma|metatype|attribute|skill|quality|qualities|contact|lifestyle|advancement|training|edge|limit/.test(hay)) return "Chargen";
    if (/cyberware|bioware|essence|gear|weapon|mod|ammo|commlink|sin\b|license|availability|augmentation|cyberlimb|ware/.test(hay)) return "Gear & Ware";
    if (/gamemaster|gm\b|grunt|npc|security|htr|johnson|reputation|notoriety|street cred|critter|infected|downtime|run/.test(hay)) return "GM";
    return "Core";
  }

  const PLAYER_GLOSSARY = [
    { term: "ESS (Essence)", def: "Starts at 6.00. Cyberware & Bioware reduce Essence; at 0.00 your character dies. Every rounded-up point lost lowers Magic/Resonance by 1." },
    { term: "AVAIL (L / R / F)", def: "Max 12 at Chargen (unless Restricted Gear). L = Legal, R = Restricted (needs Fake License), F = Forbidden (illegal)." },
    { term: "DV / AP / RC", def: "Damage Value (P = Physical, S = Stun), Armor Penetration (reduces Armor for soak), Recoil Compensation (offsets gunfire recoil)." },
    { term: "Limits (P / M / S / A)", def: "Max hits (5s & 6s) you can keep on a test (Physical, Mental, Social, Accuracy) unless you spend Edge to Push the Limit." },
    { term: "Edge (EDG)", def: "Push the Limit (+EDG dice, exploding 6s, ignore Limit), Second Chance (reroll misses), Seize the Initiative, or Blitz." },
    { term: "Wound Modifiers", def: "Every 3 full boxes of Physical or Stun damage gives -1 to all tests (except soak). High Pain Tolerance shifts this threshold." },
    { term: "Drain & Fading", def: "Resisted after casting/threading. If kept hits exceed MAG/RES, Drain/Fading becomes Physical instead of Stun." },
    { term: "Marks (1-3)", def: "Matrix access levels: 1 Mark = basic access / Enter Host; 2 Marks = Trace Icon; 3 Marks = Control / Reboot / Format Device." },
    { term: "PAN / WAN", def: "Personal Area Network (gear slaved to your Commlink/Deck) vs. Wide Area Network (facility devices slaved to a Host)." },
    { term: "Noise & Background Count", def: "Matrix Noise penalizes wireless Matrix pools; magical Background Count penalizes Awakened tests and Foci." },
    { term: "Defense & Interrupts", def: "Standard defense is REA + INT. Spend Initiative (-5 or -10) out-of-turn for Dodge, Block, Parry, or Full Defense (+WIL)." },
    { term: "LP (Lifestyle Points)", def: "Points included in your Lifestyle tier to upgrade Comforts, Security, Neighborhood, or Safehouse qualities." }
  ];

  const GM_GLOSSARY = [
    { term: "Professional Rating (PR 0-6)", def: "NPC tier: PR 0-1 Gangers, PR 2-3 CorpSec/Syndicate, PR 4 SWAT, PR 5-6 HTR. Sets Grunt Group Edge and morale." },
    { term: "Grunt 1-Track Rule", def: "Non-boss NPCs share one Condition Monitor (8 + ceil(max(BOD,WIL)/2)) for both Physical and Stun damage." },
    { term: "Security Zones (AAA - Z)", def: "Response speed: AAA (1-3 min HTR), A-B (4-10 min patrols), C-D (10-30 min), E-Z Barrens (no police response)." },
    { term: "Host Rating & ASDF", def: "A Host of Rating R assigns [R, R+1, R+2, R+3] across ASDF. IC rolls R x 2 dice with Init (DP + R) + 4d6." },
    { term: "Overwatch Score (OS)", def: "Illegal Attack/Sleaze actions add defender hits to OS (+2d6 per 15 min). At 40 OS, GOD converges: 12 Matrix DV, dumpshock & trace." },
    { term: "Astral Wards", def: "Force x 2 dice to resist astral intrusion. Active Foci and sustained spells clash Force vs. Force when crossing." },
    { term: "Contact Rating (C / L)", def: "Connection (1-12) = reach & resources; Loyalty (1-6) = trust. Solid links = Loyalty 3+; dashed = Loyalty 1-2." },
    { term: "Faction Reputation (-5..+5)", def: "Auto-maps to Social Attitude modifiers: Kill-on-Sight (-4), Hostile (-3), Suspicious (-1), Neutral (0), Favorable (+1), Allied (+2)." },
    { term: "Player-Safe vs. GM-Only", def: "Items tagged GM-Only (secrets, hidden clues, map pins, journal notes) are hidden in Player-Safe View and stripped from .html handouts." },
    { term: "HTR (High-Threat Response)", def: "Corporate rapid-response teams deployed when a facility escalates to Active Alert or Lockdown." }
  ];

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function ensureModalDOM() {
    if (document.getElementById("sr5-rules-modal")) return;
    const modal = document.createElement("div");
    modal.id = "sr5-rules-modal";
    modal.className = "fixed inset-0 z-50 hidden flex items-center justify-center p-3 sm:p-6";
    modal.style.backgroundColor = "rgba(12, 14, 19, 0.84)";
    modal.addEventListener("click", (e) => { if (e.target === modal) close(); });
    modal.innerHTML = `
      <div class="md-dialog max-w-6xl w-full h-[88vh] flex flex-col" role="dialog" aria-modal="true" aria-label="Actions, Rules Reference &amp; Guides">
        <div class="px-5 py-3.5 flex items-center justify-between gap-3 border-b md-divider shrink-0" style="background-color: var(--md-surface-container);">
          <div>
            <span class="md-overline block">SR5 Reference &amp; Guides</span>
            <h3 class="md-headline">Actions, Rulebook Index &amp; Manuals</h3>
          </div>
          <button type="button" onclick="SR5RulesModal.close()" class="md-btn-outlined">Close (Esc)</button>
        </div>

        <div class="px-5 pt-2 flex items-center justify-between border-b md-divider overflow-x-auto shrink-0" style="background-color: var(--md-surface-container-low);">
          <div class="md-tabs border-b-0 shrink-0">
            <button type="button" id="rules-tab-actions" onclick="SR5RulesModal.setTab('actions')" class="md-tab active">1. Actions</button>
            <button type="button" id="rules-tab-rules" onclick="SR5RulesModal.setTab('rules')" class="md-tab">2. Rulebook Index</button>
            <button type="button" id="rules-tab-guide" onclick="SR5RulesModal.setTab('guide')" class="md-tab">3. Player Guide</button>
            <button type="button" id="rules-tab-gm_guide" onclick="SR5RulesModal.setTab('gm_guide')" class="md-tab">4. GM Guide</button>
          </div>
        </div>

        <div class="px-5 py-2.5 flex items-center gap-3 border-b md-divider shrink-0" style="background-color: var(--md-surface-container-low);">
          <input id="rules-search-input" type="text" placeholder="Filter actions, rules, or glossary terms..."
            oninput="SR5RulesModal.onSearch(this.value)" class="md-search-bar flex-1 min-w-0" />
          <span id="rules-results-count" class="md-body-sm mono shrink-0 hidden sm:inline"></span>
        </div>

        <div id="rules-results-grid" class="flex-1 overflow-y-auto p-5 space-y-4" style="background-color: var(--md-surface);"></div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      const m = document.getElementById("sr5-rules-modal");
      if (m && !m.classList.contains("hidden")) close();
    }
  });

  function open() {
    ensureModalDOM();
    setTab("actions");
    document.getElementById("sr5-rules-modal").classList.remove("hidden");
    document.getElementById("rules-search-input")?.focus();
  }

  function openGuide() {
    ensureModalDOM();
    setTab("guide");
    document.getElementById("sr5-rules-modal").classList.remove("hidden");
  }

  function openGmGuide() {
    ensureModalDOM();
    setTab("gm_guide");
    document.getElementById("sr5-rules-modal").classList.remove("hidden");
  }

  function close() {
    const m = document.getElementById("sr5-rules-modal");
    if (m) m.classList.add("hidden");
  }

  function setTab(tab) {
    activeTab = tab;
    ["actions", "rules", "guide", "gm_guide"].forEach(t => {
      document.getElementById("rules-tab-" + t)?.classList.toggle("active", t === tab);
    });
    render();
  }

  function onSearch(q) {
    searchQuery = String(q || "").trim().toLowerCase();
    render();
  }

  function setTypeFilter(t) {
    actionTypeFilter = t;
    render();
  }

  function setCategoryFilter(c) {
    actionCatFilter = c;
    render();
  }

  function setRuleTopic(topic) {
    ruleTopicFilter = topic;
    render();
  }

  function formatActionTest(rawTest) {
    if (!rawTest) return "";
    let s = "";
    if (typeof rawTest === "object") {
      if (rawTest.dice) s = String(rawTest.dice);
      else if (rawTest.pool) s = String(rawTest.pool);
      else {
        const vals = Object.values(rawTest).filter(v => v !== null && v !== undefined && String(v).trim() !== "");
        s = vals.join(" + ");
      }
    } else {
      s = String(rawTest);
    }
    s = s.trim();
    if (!s || /^(no|none|n\/a|false|null)$/i.test(s)) return "";
    s = s.replace(/Improvement Value:\s*/gi, "");
    s = s.replace(/\{Weapon:\s*Quick Draw Threshold\}/gi, "3");
    s = s.replace(/\{([^}]+)\}/g, "$1");
    s = s.replace(/\bv\.\s*Action:\s*/gi, "vs. ");
    s = s.replace(/\bv\.\s*/gi, "vs. ");
    s = s.replace(/Weapon:\s*Skill/gi, "Weapon Skill");
    s = s.replace(/\s*\+\s*/g, " + ").replace(/\s{2,}/g, " ").trim();
    return s;
  }

  function renderFlowchart(steps) {
    return `
      <div class="flex flex-wrap items-center gap-2">
        ${steps.map((st, idx) => `
          <div class="md-card-inner px-3 py-2 flex items-center gap-2 min-w-0" style="border-left: 3px solid var(--md-primary);">
            <span class="md-badge-primary px-1.5 py-0.5 mono text-[10px] font-bold shrink-0">${idx + 1}</span>
            <div class="min-w-0">
              <div class="font-bold text-xs">${esc(st.title)}</div>
              <div class="md-body-sm text-[11px]">${esc(st.sub)}</div>
            </div>
          </div>
          ${idx < steps.length - 1 ? '<span class="mono font-bold text-sm opacity-60">&rarr;</span>' : ''}
        `).join("")}
      </div>
    `;
  }

  function renderPlayerGuide() {
    const q = searchQuery;
    const filteredGloss = PLAYER_GLOSSARY.filter(g => !q || `${g.term} ${g.def}`.toLowerCase().includes(q));
    return `
      <div class="space-y-4 text-xs">
        <!-- CHARACTER CREATION FLOWCHART -->
        <div class="md-card p-4 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span class="md-overline">Quickstart Flow</span>
              <h4 class="md-title">From Blank Runner to Table Play</h4>
            </div>
            <span class="md-badge-primary px-2.5 py-0.5 mono font-bold">100% Offline &bull; Physical Dice</span>
          </div>
          ${renderFlowchart([
            { title: "1. Heritage", sub: "Assign A-E priorities & Metatype" },
            { title: "2. Attributes", sub: "Spend points, pick Qualities" },
            { title: "3. Skills", sub: "Groups, Active & Knowledge" },
            { title: "4. Ware & Gear", sub: "Augs, Weapons, Armor, SIN" },
            { title: "5. Magic / Matrix", sub: "Spells, Deck, or Drones" },
            { title: "6. Play Sheet", sub: "Read pools & roll physical dice" }
          ])}
        </div>

        <!-- KEY CONTROLS AT THE TABLE -->
        <div class="md-card p-4 space-y-2.5">
          <span class="md-overline">Using the App</span>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            <div class="md-card-inner p-3 space-y-1">
              <b class="text-xs">Points vs. Karma Toggle</b>
              <p class="md-body-sm">In Builder Tabs 2 &amp; 3, flip the <b>Points | Karma</b> switch at the top to spend Priority Points or Karma with the same <b>- / +</b> buttons.</p>
            </div>
            <div class="md-card-inner p-3 space-y-1">
              <b class="text-xs">Live Play Sheet &amp; Split View</b>
              <p class="md-body-sm">Click Condition Monitor boxes (including Overflow), swap Ammo/Loadouts, or open <b>Tools &rarr; Split View</b> to keep Cheat Sheets beside your sheet.</p>
            </div>
            <div class="md-card-inner p-3 space-y-1">
              <b class="text-xs">Save, Print &amp; Shortcuts</b>
              <p class="md-body-sm">Export <code>.json</code> or import <code>.chum5</code> via <b>Tools</b>. Shortcuts: <span class="mono">Ctrl+K</span> Search, <span class="mono">Ctrl+Z/Y</span> Undo/Redo, <span class="mono">Ctrl+/</span> All Keys.</p>
            </div>
          </div>
        </div>

        <!-- PLAYER GLOSSARY -->
        <div class="md-card p-4 space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <span class="md-overline">SR5 Player Glossary (${filteredGloss.length})</span>
            <span class="md-body-sm">Use search above to filter</span>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-2">
            ${filteredGloss.map(g => `
              <div class="md-card-inner p-2.5 space-y-1">
                <b style="color: var(--md-primary);">${esc(g.term)}</b>
                <div class="md-body-sm leading-snug">${esc(g.def)}</div>
              </div>
            `).join("") || '<div class="md-body-sm">No glossary terms match your search.</div>'}
          </div>
        </div>
      </div>
    `;
  }

  function renderGmGuide() {
    const q = searchQuery;
    const filteredGloss = GM_GLOSSARY.filter(g => !q || `${g.term} ${g.def}`.toLowerCase().includes(q));
    return `
      <div class="space-y-4 text-xs">
        <!-- GM SESSION FLOWCHART -->
        <div class="md-card p-4 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span class="md-overline">GM Session Flow</span>
              <h4 class="md-title">Prep &rarr; Run &rarr; Debrief</h4>
            </div>
            <span class="md-badge-tertiary px-2.5 py-0.5 mono font-bold">Player-Safe Handouts Ready</span>
          </div>
          ${renderFlowchart([
            { title: "1. Prep Run", sub: "Run Planner: Briefing, Map & Host" },
            { title: "2. Load Scene", sub: "Push Zone, Noise & Background Count" },
            { title: "3. Run Table", sub: "GM Mode: Combat, Alerts & Chase" },
            { title: "4. Debrief", sub: "Split Payout, Journal & Downtime" }
          ])}
        </div>

        <!-- 4 GM VIEWS -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div class="md-card p-3.5 space-y-1.5" style="border-left: 3px solid var(--md-error);">
            <div class="flex items-center justify-between"><b class="text-sm">1. GM Mode</b><span class="md-badge-error px-2 py-0.5 mono text-[10px]">LIVE PLAY</span></div>
            <p class="md-body-sm"><b>Combat Tracker:</b> Sync PCs, filter Meatspace / Astral / Matrix planes, spawn Grunts/Critters/IC, track Passes (-10) and Interrupts (-5/-10).</p>
            <p class="md-body-sm"><b>Security, Chase &amp; NPCs:</b> Escalate facility alerts with HTR countdowns, run vehicle chases, and spawn saved NPCs.</p>
          </div>
          <div class="md-card p-3.5 space-y-1.5" style="border-left: 3px solid var(--md-primary);">
            <div class="flex items-center justify-between"><b class="text-sm">2. Run Planner</b><span class="md-badge-primary px-2 py-0.5 mono text-[10px]">PREP</span></div>
            <p class="md-body-sm"><b>Mission Files &amp; Maps:</b> Write briefings, sketch floorplans, tag GM-Only pins, and export clean Player Handouts (<code>.html</code>).</p>
            <p class="md-body-sm"><b>Locations, Hosts &amp; Generator:</b> Save reusable sites, map Matrix Hosts, and roll random run hooks offline.</p>
          </div>
          <div class="md-card p-3.5 space-y-1.5" style="border-left: 3px solid var(--md-tertiary);">
            <div class="flex items-center justify-between"><b class="text-sm">3. Group Overview</b><span class="md-badge-tertiary px-2 py-0.5 mono text-[10px]">CAMPAIGN</span></div>
            <p class="md-body-sm"><b>Power Audit &amp; Ledger:</b> Compare party pools, split run payouts, fence paydata, and track shared funds.</p>
            <p class="md-body-sm"><b>Downtime, Contacts &amp; Journal:</b> Advance the campaign clock, track training/upkeep, map contacts, and log sessions.</p>
          </div>
          <div class="md-card p-3.5 space-y-1.5" style="border-left: 3px solid var(--md-secondary);">
            <div class="flex items-center justify-between"><b class="text-sm">4. World Overview</b><span class="md-badge-secondary px-2 py-0.5 mono text-[10px]">WORLD</span></div>
            <p class="md-body-sm"><b>Dossiers &amp; House Rules:</b> Track faction reputation (-5..+5), toggle campaign rules, and pick table rulings for SR5 sourcebook conflicts.</p>
            <p class="md-body-sm"><b>Zones &amp; Ref:</b> Quick AAA-Z response times, Fake SIN checks, Noise, and Background Count.</p>
          </div>
        </div>

        <!-- MAP CONTROLS -->
        <div class="md-card p-4 space-y-2">
          <span class="md-overline">Map Editor &amp; Host Map Controls</span>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-2">
            <div class="md-card-inner p-2.5"><b style="color: var(--md-primary);">Zoom &amp; Pan:</b> Mouse wheel zooms (50%-400%). Hold <b>Alt + Drag</b> or Middle-Click to pan.</div>
            <div class="md-card-inner p-2.5"><b style="color: var(--md-primary);">Edit Objects:</b> Use <b>Select / Move</b> to drag, resize, link pins to Objectives/Hosts, or toggle <b>GM Only</b>.</div>
            <div class="md-card-inner p-2.5"><b style="color: var(--md-primary);">Player-Safe:</b> On by default before screen-sharing; strips all <b>GM Only</b> secrets from <code>.html</code> handouts.</div>
          </div>
        </div>

        <!-- GM GLOSSARY -->
        <div class="md-card p-4 space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <span class="md-overline">SR5 GM Glossary (${filteredGloss.length})</span>
            <span class="md-body-sm">Use search above to filter</span>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-3 gap-2">
            ${filteredGloss.map(g => `
              <div class="md-card-inner p-2.5 space-y-1">
                <b style="color: var(--md-tertiary);">${esc(g.term)}</b>
                <div class="md-body-sm leading-snug">${esc(g.def)}</div>
              </div>
            `).join("") || '<div class="md-body-sm">No GM glossary terms match your search.</div>'}
          </div>
        </div>
      </div>
    `;
  }

  function renderActionsTab(countEl) {
    const actions = window.SR5Registry.getCollection("actions", "actions");
    const filtered = actions.filter(a => {
      if (actionTypeFilter !== "ALL" && !String(a.type || "").toLowerCase().includes(actionTypeFilter.toLowerCase())) return false;
      if (actionCatFilter !== "ALL" && classifyActionDomain(a) !== actionCatFilter) return false;
      if (!searchQuery) return true;
      const eff = getActionNote(a);
      return `${a.name} ${a.type || ""} ${a.category || ""} ${a.test || ""} ${eff} ${a.source || ""}`.toLowerCase().includes(searchQuery);
    });

    if (countEl) countEl.textContent = `${filtered.length} actions`;

    const filterBar = `
      <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b md-divider">
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="md-overline mr-1">Type:</span>
          ${["ALL", "Free", "Simple", "Complex", "Interrupt"].map(t => `
            <button type="button" onclick="SR5RulesModal.setTypeFilter('${esc(t)}')" class="md-chip py-0 px-2.5 text-xs ${actionTypeFilter === t ? 'selected' : ''}" style="height:26px;">${t}</button>
          `).join("")}
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="md-overline mr-1">Domain:</span>
          ${["ALL", "Combat", "Matrix", "Magic", "Vehicle", "Other"].map(c => `
            <button type="button" onclick="SR5RulesModal.setCategoryFilter('${esc(c)}')" class="md-chip py-0 px-2.5 text-xs ${actionCatFilter === c ? 'selected' : ''}" style="height:26px;">${c}</button>
          `).join("")}
        </div>
      </div>
    `;

    const groupOrder = ["Free", "Simple", "Complex", "Interrupt", "Other"];
    const groups = { Free: [], Simple: [], Complex: [], Interrupt: [], Other: [] };
    filtered.slice(0, 120).forEach(a => {
      const t = String(a.type || "").toLowerCase();
      if (t.includes("free")) groups.Free.push(a);
      else if (t.includes("simple")) groups.Simple.push(a);
      else if (t.includes("complex")) groups.Complex.push(a);
      else if (t.includes("interrupt")) groups.Interrupt.push(a);
      else groups.Other.push(a);
    });

    const badgeFor = (g) => g === "Interrupt" ? "md-badge-error" : (g === "Complex" ? "md-badge-tertiary" : "md-badge-primary");

    const sections = groupOrder
      .filter(g => groups[g].length > 0)
      .map(g => `
        <div class="space-y-1.5">
          <div class="flex items-center gap-2 pt-1">
            <span class="${badgeFor(g)} px-2 py-0.5 mono text-[10px] font-bold uppercase">${g} Actions (${groups[g].length})</span>
          </div>
          <div class="space-y-1">
            ${groups[g].map(a => {
              const rawCost = String(a.initiativecost || "").trim();
              const cleanCost = (rawCost && !/^(no|none|n\/a|false|null|0)$/i.test(rawCost)) ? ` (${rawCost} Init)` : "";
              const ft = formatActionTest(a.test);
              const note = getActionNote(a);
              return `
                <div class="md-card-inner px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs">
                  <div class="min-w-0 flex-1">
                    <div class="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                      <span class="font-bold text-sm">${esc(a.name)}${cleanCost ? `<span class="mono text-xs ml-1" style="color: var(--md-error);">${esc(cleanCost)}</span>` : ""}</span>
                      ${ft ? `<span class="mono text-[11px]" style="color: var(--md-primary);">${esc(ft)}</span>` : ""}
                    </div>
                    ${note ? `<div class="md-body-sm leading-snug mt-0.5">${esc(note)}</div>` : ""}
                  </div>
                  <span class="md-badge-secondary px-2 py-0.5 mono text-[10px] font-bold shrink-0 self-start sm:self-center">${esc(a.source || "SR5")} p.${esc(a.page || "?")}</span>
                </div>
              `;
            }).join("")}
          </div>
        </div>
      `).join("");

    return filterBar + (sections || '<div class="md-body-sm p-2">No matching actions found.</div>');
  }

  function renderRulebookIndexTab(countEl) {
    const allRules = window.SR5Registry.getCollection("references", "rules").filter(isActualRuleEntry);
    const topics = ["ALL", "Combat", "Magic", "Matrix", "Rigging", "Chargen", "Gear & Ware", "GM", "Core"];
    const filtered = allRules.filter(r => {
      if (ruleTopicFilter !== "ALL" && classifyRuleTopic(r) !== ruleTopicFilter) return false;
      if (!searchQuery) return true;
      return `${r.name} ${r.source || ""} ${r.page || ""}`.toLowerCase().includes(searchQuery);
    });

    if (countEl) countEl.textContent = `${filtered.length} rules`;

    const filterBar = `
      <div class="flex flex-wrap items-center gap-1.5 pb-2 border-b md-divider">
        <span class="md-overline mr-1">Topic:</span>
        ${topics.map(tp => `
          <button type="button" onclick="SR5RulesModal.setRuleTopic('${esc(tp)}')" class="md-chip py-0 px-2.5 text-xs ${ruleTopicFilter === tp ? 'selected' : ''}" style="height:26px;">${tp}</button>
        `).join("")}
      </div>
    `;

    const listHtml = `
      <div class="grid grid-cols-1 md:grid-cols-2 gap-1.5">
        ${filtered.slice(0, 120).map(r => {
          const tp = classifyRuleTopic(r);
          return `
            <div class="md-card-inner px-3 py-2 flex items-center justify-between gap-2 text-xs">
              <div class="min-w-0 flex items-center gap-2">
                <span class="md-badge-secondary px-1.5 py-0 text-[10px] mono shrink-0">${esc(tp)}</span>
                <span class="font-medium truncate">${esc(r.name)}</span>
              </div>
              <span class="md-badge-primary px-2 py-0.5 text-[11px] font-bold mono shrink-0">${esc(r.source || "SR5")} p.${esc(r.page || "?")}</span>
            </div>
          `;
        }).join("")}
      </div>
    `;

    return filterBar + (filtered.length ? listHtml : '<div class="md-body-sm p-2">No matching rule references found.</div>');
  }

  function render() {
    const gridEl = document.getElementById("rules-results-grid");
    const countEl = document.getElementById("rules-results-count");
    if (!gridEl) return;

    if (activeTab === "guide") {
      if (countEl) countEl.textContent = "Player Guide";
      gridEl.innerHTML = renderPlayerGuide();
      return;
    }

    if (activeTab === "gm_guide") {
      if (countEl) countEl.textContent = "GM Guide";
      gridEl.innerHTML = renderGmGuide();
      return;
    }

    if (activeTab === "actions") {
      gridEl.innerHTML = renderActionsTab(countEl);
    } else {
      gridEl.innerHTML = renderRulebookIndexTab(countEl);
    }
  }

  return { open, openGuide, openGmGuide, close, setTab, onSearch, setTypeFilter, setCategoryFilter, setRuleTopic };
})();
