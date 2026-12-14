/**
 * SIXTH WORLD NEXUS UI - PHASE 4 & NIVÅ 4A.8:
 * TACTICAL SR5 CALCULATORS (MODAL + INLINE WIDGETS) & UNIFIED CRAFTING HUB
 * 8 offline SR5 calculators & tabletop references - ZERO dice rollers.
 */
window.SR5Calculators = (function() {
  let activeTab = "grenade";
  const inlineState = {}; // widgetId -> { open: bool, activeTab: string, title: string, tabs: string[] }
  let workbenchTarget = ""; // "weapon:0" | "armor:0" | "gear:0" | "aug:0"

  const TAB_META = {
    grenade:  { label: "Grenades / Salsa", short: "Grenades" },
    demo:     { label: "Demolitions",      short: "Demolitions" },
    ritual:   { label: "Ritual & Alchemy", short: "Alchemy/Ritual" },
    healing:  { label: "Medkit & Healing", short: "Healing" },
    barrier:  { label: "Barriers",         short: "Barriers" },
    hazards:  { label: "Fall & Hazards",   short: "Hazards" },
    acoustic: { label: "Acoustic",         short: "Acoustic" },
    os:       { label: "Overwatch (OS)",   short: "OS" },
    med_cfd:  { label: "Med / CFD / Env",  short: "Med/CFD" },
    kc_pursuit:{ label: "KC / Pursuit / Social", short: "KC/R5/CA" }
  };

  const st = {
    // 1. Grenade & Chunky Salsa
    grenadeType: "he",
    grenadeDist: 2,
    wallCount: 0,
    wallDist: 3,
    // 2. Demolitions
    expType: "c12",
    expKg: 1,
    expHits: 3,
    expTamped: false,
    expShaped: false,
    // 3. Ritual & Alchemy
    alchForce: 6,
    alchBaseDvOffset: -2,
    alchTrigger: "contact",
    alchNetHits: 3,
    ritualTeam: 2,
    // 4. Healing
    medkitRating: 6,
    healEnv: 0,
    healWireless: true,
    healAwakenedTarget: false,
    treatedPhys: false,
    treatedStun: false,
    // 5. Barriers
    barSearch: "",
    barIdx: 4,
    barDv: 11,
    barAp: -4,
    // 6. Hazards
    fallMeters: 10,
    fallSoft: false,
    fallGymHits: 2,
    breathHits: 2,
    // 7. Acoustic
    soundId: "suppressed",
    ambientMod: 0,
    cfdNv: 0, nanoRating: 4, hiveRating: 4, nanoWeeks: 2, drugGrade: "standard", diagHits: 2, careUnderFire: false, docWagon: "gold", envHazard: "none",
    kcAction: "calibration", r5Action: "catch_up", caManeuver: "fast_talk", goodwill: 1
  };

  const GRENADES = {
    he:       { name: "High Explosive (HE)",  dv: 16, track: "P", ap: -2, falloff: 2, note: "Concussive blast; devastating in confined spaces." },
    frag:     { name: "Fragmentation",        dv: 18, track: "P", ap: 5,  falloff: 1, note: "Wide 18m shrapnel radius; poor armor penetration (+5 AP)." },
    flash:    { name: "Flash-Bang",           dv: 10, track: "S", ap: -4, falloff: 1, note: "10m radius; disorients/blinds targets without flare comp/damper." },
    smoke:    { name: "Thermal Smoke",        dv: 0,  track: "",  ap: 0,  falloff: 0, note: "10m radius cloud: -6 Visibility (blocks Thermographic too)." },
    neuro:    { name: "Gas (Neuro-Stun VIII)",dv: 10, track: "S", ap: 0,  falloff: 0, note: "10m radius cloud; Inhalation/Contact toxin, Speed 1 Combat Turn." }
  };

  const EXPLOSIVES = {
    anfo:       { name: "ANFO (Improvised)", rating: 4,  falloff: 1, costKg: 50 },
    commercial: { name: "Commercial",        rating: 5,  falloff: 1, costKg: 100 },
    foam:       { name: "Foam Explosive",    rating: 6,  falloff: 2, costKg: 150 },
    c4:         { name: "Plastic (C4)",      rating: 6,  falloff: 2, costKg: 200 },
    c12:        { name: "Plastic (C12)",     rating: 12, falloff: 2, costKg: 500 }
  };

  const BARRIERS = [
    { name: "Fragile (Glass / Drywall)",          struct: 1,  armor: 2,  note: "Interior walls, windows, cubicles" },
    { name: "Cheap Material (Plywood / Plastic)", struct: 3,  armor: 4,  note: "Hollow doors, cheap crates, fences" },
    { name: "Chain-Link / Wire Fence",            struct: 4,  armor: 6,  note: "Perimeter fencing" },
    { name: "Average (Heavy Wood / Ballistic Glass)", struct: 6, armor: 8, note: "Solid oak door, car windshield, office tables" },
    { name: "Heavy (Brick / Standard Concrete)",  struct: 8,  armor: 10, note: "Urban walls, vehicle doors, thick trees" },
    { name: "Standard Security Door / Masonry",   struct: 10, armor: 14, note: "Corp interior security doors, cinderblock" },
    { name: "Reinforced Concrete / Plascrete",    struct: 12, armor: 16, note: "Corporate load-bearing walls, highway dividers" },
    { name: "Armored Steel / Heavy Vault Door",   struct: 14, armor: 20, note: "Armored vans, safe rooms, blast shutters" },
    { name: "Hardened Military Bunker / Bank Vault", struct: 16, armor: 24, note: "Zero-Zone vaults, tank hull plating" },
    { name: "Milspec Nanocomposite / Megacorp Core", struct: 20, armor: 30, note: "Top-secret black-site vault cores" }
  ];

  const SOUNDS = [
    { id: "whisper",    label: "Whisper / Quiet Breathing",         thresh: 4, radius: 5 },
    { id: "footsteps",  label: "Footsteps (Hard Floor / Gravel)",   thresh: 3, radius: 15 },
    { id: "speech",     label: "Normal Conversation",               thresh: 2, radius: 25 },
    { id: "subsonic",   label: "Silenced + Subsonic Ammo",          thresh: 4, radius: 15 },
    { id: "suppressed", label: "Suppressed Firearm (-4 Perc mod)",  thresh: 3, radius: 40 },
    { id: "shout",      label: "Shouting / Breaking Glass",         thresh: 1, radius: 75 },
    { id: "pistol",     label: "Unsuppressed Pistol / SMG",         thresh: 1, radius: 150 },
    { id: "rifle",      label: "Assault Rifle / Shotgun / Sniper",  thresh: 1, radius: 300 },
    { id: "explosion",  label: "Grenade / Explosive Detonation",    thresh: 1, radius: 600 }
  ];

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function getActiveSheet() {
    const state = window.AppStore?.state;
    if (!state || !window.SR5Calculator) return { state: {}, sheet: {} };
    return { state, sheet: window.SR5Calculator.compute(state) };
  }

  function ensureModalDOM() {
    if (document.getElementById("sr5-calcs-modal")) return;
    const m = document.createElement("div");
    m.id = "sr5-calcs-modal";
    m.className = "fixed inset-0 z-50 hidden flex items-center justify-center p-4";
    m.style.backgroundColor = "rgba(12, 14, 19, 0.84)";
    m.innerHTML = `
      <div class="md-dialog max-w-5xl w-full max-h-[90vh] flex flex-col">
        <div class="px-5 py-3.5 flex items-center justify-between border-b md-divider" style="background-color: var(--md-surface-container);">
          <div>
            <span class="md-overline block">TABLETOP REFERENCE (NO DICE ROLLERS)</span>
            <h3 class="md-headline">SR5 Calculators</h3>
          </div>
          <button type="button" onclick="SR5Calculators.close()" class="md-btn-outlined py-1 px-3">Close</button>
        </div>
        <div id="sr5-calcs-tabs" class="px-5 py-2.5 flex flex-wrap gap-1.5 border-b md-divider" style="background-color: var(--md-surface-container-low);"></div>
        <div id="sr5-calcs-body" class="p-5 overflow-y-auto space-y-4" style="background-color: var(--md-surface);"></div>
      </div>
    `;
    document.body.appendChild(m);
  }

  function open(tab) {
    ensureModalDOM();
    if (tab && TAB_META[tab]) activeTab = tab;
    document.getElementById("sr5-calcs-modal").classList.remove("hidden");
    render();
  }

  function close() {
    const m = document.getElementById("sr5-calcs-modal");
    if (m) m.classList.add("hidden");
  }

  function setTab(t) {
    if (TAB_META[t]) activeTab = t;
    render();
  }

  function refreshInlineWidgets() {
    const nodes = document.querySelectorAll("[data-swn-inline-calc]");
    if (!nodes.length) return;
    nodes.forEach(el => {
      const id = el.getAttribute("data-swn-inline-calc");
      const cfg = inlineState[id];
      if (!cfg) return;
      el.innerHTML = renderInlineInnerHtml(id, cfg);
    });
  }

  function setVal(key, val, isFloat = false) {
    const activeEl = document.activeElement;
    const keepFocusId = (key === "barSearch" && activeEl && activeEl.id && activeEl.id.startsWith("sr5-bar-search")) ? activeEl.id : null;
    const selStart = keepFocusId ? activeEl.selectionStart : null;
    if (typeof st[key] === "boolean") st[key] = !st[key];
    else if (typeof st[key] === "number") st[key] = isFloat ? (parseFloat(val) || 0) : (parseInt(val, 10) || 0);
    else st[key] = String(val ?? "");
    render();
    refreshInlineWidgets();
    if (keepFocusId) {
      const inp = document.getElementById(keepFocusId);
      if (inp) {
        inp.focus();
        if (typeof selStart === "number") inp.setSelectionRange(selStart, selStart);
      }
    }
  }

  function modOS(delta) {
    if (!window.AppStore) return;
    window.AppStore.update(c => {
      c.cyberdeck = c.cyberdeck || { active: false, overwatchScore: 0 };
      c.cyberdeck.overwatchScore = delta <= -99 ? 0 : Math.max(0, Number(c.cyberdeck.overwatchScore || 0) + Number(delta || 0));
    });
    render();
    refreshInlineWidgets();
  }

  function renderCalcBody(tabId, contextSuffix = "modal") {
    const { state, sheet } = getActiveSheet();
    const attrs = sheet.attrs || {};
    const sk = sheet.skillRatings || {};
    const wound = Number(sheet.derived?.woundPenalty || 0);

    if (tabId === "grenade") {
      const g = GRENADES[st.grenadeType] || GRENADES.he;
      const dist = Math.max(0, Number(st.grenadeDist || 0));
      const directDv = g.dv > 0 ? Math.max(0, g.dv - (dist * g.falloff)) : 0;
      const wDist = Math.max(1, Number(st.wallDist || 3));
      const wCount = Math.max(0, Math.min(4, Number(st.wallCount || 0)));
      const bounceDist = Math.max(dist, (wDist * 2) - dist);
      const bounceEach = (g.dv > 0 && g.falloff > 0) ? Math.max(0, g.dv - (bounceDist * g.falloff)) : 0;
      const totalChunky = directDv + (wCount * bounceEach);
      const maxRad = g.falloff > 0 ? Math.ceil(g.dv / g.falloff) : 10;

      return `
        <div class="md-card p-3.5 space-y-3 text-xs mono">
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-2">
            <div>
              <label class="md-overline block mb-1">Grenade / Warhead</label>
              <select onchange="SR5Calculators.setVal('grenadeType', this.value)" class="md-select w-full py-1.5 text-xs">
                ${Object.entries(GRENADES).map(([k, v]) => `<option value="${k}" ${st.grenadeType === k ? 'selected' : ''}>${esc(v.name)} (${v.dv ? v.dv + v.track : 'Cloud'})</option>`).join("")}
              </select>
            </div>
            <div>
              <label class="md-overline block mb-1">Target Distance (m)</label>
              <input type="number" min="0" max="30" value="${dist}" onchange="SR5Calculators.setVal('grenadeDist', this.value)" class="md-input w-full py-1.5 text-center font-bold" />
            </div>
            <div>
              <label class="md-overline block mb-1">Confined Walls (0-4)</label>
              <select onchange="SR5Calculators.setVal('wallCount', this.value)" class="md-select w-full py-1.5 text-xs">
                <option value="0" ${wCount === 0 ? 'selected' : ''}>0 - Open Air</option>
                <option value="1" ${wCount === 1 ? 'selected' : ''}>1 - Against Wall</option>
                <option value="2" ${wCount === 2 ? 'selected' : ''}>2 - Corridor / Corner</option>
                <option value="3" ${wCount === 3 ? 'selected' : ''}>3 - Small Room / Elevator</option>
                <option value="4" ${wCount === 4 ? 'selected' : ''}>4 - Sealed Vault / Box</option>
              </select>
            </div>
            <div>
              <label class="md-overline block mb-1">Wall Distance (m)</label>
              <input type="number" min="1" max="15" value="${wDist}" onchange="SR5Calculators.setVal('wallDist', this.value)" class="md-input w-full py-1.5 text-center font-bold" />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-center">
            <div class="md-card-high p-2.5 rounded-xl">
              <div class="md-overline text-[10px]">Direct Open-Air DV</div>
              <div class="text-lg font-bold mt-0.5" style="color: var(--md-primary);">${g.dv > 0 ? `${directDv}${g.track} (AP ${g.ap})` : 'Non-Lethal Cloud'}</div>
              <div class="md-body-sm">Falloff: -${g.falloff}/m | Max Radius ${maxRad}m</div>
            </div>
            <div class="${wCount > 0 && g.dv > 0 ? 'md-badge-error' : 'md-card-high'} p-2.5 rounded-xl">
              <div class="md-overline text-[10px]">Chunky Salsa Total DV</div>
              <div class="text-lg font-bold mt-0.5">${g.dv > 0 ? `${totalChunky}${g.track} (AP ${g.ap})` : '10m Cloud'}</div>
              <div class="md-body-sm">${wCount > 0 ? `+${wCount}x reflected wave (+${bounceEach} each)` : 'No wall reflections'}</div>
            </div>
            <div class="md-card-high p-2.5 rounded-xl">
              <div class="md-overline text-[10px]">Scatter Reference</div>
              <div class="text-sm font-bold mt-1" style="color: var(--md-tertiary);">2d6 - Hits meters</div>
              <div class="md-body-sm">Throw Threshold: 3 (-10 Init to flee)</div>
            </div>
          </div>
          <div class="md-body-sm">${esc(g.note)} SR5 Core p. 183: Unbreached walls reflect remaining blast energy back across the target.</div>
        </div>
      `;
    }

    if (tabId === "demo") {
      const ex = EXPLOSIVES[st.expType] || EXPLOSIVES.c12;
      const kg = Math.max(0.1, Number(st.expKg || 1));
      const hits = Math.max(0, Number(st.expHits || 0));
      const baseDv = Math.round(ex.rating * Math.sqrt(kg));
      const withHits = baseDv + hits;
      const tampedDv = st.expTamped ? withHits * 2 : withHits;
      const blastRad = Math.ceil(withHits / ex.falloff);
      const matCost = Math.round(kg * ex.costKg);

      return `
        <div class="md-card p-3.5 space-y-3 text-xs mono">
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-2">
            <div>
              <label class="md-overline block mb-1">Explosive Type</label>
              <select onchange="SR5Calculators.setVal('expType', this.value)" class="md-select w-full py-1.5 text-xs">
                ${Object.entries(EXPLOSIVES).map(([k, v]) => `<option value="${k}" ${st.expType === k ? 'selected' : ''}>${esc(v.name)} (R${v.rating})</option>`).join("")}
              </select>
            </div>
            <div>
              <label class="md-overline block mb-1">Mass (kg)</label>
              <input type="number" step="0.25" min="0.25" max="100" value="${kg}" onchange="SR5Calculators.setVal('expKg', this.value, true)" class="md-input w-full py-1.5 text-center font-bold" />
            </div>
            <div>
              <label class="md-overline block mb-1">Demolitions Hits</label>
              <input type="number" min="0" max="20" value="${hits}" onchange="SR5Calculators.setVal('expHits', this.value)" class="md-input w-full py-1.5 text-center font-bold" />
            </div>
            <div class="flex flex-col justify-end gap-1.5">
              <button type="button" onclick="SR5Calculators.setVal('expTamped')" class="md-chip ${st.expTamped ? 'selected' : ''}">${st.expTamped ? '&#10003; ' : ''}Tamped (x2)</button>
              <button type="button" onclick="SR5Calculators.setVal('expShaped')" class="md-chip ${st.expShaped ? 'selected' : ''}">${st.expShaped ? '&#10003; ' : ''}Shaped</button>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-center">
            <div class="md-card-high p-2.5 rounded-xl">
              <div class="md-overline text-[10px]">Base Formula (R &times; &radic;kg)</div>
              <div class="text-lg font-bold mt-0.5" style="color: var(--md-primary);">${withHits}P (AP -2)</div>
              <div class="md-body-sm">Raw ${baseDv}P + ${hits} Demo Hits</div>
            </div>
            <div class="md-card-high p-2.5 rounded-xl">
              <div class="md-overline text-[10px]">Effective Breach DV</div>
              <div class="text-lg font-bold mt-0.5" style="color: var(--md-error);">${tampedDv}P ${st.expShaped ? '(AP -6 Cone)' : '(AP -2)'}</div>
              <div class="md-body-sm">${st.expTamped ? 'Tamped x2 vs Barrier' : 'Untamped'} | Falloff -${ex.falloff}/m</div>
            </div>
            <div class="md-card-high p-2.5 rounded-xl">
              <div class="md-overline text-[10px]">Blast Radius &amp; Cost</div>
              <div class="text-sm font-bold mt-1" style="color: var(--md-tertiary);">${blastRad}m | ${matCost.toLocaleString()}&yen;</div>
              <div class="md-body-sm">Your Demolitions Pool: ${Math.max(0, (attrs.LOG?.total || 1) + (sk["demolitions"] || 0) + wound)}d6</div>
            </div>
          </div>
          <div class="md-body-sm">SR5 Core p. 436 &amp; Run &amp; Gun p. 191: Base DV = Rating &times; &radic;kg + Demolitions hits.</div>
        </div>
      `;
    }

    if (tabId === "ritual") {
      const f = Math.max(1, Math.min(12, Number(st.alchForce || 6)));
      const trigMod = st.alchTrigger === "contact" ? 1 : 2;
      const prepDrain = Math.max(2, f + Number(st.alchBaseDvOffset || 0) + trigMod);
      const pot = Math.max(1, Number(st.alchNetHits || 3));
      const durationHrs = pot * 2;
      const alchPool = Math.max(0, (attrs.MAG?.total || 0) + (sk["alchemy"] || 0) + wound);
      const ritPool  = Math.max(0, (attrs.MAG?.total || 0) + (sk["ritual spellcasting"] || 0) + wound);
      const drainPool = Number(sheet.magic?.drainResistancePool || ((attrs.WIL?.total || 1) + (attrs.LOG?.total || 1)));
      const reagentCost = f * 20;

      return `
        <div class="md-card p-3.5 space-y-3 text-xs mono">
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-2">
            <div>
              <label class="md-overline block mb-1">Force (1-12)</label>
              <input type="number" min="1" max="12" value="${f}" onchange="SR5Calculators.setVal('alchForce', this.value)" class="md-input w-full py-1.5 text-center font-bold" />
            </div>
            <div>
              <label class="md-overline block mb-1">Spell Drain (F &plusmn; X)</label>
              <input type="number" min="-5" max="5" value="${st.alchBaseDvOffset}" onchange="SR5Calculators.setVal('alchBaseDvOffset', this.value)" class="md-input w-full py-1.5 text-center font-bold" />
            </div>
            <div>
              <label class="md-overline block mb-1">Alchemy Trigger</label>
              <select onchange="SR5Calculators.setVal('alchTrigger', this.value)" class="md-select w-full py-1.5 text-xs">
                <option value="contact" ${st.alchTrigger === 'contact' ? 'selected' : ''}>Contact (+1 Drain)</option>
                <option value="command" ${st.alchTrigger === 'command' ? 'selected' : ''}>Command (+2 Drain)</option>
                <option value="time"    ${st.alchTrigger === 'time' ? 'selected' : ''}>Time (+2 Drain)</option>
              </select>
            </div>
            <div>
              <label class="md-overline block mb-1">Net Hits (Potency)</label>
              <input type="number" min="1" max="12" value="${pot}" onchange="SR5Calculators.setVal('alchNetHits', this.value)" class="md-input w-full py-1.5 text-center font-bold" />
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            <div class="md-card-high p-3 rounded-xl space-y-1">
              <div class="md-overline" style="color: var(--md-primary);">Alchemy Preparation (SR5 p. 304)</div>
              <div>Pool: <b>${alchPool}d6</b> vs Force <b>${f}d6</b> | Drain Resist: <b>${drainPool}d6</b></div>
              <div>Prep Time: <b>${f} min</b> | Drain: <b style="color: var(--md-error);">${prepDrain}${f > (attrs.MAG?.total || 0) ? 'P' : 'S'}</b></div>
              <div>Full Potency (${pot}): <b>${durationHrs}h</b> (Trigger Pool: <b>${pot + f}d6</b>)</div>
            </div>
            <div class="md-card-high p-3 rounded-xl space-y-1">
              <div class="md-overline" style="color: var(--md-tertiary);">Ritual Spellcasting (SR5 p. 295)</div>
              <div>Leader Pool: <b>${ritPool}d6</b> | Lodge Min Force: <b>F${f}</b></div>
              <div>Seal Time: <b>${f}h</b> | Reagents: <b>${f} drams (${reagentCost.toLocaleString()}&yen;)</b></div>
              <div>Drain: <b>2 &times; Opposed Hits</b> (min 2; Physical if F &gt; MAG)</div>
            </div>
          </div>
        </div>
      `;
    }

    if (tabId === "healing") {
      const ess = Number(sheet.essence ?? 6);
      const essLost = Math.max(0, 6 - ess);
      const firstAidEssPen = -Math.floor(essLost / 2);
      const magicHealEssPen = -Math.floor(essLost);
      const awkPen = st.healAwakenedTarget ? -2 : 0;
      const faSkill = Number(sk["first aid"] || 0);
      const medR = Math.max(0, Math.min(6, Number(st.medkitRating || 0)));
      const log = Number(attrs.LOG?.total || 1);
      const faBase = faSkill > 0 ? (log + faSkill) : Math.max(0, log - 1);
      const faNetPool = Math.max(0, faBase + (st.healWireless ? medR : 0) + Number(st.healEnv || 0) + firstAidEssPen + awkPen + wound);
      const autoMedPool = medR * 2;
      const healSpellPool = Math.max(0, (attrs.MAG?.total || 0) + (sk["spellcasting"] || 0) + magicHealEssPen + wound);

      return `
        <div class="md-card p-3.5 space-y-3 text-xs mono">
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-2">
            <div>
              <label class="md-overline block mb-1">Medkit Rating (0-6)</label>
              <input type="number" min="0" max="6" value="${medR}" onchange="SR5Calculators.setVal('medkitRating', this.value)" class="md-input w-full py-1.5 text-center font-bold" />
            </div>
            <div>
              <label class="md-overline block mb-1">Medical Environment</label>
              <select onchange="SR5Calculators.setVal('healEnv', this.value)" class="md-select w-full py-1.5 text-xs">
                <option value="2"  ${st.healEnv === 2  ? 'selected' : ''}>Hospital / Clinic (+2)</option>
                <option value="0"  ${st.healEnv === 0  ? 'selected' : ''}>Clean Room / Home (0)</option>
                <option value="-2" ${st.healEnv === -2 ? 'selected' : ''}>Street / Alley (-2)</option>
                <option value="-3" ${st.healEnv === -3 ? 'selected' : ''}>Active Combat / Filthy (-3)</option>
              </select>
            </div>
            <div class="flex flex-col justify-end gap-1.5">
              <button type="button" onclick="SR5Calculators.setVal('healWireless')" class="md-chip ${st.healWireless ? 'selected' : ''}">${st.healWireless ? '&#10003; ' : ''}Wireless (+R${medR})</button>
              <button type="button" onclick="SR5Calculators.setVal('healAwakenedTarget')" class="md-chip ${st.healAwakenedTarget ? 'selected' : ''}">${st.healAwakenedTarget ? '&#10003; ' : ''}Awakened (-2)</button>
            </div>
            <div class="flex flex-col justify-end gap-1.5">
              <button type="button" onclick="SR5Calculators.setVal('treatedPhys')" class="md-chip ${st.treatedPhys ? 'selected' : ''}">${st.treatedPhys ? '&#10003; ' : ''}Phys Treated</button>
              <button type="button" onclick="SR5Calculators.setVal('treatedStun')" class="md-chip ${st.treatedStun ? 'selected' : ''}">${st.treatedStun ? '&#10003; ' : ''}Stun Treated</button>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-center">
            <div class="md-card-high p-2.5 rounded-xl">
              <div class="md-overline text-[10px]">First Aid Pool (Thresh 2)</div>
              <div class="text-lg font-bold mt-0.5" style="color: var(--md-primary);">${faNetPool}d6 [Lim ${Math.max(sheet.derived?.limits?.Mental || 3, medR)}]</div>
              <div class="md-body-sm">Ess Pen: ${firstAidEssPen} | Auto-Medkit: ${autoMedPool}d6</div>
            </div>
            <div class="md-card-high p-2.5 rounded-xl">
              <div class="md-overline text-[10px]">Magical Heal Spell Pool</div>
              <div class="text-lg font-bold mt-0.5" style="color: var(--md-tertiary);">${healSpellPool}d6</div>
              <div class="md-body-sm">Ess Pen: ${magicHealEssPen} | Drain: Damage - 4</div>
            </div>
            <div class="md-card-high p-2.5 rounded-xl">
              <div class="md-overline text-[10px]">Active Runner Status</div>
              <div class="text-sm font-bold mt-1">ESS ${ess.toFixed(2)} | P:${state.damage?.physical || 0} S:${state.damage?.stun || 0}</div>
              <div class="md-body-sm">Max boxes = Medkit R${medR} or Skill ${faSkill}</div>
            </div>
          </div>
          <div class="md-body-sm">SR5 Core p. 205–208: First Aid within 1 hour of injury; each wound group treated once by First Aid and once by Magic.</div>
        </div>
      `;
    }

    if (tabId === "barrier") {
      const q = String(st.barSearch || "").toLowerCase();
      const selBar = BARRIERS[st.barIdx] || BARRIERS[4];
      const modArm = Math.max(0, selBar.armor + Number(st.barAp || 0));
      const penetrates = Number(st.barDv || 0) > modArm;
      const barrierSoak = selBar.struct + modArm;

      return `
        <div class="md-card p-3.5 space-y-3 text-xs mono">
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label class="md-overline block mb-1">Attack Modified DV</label>
              <input type="number" min="1" max="50" value="${st.barDv}" onchange="SR5Calculators.setVal('barDv', this.value)" class="md-input w-full py-1.5 text-center font-bold" />
            </div>
            <div>
              <label class="md-overline block mb-1">Attack AP</label>
              <input type="number" min="-20" max="10" value="${st.barAp}" onchange="SR5Calculators.setVal('barAp', this.value)" class="md-input w-full py-1.5 text-center font-bold" />
            </div>
            <div class="${penetrates ? 'md-badge-primary' : 'md-badge-error'} p-2 rounded-xl text-center">
              <div class="md-overline text-[10px]">${esc(selBar.name)}</div>
              <div class="text-xs font-bold mt-0.5">${penetrates ? `PENETRATES (DV ${st.barDv} > Arm ${modArm})` : `STOPPED (DV ${st.barDv} <= Arm ${modArm})`}</div>
              <div class="text-[10px] opacity-90">Soak: ${barrierSoak}d6 | 1m&sup2; Hole: ${selBar.struct} dmg</div>
            </div>
          </div>

          <input id="sr5-bar-search-${esc(contextSuffix)}" type="text" value="${esc(st.barSearch)}" oninput="SR5Calculators.setVal('barSearch', this.value)" placeholder="Filter materials (glass, wood, concrete, steel, vault)..." class="md-search-bar w-full" style="height:34px;" />

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-1">
            ${BARRIERS.map((b, i) => {
              if (q && !`${b.name} ${b.note}`.toLowerCase().includes(q)) return "";
              const act = i === st.barIdx;
              return `
                <button type="button" onclick="SR5Calculators.setVal('barIdx', ${i})"
                  class="${act ? 'md-card-high' : 'md-card-inner'} p-2 text-left border-0 cursor-pointer rounded-lg flex items-center justify-between gap-2"
                  style="${act ? 'outline: 1px solid var(--md-primary);' : ''}">
                  <div class="min-w-0">
                    <div class="font-bold truncate">${esc(b.name)}</div>
                    <div class="md-body-sm truncate">${esc(b.note)}</div>
                  </div>
                  <span class="md-badge-secondary px-2 py-0.5 shrink-0 font-bold">S${b.struct}/A${b.armor}</span>
                </button>
              `;
            }).join("")}
          </div>
        </div>
      `;
    }

    if (tabId === "hazards") {
      const m = Math.max(0, Number(st.fallMeters || 0));
      const rawFall = m <= 3 ? 0 : (st.fallSoft ? Math.ceil(m / 2) : m);
      const netFall = Math.max(0, rawFall - Number(st.fallGymHits || 0));
      const gymPool = Math.max(0, (attrs.AGI?.total || 1) + (sk["gymnastics"] || 0) + wound);
      const fallSoak = Math.max(0, (attrs.BOD?.total || 1) + Math.max(0, Number(sheet.derived?.armor?.total || 0) - 4));
      const breathPool = (attrs.BOD?.total || 1) + (attrs.WIL?.total || 1);
      const breathSecs = 60 + (Math.max(0, Number(st.breathHits || 0)) * 15);

      return `
        <div class="space-y-3 text-xs mono">
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div class="md-card p-3.5 space-y-2.5">
              <span class="md-overline block" style="color: var(--md-error);">Falling Damage (SR5 p. 172)</span>
              <div class="grid grid-cols-3 gap-2">
                <div><label class="md-overline block text-[10px] mb-1">Height (m)</label><input type="number" min="0" max="200" value="${m}" onchange="SR5Calculators.setVal('fallMeters', this.value)" class="md-input w-full py-1 text-center font-bold" /></div>
                <div><label class="md-overline block text-[10px] mb-1">Gym Hits</label><input type="number" min="0" max="20" value="${st.fallGymHits}" onchange="SR5Calculators.setVal('fallGymHits', this.value)" class="md-input w-full py-1 text-center font-bold" /></div>
                <div class="flex items-end"><button type="button" onclick="SR5Calculators.setVal('fallSoft')" class="md-chip w-full justify-center ${st.fallSoft ? 'selected' : ''}">${st.fallSoft ? '&#10003; ' : ''}Soft</button></div>
              </div>
              <div class="md-card-high p-2.5 rounded-xl flex items-center justify-between">
                <div>Gym: <b>${gymPool}d6</b> | Soak (AP -4): <b>${fallSoak}d6</b></div>
                <b class="text-sm" style="color: var(--md-error);">${netFall}P (AP -4)</b>
              </div>
            </div>

            <div class="md-card p-3.5 space-y-2.5">
              <span class="md-overline block" style="color: var(--md-primary);">Breath-Holding (SR5 p. 173)</span>
              <div class="flex items-center justify-between gap-2">
                <span>BOD + WIL: <b>${breathPool}d6</b></span>
                <label class="flex items-center gap-1.5"><span>Hits (+15s):</span><input type="number" min="0" max="20" value="${st.breathHits}" onchange="SR5Calculators.setVal('breathHits', this.value)" class="md-input w-14 py-1 text-center font-bold" /></label>
              </div>
              <div class="md-card-high p-2.5 rounded-xl flex items-center justify-between">
                <span>Out of air: <b>1S cum. / Turn</b></span>
                <b class="text-sm" style="color: var(--md-primary);">${breathSecs}s (${Math.floor(breathSecs / 3)} Turns)</b>
              </div>
            </div>
          </div>

          <div class="md-card p-3.5 space-y-2">
            <span class="md-overline block">Elemental Secondary Effects (SR5 p. 170)</span>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              <div class="md-card-inner p-2"><b style="color: var(--md-error);">Fire:</b> Armor + Fire Resist vs AP -6; failure ignites (3P/turn, +1/turn).</div>
              <div class="md-card-inner p-2"><b style="color: var(--md-primary);">Electricity:</b> <b>-5 Init</b> and <b>-1 all actions</b> for 1 Combat Turn.</div>
              <div class="md-card-inner p-2"><b style="color: var(--md-tertiary);">Acid:</b> Permanently reduces worn Armor by <b>-1/turn</b> until washed off.</div>
              <div class="md-card-inner p-2"><b style="color: var(--md-secondary);">Cold:</b> Brittle armor check; exposed metal &amp; optics risk shattering.</div>
            </div>
          </div>
        </div>
      `;
    }

    if (tabId === "acoustic") {
      const snd = SOUNDS.find(x => x.id === st.soundId) || SOUNDS[4];
      const effThresh = Math.max(1, snd.thresh + Number(st.ambientMod || 0));
      const effRadius = Math.max(3, Math.round(snd.radius * (st.ambientMod >= 4 ? 0.4 : (st.ambientMod >= 2 ? 0.65 : (st.ambientMod < 0 ? 1.4 : 1.0)))));

      return `
        <div class="md-card p-3.5 space-y-3 text-xs mono">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label class="md-overline block mb-1">Sound Source</label>
              <select onchange="SR5Calculators.setVal('soundId', this.value)" class="md-select w-full py-1.5 text-xs">
                ${SOUNDS.map(s => `<option value="${s.id}" ${st.soundId === s.id ? 'selected' : ''}>${esc(s.label)} (Base ${s.thresh})</option>`).join("")}
              </select>
            </div>
            <div>
              <label class="md-overline block mb-1">Ambient Environment</label>
              <select onchange="SR5Calculators.setVal('ambientMod', this.value)" class="md-select w-full py-1.5 text-xs">
                <option value="-1" ${st.ambientMod === -1 ? 'selected' : ''}>Dead Silent Vault / Night (-1, 1.4x)</option>
                <option value="0"  ${st.ambientMod === 0  ? 'selected' : ''}>Normal Indoor / Suburban (0)</option>
                <option value="2"  ${st.ambientMod === 2  ? 'selected' : ''}>Busy Street / Rain (+2, 0.65x)</option>
                <option value="4"  ${st.ambientMod === 4  ? 'selected' : ''}>Nightclub / Storm / Combat (+4, 0.4x)</option>
              </select>
            </div>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-center">
            <div class="md-card-high p-2.5 rounded-xl"><div class="md-overline text-[10px]">Hearing Threshold</div><div class="text-lg font-bold mt-0.5" style="color: var(--md-primary);">${effThresh} Hits</div></div>
            <div class="md-card-high p-2.5 rounded-xl"><div class="md-overline text-[10px]">Detection Radius</div><div class="text-lg font-bold mt-0.5" style="color: var(--md-tertiary);">${effRadius} m</div></div>
            <div class="md-card-high p-2.5 rounded-xl"><div class="md-overline text-[10px]">Runner Hearing Pool</div><div class="text-lg font-bold mt-0.5">${Math.max(0, (attrs.INT?.total || 1) + (sk["perception"] || 0) + wound)}d6</div></div>
          </div>
        </div>
      `;
    }

    if (tabId === "kc_pursuit" && window.SR5BooksSupplement) {
      const S = window.SR5BooksSupplement;
      const kc = S.evaluateKillCodeAction(st.kcAction, sheet);
      const r5 = S.evaluateVehiclePursuitAction(st.r5Action, sheet, { jumpedIn: true, handling: 4 });
      const ca = S.evaluateSocialManeuver(st.caManeuver, state, sheet, { goodwill: st.goodwill });

      return `
        <div class="space-y-3 text-xs mono">
          <!-- KILL CODE 11 ACTIONS -->
          <div class="md-card p-3.5 space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="md-overline" style="color: var(--md-primary);">Kill Code // Matrix Actions</span>
              <select onchange="SR5Calculators.setVal('kcAction', this.value)" class="md-select py-1 text-xs">
                ${S.KILL_CODE_ACTIONS.map(a => `<option value="${a.id}" ${st.kcAction === a.id ? 'selected' : ''}>${esc(a.name)} (${a.type})</option>`).join("")}
              </select>
            </div>
            <div class="md-card-high p-2.5 rounded-lg flex flex-wrap items-center justify-between gap-2">
              <div><b>${esc(kc.skill)} + ${kc.attr}</b> vs ${esc(kc.opposed)}${kc.os ? ' <span class="md-badge-error px-1.5 py-0 text-[10px]">+OS</span>' : ''}</div>
              <span class="md-badge-primary px-2.5 py-0.5 font-bold">${kc.pool}d6 [Lim ${kc.limit}]</span>
            </div>
            <div class="md-body-sm">${esc(kc.note)}</div>
          </div>

          <!-- RIGGER 5.0 MAXIMUM PURSUIT (28 VEHICLE ACTIONS) -->
          <div class="md-card p-3.5 space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="md-overline" style="color: var(--md-tertiary);">Rigger 5.0 // Maximum Pursuit &amp; Vehicle Actions</span>
              <select onchange="SR5Calculators.setVal('r5Action', this.value)" class="md-select py-1 text-xs">
                ${S.VEHICLE_ACTIONS_28.map(a => `<option value="${a.id}" ${st.r5Action === a.id ? 'selected' : ''}>${esc(a.name)} (${a.type})</option>`).join("")}
              </select>
            </div>
            <div class="md-card-high p-2.5 rounded-lg flex flex-wrap items-center justify-between gap-2">
              <div><b>${esc(r5.skill)} + ${r5.attr}</b> | Thresh: ${esc(r5.thresh)}${r5.rigThresholdReduction ? ` (-${r5.rigThresholdReduction} Rig)` : ''}</div>
              <span class="md-badge-tertiary px-2.5 py-0.5 font-bold">${r5.pool}d6 [Lim ${r5.limit}]</span>
            </div>
          </div>

          <!-- CUTTING ACES & BETTER THAN BAD -->
          <div class="md-card p-3.5 space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="md-overline">Cutting Aces &amp; Better Than Bad (Social / Hooding)</span>
              <div class="flex items-center gap-1.5">
                <select onchange="SR5Calculators.setVal('caManeuver', this.value)" class="md-select py-1 text-xs">
                  ${S.SOCIAL_MANEUVERS.map(m => `<option value="${m.id}" ${st.caManeuver === m.id ? 'selected' : ''}>${esc(m.name)}</option>`).join("")}
                </select>
                <label class="flex items-center gap-1"><span>GW:</span><input type="number" min="0" max="3" value="${st.goodwill}" onchange="SR5Calculators.setVal('goodwill', this.value)" class="md-input w-12 py-1 text-center font-bold" /></label>
              </div>
            </div>
            <div class="md-card-high p-2.5 rounded-lg flex flex-wrap items-center justify-between gap-2">
              <div><b>${esc(ca.skill)}</b>${ca.qualBonus ? ` (+${ca.qualBonus} Quality)` : ''}${ca.goodwillBonus ? ` (+${ca.goodwillBonus} Goodwill)` : ''}</div>
              <span class="md-badge-secondary px-2.5 py-0.5 font-bold">${ca.pool}d6 [Lim ${ca.limit}]</span>
            </div>
            <div class="md-body-sm">${esc(ca.note)}</div>
          </div>
        </div>
      `;
    }

    if (tabId === "med_cfd" && window.SR5MedCfdEnv) {
      const E = window.SR5MedCfdEnv;
      const cfd = E.evaluateCfd(st.cfdNv, attrs);
      const nano = E.evaluateNanowareDecay(st.nanoRating, st.hiveRating, st.nanoWeeks, false);
      const activeDrugCnt = (state.drugs || []).filter(d => d && d.active).length;
      const drugInt = E.evaluateDrugInteraction(activeDrugCnt, st.drugGrade);
      const med = E.evaluateMedicalCare({ diagHits: st.diagHits, careUnderFire: st.careUnderFire, docWagon: st.docWagon });
      const env = E.EXTREME_ENVIRONMENTS[st.envHazard] || E.EXTREME_ENVIRONMENTS.none;

      return `
        <div class="space-y-3 text-xs mono">
          <!-- CFD & NANOWARE -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div class="md-card p-3.5 space-y-2.5">
              <div class="flex items-center justify-between gap-2">
                <span class="md-overline" style="color: var(--md-error);">CFD Virus (Stolen Souls / Lockdown)</span>
                <span class="${cfd.stage >= 2 ? 'md-badge-error' : 'md-badge-secondary'} px-2 py-0.5 font-bold">NV ${cfd.nv}/10</span>
              </div>
              <div class="flex items-center gap-2">
                <span>Nanite Volume (0-10):</span>
                <input type="number" min="0" max="10" value="${cfd.nv}" onchange="SR5Calculators.setVal('cfdNv', this.value)" class="md-input w-16 py-1 text-center font-bold" />
                <span class="md-body-sm">Resist (WIL+LOG): <b>${cfd.resistPool}d6</b> (Thresh ${cfd.threshold})</span>
              </div>
              <div class="md-card-high p-2 rounded-lg">${esc(cfd.label)}</div>
            </div>

            <div class="md-card p-3.5 space-y-2.5">
              <div class="flex items-center justify-between gap-2">
                <span class="md-overline" style="color: var(--md-primary);">Nanoware &amp; Nanohive (Chrome Flesh)</span>
                <span class="${nano.protectedByHive ? 'md-badge-primary' : 'md-badge-tertiary'} px-2 py-0.5 font-bold">Eff R${nano.effectiveRating}</span>
              </div>
              <div class="grid grid-cols-3 gap-1.5">
                <label><span>Nano R:</span><input type="number" min="0" max="6" value="${st.nanoRating}" onchange="SR5Calculators.setVal('nanoRating', this.value)" class="md-input w-full py-1 text-center font-bold" /></label>
                <label><span>Hive R:</span><input type="number" min="0" max="6" value="${st.hiveRating}" onchange="SR5Calculators.setVal('hiveRating', this.value)" class="md-input w-full py-1 text-center font-bold" /></label>
                <label><span>Weeks:</span><input type="number" min="0" max="12" value="${st.nanoWeeks}" onchange="SR5Calculators.setVal('nanoWeeks', this.value)" class="md-input w-full py-1 text-center font-bold" /></label>
              </div>
              <div class="md-body-sm">${nano.protectedByHive ? 'Protected by Nanohive (0 decay).' : `Lost -${nano.lost} Rating after ${st.nanoWeeks} week(s) without adequate Nanohive.`}</div>
            </div>
          </div>

          <!-- BULLETS & BANDAGES + 4 DRUG GRADES -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div class="md-card p-3.5 space-y-2.5">
              <span class="md-overline block" style="color: var(--md-tertiary);">Bullets &amp; Bandages // DocWagon &amp; Trauma</span>
              <div class="grid grid-cols-2 gap-2">
                <label><span>Diagnosis Hits:</span><input type="number" min="0" max="6" value="${st.diagHits}" onchange="SR5Calculators.setVal('diagHits', this.value)" class="md-input w-full py-1 text-center font-bold" /></label>
                <div class="flex items-end"><button type="button" onclick="SR5Calculators.setVal('careUnderFire')" class="md-chip w-full justify-center ${st.careUnderFire ? 'selected' : ''}">${st.careUnderFire ? '&#10003; Under Fire (-3)' : 'Care Under Fire'}</button></div>
              </div>
              <select onchange="SR5Calculators.setVal('docWagon', this.value)" class="md-select w-full py-1 text-xs">
                ${Object.entries(E.DOCWAGON_TIERS).map(([k, v]) => `<option value="${k}" ${st.docWagon === k ? 'selected' : ''}>DocWagon: ${esc(v.label)}</option>`).join("")}
              </select>
              <div class="md-card-high p-2 rounded-lg">First Aid Mod: <b>${med.netCareMod >= 0 ? '+' + med.netCareMod : med.netCareMod}d6</b> | ${esc(med.docWagon.note)}</div>
            </div>

            <div class="md-card p-3.5 space-y-2.5">
              <span class="md-overline block">Drug Grades &amp; Interactions (${activeDrugCnt} Active on Sheet)</span>
              <select onchange="SR5Calculators.setVal('drugGrade', this.value)" class="md-select w-full py-1 text-xs">
                ${Object.entries(E.DRUG_GRADES).map(([k, v]) => `<option value="${k}" ${st.drugGrade === k ? 'selected' : ''}>${esc(v.label)} (${v.costMult}x Cost | Add ${v.addThreshMod >= 0 ? '+' : ''}${v.addThreshMod})</option>`).join("")}
              </select>
              <div class="${drugInt.severity === 'critical' ? 'md-badge-error' : (drugInt.severity === 'warn' ? 'md-badge-tertiary' : 'md-card-high')} p-2 rounded-lg font-semibold">${esc(drugInt.label)}</div>
              <div class="md-body-sm">${esc(drugInt.grade.note)}</div>
            </div>
          </div>

          <!-- EXTREME ENVIRONMENTS -->
          <div class="md-card p-3.5 space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="md-overline">Extreme Environments (Run &amp; Gun)</span>
              <select onchange="SR5Calculators.setVal('envHazard', this.value)" class="md-select py-1 text-xs">
                ${Object.entries(E.EXTREME_ENVIRONMENTS).map(([k, v]) => `<option value="${k}" ${st.envHazard === k ? 'selected' : ''}>${esc(v.label)}</option>`).join("")}
              </select>
            </div>
            <div class="md-card-high p-2.5 rounded-lg flex flex-wrap items-center justify-between gap-2">
              <span>Fatigue / Hazard: <b style="color: var(--md-error);">${esc(env.fatigue)}</b> | Action Mod: <b>${env.penalty}</b></span>
              <span class="md-body-sm">${esc(env.note)}</span>
            </div>
          </div>
        </div>
      `;
    }

    if (tabId === "os") {
      const curOS = Number(state.cyberdeck?.overwatchScore || 0);
      const pct = Math.min(100, Math.round((curOS / 40) * 100));
      const statusCls = curOS >= 40 ? "md-badge-error" : (curOS >= 30 ? "md-badge-tertiary" : "md-badge-primary");

      return `
        <div class="md-card p-3.5 space-y-3 text-xs mono">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span class="md-overline block">Synced with Active Runner Cyberdeck / Persona</span>
              <h4 class="text-sm font-bold">Overwatch Score: ${curOS} / 40</h4>
            </div>
            <span class="${statusCls} px-2.5 py-0.5 font-bold">
              ${curOS >= 40 ? 'CONVERGENCE!' : (curOS >= 30 ? 'WARNING: NEAR 40' : 'BELOW CONVERGENCE')}
            </span>
          </div>

          <div class="w-full h-2.5 rounded-full overflow-hidden" style="background-color: var(--md-surface-container-highest);">
            <div style="width: ${pct}%; height: 100%; background-color: ${curOS >= 40 ? 'var(--md-error)' : (curOS >= 30 ? 'var(--md-tertiary)' : 'var(--md-primary)')};"></div>
          </div>

          <div class="flex flex-wrap gap-1.5">
            <button type="button" onclick="SR5Calculators.modOS(1)" class="md-btn-tonal py-1 px-2.5">+1 OS</button>
            <button type="button" onclick="SR5Calculators.modOS(2)" class="md-btn-tonal py-1 px-2.5">+2 OS</button>
            <button type="button" onclick="SR5Calculators.modOS(3)" class="md-btn-tonal py-1 px-2.5">+3 OS</button>
            <button type="button" onclick="SR5Calculators.modOS(5)" class="md-btn-error py-1 px-2.5">+5 OS</button>
            <button type="button" onclick="SR5Calculators.modOS(7)" class="md-btn-error py-1 px-2.5">+7 OS (15m)</button>
            <button type="button" onclick="SR5Calculators.modOS(-1)" class="md-btn-outlined py-1 px-2.5">-1</button>
            <button type="button" onclick="SR5Calculators.modOS(-99)" class="md-btn-filled py-1 px-2.5 ml-auto">Reboot (Reset 0)</button>
          </div>

          <div class="md-body-sm">
            SR5 Core p. 231: Illegal Attack/Sleaze actions add defender hits to OS (+2d6 every 15m). At <b>40 OS</b>, GOD triggers Convergence (12 Matrix DV, dumpshock &amp; GPS trace).
          </div>
        </div>
      `;
    }

    return "";
  }

  function render() {
    const tabsEl = document.getElementById("sr5-calcs-tabs");
    const bodyEl = document.getElementById("sr5-calcs-body");
    if (!tabsEl || !bodyEl) return;

    const TABS = [
      { id: "grenade",  label: "1. Grenades / Salsa" },
      { id: "demo",     label: "2. Demolitions" },
      { id: "ritual",   label: "3. Ritual & Alchemy" },
      { id: "healing",  label: "4. Medkit & Healing" },
      { id: "barrier",  label: "5. Barriers" },
      { id: "hazards",  label: "6. Fall & Hazards" },
      { id: "acoustic", label: "7. Acoustic" },
      { id: "os",       label: "8. Overwatch (OS)" },
      { id: "med_cfd",  label: "9. Med / CFD / Env" },
      { id: "kc_pursuit", label: "10. KC / Pursuit / Social" }
    ];

    tabsEl.innerHTML = TABS.map(t => `
      <button type="button" onclick="SR5Calculators.setTab('${t.id}')" class="md-chip py-0.5 px-2.5 text-xs ${activeTab === t.id ? 'selected' : ''}">
        ${activeTab === t.id ? '&#10003; ' : ''}${t.label}
      </button>
    `).join("");

    bodyEl.innerHTML = renderCalcBody(activeTab, "modal");
  }

  // ============================================================================
  // INLINE COLLAPSIBLE CALCULATORS (NIVÅ 4A.8)
  // ============================================================================
  function renderInlineInnerHtml(widgetId, cfg) {
    const safeId = esc(widgetId);
    const tabs = cfg.tabs || ["grenade"];
    const curTab = tabs.includes(cfg.activeTab) ? cfg.activeTab : tabs[0];
    return `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onclick="SR5Calculators.toggleInline('${safeId}')" class="flex items-center gap-2 text-left bg-transparent border-0 cursor-pointer p-0 text-inherit min-w-0">
          <span class="md-icon-btn w-6 h-6 mono text-xs font-bold shrink-0">${cfg.open ? "v" : ">"}</span>
          <div class="min-w-0">
            <span class="md-overline block leading-tight">Calculators</span>
            <div class="text-sm font-bold leading-snug truncate">${esc(cfg.title)}</div>
          </div>
        </button>
        <div class="flex flex-wrap items-center gap-1.5 shrink-0">
          <span class="md-badge-secondary px-2 py-0.5 mono text-[10px] font-semibold">${tabs.map(t => TAB_META[t]?.short || t).slice(0, 3).join(" / ")}${tabs.length > 3 ? ` +${tabs.length - 3}` : ""}</span>
          <button type="button" onclick="SR5Calculators.open('${esc(curTab)}')" class="md-btn-outlined py-0.5 px-2 text-[11px]" title="Pop out into full Calculator Dialog">Pop Out</button>
        </div>
      </div>
      ${cfg.open ? `
        <div class="space-y-2.5 pt-2">
          ${tabs.length > 1 ? `
            <div class="flex flex-wrap gap-1.5">
              ${tabs.map(t => `
                <button type="button" onclick="SR5Calculators.setInlineTab('${safeId}', '${esc(t)}')" class="md-chip py-0.5 px-2.5 text-xs ${curTab === t ? 'selected' : ''}" style="height:26px;">
                  ${curTab === t ? '&#10003; ' : ''}${esc(TAB_META[t]?.label || t)}
                </button>
              `).join("")}
            </div>
          ` : ""}
          ${renderCalcBody(curTab, widgetId)}
        </div>
      ` : ""}
    `;
  }

  function renderInlineWidget(widgetId, title, tabIds, defaultOpen = false) {
    const validTabs = (Array.isArray(tabIds) ? tabIds : ["grenade"]).filter(t => TAB_META[t]);
    const tabs = validTabs.length ? validTabs : ["grenade"];
    if (!inlineState[widgetId]) {
      inlineState[widgetId] = { open: Boolean(defaultOpen), activeTab: tabs[0], title: title || "Inline Calculators", tabs };
    } else {
      inlineState[widgetId].title = title || inlineState[widgetId].title;
      inlineState[widgetId].tabs = tabs;
    }
    const cfg = inlineState[widgetId];
    return `
      <div data-swn-inline-calc="${esc(widgetId)}" class="pt-3 mt-3 border-t md-divider space-y-2">
        ${renderInlineInnerHtml(widgetId, cfg)}
      </div>
    `;
  }

  function toggleInline(widgetId) {
    if (!inlineState[widgetId]) return;
    inlineState[widgetId].open = !inlineState[widgetId].open;
    refreshInlineWidgets();
  }

  function setInlineTab(widgetId, tabId) {
    if (!inlineState[widgetId] || !TAB_META[tabId]) return;
    inlineState[widgetId].activeTab = tabId;
    inlineState[widgetId].open = true;
    refreshInlineWidgets();
  }

  // ============================================================================
  // UNIFIED CRAFTING HUB (Custom Drugs, Mod Workbench, Homebrew, Alchemy/Demo)
  // ============================================================================
  function collectWorkbenchTargets(state) {
    const stObj = state || window.AppStore?.state || {};
    const out = [];
    (stObj.weapons || []).forEach((w, i) => out.push({ val: `weapon:${i}`, label: `Weapon: ${w.name || "Weapon #" + (i + 1)}` }));
    (stObj.armors || []).forEach((a, i) => out.push({ val: `armor:${i}`, label: `Armor: ${a.name || "Armor #" + (i + 1)}` }));
    (stObj.augmentations || []).forEach((a, i) => out.push({ val: `aug:${i}`, label: `Aug: ${a.name || "Aug #" + (i + 1)}` }));
    (stObj.gear || []).forEach((g, i) => {
      if (!/fake sin/i.test(g.name || "")) out.push({ val: `gear:${i}`, label: `Gear: ${g.name || "Gear #" + (i + 1)}` });
    });
    return out;
  }

  function setWorkbenchTarget(val) {
    workbenchTarget = String(val || "");
  }

  function openWorkbenchQuick() {
    const targets = collectWorkbenchTargets(window.AppStore?.state);
    if (!targets.length) {
      if (window.SR5Toast) window.SR5Toast.info("Add a Weapon, Armor, Gear, or Cyberware first to open the Mod Workbench.");
      return;
    }
    const chosen = targets.some(t => t.val === workbenchTarget) ? workbenchTarget : targets[0].val;
    const [kind, idxStr] = chosen.split(":");
    if (window.SR5Workbench && typeof window.SR5Workbench.open === "function") {
      window.SR5Workbench.open(kind, parseInt(idxStr, 10) || 0);
    }
  }

  function renderCraftingHub(state, compact = false) {
    const targets = collectWorkbenchTargets(state);
    const chosen = targets.some(t => t.val === workbenchTarget) ? workbenchTarget : (targets[0]?.val || "");
    const wrapperCls = compact ? "pt-3 mt-3 border-t md-divider space-y-2.5" : "md-card p-4 space-y-3";

    return `
      <div class="${wrapperCls} text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span class="md-overline block leading-tight">Unified Crafting &amp; Modding Hub</span>
            <div class="text-sm font-bold leading-snug">Drugs, Mod Workbench, Homebrew &amp; Alchemy</div>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <button type="button" onclick="if(window.SR5OmniBuilder) SR5OmniBuilder.openCustomDrugModal()" class="md-btn-filled py-1 px-2.5 text-xs" title="Chrome Flesh Custom Drug Lab (combine 22 drug components)">Custom Drug Lab</button>
            <button type="button" onclick="if(window.SR5CustomItemBuilder) SR5CustomItemBuilder.open()" class="md-btn-tonal py-1 px-2.5 text-xs" title="Create custom weapons, armor, gear, qualities &amp; campaign rewards">Homebrew Creator</button>
            <button type="button" onclick="SR5Calculators.open('ritual')" class="md-btn-outlined py-1 px-2.5 text-xs" title="Open Alchemy Preparation &amp; Ritual Spellcasting Calculator">Alchemy &amp; Rituals</button>
            <button type="button" onclick="SR5Calculators.open('demo')" class="md-btn-outlined py-1 px-2.5 text-xs" title="Open Demolitions &amp; Explosives Calculator">Demolitions</button>
          </div>
        </div>

        <div class="md-card-inner p-2.5 flex flex-wrap items-center justify-between gap-2 mono">
          <span class="md-overline text-[10px]">Mod Workbench Quick-Launch:</span>
          <div class="flex flex-wrap items-center gap-1.5 flex-1 min-w-[200px] justify-end">
            ${targets.length ? `
              <select onchange="SR5Calculators.setWorkbenchTarget(this.value)" class="md-select py-1 text-xs flex-1 max-w-xs">
                ${targets.map(t => `<option value="${esc(t.val)}" ${chosen === t.val ? 'selected' : ''}>${esc(t.label)}</option>`).join("")}
              </select>
              <button type="button" onclick="SR5Calculators.openWorkbenchQuick()" class="md-btn-tonal py-1 px-3 text-xs shrink-0">Open Workbench &rarr;</button>
            ` : `
              <span class="md-body-sm">Add Weapon, Armor, Aug or Gear to mod capacity/accessories.</span>
            `}
          </div>
        </div>
      </div>
    `;
  }

  return {
    open,
    close,
    setTab,
    setVal,
    modOS,
    renderInlineWidget,
    toggleInline,
    setInlineTab,
    renderCraftingHub,
    setWorkbenchTarget,
    openWorkbenchQuick
  };
})();
