/**
 * SIXTH WORLD NEXUS UI - NIVÅ 2.2: APPLICATION DASHBOARD & ONBOARDING
 * Central landing page: Recent runners, legality audit, recent views,
 * active GM missions/encounters, Player vs. GM quick cards & First-Run tips.
 * 100% Offline (file:///), M3 Design System v2, zero dice rollers.
 */
window.SR5Dashboard = (function() {
  const META_KEY = "swn_dashboard_meta_v1";

  const VIEW_LABELS = {
    dashboard:      "Dashboard",
    builder:        "Character Builder",
    play:           "Play Sheet",
    gm:             "GM Mode",
    run_planner:    "Run Planner",
    group_overview: "Group Overview",
    world_overview: "World Overview"
  };

  let meta = {
    onboardingDismissed: false,
    showProTips: true,
    recentViews: [],
    recentRunners: [],
    recentEvents: []
  };

  function loadMeta() {
    try {
      const raw = localStorage.getItem(META_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          meta = { ...meta, ...parsed };
          if (!Array.isArray(meta.recentViews)) meta.recentViews = [];
          if (!Array.isArray(meta.recentRunners)) meta.recentRunners = [];
          if (!Array.isArray(meta.recentEvents)) meta.recentEvents = [];
        }
      }
    } catch (_) {}
  }

  function saveMeta() {
    try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (_) {}
  }

  loadMeta();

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

  function recordActivity(view, runnerUid, runnerName) {
    let changed = false;
    const nowTime = new Date().toTimeString().slice(0, 5);

    if (view && view !== "dashboard" && VIEW_LABELS[view]) {
      const prevTop = meta.recentViews[0];
      if (!prevTop || prevTop.id !== view) {
        meta.recentViews = [
          { id: view, label: VIEW_LABELS[view], at: nowTime },
          ...meta.recentViews.filter(v => v.id !== view)
        ].slice(0, 6);
        changed = true;
      }
    }

    if (runnerUid) {
      const prevR = meta.recentRunners[0];
      if (!prevR || prevR.uid !== runnerUid || prevR.name !== runnerName) {
        meta.recentRunners = [
          { uid: runnerUid, name: runnerName || "Unnamed Runner", at: nowTime },
          ...meta.recentRunners.filter(r => r.uid !== runnerUid)
        ].slice(0, 6);
        changed = true;
      }
    }

    if (changed) saveMeta();
  }

  function dismissOnboarding() {
    meta.onboardingDismissed = true;
    saveMeta();
    AppStore.update(() => {});
  }

  function showOnboarding() {
    meta.onboardingDismissed = false;
    saveMeta();
    AppStore.update(() => {});
  }

  function toggleProTips() {
    meta.showProTips = !meta.showProTips;
    saveMeta();
    AppStore.update(() => {});
  }

  function openRunner(uid, targetView) {
    if (uid && AppStore.roster?.[uid]) {
      AppStore.loadFromRoster(uid);
    }
    AppStore.setView(targetView || "play");
  }

  function evaluateRosterHealth() {
    const roster = window.AppStore?.roster || {};
    const list = [];
    for (const ch of Object.values(roster)) {
      if (!ch || !ch.uid) continue;
      let errCount = 0;
      let warnCount = 0;
      let ess = 6.0;
      let metaName = ch.metatype || "Human";
      let talName = ch.selectedTalent || "Mundane";
      let karmaRem = 0;
      let nuyenRem = 0;
      try {
        if (window.SR5Calculator) {
          const sh = window.SR5Calculator.compute(ch);
          errCount = sh.legality?.errors?.length || 0;
          warnCount = sh.legality?.warnings?.length || 0;
          ess = Number(sh.essence ?? 6);
          metaName = sh.metatypeName || metaName;
          talName = sh.talentName || talName;
          karmaRem = Number(sh.budgets?.karma?.remainingKarma ?? 0);
          nuyenRem = Number(sh.budgets?.nuyen?.remaining ?? 0);
        }
      } catch (_) {}
      list.push({
        uid: ch.uid,
        name: ch.name || "Unnamed Runner",
        metatype: metaName,
        talent: talName,
        careerMode: Boolean(ch.careerMode),
        essence: ess,
        karmaRem,
        nuyenRem,
        errCount,
        warnCount
      });
    }

    // Sort: recent runners first, then alphabetical
    const recIdx = new Map(meta.recentRunners.map((r, i) => [r.uid, i]));
    list.sort((a, b) => {
      const ia = recIdx.has(a.uid) ? recIdx.get(a.uid) : 999;
      const ib = recIdx.has(b.uid) ? recIdx.get(b.uid) : 999;
      if (ia !== ib) return ia - ib;
      return a.name.localeCompare(b.name);
    });
    return list;
  }

  function collectCampaignSnapshot() {
    const gmActive = safeParseLS("chummernext_gm_active_v1") || window.SR5GMOverwatch?.getState?.() || {};
    const combatants = Array.isArray(gmActive.combatants) ? gmActive.combatants : [];
    const missionsRaw = safeParseLS("chummernext_gm_missions_v1");
    const missions = Array.isArray(missionsRaw) ? missionsRaw : (Array.isArray(missionsRaw?.missions) ? missionsRaw.missions : []);
    const dtRaw = safeParseLS("chummernext_campaign_downtime_v1");
    const projects = Array.isArray(dtRaw?.projects) ? dtRaw.projects : (Array.isArray(dtRaw?.tests) ? dtRaw.tests : []);
    const encounters = safeParseLS("chummernext_gm_encounters_v1") || {};

    return {
      combatTurn: Number(gmActive.combatTurn || 1),
      combatPass: Number(gmActive.currentPass || 1),
      combatantCount: combatants.length,
      npcCount: combatants.filter(c => c && c.type !== "PC").length,
      missionsCount: missions.length,
      latestMissions: missions.slice(0, 3),
      projectsCount: projects.length,
      activeProjects: projects.filter(p => p && !p.completed).slice(0, 3),
      encounterCount: Object.keys(encounters).length
    };
  }

  function render(state, sheet) {
    const activeUid = state?.uid || "";
    const rosterList = evaluateRosterHealth();
    const illegalRunners = rosterList.filter(r => r.errCount > 0);
    const camp = collectCampaignSnapshot();
    const fmtNuyen = window.SR5UiPrimitives?.formatNuyen || (v => `${Number(v || 0).toLocaleString()}¥`);

    return `
      <div class="space-y-5">
        <!-- HERO / FIRST-RUN EXPERIENCE BANNER -->
        ${!meta.onboardingDismissed ? `
          <section class="md-card p-5 space-y-4" style="border-left: 3px solid var(--md-primary);">
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div class="space-y-1">
                <span class="md-overline" style="color: var(--md-primary);">Sixth World Nexus // SR5</span>
                <h1 class="md-headline">Shadowrun 5e Character &amp; GM Tool</h1>
                <p class="md-body-sm max-w-3xl">
                  Offline character builder, play sheet, and GM tools. Press <b class="mono">Ctrl+K</b> to search rules, runners, or tools.
                </p>
              </div>
              <button type="button" onclick="SR5Dashboard.dismissOnboarding()" class="md-btn-outlined py-1 px-3 text-xs shrink-0">Hide Welcome</button>
            </div>

            <div class="swn-grid-3 text-xs">
              <div class="md-card-inner p-3.5 space-y-1.5">
                <div class="font-bold" style="color: var(--md-primary);">1. Build or Import a Runner</div>
                <div class="md-body-sm">Build with Priority, Sum-to-Ten, Point Buy, or Life Modules, or import <code>.chum5</code> / <code>.json</code> files.</div>
                <div class="pt-1 flex flex-wrap gap-1.5">
                  <button type="button" onclick="AppStore.newBlankRunner()" class="md-btn-filled py-1 px-3 text-xs">+ New Runner</button>
                  <button type="button" onclick="SR5RulesModal.openGuide()" class="md-btn-outlined py-1 px-2.5 text-xs">New Player Guide</button>
                </div>
              </div>
              <div class="md-card-inner p-3.5 space-y-1.5">
                <div class="font-bold" style="color: var(--md-tertiary);">2. Play at the Table</div>
                <div class="md-body-sm">Use <b>Play Sheet</b> for dice pools, condition monitors, Edge, Matrix ASDF, and Magic Force.</div>
                <div class="pt-1 flex flex-wrap gap-1.5">
                  <button type="button" onclick="AppStore.setView('play')" class="md-btn-tonal py-1 px-3 text-xs">Open Play Sheet</button>
                  <button type="button" onclick="SR5QuickRules.open('cheats')" class="md-btn-outlined py-1 px-2.5 text-xs">Cheat Sheets</button>
                </div>
              </div>
              <div class="md-card-inner p-3.5 space-y-1.5">
                <div class="font-bold" style="color: var(--md-secondary);">3. Run the Game (GM)</div>
                <div class="md-body-sm">Combat, runs, group funds, and world notes are organized across <b>GM Mode</b>, <b>Run Planner</b>, <b>Group</b>, and <b>World</b>.</div>
                <div class="pt-1 flex flex-wrap gap-1.5">
                  <button type="button" onclick="AppStore.setView('gm')" class="md-btn-tonal py-1 px-3 text-xs">GM Mode</button>
                  <button type="button" onclick="AppStore.setView('run_planner')" class="md-btn-outlined py-1 px-2.5 text-xs">Run Planner</button>
                </div>
              </div>
            </div>
          </section>
        ` : `
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 class="md-headline">Dashboard</h1>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" onclick="SR5CommandPalette.open()" class="md-btn-tonal py-1.5 px-3 text-xs">Search (Ctrl+K)</button>
              <button type="button" onclick="SR5Dashboard.showOnboarding()" class="md-btn-text py-1 px-2.5 text-xs">Show Guide</button>
            </div>
          </div>
        `}

        <!-- QUICK ROLE CARDS: PLAYER VS. GM -->
        <div class="swn-grid-2">
          <!-- PLAYER WORKSPACE CARD -->
          <section class="md-card p-4 space-y-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-2 min-w-0">
                <h2 class="md-title truncate">${esc(state?.name || "Unnamed Runner")}</h2>
                <span class="swn-status-tag ${state?.careerMode ? "swn-status-ok" : "swn-status-warn"} mono">${state?.careerMode ? "CAREER" : "CHARGEN"}</span>
              </div>
              <div class="flex flex-wrap items-center gap-1.5 mono text-xs">
                <span class="md-badge-secondary px-2 py-0.5">${esc(sheet?.metatypeName || "Human")} | ${esc(sheet?.talentName || "Mundane")}</span>
                <span class="md-badge-primary px-2 py-0.5 font-bold">ESS ${Number(sheet?.essence ?? 6).toFixed(2)}</span>
                <span class="md-badge-tertiary px-2 py-0.5 font-bold">${fmtNuyen(sheet?.budgets?.nuyen?.remaining || 0)}</span>
                <span class="md-badge-secondary px-2 py-0.5 font-bold">${Number(sheet?.budgets?.karma?.remainingKarma ?? 0)} K</span>
              </div>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t md-divider">
              <div class="flex flex-wrap gap-1.5">
                <button type="button" onclick="AppStore.setView('play')" class="md-btn-filled py-1 px-3.5 text-xs">Open Play Sheet</button>
                <button type="button" onclick="AppStore.setView('builder')" class="md-btn-tonal py-1 px-3 text-xs">Edit in Builder</button>
              </div>
              <div class="flex flex-wrap gap-1.5">
                <button type="button" onclick="SR5PrintSheet.openPreview()" class="md-btn-outlined py-1 px-2.5 text-xs">Print PDF</button>
                <button type="button" onclick="SR5SyncBackup.open()" class="md-btn-outlined py-1 px-2.5 text-xs">Sync / Backup</button>
              </div>
            </div>
          </section>

          <!-- GM WORKSPACE CARD -->
          <section class="md-card p-4 space-y-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-2 min-w-0">
                <h2 class="md-title">GM Tools</h2>
                <span class="swn-status-tag swn-status-neutral mono">Turn #${camp.combatTurn} // Pass #${camp.combatPass}</span>
              </div>
              <div class="flex flex-wrap items-center gap-1.5 mono text-xs">
                <span class="md-badge-primary px-2 py-0.5 font-bold">${camp.combatantCount} Combatants</span>
                <span class="md-badge-tertiary px-2 py-0.5 font-bold">${camp.missionsCount} Missions</span>
                <span class="md-badge-secondary px-2 py-0.5">${camp.encounterCount} Encounters</span>
                <span class="md-badge-secondary px-2 py-0.5">${camp.projectsCount} Downtime</span>
              </div>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t md-divider">
              <div class="flex flex-wrap gap-1.5">
                <button type="button" onclick="AppStore.setView('gm')" class="md-btn-filled py-1 px-3.5 text-xs">GM Mode</button>
                <button type="button" onclick="AppStore.setView('run_planner')" class="md-btn-tonal py-1 px-3 text-xs">Run Planner</button>
              </div>
              <div class="flex flex-wrap gap-1.5">
                <button type="button" onclick="AppStore.setView('group_overview')" class="md-btn-outlined py-1 px-2.5 text-xs">Group</button>
                <button type="button" onclick="AppStore.setView('world_overview')" class="md-btn-outlined py-1 px-2.5 text-xs">World</button>
              </div>
            </div>
          </section>
        </div>

        <!-- MAIN SPLIT: ROSTER & HEALTH (LEFT) + RECENT VIEWS, CAMPAIGN & DISCOVERABILITY (RIGHT) -->
        <div class="swn-split-pane">
          <!-- LEFT COLUMN: ROSTER & UNFINISHED/ILLEGAL RUNNERS -->
          <section class="md-card p-5 space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 class="md-title">Roster (${rosterList.length})</h2>
              </div>
              <div class="flex items-center gap-2">
                ${illegalRunners.length > 0
                  ? `<span class="swn-status-tag swn-status-danger mono">${illegalRunners.length} Need Attention</span>`
                  : `<span class="swn-status-tag swn-status-ok mono">All Roster Legal</span>`}
                <button type="button" onclick="AppStore.newBlankRunner()" class="md-btn-tonal py-1 px-3 text-xs">+ New Blank</button>
              </div>
            </div>

            <div class="space-y-2">
              ${rosterList.map(r => {
                const isAct = r.uid === activeUid;
                const safeUid = esc(r.uid).replace(/'/g, "\\'");
                return `
                  <div class="swn-tactical-row" style="${isAct ? "outline: 1px solid var(--md-primary);" : ""}">
                    <div class="min-w-0 flex-1 space-y-0.5">
                      <div class="flex flex-wrap items-center gap-2">
                        <span class="text-sm font-bold truncate">${esc(r.name)}</span>
                        ${isAct ? '<span class="swn-status-tag swn-status-ok mono">ACTIVE</span>' : ""}
                        ${r.errCount > 0
                          ? `<span class="swn-status-tag swn-status-danger mono">${r.errCount} Error${r.errCount === 1 ? "" : "s"}</span>`
                          : (r.warnCount > 0
                            ? `<span class="swn-status-tag swn-status-warn mono">${r.warnCount} Warn</span>`
                            : '<span class="swn-status-tag swn-status-ok mono">LEGAL</span>')}
                      </div>
                      <div class="md-body-sm mono text-xs">
                        ${esc(r.metatype)} &bull; ${esc(r.talent)} &bull; ESS ${r.essence.toFixed(2)} &bull; ${fmtNuyen(r.nuyenRem)} &bull; ${r.karmaRem}K
                      </div>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                      <button type="button" onclick="SR5Dashboard.openRunner('${safeUid}', 'play')" class="md-btn-tonal py-1 px-3 text-xs">Play</button>
                      <button type="button" onclick="SR5Dashboard.openRunner('${safeUid}', 'builder')" class="md-btn-outlined py-1 px-2.5 text-xs">Build</button>
                    </div>
                  </div>
                `;
              }).join("") || (window.SR5UiPrimitives ? window.SR5UiPrimitives.emptyState({
                icon: "+",
                title: "No runners in roster",
                description: "Create a blank runner or load one of the classic archetypes to get started.",
                actionLabel: "+ Create Blank Runner",
                actionOnclick: "AppStore.newBlankRunner()"
              }) : "")}
            </div>
          </section>

          <!-- RIGHT COLUMN: RECENT VIEWS, CAMPAIGN ACTIVITY & POWER-USER DISCOVERABILITY -->
          <aside class="space-y-4">
            <!-- RECENT VIEWS -->
            <details class="swn-hud-fold">
              <summary class="swn-hud-fold-sum">
                <span class="swn-fold-left"><span class="swn-fold-chevron">&gt;</span><span>Recent Views</span></span>
                <span class="swn-fold-meta">${meta.recentViews.length}</span>
              </summary>
              <div class="swn-hud-fold-body">
                ${meta.recentViews.length ? `
                  <div class="flex flex-wrap gap-1.5">
                    ${meta.recentViews.map(v => `
                      <button type="button" onclick="AppStore.setView('${esc(v.id)}')" class="md-chip py-0.5 px-2.5 text-xs">
                        <span>${esc(v.label)}</span>
                        <span class="mono text-[10px] opacity-70">${esc(v.at)}</span>
                      </button>
                    `).join("")}
                  </div>
                ` : '<div class="md-body-sm">Recent views appear here.</div>'}
              </div>
            </details>

            <!-- ACTIVE MISSIONS & DOWNTIME PROJECTS -->
            <div class="md-card p-4 space-y-3">
              <div class="flex items-center justify-between gap-2">
                <span class="md-overline">Active Missions &amp; Projects</span>
                <button type="button" onclick="AppStore.setView('run_planner')" class="md-btn-text py-0 px-2 text-xs">Open Planner &rarr;</button>
              </div>
              ${camp.latestMissions.length ? `
                <div class="space-y-1.5 text-xs">
                  ${camp.latestMissions.map(m => `
                    <div class="md-card-inner px-3 py-2 flex items-center justify-between gap-2">
                      <span class="font-semibold truncate">${esc(m.title || m.name || "Untitled Mission")}</span>
                      <span class="swn-status-tag swn-status-neutral mono shrink-0">${esc(m.status || "PREP")}</span>
                    </div>
                  `).join("")}
                </div>
              ` : (window.SR5UiPrimitives ? window.SR5UiPrimitives.emptyState({
                compact: true,
                icon: "M",
                title: "No saved missions yet",
                description: "Draft a Mr. Johnson briefing in Run Planner.",
                actionLabel: "Plan Run",
                actionOnclick: "AppStore.setView('run_planner')"
              }) : "")}

              ${camp.activeProjects.length ? `
                <div class="pt-2 border-t md-divider space-y-1.5 text-xs">
                  <span class="md-overline block text-[10px]">Ongoing Downtime Projects</span>
                  ${camp.activeProjects.map(p => `
                    <div class="md-card-inner px-3 py-1.5 flex items-center justify-between gap-2 mono">
                      <span class="truncate">${esc(p.name || p.title || "Extended Test")}</span>
                      <span style="color: var(--md-primary);">${Number(p.hits || 0)}/${Number(p.threshold || 0)}</span>
                    </div>
                  `).join("")}
                </div>
              ` : ""}
            </div>

            <!-- DISCOVERABILITY: HIDDEN FEATURES & SHORTCUTS -->
            <div class="md-card p-4 space-y-2.5 text-xs">
              <div class="flex items-center justify-between gap-2">
                <span class="md-overline">Tools &amp; Shortcuts</span>
                <button type="button" onclick="SR5Dashboard.toggleProTips()" class="md-btn-text py-0 px-2 text-xs">${meta.showProTips ? "Hide" : "Show"}</button>
              </div>
              ${meta.showProTips ? `
                <div class="space-y-1.5">
                  <button type="button" onclick="SR5CommandPalette.open()" class="swn-tactical-row w-full text-left border-0 cursor-pointer text-inherit">
                    <div><b>Quick Search</b><div class="md-body-sm">Search rules, gear, runners, and GM notes</div></div>
                    <span class="md-badge-primary px-2 py-0.5 mono text-[10px] font-bold">Ctrl+K</span>
                  </button>
                  <button type="button" onclick="SR5OmniBuilder.openCustomDrugModal()" class="swn-tactical-row w-full text-left border-0 cursor-pointer text-inherit">
                    <div><b>Custom Drug Lab</b><div class="md-body-sm">Combine Chrome Flesh drug components</div></div>
                    <span class="md-badge-tertiary px-2 py-0.5 mono text-[10px] font-bold">CRAFT</span>
                  </button>
                  <button type="button" onclick="SR5CustomItemBuilder.open()" class="swn-tactical-row w-full text-left border-0 cursor-pointer text-inherit">
                    <div><b>Homebrew Items</b><div class="md-body-sm">Add custom weapons, armor, gear, and qualities</div></div>
                    <span class="md-badge-secondary px-2 py-0.5 mono text-[10px] font-bold">CUSTOM</span>
                  </button>
                  <button type="button" onclick="SR5Calculators.open()" class="swn-tactical-row w-full text-left border-0 cursor-pointer text-inherit">
                    <div><b>SR5 Calculators</b><div class="md-body-sm">Grenades, demolitions, healing, barriers, and OS</div></div>
                    <span class="md-badge-secondary px-2 py-0.5 mono text-[10px] font-bold">CALCS</span>
                  </button>
                </div>
              ` : '<div class="md-body-sm">Hidden. Click Show for shortcuts and tools.</div>'}
            </div>
          </aside>
        </div>

        <footer class="border-t md-divider pt-3 text-[11px] md-body-sm opacity-75 leading-relaxed">
          Sixth World Nexus is an unofficial, non-commercial fan project not affiliated with or endorsed by The Topps Company, Inc. or Catalyst Game Labs. Shadowrun is a registered trademark of The Topps Company, Inc. Licensed under GNU GPL v3.0 (item catalog derived from Chummer5a v5.226.0).
        </footer>
      </div>
    `;
  }

  return {
    render,
    recordActivity,
    dismissOnboarding,
    showOnboarding,
    toggleProTips,
    openRunner
  };
})();
