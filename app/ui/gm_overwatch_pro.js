/**
 * SIXTH WORLD NEXUS UI - PHASE 2 GM OVERWATCH PRO (window.SR5GMPro)
 * Tri-Plane Overwatch (Meatspace / Matrix / Astral), Team Power Level Audit,
 * and PR 1-6 NPC Library with .json export/import (100% offline, no dice rollers).
 */
window.SR5GMPro = (function() {
  const NPC_LIB_KEY = "chummernext_gm_npcs_v1";

  const BUILTIN_NPCS = [
    { id: "pr1_ganger", pr: 1, name: "Street Ganger / Thug (PR 1)", plane: "meatspace", initScore: 11, baseInit: "8+1d6", pool: 8, armor: 9, maxPhys: 10, maxStun: 9, isGrunt: true, notes: "Ares Predator / Knife | Armor Vest (9)" },
    { id: "pr2_corpsec", pr: 2, name: "Corp Security Guard (PR 2)", plane: "meatspace", initScore: 13, baseInit: "9+1d6", pool: 10, armor: 12, maxPhys: 10, maxStun: 10, isGrunt: true, notes: "Browning Ultra-Power / Stun Baton | Armor Jacket (12)" },
    { id: "pr3_enforcer", pr: 3, name: "Syndicate Enforcer (PR 3)", plane: "meatspace", initScore: 15, baseInit: "11+1d6", pool: 12, armor: 12, maxPhys: 11, maxStun: 10, isGrunt: true, notes: "Ingram Smartgun X / Katana | Lined Coat / Jacket (12)" },
    { id: "pr4_swat", pr: 4, name: "Knight Errant SWAT Operator (PR 4)", plane: "meatspace", initScore: 18, baseInit: "11+2d6", pool: 14, armor: 15, maxPhys: 11, maxStun: 10, isGrunt: true, notes: "FN HAR + Gas Grenades | Full Body Armor / Helmet (15)" },
    { id: "pr4_spider", pr: 4, name: "Corp Security Spider (PR 4 VR)", plane: "matrix", initScore: 24, baseInit: "10+4d6", pool: 14, armor: 9, maxPhys: 10, maxStun: 10, isGrunt: false, notes: "Hot-Sim VR | Cyberdeck DR 4 | Data Spike & Biofeedback" },
    { id: "pr4_mage", pr: 4, name: "Security Wageslave Mage (PR 4)", plane: "astral", initScore: 19, baseInit: "12+2d6", pool: 12, armor: 9, maxPhys: 10, maxStun: 11, isGrunt: false, notes: "MAG 5 | Stunbolt, Mana Barrier, Spirit of Air (F5)" },
    { id: "pr5_htr", pr: 5, name: "HTR Tactical Specialist (PR 5)", plane: "meatspace", initScore: 21, baseInit: "13+2d6", pool: 16, armor: 16, maxPhys: 12, maxStun: 11, isGrunt: false, notes: "Ares Alpha (APDS) + Flash-Bang | Heavy Tactical Armor (16)" },
    { id: "pr6_redsam", pr: 6, name: "Red Samurai / HTR Elite (PR 6)", plane: "meatspace", initScore: 25, baseInit: "14+3d6", pool: 18, armor: 18, maxPhys: 12, maxStun: 11, isGrunt: false, notes: "Wired Reflexes 2 | Smartlinked Assault Rifle (APDS) | Mil-Spec (18)" }
  ];

  let customNpcs = [];
  let draftNpc = { name: "", pr: 3, plane: "meatspace", initScore: 14, pool: 12, armor: 12, maxPhys: 10, isGrunt: true, notes: "" };

  function loadNpcs() {
    try {
      const raw = localStorage.getItem(NPC_LIB_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) customNpcs = parsed;
      }
    } catch (_) {}
  }

  function saveNpcs() {
    try { localStorage.setItem(NPC_LIB_KEY, JSON.stringify(customNpcs)); } catch (_) {}
  }

  loadNpcs();

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function inferPlane(c) {
    if (c && (c.plane === "meatspace" || c.plane === "matrix" || c.plane === "astral")) return c.plane;
    const nm = String(c?.name || "");
    if (/\b(vr|ic|sprite|host|decker|techno|spider)\b/i.test(nm)) return "matrix";
    if (/\b(spirit|astral|watcher|mage|shaman)\b/i.test(nm)) return "astral";
    return "meatspace";
  }


  // --------------------------------------------------------------------------
  // 2. TRI-PLANE OVERWATCH (UNIFIED INIT + MEATSPACE / MATRIX / ASTRAL)
  // --------------------------------------------------------------------------
  function renderTriPlane(gmState) {
    const sorted = [...(gmState.combatants || [])].sort((a, b) => b.initScore - a.initScore);
    const planes = [
      { id: "meatspace", title: "Meatspace (Physical)", badge: "md-badge-primary", envNote: "Physical Combat, Cover & Armor" },
      { id: "matrix", title: "Matrix (AR / VR / Host)", badge: "md-badge-secondary", envNote: `Noise -${gmState.env?.noise || 0} | Host R${gmState.hostRating || 6}` },
      { id: "astral", title: "Astral Space (Magic / Spirits)", badge: "md-badge-tertiary", envNote: `Background Count -${gmState.env?.bgCount || 0}` }
    ];

    return `
      <div class="space-y-4">
        <!-- UNIFIED INITIATIVE TRACK AT TOP -->
        <section class="md-card p-4 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span class="md-overline">Initiative (Meat / Astral / Matrix)</span>
              <h2 class="md-title">Turn ${gmState.combatTurn} // Pass ${gmState.currentPass}</h2>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <div class="inline-flex items-center gap-1 mr-1" role="group" aria-label="Combat Tracker Layout">
                <button type="button" onclick="SR5GMOverwatch.setTrackerView('list')" class="md-chip py-0 px-2.5 text-xs" style="height:28px;">List</button>
                <button type="button" onclick="SR5GMOverwatch.setTrackerView('triplane')" class="md-chip py-0 px-2.5 text-xs selected" style="height:28px;">Tri-Plane</button>
              </div>
              <button type="button" onclick="SR5GMOverwatch.syncAllRosterPCs()" class="md-btn-tonal py-1.5 px-3">+ Sync All PCs</button>
              <button type="button" onclick="SR5GMOverwatch.nextPass()" class="md-btn-filled py-1.5 px-3">Next Pass (-10)</button>
              <button type="button" onclick="SR5GMOverwatch.newCombatTurn()" class="md-btn-tonal py-1.5 px-3">Next Turn</button>
              <button type="button" onclick="SR5GMOverwatch.resetCombat()" class="md-btn-outlined py-1.5 px-3">Reset</button>
            </div>
          </div>

          <div class="flex flex-wrap gap-2 mono text-xs">
            ${sorted.map(c => {
              const pl = inferPlane(c);
              const plTag = pl === "matrix" ? "MTX" : (pl === "astral" ? "AST" : "PHY");
              const bCls = c.initScore <= 0 ? "md-badge-secondary" : (c.type === "PC" ? "md-badge-primary" : "md-badge-error");
              return `
                <div class="${bCls} px-3 py-1.5 flex items-center gap-2" style="${c.acted || c.initScore <= 0 ? 'opacity:0.45;' : ''}">
                  <b class="text-sm">${c.initScore}</b>
                  <span class="font-semibold">${esc(c.name)}</span>
                  <span class="opacity-80 text-[10px]">[${plTag}]</span>
                </div>
              `;
            }).join("") || '<span class="md-body-sm">No combatants yet. Sync PCs or spawn from NPC Library.</span>'}
          </div>
        </section>

        <!-- 3 PARALLEL PLANE COLUMNS -->
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
          ${planes.map(pl => {
            const list = sorted.filter(c => inferPlane(c) === pl.id);
            return `
              <section class="md-card p-4 space-y-3">
                <div class="flex items-start justify-between gap-2 pb-2.5 border-b md-divider">
                  <div>
                    <span class="md-overline block">${esc(pl.envNote)}</span>
                    <h3 class="md-title">${esc(pl.title)}</h3>
                  </div>
                  <span class="${pl.badge} px-2.5 py-1 mono text-xs font-bold">${list.length}</span>
                </div>

                <div class="space-y-2.5">
                  ${list.map(c => {
                    const noPass = c.initScore <= 0;
                    const wOff = Number(c.woundOffset || 0);
                    const wound = c.ignoreWounds ? 0 : -(Math.floor(Math.max(0, c.physDmg - wOff) / 3) + Math.floor(Math.max(0, c.stunDmg - wOff) / 3));
                    const effPool = Math.max(0, c.pool + wound);
                    return `
                      <div class="${c.acted || noPass ? 'md-card-inner' : 'md-card-high'} p-3 space-y-2.5 text-xs" style="${noPass ? 'opacity:0.45;' : ''}">
                        <div class="flex items-start justify-between gap-2">
                          <div class="flex items-center gap-2 min-w-0">
                            <input type="number" value="${c.initScore}" onchange="SR5GMOverwatch.setInit(${c.id}, this.value)"
                              class="md-input w-12 py-1 px-1 text-center mono font-bold text-sm shrink-0" />
                            <div class="min-w-0">
                              <div class="font-bold truncate">${esc(c.name)}</div>
                              <div class="md-body-sm mono">Pool <b>${effPool}d6</b> | Arm <b>${c.armor || 0}</b>${wound < 0 ? ` | W ${wound}` : ''}</div>
                            </div>
                          </div>
                          <button type="button" onclick="SR5GMOverwatch.removeCombatant(${c.id})" class="md-icon-btn w-7 h-7 text-xs shrink-0">X</button>
                        </div>

                        <div class="flex flex-wrap items-center justify-between gap-1.5 mono">
                          <div class="flex items-center gap-1">
                            <span style="color: var(--md-error);">P:${c.physDmg}/${c.maxPhys}</span>
                            <button type="button" onclick="SR5GMOverwatch.modDmg(${c.id}, 'physDmg', 1)" class="md-btn-error py-0.5 px-2 text-[11px]">+1</button>
                            <button type="button" onclick="SR5GMOverwatch.modDmg(${c.id}, 'physDmg', -1)" class="md-btn-outlined py-0.5 px-2 text-[11px]">-1</button>
                          </div>
                          ${!c.isGrunt ? `
                            <div class="flex items-center gap-1">
                              <span style="color: var(--md-tertiary);">S:${c.stunDmg}/${c.maxStun}</span>
                              <button type="button" onclick="SR5GMOverwatch.modDmg(${c.id}, 'stunDmg', 1)" class="md-btn-tonal py-0.5 px-2 text-[11px]">+1</button>
                              <button type="button" onclick="SR5GMOverwatch.modDmg(${c.id}, 'stunDmg', -1)" class="md-btn-outlined py-0.5 px-2 text-[11px]">-1</button>
                            </div>
                          ` : ''}
                        </div>

                        <div class="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t md-divider">
                          <div class="flex items-center gap-1">
                            <button type="button" onclick="SR5GMOverwatch.interrupt(${c.id}, -5, false)" ${c.initScore < 5 ? 'disabled' : ''} class="md-btn-outlined py-0.5 px-2 text-[11px] mono disabled:opacity-30">-5</button>
                            <button type="button" onclick="SR5GMOverwatch.interrupt(${c.id}, -10, true)" ${c.initScore < 10 ? 'disabled' : ''} class="md-btn-tonal py-0.5 px-2 text-[11px] mono disabled:opacity-30">-10 FD</button>
                            <button type="button" onclick="SR5GMOverwatch.toggleActed(${c.id})" class="${c.acted ? 'md-btn-outlined' : 'md-btn-filled'} py-0.5 px-2 text-[11px]">${c.acted ? 'Undo' : 'Acted'}</button>
                          </div>
                          <select onchange="SR5GMOverwatch.setPlane(${c.id}, this.value)" class="md-select py-0.5 px-1.5 text-[11px] mono" title="Move combatant plane">
                            <option value="meatspace" ${pl.id === 'meatspace' ? 'selected' : ''}>Meatspace</option>
                            <option value="matrix" ${pl.id === 'matrix' ? 'selected' : ''}>Matrix</option>
                            <option value="astral" ${pl.id === 'astral' ? 'selected' : ''}>Astral</option>
                          </select>
                        </div>
                      </div>
                    `;
                  }).join("") || `<div class="md-body-sm p-2">No combatants currently in ${esc(pl.title)}.</div>`}
                </div>
              </section>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // 3. TEAM POWER LEVEL AUDIT (ROSTER PARTY COMPARISON)
  // --------------------------------------------------------------------------
  function getSkillPool(sheet, nameList, defaultAttrKey) {
    const skills = sheet.computedSkills || [];
    let best = -1;
    let bestName = "";
    for (const nm of nameList) {
      const found = skills.find(s => String(s.name || "").toLowerCase() === nm.toLowerCase());
      if (found && Number(found.dicePool || 0) > best) {
        best = Number(found.dicePool || 0);
        bestName = found.name;
      }
    }
    if (best >= 0) return { pool: best, label: bestName };
    const attrVal = Number(sheet.attrs?.[defaultAttrKey]?.total || 1);
    return { pool: Math.max(0, attrVal - 1), label: `${defaultAttrKey}-1` };
  }

  function modRosterVital(uid, track, delta) {
    const rChar = window.AppStore?.roster?.[uid];
    if (!rChar) return;
    const sh = window.SR5Calculator ? window.SR5Calculator.compute(rChar) : {};
    const maxP = Number(sh.derived?.monitors?.maxPhysical || 10) + Number(sh.attrs?.BOD?.total || 3);
    const maxS = Number(sh.derived?.monitors?.maxStun || 10);
    rChar.damage = rChar.damage || { physical: 0, stun: 0, matrix: 0 };
    if (track === "heal") {
      rChar.damage.physical = 0;
      rChar.damage.stun = 0;
    } else if (track === "physical") {
      rChar.damage.physical = Math.max(0, Math.min(maxP, Number(rChar.damage.physical || 0) + Number(delta || 0)));
    } else if (track === "stun") {
      rChar.damage.stun = Math.max(0, Math.min(maxS, Number(rChar.damage.stun || 0) + Number(delta || 0)));
    }
    if (window.AppStore?.state?.uid === uid) {
      window.AppStore.state.damage = { ...rChar.damage };
    }
    if (window.AppStore?.update) window.AppStore.update(() => {});
  }

  function modRosterEdge(uid, delta) {
    const rChar = window.AppStore?.roster?.[uid];
    if (!rChar) return;
    const sh = window.SR5Calculator ? window.SR5Calculator.compute(rChar) : {};
    const maxE = Number(sh.attrs?.EDG?.total || 2);
    const cur = rChar.edgeCurrent !== undefined ? Number(rChar.edgeCurrent) : maxE;
    rChar.edgeCurrent = Math.max(0, Math.min(maxE, cur + Number(delta || 0)));
    if (window.AppStore?.state?.uid === uid) {
      window.AppStore.state.edgeCurrent = rChar.edgeCurrent;
    }
    if (window.AppStore?.update) window.AppStore.update(() => {});
  }

  function openRosterRunner(uid) {
    if (!uid || !window.AppStore?.loadFromRoster) return;
    window.AppStore.loadFromRoster(uid);
    if (window.AppStore?.setView) window.AppStore.setView("play");
  }

  function cloneNpc(isCustom, idx) {
    const src = isCustom ? customNpcs[idx] : BUILTIN_NPCS[idx];
    if (!src) return;
    const copy = { ...JSON.parse(JSON.stringify(src)), id: "cnpc_" + Date.now(), name: `${src.name} (Copy)` };
    customNpcs.unshift(copy);
    saveNpcs();
    if (window.SR5Toast) window.SR5Toast.success(`Cloned NPC '${src.name}' to Custom NPCs.`);
    if (window.AppStore?.update) window.AppStore.update(() => {});
  }

  function renderTeamAudit() {
    const rosterList = Object.values(window.AppStore?.roster || {}).filter(c => c && c.metatype);
    const rows = rosterList.map(c => {
      const sh = window.SR5Calculator.compute(c);
      let topAtk = 0, topAtkLabel = "Unarmed";
      for (const w of (sh.computedWeapons || [])) {
        if (Number(w.dicePool || 0) > topAtk) {
          topAtk = Number(w.dicePool || 0);
          topAtkLabel = w.name;
        }
      }
      if (topAtk === 0) {
        const fb = getSkillPool(sh, ["Unarmed Combat", "Pistols", "Automatics", "Spellcasting"], "AGI");
        topAtk = fb.pool;
        topAtkLabel = fb.label;
      }
      const def = Number(sh.derived?.defensePool || 0);
      const fullDef = Number(sh.derived?.fullDefensePool || 0);
      const soak = Number(sh.derived?.soakPool || 0);
      const armor = Number(sh.derived?.armor?.total || 0);
      const sneak = getSkillPool(sh, ["Sneaking"], "AGI");
      const perc = getSkillPool(sh, ["Perception"], "INT");
      const social = getSkillPool(sh, ["Negotiation", "Con", "Etiquette", "Intimidation", "Leadership"], "CHA");
      const specPool = getSkillPool(sh, ["Spellcasting", "Summoning", "Hacking", "Cybercombat", "Gunnery"], "LOG");

      const maxPhys = Number(sh.derived?.monitors?.maxPhysical || 10);
      const maxStun = Number(sh.derived?.monitors?.maxStun || 10);
      const physDmg = Number(c.damage?.physical || 0);
      const stunDmg = Number(c.damage?.stun || 0);
      const edgMax = Number(sh.attrs?.EDG?.total || 1);
      const edgCur = c.edgeCurrent !== undefined ? Number(c.edgeCurrent) : edgMax;
      const ess = Number(sh.essence ?? 6);
      const wound = Number(sh.derived?.woundPenalty || 0);
      return {
        uid: c.uid,
        name: c.name || "Unnamed Runner",
        meta: sh.metatypeName || c.metatype,
        talent: sh.talentName || "Mundane",
        init: sh.derived?.initiative?.display || "--",
        topAtk, topAtkLabel, def, fullDef, soak, armor, sneak, perc, social, specPool,
        physDmg, maxPhys, stunDmg, maxStun, edgCur, edgMax, ess, wound
      };
    });

    const statRange = (getter) => {
      if (!rows.length) return { min: 0, avg: 0, max: 0 };
      const vals = rows.map(getter);
      const sum = vals.reduce((a, b) => a + b, 0);
      return { min: Math.min(...vals), avg: Math.round(sum / vals.length), max: Math.max(...vals) };
    };

    const rAtk = statRange(r => r.topAtk);
    const rDef = statRange(r => r.def);
    const rSoak = statRange(r => r.soak);
    const rSneak = statRange(r => r.sneak.pool);
    const rSoc = statRange(r => r.social.pool);

    const summaryCard = (title, r, suffix = "d6") => `
      <div class="md-card-inner p-3.5 space-y-1 mono text-xs">
        <div class="md-overline">${esc(title)}</div>
        <div class="flex items-baseline justify-between gap-2 pt-1">
          <span class="md-body-sm">Low <b>${r.min}${suffix}</b></span>
          <span class="text-base font-bold" style="color: var(--md-primary);">Avg ${r.avg}${suffix}</span>
          <span style="color: var(--md-tertiary);">Peak <b>${r.max}${suffix}</b></span>
        </div>
      </div>
    `;

    return `
      <div class="space-y-4">
        <section class="md-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 class="md-headline">Party Dice Pools (${rows.length} Runners)</h2>
            </div>
            <button type="button" onclick="SR5GMOverwatch.syncAllRosterPCs()" class="md-btn-filled">+ Sync All Roster PCs to Combat</button>
          </div>

          <div class="gm-range-5">
            ${summaryCard("Peak Attack", rAtk)}
            ${summaryCard("Base Defense", rDef)}
            ${summaryCard("Damage Soak", rSoak)}
            ${summaryCard("Sneaking", rSneak)}
            ${summaryCard("Social Face", rSoc)}
          </div>

          <div class="md-card-high p-3.5 text-xs mono flex flex-wrap items-center justify-between gap-3">
            <div>
              <span class="md-overline block">GM Opposition Calibration (No Dice Roller)</span>
              <div class="mt-1">
                Routine Grunts: <b style="color: var(--md-primary);">${Math.max(6, rAtk.avg - 3)}–${Math.max(8, rAtk.avg - 1)}d6</b> |
                Matched Squad: <b style="color: var(--md-tertiary);">${Math.max(9, rAtk.avg)}–${Math.max(11, rAtk.avg + 2)}d6</b> |
                Boss / HTR Threat: <b style="color: var(--md-error);">${Math.max(12, rAtk.max)}–${Math.max(14, rAtk.max + 2)}d6</b>
              </div>
            </div>
            <span class="md-badge-secondary px-2.5 py-1">Target Perception vs Party Low Sneak (${rSneak.min}d6) / Peak (${rSneak.max}d6)</span>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            ${rows.map(r => `
              <div class="md-card-inner p-4 space-y-2.5 text-xs mono">
                <div class="flex items-start justify-between gap-2 pb-2 border-b md-divider">
                  <div class="min-w-0">
                    <div class="text-sm font-bold truncate">${esc(r.name)}</div>
                    <div class="md-body-sm truncate">${esc(r.meta)} | ${esc(r.talent)}</div>
                  </div>
                  <span class="md-badge-primary px-2 py-0.5 font-bold shrink-0">${esc(r.init)}</span>
                </div>
                <div class="grid grid-cols-2 gap-1.5">
                  <div class="md-card-high p-2 rounded-lg">
                    <div class="md-overline text-[10px]">Top Attack</div>
                    <div class="text-sm font-bold" style="color: var(--md-error);">${r.topAtk}d6</div>
                    <div class="md-body-sm truncate">${esc(r.topAtkLabel)}</div>
                  </div>
                  <div class="md-card-high p-2 rounded-lg">
                    <div class="md-overline text-[10px]">Defense / Soak</div>
                    <div class="text-sm font-bold" style="color: var(--md-primary);">${r.def} (FD ${r.fullDef})</div>
                    <div class="md-body-sm">Soak <b>${r.soak}d6</b> (Arm ${r.armor})</div>
                  </div>
                  <div class="md-card-high p-2 rounded-lg">
                    <div class="md-overline text-[10px]">Sneak / Perc</div>
                    <div class="font-bold">Snk ${r.sneak.pool}d6 | Prc ${r.perc.pool}d6</div>
                  </div>
                  <div class="md-card-high p-2 rounded-lg">
                    <div class="md-overline text-[10px]">Social / Role</div>
                    <div class="font-bold">Soc ${r.social.pool}d6 (${esc(r.social.label)})</div>
                  </div>
                </div>
                <!-- PARTY LIVE VITALS -->
                <div class="pt-2 border-t md-divider space-y-1.5">
                  <div class="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                    <span class="md-overline text-[10px]">Live Vitals</span>
                    <div class="flex items-center gap-1">
                      <span class="md-badge-secondary px-1.5 py-0">ESS ${r.ess.toFixed(2)}</span>
                      ${r.wound < 0 ? `<span class="md-badge-error px-1.5 py-0 font-bold">W ${r.wound}</span>` : ''}
                    </div>
                  </div>
                  <div class="flex flex-wrap items-center justify-between gap-1.5">
                    <div class="flex items-center gap-1">
                      <span style="color: var(--md-error); font-weight: 700;">P:${r.physDmg}/${r.maxPhys}</span>
                      <button type="button" onclick="SR5GMPro.modRosterVital('${esc(r.uid)}','physical',1)" class="md-btn-error py-0 px-1.5 text-[10px]">+</button>
                      <button type="button" onclick="SR5GMPro.modRosterVital('${esc(r.uid)}','physical',-1)" class="md-btn-outlined py-0 px-1.5 text-[10px]">-</button>
                    </div>
                    <div class="flex items-center gap-1">
                      <span style="color: var(--md-tertiary); font-weight: 700;">S:${r.stunDmg}/${r.maxStun}</span>
                      <button type="button" onclick="SR5GMPro.modRosterVital('${esc(r.uid)}','stun',1)" class="md-btn-tonal py-0 px-1.5 text-[10px]">+</button>
                      <button type="button" onclick="SR5GMPro.modRosterVital('${esc(r.uid)}','stun',-1)" class="md-btn-outlined py-0 px-1.5 text-[10px]">-</button>
                    </div>
                    <div class="flex items-center gap-1">
                      <span style="color: var(--md-primary); font-weight: 700;">E:${r.edgCur}/${r.edgMax}</span>
                      <button type="button" onclick="SR5GMPro.modRosterEdge('${esc(r.uid)}',-1)" class="md-btn-outlined py-0 px-1.5 text-[10px]">-</button>
                      <button type="button" onclick="SR5GMPro.modRosterEdge('${esc(r.uid)}',1)" class="md-btn-outlined py-0 px-1.5 text-[10px]">+</button>
                    </div>
                  </div>
                  <div class="flex items-center justify-between gap-1.5 pt-1">
                    <button type="button" onclick="SR5GMPro.modRosterVital('${esc(r.uid)}','heal',0)" class="md-btn-outlined py-0.5 px-2 text-[10px]">Heal All</button>
                    <button type="button" onclick="SR5GMPro.openRosterRunner('${esc(r.uid)}')" class="md-btn-tonal py-0.5 px-2.5 text-[10px]">Open Play Sheet &rarr;</button>
                  </div>
                </div>
              </div>
            `).join("") || '<div class="md-body-sm">No runners in roster yet.</div>'}
          </div>
        </section>
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // 4. NPC LIBRARY (PR 1-6 + CUSTOM NPC CREATOR + JSON IMPORT/EXPORT)
  // --------------------------------------------------------------------------
  function setDraft(field, val) {
    if (field === "isGrunt") draftNpc.isGrunt = Boolean(val);
    else if (["pr", "initScore", "pool", "armor", "maxPhys"].includes(field)) draftNpc[field] = parseInt(val, 10) || 1;
    else draftNpc[field] = String(val || "");
  }

  function addCustomNpc() {
    const nm = (draftNpc.name || "").trim() || `Custom NPC (PR ${draftNpc.pr})`;
    customNpcs.unshift({
      id: "cnpc_" + Date.now(),
      pr: Math.max(1, Math.min(6, draftNpc.pr || 3)),
      name: nm,
      plane: draftNpc.plane || "meatspace",
      initScore: Math.max(1, draftNpc.initScore || 12),
      baseInit: `Avg ${draftNpc.initScore || 12}`,
      pool: Math.max(1, draftNpc.pool || 10),
      armor: Math.max(0, draftNpc.armor || 12),
      maxPhys: Math.max(6, draftNpc.maxPhys || 10),
      maxStun: 10,
      isGrunt: Boolean(draftNpc.isGrunt),
      notes: (draftNpc.notes || "").trim()
    });
    draftNpc.name = "";
    draftNpc.notes = "";
    saveNpcs();
    AppStore.update(() => {});
  }

  function deleteCustomNpc(idx) {
    if (idx >= 0 && idx < customNpcs.length) {
      customNpcs.splice(idx, 1);
      saveNpcs();
      AppStore.update(() => {});
    }
  }

  function spawnBuiltin(idx) {
    const npc = BUILTIN_NPCS[idx];
    if (npc && window.SR5GMOverwatch?.spawnNpcEntry) window.SR5GMOverwatch.spawnNpcEntry(npc);
  }

  function spawnCustom(idx) {
    const npc = customNpcs[idx];
    if (npc && window.SR5GMOverwatch?.spawnNpcEntry) window.SR5GMOverwatch.spawnNpcEntry(npc);
  }

  function exportNpcJson() {
    const payload = { format: "SixthWorldNexus.NpcLibrary.v1", exportedAt: new Date().toISOString(), npcs: customNpcs };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "sixthworldnexus_npc_library.json";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function importNpcJson(inputEl) {
    const file = inputEl?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(String(ev.target.result || "{}"));
        if (Array.isArray(data.npcs)) {
          data.npcs.forEach(n => { if (n && n.name) customNpcs.unshift({ ...n, id: "cnpc_" + Date.now() + Math.random() }); });
        } else if (data.character && data.character.metatype) {
          const c = window.SR5Schema ? window.SR5Schema.migrateCharacterState(data.character) : data.character;
          const sh = window.SR5Calculator.compute(c);
          const ini = sh.derived.initiative.score + (sh.derived.initiative.dice * 3);
          customNpcs.unshift({
            id: "cnpc_" + Date.now(),
            pr: 4,
            name: c.name || "Imported Character NPC",
            plane: "meatspace",
            initScore: ini,
            baseInit: sh.derived.initiative.display,
            pool: sh.computedWeapons[0]?.dicePool || 12,
            armor: sh.derived.armor.total || 12,
            maxPhys: sh.derived.monitors.maxPhysical || 10,
            maxStun: sh.derived.monitors.maxStun || 10,
            isGrunt: false,
            notes: `Imported ${sh.metatypeName} | ${sh.talentName}`
          });
        }
        saveNpcs();
        AppStore.update(() => {});
      } catch (err) {
        alert("Could not import NPC JSON: " + err.message);
      }
      inputEl.value = "";
    };
    reader.readAsText(file);
  }

  function renderNpcLibrary() {
    const cardHtml = (npc, idx, isCustom) => `
      <div class="md-card-inner p-3.5 flex flex-col justify-between gap-2.5 text-xs">
        <div class="space-y-1">
          <div class="flex items-start justify-between gap-2">
            <div class="font-bold text-sm">${esc(npc.name)}</div>
            <span class="md-badge-secondary px-2 py-0.5 mono font-bold shrink-0">PR ${npc.pr || 3} | ${esc(npc.plane || 'meatspace')}</span>
          </div>
          <div class="mono" style="color: var(--md-primary);">
            Init <b>${npc.initScore}</b> (${esc(npc.baseInit || '--')}) | Pool <b>${npc.pool}d6</b> | Armor <b style="color: var(--md-tertiary);">${npc.armor}</b> | CM ${npc.maxPhys}
          </div>
          ${npc.notes ? `<div class="md-body-sm">${esc(npc.notes)}</div>` : ''}
        </div>
        <div class="flex items-center justify-between gap-2 pt-2 border-t md-divider">
          <span class="md-body-sm mono">${npc.isGrunt ? 'Grunt (1 Track)' : 'Prime / Lieutenant (2 Tracks)'}</span>
          <div class="flex items-center gap-1.5">
            <button type="button" onclick="SR5GMPro.cloneNpc(${isCustom ? 'true' : 'false'}, ${idx})" class="md-btn-outlined py-1 px-2 text-[11px]">Clone</button>
            ${isCustom ? `<button type="button" onclick="SR5GMPro.deleteCustomNpc(${idx})" class="md-icon-btn w-7 h-7 text-xs">X</button>` : ''}
            <button type="button" onclick="SR5GMPro.${isCustom ? 'spawnCustom' : 'spawnBuiltin'}(${idx})" class="md-btn-filled py-1 px-3">+ Spawn</button>
          </div>
        </div>
      </div>
    `;

    return `
      <div class="space-y-5">
        <section class="md-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span class="md-overline">SR5 Opposition Statblocks (PR 1-6)</span>
              <h2 class="md-headline">NPC Library &amp; Character-to-NPC Import</h2>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <label class="md-btn-tonal py-1.5 px-3 cursor-pointer">
                <span>Import NPC / Runner (.json)</span>
                <input type="file" accept=".json" onchange="SR5GMPro.importNpcJson(this)" class="hidden" />
              </label>
              <button type="button" onclick="SR5GMPro.exportNpcJson()" class="md-btn-outlined py-1.5 px-3">Export Custom NPCs (.json)</button>
            </div>
          </div>

          <!-- ADD CUSTOM NPC FORM -->
          <div class="md-card-inner p-4 gm-npc-form text-xs">
            <div class="min-w-0">
              <label class="md-overline block mb-1">NPC Name</label>
              <input type="text" value="${esc(draftNpc.name)}" oninput="SR5GMPro.setDraft('name', this.value)" placeholder="e.g. Lone Star Detective" class="md-input w-full py-1.5" />
            </div>
            <div>
              <label class="md-overline block mb-1">PR (1-6)</label>
              <input type="number" min="1" max="6" value="${draftNpc.pr}" oninput="SR5GMPro.setDraft('pr', this.value)" class="md-input w-full py-1.5 text-center mono font-bold" />
            </div>
            <div>
              <label class="md-overline block mb-1">Plane</label>
              <select onchange="SR5GMPro.setDraft('plane', this.value)" class="md-select w-full py-1.5 text-xs">
                <option value="meatspace" ${draftNpc.plane === 'meatspace' ? 'selected' : ''}>Meatspace</option>
                <option value="matrix" ${draftNpc.plane === 'matrix' ? 'selected' : ''}>Matrix</option>
                <option value="astral" ${draftNpc.plane === 'astral' ? 'selected' : ''}>Astral</option>
              </select>
            </div>
            <div class="min-w-0">
              <label class="md-overline block mb-1">Init / Pool</label>
              <div class="flex gap-1 min-w-0">
                <input type="number" value="${draftNpc.initScore}" oninput="SR5GMPro.setDraft('initScore', this.value)" class="md-input flex-1 min-w-0 py-1.5 px-1 text-center mono font-bold" title="Init" />
                <input type="number" value="${draftNpc.pool}" oninput="SR5GMPro.setDraft('pool', this.value)" class="md-input flex-1 min-w-0 py-1.5 px-1 text-center mono font-bold" title="Dice Pool" />
              </div>
            </div>
            <div class="min-w-0">
              <label class="md-overline block mb-1">Armor / CM</label>
              <div class="flex gap-1 min-w-0">
                <input type="number" value="${draftNpc.armor}" oninput="SR5GMPro.setDraft('armor', this.value)" class="md-input flex-1 min-w-0 py-1.5 px-1 text-center mono font-bold" title="Armor" />
                <input type="number" value="${draftNpc.maxPhys}" oninput="SR5GMPro.setDraft('maxPhys', this.value)" class="md-input flex-1 min-w-0 py-1.5 px-1 text-center mono font-bold" title="Condition Monitor" />
              </div>
            </div>
            <div class="flex gap-1.5 min-w-0">
              <input type="text" value="${esc(draftNpc.notes)}" oninput="SR5GMPro.setDraft('notes', this.value)" placeholder="Weapons / Gear notes..." class="md-input flex-1 min-w-0 py-1.5" />
              <button type="button" onclick="SR5GMPro.addCustomNpc()" class="md-btn-filled py-1.5 px-3 shrink-0">+ Save</button>
            </div>
          </div>

          ${customNpcs.length > 0 ? `
            <div class="space-y-2">
              <span class="md-overline block">Saved Custom &amp; Imported NPCs (${customNpcs.length})</span>
              <div class="gm-grid-4">
                ${customNpcs.map((n, i) => cardHtml(n, i, true)).join("")}
              </div>
            </div>
          ` : ''}

          <div class="space-y-2">
            <span class="md-overline block">SR5 Core Professional Rating Templates (PR 1–6)</span>
            <div class="gm-grid-4">
              ${BUILTIN_NPCS.map((n, i) => cardHtml(n, i, false)).join("")}
            </div>
          </div>
        </section>
      </div>
    `;
  }

  return {
    inferPlane,
    renderTriPlane,
    renderTeamAudit,
    renderNpcLibrary,
    setDraft,
    addCustomNpc,
    deleteCustomNpc,
    spawnBuiltin,
    spawnCustom,
    exportNpcJson,
    importNpcJson,
    modRosterVital,
    modRosterEdge,
    openRosterRunner,
    cloneNpc
  };
})();
