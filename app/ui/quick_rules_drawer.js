/**
 * SIXTH WORLD NEXUS UI - PHASE 4: GLOBAL DB LOOKUP & CONTEXTUAL QUICK RULES DRAWER
 * Exposed on window.SR5QuickRules. Press Ctrl+K anywhere to toggle.
 * 100% offline, zero external calls, zero dice rollers.
 */
window.SR5QuickRules = (function() {
  let mode = "search"; // search | cheats
  let searchQuery = "";
  let domainFilter = "ALL";
  let flatIndex = null;

  const INDEX_SPEC = [
    { domain: "spells",        col: "spells",       tag: "Spell" },
    { domain: "powers",        col: "powers",       tag: "Adept Power" },
    { domain: "qualities",     col: "qualities",    tag: "Quality" },
    { domain: "weapons",       col: "weapons",      tag: "Weapon" },
    { domain: "weapons",       col: "accessories",  tag: "Weapon Mod" },
    { domain: "armor",         col: "armors",       tag: "Armor" },
    { domain: "armor",         col: "mods",         tag: "Armor Mod" },
    { domain: "cyberware",     col: "cyberwares",   tag: "Cyberware" },
    { domain: "bioware",       col: "biowares",     tag: "Bioware" },
    { domain: "gear",          col: "gears",        tag: "Gear" },
    { domain: "vehicles",      col: "vehicles",     tag: "Vehicle" },
    { domain: "programs",      col: "programs",     tag: "Program" },
    { domain: "complexforms",  col: "complexforms", tag: "Complex Form" },
    { domain: "metamagic",     col: "metamagics",   tag: "Metamagic" },
    { domain: "critterpowers", col: "powers",       tag: "Critter Power" },
    { domain: "actions",       col: "actions",      tag: "Action" },
    { domain: "references",    col: "rules",        tag: "Rule Ref" }
  ];

  const CHEAT_SHEETS = [
    {
      title: "Firing Modes & Full Auto (SR5 p. 178)",
      tag: "COMBAT",
      rows: [
        ["SS / SA (1 rd)", "Simple Action | 0 Defense mod | +1 Recoil"],
        ["SA Burst (3 rds)", "Complex Action | -2 Target Defense | +3 Recoil"],
        ["BF Short (3 rds)", "Simple Action | -2 Target Defense | +3 Recoil"],
        ["BF Long (6 rds)", "Complex Action | -5 Target Defense | +6 Recoil"],
        ["FA Simple (6 rds)", "Simple Action | -5 Target Defense | +6 Recoil"],
        ["FA Complex (10 rds)", "Complex Action | -9 Target Defense | +10 Recoil"],
        ["Suppressing Fire (20 rds)", "Complex Action | 10m cone | No recoil | Targets roll REA+EDG vs hits or take base DV"]
      ]
    },
    {
      title: "Called Shots Quick-Card (SR5 p. 195 / R&G p. 111)",
      tag: "COMBAT",
      rows: [
        ["Vitals (-4)", "+2 DV on hit (stacks with ammo AP)."],
        ["Bullseye Double-Tap (-4)", "2–3 AP rounds: multiply negative AP x2 or x3 (no defense penalty)."],
        ["Ricochet (-3)", "Bounce shot around cover (-1 per extra bounce; halves cover bonus)."],
        ["Shake Up (-4)", "If attack deals damage, target loses -5 Initiative Score."],
        ["Disarm / Blast Out (-4)", "Force target to drop held weapon/item (opposed STR+BOD or Phys Limit)."],
        ["Bypass Armor (-4 to -6)", "Target exposed unarmored gap / eyes; ignores standard armor."]
      ]
    },
    {
      title: "Reckless Spellcasting & Overcasting (SR5 p. 281)",
      tag: "MAGIC",
      rows: [
        ["Reckless Spellcasting", "Cast as a Simple Action instead of Complex, but add +3 to Drain Value!"],
        ["Overcasting (F > MAG)", "Allowed up to Force = MAG x 2; Drain becomes Physical if kept Hits > MAG."],
        ["Sustaining Penalty", "-2 dice to all actions per sustained spell (waived by Sustaining Focus / Focused Conc)."],
        ["Counterspelling", "Free Action (or -5 Interrupt): assign Counterspelling dice to protect up to MAG allies."],
        ["Reagents (Limit Set)", "Spend drams equal to desired Limit to replace Force as the spell's Limit."]
      ]
    },
    {
      title: "Brute Force, Hack on the Fly & Matrix (SR5 p. 235)",
      tag: "MATRIX",
      rows: [
        ["Brute Force (Complex)", "Cybercombat + LOG [Attack] vs WIL + Firewall | Places 1 Mark (2 @ -4, 3 @ -10); target alerted!"],
        ["Hack on the Fly (Complex)", "Hacking + LOG [Sleaze] vs INT + Firewall | Quiet Mark; net hits also act as Matrix Perception."],
        ["Data Spike (Complex)", "Cybercombat + LOG [Attack] vs INT + Firewall | DV = Attack + net hits + 2 per Mark."],
        ["Marks (1 / 2 / 3)", "1M: Edit/Spoof/Enter Host | 2M: Trace Icon (GPS!) | 3M: Format / Reboot / Control Device."],
        ["Overwatch & Convergence", "Hits from illegal actions add to OS (+2d6 / 15m). At 40 OS -> GOD hits for 12 DV + Dumpshock!"]
      ]
    },
    {
      title: "Astral Space, Wards & Spirits (SR5 p. 312)",
      tag: "ASTRAL",
      rows: [
        ["Dual Natured", "Astral Perception or active Foci/Sustained spells exist on both planes (-2 to physical-only actions)."],
        ["Mana Barrier / Ward", "Resists intrusion with Force x 2 dice; active Foci/Sustained spells clash when crossing!"],
        ["Manifest vs Materialize", "Manifesting is purely psychic image; Materializing (Spirits) gives physical body + Hardened Armor (F x 2)."],
        ["Astral Signature", "Lingers Force hours; 3+ Assensing hits reads signature; Cleanse = 1 Complex Action per Force."]
      ]
    },
    {
      title: "Edge Actions & Interrupt Economy (SR5 p. 56 & 167)",
      tag: "CORE",
      rows: [
        ["Push the Limit (1 Edge)", "Add +EDG dice, ignore Limit, Rule of 6 (exploding 6s)."],
        ["Second Chance (1 Edge)", "Reroll all dice that did not score a hit once."],
        ["Blitz / Seize Init (1 Edge)", "Roll 5d6 Physical Initiative (Blitz) OR act first this turn (Seize)."],
        ["Block / Parry / Dodge (-5)", "Interrupt (-5 Init): add Unarmed / Melee / Gymnastics to one Defense test."],
        ["Hit the Dirt (-5)", "Interrupt (-5 Init): drop prone immediately vs Suppressive Fire or ranged attack."],
        ["Full Defense (-10)", "Interrupt (-10 Init): add +WIL to ALL Defense tests until end of Combat Turn."]
      ]
    }
  ];

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function summarizeEntry(item, tag) {
    const parts = [];
    if (item.category) parts.push(item.category);
    if (tag === "Weapon") {
      if (item.damage) parts.push(`DV ${item.damage}`);
      if (item.ap !== undefined) parts.push(`AP ${item.ap}`);
      if (item.accuracy) parts.push(`Acc ${item.accuracy}`);
      if (item.mode && item.mode !== "0") parts.push(item.mode);
    } else if (tag === "Armor") {
      if (item.armor) parts.push(`Armor ${item.armor}`);
      if (item.armorcapacity) parts.push(`Cap ${item.armorcapacity}`);
    } else if (tag === "Spell") {
      if (item.type) parts.push(item.type);
      if (item.range) parts.push(item.range);
      if (item.duration) parts.push(item.duration);
      if (item.dv) parts.push(`Drain ${item.dv}`);
    } else if (tag === "Adept Power") {
      if (item.points !== undefined) parts.push(`${item.points} PP`);
      if (item.action) parts.push(item.action);
    } else if (tag === "Quality") {
      if (item.karma !== undefined) parts.push(`${item.karma}K`);
      if (window.SR5QualityMechanics) {
        const eff = window.SR5QualityMechanics.describeEffect(item, 1);
        if (eff && !eff.startsWith("Roleplay")) parts.push(eff);
      }
    } else if (tag === "Cyberware" || tag === "Bioware") {
      if (item.ess !== undefined) parts.push(`Ess ${item.ess}`);
      if (item.capacity) parts.push(`Cap ${item.capacity}`);
    } else if (tag === "Complex Form") {
      if (item.target) parts.push(item.target);
      if (item.fv) parts.push(`Fade ${item.fv}`);
    } else if (tag === "Action") {
      if (item.type) parts.push(item.type);
      if (item.initiativecost) parts.push(`${item.initiativecost} Init`);
    } else if (tag === "Critter Power") {
      if (item.action) parts.push(item.action);
      if (item.range) parts.push(item.range);
    }
    if (item.avail) parts.push(`Avail ${item.avail}`);
    if (item.cost && Number(item.cost) > 0) parts.push(`${Number(item.cost).toLocaleString()}¥`);
    return parts.filter(Boolean).join(" | ");
  }

  function buildIndex() {
    if (flatIndex && flatIndex.length > 0) return flatIndex;
    if (!window.SR5Registry) return [];
    if (!window.SR5Registry.isReady) window.SR5Registry.init();

    const rows = [];
    for (const spec of INDEX_SPEC) {
      const list = window.SR5Registry.getCollection(spec.domain, spec.col);
      for (const item of list) {
        if (!item || !item.name) continue;
        const src = `${item.source || "SR5"} p.${item.page || "?"}`;
        const summary = summarizeEntry(item, spec.tag);
        rows.push({
          name: String(item.name),
          tag: spec.tag,
          src,
          summary,
          hay: `${item.name} ${spec.tag} ${item.category || ""} ${src} ${summary}`.toLowerCase()
        });
      }
    }
    flatIndex = rows;
    return flatIndex;
  }

  function invalidateIndex() {
    flatIndex = null;
  }

  function ensureDrawerDOM() {
    if (document.getElementById("sr5-quick-rules-drawer")) return;
    const el = document.createElement("div");
    el.id = "sr5-quick-rules-drawer";
    el.className = "fixed inset-0 z-50 hidden flex justify-end";
    el.style.backgroundColor = "rgba(12, 14, 19, 0.72)";
    el.onclick = (e) => { if (e.target === el) close(); };
    el.innerHTML = `
      <aside class="w-full max-w-2xl h-full flex flex-col border-l md-divider" style="background-color: var(--md-surface);">
        <div class="px-5 py-3.5 flex items-center justify-between gap-2 border-b md-divider" style="background-color: var(--md-surface-container);">
          <div>
            <span class="md-overline block">CTRL+K GLOBAL LOOKUP</span>
            <h3 class="md-title">Quick Rules &amp; Database Search</h3>
          </div>
          <button type="button" onclick="SR5QuickRules.close()" class="md-btn-outlined py-1 px-3">Close (Esc)</button>
        </div>
        <div class="px-5 py-2.5 flex flex-wrap items-center gap-2 border-b md-divider" style="background-color: var(--md-surface-container-low);">
          <button id="qr-tab-search" type="button" onclick="SR5QuickRules.setMode('search')" class="md-chip selected">1. Global DB Search</button>
          <button id="qr-tab-cheats" type="button" onclick="SR5QuickRules.setMode('cheats')" class="md-chip">2. Quick Rules Cheat Sheets</button>
          <button type="button" onclick="SR5QuickRules.close(); SR5Calculators.open();" class="md-btn-outlined py-1 px-2.5 text-xs ml-auto">Open Calculators &rarr;</button>
        </div>
        <div id="qr-controls" class="px-5 py-3 space-y-2 border-b md-divider" style="background-color: var(--md-surface-container-low);">
          <input id="qr-search-input" type="text" placeholder="Search all spells, powers, gear, cyberware, qualities, actions (e.g. Fireball, Wired Reflexes, APDS)..."
            oninput="SR5QuickRules.onSearch(this.value)" class="md-search-bar w-full" style="height:40px;" />
          <div id="qr-domain-chips" class="flex flex-wrap gap-1.5"></div>
        </div>
        <div id="qr-meta" class="px-5 py-1.5 md-body-sm mono border-b md-divider" style="background-color: var(--md-surface);"></div>
        <div id="qr-body" class="flex-1 overflow-y-auto p-4 space-y-2.5"></div>
      </aside>
    `;
    document.body.appendChild(el);
  }

  function open(initialMode) {
    ensureDrawerDOM();
    if (initialMode) mode = initialMode;
    document.getElementById("sr5-quick-rules-drawer").classList.remove("hidden");
    render();
    if (mode === "search") {
      const inp = document.getElementById("qr-search-input");
      if (inp) { inp.value = searchQuery; inp.focus(); }
    }
  }

  function close() {
    const el = document.getElementById("sr5-quick-rules-drawer");
    if (el) el.classList.add("hidden");
  }

  function setMode(m) {
    mode = m === "cheats" ? "cheats" : "search";
    render();
  }

  function onSearch(q) {
    searchQuery = String(q || "");
    render();
  }

  function setDomainFilter(tag) {
    domainFilter = tag;
    render();
  }

  function render() {
    const bodyEl = document.getElementById("qr-body");
    const metaEl = document.getElementById("qr-meta");
    const ctrlEl = document.getElementById("qr-controls");
    const chipsEl = document.getElementById("qr-domain-chips");
    if (!bodyEl) return;

    document.getElementById("qr-tab-search")?.classList.toggle("selected", mode === "search");
    document.getElementById("qr-tab-cheats")?.classList.toggle("selected", mode === "cheats");
    if (ctrlEl) ctrlEl.style.display = mode === "search" ? "" : "none";

    if (mode === "cheats") {
      if (metaEl) metaEl.textContent = "Contextual SR5 Core & Run & Gun Tabletop Cheat Sheets (Zero Dice Rollers)";
      bodyEl.innerHTML = CHEAT_SHEETS.map(cs => `
        <div class="md-card p-4 space-y-2.5 text-xs">
          <div class="flex items-center justify-between gap-2 pb-1.5 border-b md-divider">
            <b class="text-sm" style="color: var(--md-primary);">${esc(cs.title)}</b>
            <span class="md-badge-secondary px-2 py-0.5 mono text-[10px] font-bold">${esc(cs.tag)}</span>
          </div>
          <div class="space-y-1.5">
            ${cs.rows.map(([k, v]) => `
              <div class="md-card-inner px-3 py-2">
                <div class="font-bold mono" style="color: var(--md-tertiary);">${esc(k)}</div>
                <div class="md-body-sm mt-0.5">${esc(v)}</div>
              </div>
            `).join("")}
          </div>
        </div>
      `).join("");
      return;
    }

    const idx = buildIndex();
    const filterTags = ["ALL", "Spell", "Adept Power", "Quality", "Weapon", "Armor", "Cyberware", "Bioware", "Gear", "Program", "Action", "Rule Ref"];
    if (chipsEl) {
      chipsEl.innerHTML = filterTags.map(t => `
        <button type="button" onclick="SR5QuickRules.setDomainFilter('${esc(t)}')" class="md-chip py-0 px-2 text-[11px] ${domainFilter === t ? 'selected' : ''}" style="height:26px;">
          ${esc(t)}
        </button>
      `).join("");
    }

    const q = searchQuery.trim().toLowerCase();
    const terms = q ? q.split(/\s+/).filter(Boolean) : [];
    const matches = [];
    for (let i = 0; i < idx.length; i++) {
      const row = idx[i];
      if (domainFilter !== "ALL" && row.tag !== domainFilter) continue;
      if (terms.length > 0 && !terms.every(tm => row.hay.includes(tm))) continue;
      matches.push(row);
      if (matches.length >= 80 && !q) break;
    }

    if (metaEl) {
      metaEl.textContent = q
        ? `Found ${matches.length} matches across ${idx.length.toLocaleString()} indexed SR5 entries (showing top ${Math.min(80, matches.length)})`
        : `${idx.length.toLocaleString()} SR5 entries indexed. Type to search or pick a filter.`;
    }

    bodyEl.innerHTML = matches.slice(0, 80).map(r => `
      <div class="md-card-inner px-3.5 py-2.5 flex items-start justify-between gap-2 text-xs">
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="md-badge-secondary px-1.5 py-0.5 mono text-[10px] font-bold">${esc(r.tag)}</span>
            <b class="text-sm">${esc(r.name)}</b>
          </div>
          ${r.summary ? `<div class="md-body-sm mono mt-1">${esc(r.summary)}</div>` : ''}
        </div>
        <span class="md-badge-primary px-2 py-0.5 mono text-[11px] font-bold shrink-0">${esc(r.src)}</span>
      </div>
    `).join("") || '<div class="md-body-sm p-3">No matching entries found in offline database.</div>';
  }

  // Escape closes Quick Rules Drawer (Ctrl+K is handled by SR5CommandPalette)
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      const drawer = document.getElementById("sr5-quick-rules-drawer");
      if (drawer && !drawer.classList.contains("hidden")) close();
    }
  });

  return { open, close, setMode, onSearch, setDomainFilter, invalidateIndex };
})();
