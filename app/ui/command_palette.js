/**
 * SIXTH WORLD NEXUS UI - NIVÅ 2.1: UNIVERSAL CTRL+K COMMAND PALETTE
 * Spotlight / VS Code-style global search across Roster, Active Runner,
 * Campaign/GM data, Views, Actions, Calculators & 9,000+ SR5 DB entries.
 * 100% Offline (file:///), zero external calls, zero dice rollers.
 */
window.SR5CommandPalette = (function() {
  let isOpen = false;
  let query = "";
  let scope = "ALL"; // ALL | nav | runner | gm | calcs | db
  let activeIdx = 0;
  let visibleItems = [];
  let dbCache = null;

  const DB_SPECS = [
    { domain: "spells",        col: "spells",       tag: "Spell" },
    { domain: "powers",        col: "powers",       tag: "Adept Power" },
    { domain: "qualities",     col: "qualities",    tag: "Quality" },
    { domain: "weapons",       col: "weapons",      tag: "Weapon" },
    { domain: "armor",         col: "armors",       tag: "Armor" },
    { domain: "cyberware",     col: "cyberwares",   tag: "Cyberware" },
    { domain: "bioware",       col: "biowares",     tag: "Bioware" },
    { domain: "gear",          col: "gears",        tag: "Gear" },
    { domain: "vehicles",      col: "vehicles",     tag: "Vehicle" },
    { domain: "programs",      col: "programs",     tag: "Program" },
    { domain: "complexforms",  col: "complexforms", tag: "Complex Form" },
    { domain: "metamagic",     col: "metamagics",   tag: "Metamagic" },
    { domain: "actions",       col: "actions",      tag: "Action" },
    { domain: "references",    col: "rules",        tag: "Rule Ref" }
  ];

  const CALC_TABS = [
    { id: "grenade",  name: "Grenades & Chunky Salsa Calculator",  sub: "Blast falloff, wall bounce & scatter reference" },
    { id: "demo",     name: "Demolitions & Explosives Calculator", sub: "Rating x sqrt(kg), tamping & shaped charges" },
    { id: "ritual",   name: "Ritual & Alchemy Calculator",         sub: "Prep Drain, Potency duration & Ritual reagents" },
    { id: "healing",  name: "Medkit & Magical Healing Calculator", sub: "First Aid pool, Essence penalties & Heal spell" },
    { id: "barrier",  name: "Barrier Structure & Armor Lookup",    sub: "Penetration check, barrier soak & 1m2 breach" },
    { id: "hazards",  name: "Falling, Breath & Elemental Hazards", sub: "Fall DV, Gymnastics soak, Fire/Elec/Acid/Cold" },
    { id: "acoustic", name: "Acoustic & Hearing Detection",        sub: "Suppressed shots, footsteps & ambient modifiers" },
    { id: "os",       name: "Overwatch Score (OS) Tracker",        sub: "GOD Convergence (40 OS) & Reboot reset" }
  ];

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function safeParseLS(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function buildDbCache() {
    if (dbCache && dbCache.length > 0) return dbCache;
    if (!window.SR5Registry) return [];
    if (!window.SR5Registry.isReady) window.SR5Registry.init();
    const out = [];
    for (const spec of DB_SPECS) {
      const list = window.SR5Registry.getCollection(spec.domain, spec.col) || [];
      for (const it of list) {
        if (!it || !it.name) continue;
        const src = `${it.source || "SR5"} p.${it.page || "?"}`;
        const subParts = [];
        if (it.category) subParts.push(it.category);
        if (it.damage) subParts.push(`DV ${it.damage}`);
        if (it.armor) subParts.push(`Arm ${it.armor}`);
        if (it.dv) subParts.push(`Drain ${it.dv}`);
        if (it.points !== undefined) subParts.push(`${it.points} PP`);
        if (it.karma !== undefined) subParts.push(`${it.karma}K`);
        if (it.ess !== undefined) subParts.push(`Ess ${it.ess}`);
        if (it.avail) subParts.push(`Avail ${it.avail}`);
        if (it.cost && Number(it.cost) > 0) subParts.push(`${Number(it.cost).toLocaleString()}¥`);
        const sub = subParts.join(" | ") || src;
        out.push({
          scope: "db",
          group: "SR5 Database (9,000+)",
          badge: spec.tag,
          badgeCls: "md-badge-secondary",
          title: String(it.name),
          subtitle: sub,
          meta: src,
          hay: `${it.name} ${spec.tag} ${it.category || ""} ${src} ${sub}`.toLowerCase(),
          run: () => {
            close();
            if (window.SR5QuickRules) {
              window.SR5QuickRules.onSearch(String(it.name));
              window.SR5QuickRules.open("search");
            }
          }
        });
      }
    }
    dbCache = out;
    return dbCache;
  }

  function invalidateDbCache() {
    dbCache = null;
  }

  function collectNavigationAndActions() {
    const items = [];
    const addNav = (title, subtitle, badge, fn) => {
      items.push({
        scope: "nav",
        group: "Views & Navigation",
        badge,
        badgeCls: "md-badge-primary",
        title,
        subtitle,
        meta: "Go to View",
        hay: `${title} ${subtitle} ${badge} view tab`.toLowerCase(),
        run: () => { close(); fn(); }
      });
    };

    // Main Views & Builder Tabs
    addNav("Dashboard (Home)", "Recent Runners, Campaign Status, Quick Start & Pro Tools", "HOME", () => AppStore.setView("dashboard"));
    addNav("Play Sheet", "Live Dice Pools, Condition Monitors, Edge & Combat", "VIEW", () => AppStore.setView("play"));
    addNav("Builder: 1. Heritage & Life Modules", "Priorities, Metatype, Talent & Tradition", "BUILDER", () => { AppStore.setView("builder"); AppStore.setBuilderTab("heritage"); });
    addNav("Builder: 2. Attributes & Qualities", "Core/Special Attributes, Qualities & Martial Arts", "BUILDER", () => { AppStore.setView("builder"); AppStore.setBuilderTab("attributes"); });
    addNav("Builder: 3. Skills & Knowledge", "76 Active Skills, 15 Skill Groups & Knowledge", "BUILDER", () => { AppStore.setView("builder"); AppStore.setBuilderTab("skills"); });
    addNav("Builder: 4. Augmentations & Limbs", "Cyberware, Bioware, Cyberlimbs & Essence Hole", "BUILDER", () => { AppStore.setView("builder"); AppStore.setBuilderTab("augs"); });
    addNav("Builder: 5. Armory, Gear & Contacts", "Weapons, Ammo, Armor, SINs, Drugs & Lifestyles", "BUILDER", () => { AppStore.setView("builder"); AppStore.setBuilderTab("gear"); });
    addNav("Builder: 6. Magic, Matrix & Vehicles", "Spells, Powers, Cyberdecks, Programs & Drones", "BUILDER", () => { AppStore.setView("builder"); AppStore.setBuilderTab("magic_vehicles"); });
    addNav("Builder: 7. Career Mode & Ledger", "Career Lock, Reputation, Dossier & Karma/Nuyen Log", "BUILDER", () => { AppStore.setView("builder"); AppStore.setBuilderTab("career"); });

    // 4 Split GM Views & Subtabs
    if (window.SR5GMOverwatch?.GM_VIEWS) {
      for (const [vId, cfg] of Object.entries(window.SR5GMOverwatch.GM_VIEWS)) {
        for (const t of cfg.tabs) {
          addNav(`${cfg.title}: ${t.label}`, cfg.kicker, cfg.title.toUpperCase(), () => {
            window.SR5GMOverwatch.setViewTab(vId, t.id);
          });
        }
      }
    }

    // Quick Actions
    const addAct = (title, subtitle, badge, fn) => {
      items.push({
        scope: "nav",
        group: "Quick Actions & Tools",
        badge,
        badgeCls: "md-badge-tertiary",
        title,
        subtitle,
        meta: "Action",
        hay: `${title} ${subtitle} ${badge} action tool`.toLowerCase(),
        run: () => { close(); fn(); }
      });
    };

    addAct("Quick Rules Cheat Sheets", "Firing Modes, Called Shots, Magic, Matrix, Astral & Edge", "CHEATS", () => window.SR5QuickRules?.open("cheats"));
    addAct("Actions & Rulebook Page Finder", "260 SR5 Actions & 921 Rulebook References", "RULES", () => window.SR5RulesModal?.open());
    addAct("New Player Guide & Glossary", "7-Step Chargen Guide & SR5 Abbreviations", "GUIDE", () => window.SR5RulesModal?.openGuide());
    addAct("Homebrew & Custom Item Creator", "Build custom weapons, armor, gear & qualities", "STUDIO", () => window.SR5CustomItemBuilder?.open());
    addAct("Campaign & House Rules", "Configure campaign presets & rule overrides", "GM", () => window.SR5CampaignRules?.openModal());
    addAct("Sync, QR Code & Campaign Backup", "Export/Import QR card, sync codes & full backup", "BACKUP", () => window.SR5SyncBackup?.open());
    addAct("Print / Save A4 Character Sheet (PDF)", "Ink-saving tabletop A4 backup sheet", "PRINT", () => window.SR5PrintSheet?.openPreview());
    addAct("Create New Blank Runner", "Start a fresh character in Omni-Builder", "NEW", () => AppStore.newBlankRunner());
    addAct("Heal All Damage (Active Runner)", "Reset Physical, Stun & Matrix damage monitors to 0", "PLAY", () => window.SR5AdaptivePlaySheet?.healAll());
    addAct("Export Active Character (.swn.json)", "Download current runner JSON file", "EXPORT", () => AppStore.exportJson());
    addAct("Open Split View Side Panel", "View Cheat Sheets, Play Sheet or GM Tracker side-by-side", "SPLIT", () => window.SR5Workspace?.openSplitView("cheats"));
    addAct("Workspace & Layout Settings", "Normal/Compact density & Play Sheet card order", "LAYOUT", () => window.SR5Workspace?.openSettings());
    addAct("Clone / Duplicate Active Runner", "Create an editable copy of the active runner in Roster", "CLONE", () => AppStore.cloneCharacter());
    addAct("Undo Last Change (Ctrl+Z)", "Revert last Builder or Play Sheet change", "UNDO", () => AppStore.undo());
    addAct("Redo Change (Ctrl+Y)", "Re-apply undone change", "REDO", () => AppStore.redo());
    addAct("Theme, Accent & Text Scale (Appearance)", "Switch Dark / Light / High Contrast, accent color & text size", "THEME", () => window.SR5Appearance?.openModal());
    addAct("Toggle Global Tooltips (ON / OFF)", "Enable or disable hover/focus tooltips across the entire app", "TIPS", () => window.SR5Appearance?.toggleTooltips());
    addAct("Keyboard Shortcuts Guide (Ctrl+/)", "View all Ctrl+1..7, Ctrl+K, Ctrl+S & Undo shortcuts", "KEYS", () => window.SR5Shortcuts?.openModal());
    addAct("Toggle Tooltip ? Info Mode", "Tap/inspect SR5 tooltips without triggering actions", "HELP", () => window.SR5Tooltip?.toggleInspectMode());

    return items;
  }

  function collectRosterAndRunner() {
    const items = [];
    const roster = window.AppStore?.roster || {};
    const activeUid = window.AppStore?.state?.uid;

    // Roster Characters
    Object.values(roster).forEach(ch => {
      if (!ch || !ch.uid) return;
      const isAct = ch.uid === activeUid;
      items.push({
        scope: "runner",
        group: "Character Roster",
        badge: isAct ? "ACTIVE" : "RUNNER",
        badgeCls: isAct ? "md-badge-primary" : "md-badge-secondary",
        title: ch.name || "Unnamed Runner",
        subtitle: `${ch.metatype || "Human"} | ${ch.selectedTalent || "Mundane"}${ch.careerMode ? " | Career" : " | Chargen"}`,
        meta: isAct ? "Open Play Sheet" : "Switch Runner",
        hay: `${ch.name || ""} ${ch.handle || ""} ${ch.metatype || ""} ${ch.selectedTalent || ""} roster character`.toLowerCase(),
        run: () => {
          close();
          AppStore.loadFromRoster(ch.uid);
          AppStore.setView("play");
        }
      });
    });

    // Active Runner Items
    const st = window.AppStore?.state;
    if (!st) return items;
    const sheet = window.SR5Calculator ? window.SR5Calculator.compute(st) : {};

    (sheet.computedWeapons || []).forEach(w => {
      items.push({
        scope: "runner",
        group: "Active Runner Gear & Pools",
        badge: "WEAPON",
        badgeCls: "md-badge-error",
        title: w.name,
        subtitle: `Pool ${w.dicePool}d6 [Lim ${w.accuracy}] | DV ${w.damage} | AP ${w.ap}`,
        meta: "Play Sheet",
        hay: `${w.name} ${w.category || ""} ${w.skillUsed || ""} weapon gun`.toLowerCase(),
        run: () => { close(); AppStore.setView("play"); }
      });
    });

    (sheet.computedSkills || []).forEach(sk => {
      items.push({
        scope: "runner",
        group: "Active Runner Gear & Pools",
        badge: "SKILL",
        badgeCls: "md-badge-primary",
        title: sk.name,
        subtitle: `${sk.attribute}+${sk.rating}${sk.spec ? ` (+2 ${sk.spec})` : ""} → ${sk.dicePool}d6 [Lim ${sk.limit}]`,
        meta: "Builder Skills",
        hay: `${sk.name} ${sk.attribute} ${sk.spec || ""} skill pool`.toLowerCase(),
        run: () => { close(); AppStore.setView("builder"); AppStore.setBuilderTab("skills"); }
      });
    });

    (st.augmentations || []).forEach(a => {
      items.push({
        scope: "runner",
        group: "Active Runner Gear & Pools",
        badge: a.type === "bioware" ? "BIO" : "CYBER",
        badgeCls: "md-badge-tertiary",
        title: a.name + (a.rating > 1 ? ` (R${a.rating})` : ""),
        subtitle: `${a.grade || "Standard"} | ${a.wireless ? "Wireless ON" : "Wireless OFF"}`,
        meta: "Builder Augs",
        hay: `${a.name} ${a.type || ""} ${a.grade || ""} augmentation ware`.toLowerCase(),
        run: () => { close(); AppStore.setView("builder"); AppStore.setBuilderTab("augs"); }
      });
    });

    (st.spells || []).forEach(sp => {
      items.push({
        scope: "runner",
        group: "Active Runner Gear & Pools",
        badge: "SPELL",
        badgeCls: "md-badge-primary",
        title: sp.name,
        subtitle: `Learned ${sp.castForm || "Spell"}`,
        meta: "Builder Magic",
        hay: `${sp.name} spell magic`.toLowerCase(),
        run: () => { close(); AppStore.setView("builder"); AppStore.setBuilderTab("magic_vehicles"); }
      });
    });

    (st.gear || []).forEach(g => {
      items.push({
        scope: "runner",
        group: "Active Runner Gear & Pools",
        badge: "GEAR",
        badgeCls: "md-badge-secondary",
        title: g.name + (g.rating > 1 ? ` (R${g.rating})` : ""),
        subtitle: g.identityName ? `Identity: ${g.identityName}` : `Qty x${g.qty || 1}`,
        meta: "Builder Gear",
        hay: `${g.name} ${g.identityName || ""} gear equipment`.toLowerCase(),
        run: () => { close(); AppStore.setView("builder"); AppStore.setBuilderTab("gear"); }
      });
    });

    (st.contacts || []).forEach(c => {
      items.push({
        scope: "runner",
        group: "Active Runner Gear & Pools",
        badge: "CONTACT",
        badgeCls: "md-badge-secondary",
        title: c.name,
        subtitle: `${c.role || "Contact"} | C${c.connection} / L${c.loyalty}`,
        meta: "Builder Contacts",
        hay: `${c.name} ${c.role || ""} contact`.toLowerCase(),
        run: () => { close(); AppStore.setView("builder"); AppStore.setBuilderTab("gear"); }
      });
    });

    return items;
  }

  function collectGmAndCampaign() {
    const items = [];
    const gmState = window.SR5GMOverwatch?.getState?.();
    if (gmState && Array.isArray(gmState.combatants)) {
      gmState.combatants.forEach(c => {
        items.push({
          scope: "gm",
          group: "Campaign & GM Data",
          badge: c.type || "NPC",
          badgeCls: c.type === "PC" ? "md-badge-primary" : "md-badge-error",
          title: c.name,
          subtitle: `Init ${c.initScore} | Pool ${c.pool}d6 | Armor ${c.armor || 0} | P:${c.physDmg}/${c.maxPhys}`,
          meta: "GM Tracker",
          hay: `${c.name} ${c.type || ""} ${c.notes || ""} combatant npc tracker`.toLowerCase(),
          run: () => { close(); window.SR5GMOverwatch.setViewTab("gm", "tracker"); }
        });
      });
    }

    // Scan saved campaign/GM lists in localStorage safely
    const lsSources = [
      { key: "chummernext_gm_missions_v1",  badge: "MISSION",  view: "run_planner",    tab: "missions",  label: "Run Planner" },
      { key: "chummernext_gm_locations_v1", badge: "LOCATION", view: "run_planner",    tab: "locations", label: "Locations" },
      { key: "chummernext_gm_hosts_v1",     badge: "HOST",     view: "run_planner",    tab: "hosts",     label: "Matrix Hosts" },
      { key: "chummernext_gm_dossiers_v1",  badge: "DOSSIER",  view: "world_overview", tab: "dossiers",  label: "Dossiers" },
      { key: "chummernext_gm_npcs_v1",      badge: "NPC LIB",  view: "gm",             tab: "npcs",      label: "NPC Library" }
    ];

    for (const src of lsSources) {
      const parsed = safeParseLS(src.key);
      if (!parsed) continue;
      const arr = Array.isArray(parsed)
        ? parsed
        : (Array.isArray(parsed.items) ? parsed.items : (Array.isArray(parsed.missions) ? parsed.missions : (Array.isArray(parsed.locations) ? parsed.locations : (Array.isArray(parsed.hosts) ? parsed.hosts : (Array.isArray(parsed.dossiers) ? parsed.dossiers : Object.values(parsed))))));
      if (!Array.isArray(arr)) continue;
      arr.forEach(entry => {
        if (!entry || typeof entry !== "object") return;
        const nm = entry.title || entry.name || entry.codename || entry.faction || "";
        if (!nm) return;
        const desc = entry.employer || entry.district || entry.zone || entry.role || entry.type || (entry.rating ? `Rating ${entry.rating}` : "");
        items.push({
          scope: "gm",
          group: "Campaign & GM Data",
          badge: src.badge,
          badgeCls: "md-badge-tertiary",
          title: String(nm),
          subtitle: String(desc || src.label),
          meta: src.label,
          hay: `${nm} ${desc} ${src.badge} ${src.label}`.toLowerCase(),
          run: () => { close(); window.SR5GMOverwatch?.setViewTab(src.view, src.tab); }
        });
      });
    }

    return items;
  }

  function collectCalculators() {
    return CALC_TABS.map(c => ({
      scope: "calcs",
      group: "SR5 Tactical Calculators",
      badge: "CALC",
      badgeCls: "md-badge-primary",
      title: c.name,
      subtitle: c.sub,
      meta: "Open Calc",
      hay: `${c.name} ${c.sub} calculator calc`.toLowerCase(),
      run: () => { close(); window.SR5Calculators?.open(c.id); }
    }));
  }

  function ensureDOM() {
    if (document.getElementById("swn-command-palette")) return;
    const wrap = document.createElement("div");
    wrap.id = "swn-command-palette";
    wrap.className = "swn-cmd-backdrop hidden";
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-modal", "true");
    wrap.setAttribute("aria-label", "Global Command Palette");
    wrap.addEventListener("click", (e) => {
      if (e.target === wrap) close();
    });
    wrap.innerHTML = `
      <div class="md-dialog swn-cmd-dialog">
        <div class="swn-cmd-header">
          <div class="flex items-center gap-2.5">
            <span class="mono text-xs font-bold px-2 py-0.5 rounded" style="background-color: var(--md-primary-container); color: var(--md-on-primary-container);">Ctrl+K</span>
            <input id="swn-cmd-input" type="text" autocomplete="off" spellcheck="false"
              placeholder="Search runners, gear, views, GM dossiers, hosts, calculators, or 9,000+ SR5 rules..."
              oninput="SR5CommandPalette.onInput(this.value)"
              class="swn-cmd-input" />
            <button type="button" onclick="SR5CommandPalette.close()" class="md-btn-outlined py-1 px-2.5 text-xs shrink-0">Esc</button>
          </div>
          <div id="swn-cmd-scopes" class="flex flex-wrap items-center gap-1.5 pt-2.5"></div>
        </div>
        <div id="swn-cmd-results" class="swn-cmd-results swn-scroll-region"></div>
        <div class="swn-cmd-footer mono text-[11px]">
          <span><b>&uarr;&darr;</b> Navigate &bull; <b>Enter</b> Open &bull; <b>Esc</b> Close</span>
          <span id="swn-cmd-count"></span>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
  }

  function open(initialScope) {
    ensureDOM();
    if (initialScope) scope = initialScope;
    isOpen = true;
    activeIdx = 0;
    const el = document.getElementById("swn-command-palette");
    if (el) el.classList.remove("hidden");
    const inp = document.getElementById("swn-cmd-input");
    if (inp) {
      inp.value = query;
      inp.focus();
      inp.select();
    }
    render();
  }

  function close() {
    isOpen = false;
    const el = document.getElementById("swn-command-palette");
    if (el) el.classList.add("hidden");
  }

  function setScope(nextScope) {
    scope = nextScope;
    activeIdx = 0;
    render();
    document.getElementById("swn-cmd-input")?.focus();
  }

  function onInput(val) {
    query = String(val || "");
    activeIdx = 0;
    render();
  }

  function runIndex(idx) {
    const item = visibleItems[idx];
    if (item && typeof item.run === "function") item.run();
  }

  function render() {
    const scopesEl = document.getElementById("swn-cmd-scopes");
    const resEl = document.getElementById("swn-cmd-results");
    const cntEl = document.getElementById("swn-cmd-count");
    if (!resEl) return;

    const SCOPES = [
      { id: "ALL",    label: "All" },
      { id: "nav",    label: "Views & Actions" },
      { id: "runner", label: "Runner & Roster" },
      { id: "gm",     label: "Campaign & GM" },
      { id: "calcs",  label: "Calculators" },
      { id: "db",     label: "SR5 Database" }
    ];

    if (scopesEl) {
      scopesEl.innerHTML = SCOPES.map(s => `
        <button type="button" onclick="SR5CommandPalette.setScope('${s.id}')" class="md-chip py-0 px-2.5 text-xs ${scope === s.id ? "selected" : ""}" style="height:26px;">
          ${scope === s.id ? "&#10003; " : ""}${s.label}
        </button>
      `).join("");
    }

    const q = query.trim().toLowerCase();
    const terms = q ? q.split(/\s+/).filter(Boolean) : [];
    const matchesTerms = (it) => terms.length === 0 || terms.every(t => it.hay.includes(t));

    let pool = [];
    if (scope === "ALL" || scope === "nav")    pool.push(...collectNavigationAndActions());
    if (scope === "ALL" || scope === "runner") pool.push(...collectRosterAndRunner());
    if (scope === "ALL" || scope === "gm")     pool.push(...collectGmAndCampaign());
    if (scope === "ALL" || scope === "calcs")  pool.push(...collectCalculators());

    const matchedCore = pool.filter(matchesTerms);
    let matchedDb = [];
    if (scope === "db" || (scope === "ALL" && q.length >= 2)) {
      const dbAll = buildDbCache();
      const limit = scope === "db" ? 60 : 18;
      for (let i = 0; i < dbAll.length; i++) {
        if (matchesTerms(dbAll[i])) {
          matchedDb.push(dbAll[i]);
          if (matchedDb.length >= limit) break;
        }
      }
    }

    visibleItems = [...matchedCore.slice(0, 45), ...matchedDb];
    if (activeIdx >= visibleItems.length) activeIdx = Math.max(0, visibleItems.length - 1);

    if (cntEl) {
      cntEl.textContent = `${visibleItems.length} result${visibleItems.length === 1 ? "" : "s"}${scope === "ALL" && q.length < 2 ? " (type 2+ chars to search 9k+ DB)" : ""}`;
    }

    if (!visibleItems.length) {
      resEl.innerHTML = window.SR5UiPrimitives
        ? window.SR5UiPrimitives.emptyState({
            icon: "?",
            title: "No matches found",
            description: `No views, runner items, GM data or SR5 rules matched "${query}".`,
            actionLabel: "Open Full Quick Rules DB",
            actionOnclick: "SR5CommandPalette.close(); SR5QuickRules.open('search');"
          })
        : `<div class="p-4 md-body-sm">No matches found.</div>`;
      return;
    }

    let lastGroup = "";
    const htmlParts = [];
    visibleItems.forEach((it, idx) => {
      if (it.group !== lastGroup) {
        lastGroup = it.group;
        htmlParts.push(`<div class="swn-cmd-group">${esc(lastGroup)}</div>`);
      }
      const isAct = idx === activeIdx;
      htmlParts.push(`
        <button type="button" data-cmd-idx="${idx}" onclick="SR5CommandPalette.runIndex(${idx})"
          class="swn-cmd-item ${isAct ? "is-active" : ""}">
          <div class="flex items-center gap-2.5 min-w-0 flex-1">
            <span class="${it.badgeCls} px-2 py-0.5 mono text-[10px] font-bold shrink-0">${esc(it.badge)}</span>
            <div class="min-w-0 text-left">
              <div class="text-sm font-semibold truncate">${esc(it.title)}</div>
              <div class="md-body-sm mono text-[11px] truncate">${esc(it.subtitle)}</div>
            </div>
          </div>
          <span class="md-body-sm mono text-[11px] shrink-0">${esc(it.meta)}</span>
        </button>
      `);
    });

    resEl.innerHTML = htmlParts.join("");
  }

  function moveSelection(delta) {
    if (!visibleItems.length) return;
    activeIdx = (activeIdx + delta + visibleItems.length) % visibleItems.length;
    const resEl = document.getElementById("swn-cmd-results");
    if (!resEl) return;
    resEl.querySelectorAll(".swn-cmd-item").forEach((el, i) => {
      el.classList.toggle("is-active", i === activeIdx);
      if (i === activeIdx) el.scrollIntoView({ block: "nearest" });
    });
  }

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && String(e.key || "").toLowerCase() === "k") {
      e.preventDefault();
      if (isOpen) close();
      else open();
      return;
    }
    if (!isOpen) return;
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      moveSelection(1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      moveSelection(-1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      runIndex(activeIdx);
    }
  });

  return { open, close, setScope, onInput, runIndex, invalidateDbCache };
})();
