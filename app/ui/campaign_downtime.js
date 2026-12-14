/**
 * SIXTH WORLD NEXUS UI - PHASE 5: DOWNTIME, EXTENDED TESTS & TRAINING TIMELINE
 * Exposed on window.SR5CampaignDowntime. 100% offline, zero dice rollers.
 */
window.SR5CampaignDowntime = (function() {
  const STORAGE_KEY = "chummernext_campaign_downtime_v1";

  const TASK_TYPES = {
    attr_train:  { label: "Attribute Training (New Rating Weeks)" },
    skill_train: { label: "Active Skill Training (SR5 Table)" },
    know_train:  { label: "Knowledge / Language (New Rating Days)" },
    bind_focus:  { label: "Bind Focus (Force Hours)" },
    avail_wait:  { label: "Gear Availability Delivery Wait" },
    healing:     { label: "Natural Healing Rest (1 Day / Test)" },
    custom:      { label: "Custom Downtime Project" }
  };

  const INTERVAL_UNITS = ["Combat Turn", "1 Minute", "10 Minutes", "1 Hour", "1 Day", "1 Week"];

  let stateData = {
    totalHours: 8, // Day 1, 08:00
    lastPaidMonth: 1,
    tasks: [
      { id: "dt_1", type: "avail_wait", name: "Order: APDS Ammo & Trauma Patch (Avail 12)", totalHours: 96, elapsedHours: 24, notes: "Fixer delivery in 4 days" },
      { id: "dt_2", type: "skill_train", name: "Train Sneaking -> Rating 5", totalHours: 840, elapsedHours: 168, notes: "5 weeks (1/5 completed)" }
    ],
    extendedTests: [
      { id: "et_1", name: "Decrypt Corporate Paydata Drive", basePool: 12, threshold: 18, hits: 7, intervals: 2, unit: "1 Hour", notes: "Software + LOG [Data Processing]" },
      { id: "et_2", name: "Repair Damaged Cyberarm", basePool: 10, threshold: 12, hits: 4, intervals: 1, unit: "1 Day", notes: "Cybertechnology + LOG [Mental]" }
    ]
  };

  let draftTask = { type: "skill_train", name: "", targetRating: 5, customHours: 24, notes: "" };
  let draftTest = { name: "", basePool: 10, threshold: 12, unit: "1 Hour", notes: "" };
  let rollHitDrafts = {}; // testId -> number of physical dice hits to log

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && typeof p === "object") {
          stateData = {
            totalHours: Number(p.totalHours ?? 8),
            lastPaidMonth: Number(p.lastPaidMonth ?? 1),
            tasks: Array.isArray(p.tasks) ? p.tasks : stateData.tasks,
            extendedTests: Array.isArray(p.extendedTests) ? p.extendedTests : stateData.extendedTests
          };
        }
      }
    } catch (_) {}
  }

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(stateData)); } catch (_) {}
  }

  load();

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function rerender() {
    save();
    refreshModalIfOpen();
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  function getClockInfo() {
    const h = Math.max(0, Number(stateData.totalHours || 0));
    const totalDays = Math.floor(h / 24);
    const day = totalDays + 1;
    const week = Math.floor(totalDays / 7) + 1;
    const month = Math.floor(totalDays / 30) + 1;
    const dayInWeek = (totalDays % 7) + 1;
    const hourOfDay = h % 24;
    const timeStr = `${String(hourOfDay).padStart(2, "0")}:00`;
    return { h, day, week, month, dayInWeek, timeStr };
  }

  function formatDuration(hrs) {
    const h = Math.max(0, Number(hrs || 0));
    if (h >= 168 && h % 168 === 0) { const w = h / 168; return `${w} ${w === 1 ? "week" : "weeks"}`; }
    if (h >= 24) {
      const d = Math.floor(h / 24);
      const rem = h % 24;
      return rem > 0 ? `${d}d ${rem}h` : `${d}d`;
    }
    return `${h}h`;
  }

  function estimateTaskHours(type, ratingOrAvail, customHours) {
    const r = Math.max(1, Number(ratingOrAvail || 1));
    if (type === "attr_train") return r * 168; // New Rating weeks
    if (type === "skill_train") {
      if (r <= 4) return r * 24;              // 1-4: New Rating days
      if (r <= 8) return r * 168;             // 5-8: New Rating weeks
      return r * 2 * 168;                     // 9+: New Rating x 2 weeks
    }
    if (type === "know_train") return r * 24; // New Rating days
    if (type === "bind_focus") return r;      // Force hours
    if (type === "avail_wait") {
      if (r <= 4) return 6;
      if (r <= 8) return 48;
      if (r <= 12) return 96;
      return 168;
    }
    if (type === "healing") return 24;
    return Math.max(1, Number(customHours || 24));
  }

  function advanceMonthReal() {
    if (window.SR5Calendar) window.SR5Calendar.advanceMonths(1);
    advanceTime(720, true);
  }

  function setCalendarDate(isoDate) {
    if (window.SR5Calendar && isoDate) window.SR5Calendar.setDate(isoDate);
    rerender();
  }

  function advanceTime(deltaHours, skipCal) {
    const d = Number(deltaHours || 0);
    if (!skipCal && window.SR5Calendar) window.SR5Calendar.advanceHours(d); stateData.totalHours = Math.max(0, Number(stateData.totalHours || 0) + d);
    if (d > 0) {
      (stateData.tasks || []).forEach(t => {
        t.elapsedHours = Math.min(Number(t.totalHours || 1), Number(t.elapsedHours || 0) + d);
      });
    }
    rerender();
  }

  function resetCalendar() { if (window.SR5Calendar) window.SR5Calendar.reset();
    stateData.totalHours = 8;
    stateData.lastPaidMonth = 1;
    rerender();
  }

  function payMonthUpkeep() {
    const clk = getClockInfo();
    stateData.lastPaidMonth = clk.month; if (window.SR5Calendar) window.SR5Calendar.markUpkeepPaid();
    const st = window.AppStore?.state;
    if (st && window.SR5Calculator) {
      const sh = window.SR5Calculator.compute(st);
      const monthly = (sh.lifestylesDetails || []).reduce((s, l) => s + Number(l.monthlyCost || 0), 0);
      if (monthly > 0) {
        window.AppStore.update(c => {
          c.careerLedger = c.careerLedger || [];
          c.careerLedger.unshift({
            date: new Date().toISOString().slice(0, 10),
            note: `Downtime Month #${clk.month} Lifestyle Upkeep`,
            karma: 0,
            nuyen: -monthly
          });
        });
        save();
        refreshModalIfOpen();
        return;
      }
    }
    rerender();
  }

  function setDraftTask(field, val) {
    if (field === "targetRating" || field === "customHours") {
      draftTask[field] = Math.max(1, parseInt(val, 10) || 1);
      rerender();
    } else {
      draftTask[field] = String(val ?? "");
      if (field === "type") rerender();
    }
  }

  function addTask() {
    const hrs = estimateTaskHours(draftTask.type, draftTask.targetRating, draftTask.customHours);
    const labelType = TASK_TYPES[draftTask.type]?.label.split("(")[0].trim() || "Downtime";
    const nm = (draftTask.name || "").trim() || `${labelType} (R${draftTask.targetRating})`;
    stateData.tasks.unshift({
      id: "dt_" + Date.now(),
      type: draftTask.type,
      name: nm,
      totalHours: hrs,
      elapsedHours: 0,
      notes: (draftTask.notes || "").trim()
    });
    draftTask.name = "";
    draftTask.notes = "";
    rerender();
  }

  function tickTask(idx, deltaHrs) {
    const t = stateData.tasks?.[idx];
    if (!t) return;
    t.elapsedHours = Math.max(0, Math.min(Number(t.totalHours || 1), Number(t.elapsedHours || 0) + Number(deltaHrs || 0)));
    rerender();
  }

  function removeTask(idx) {
    if (idx >= 0 && idx < stateData.tasks.length) {
      stateData.tasks.splice(idx, 1);
      rerender();
    }
  }

  function setDraftTest(field, val) {
    if (field === "basePool" || field === "threshold") {
      draftTest[field] = Math.max(1, parseInt(val, 10) || 1);
    } else {
      draftTest[field] = String(val ?? "");
    }
  }

  function addExtendedTest() {
    const nm = (draftTest.name || "").trim() || `Extended Test #${stateData.extendedTests.length + 1}`;
    stateData.extendedTests.unshift({
      id: "et_" + Date.now(),
      name: nm,
      basePool: Math.max(1, Number(draftTest.basePool || 10)),
      threshold: Math.max(1, Number(draftTest.threshold || 10)),
      hits: 0,
      intervals: 0,
      unit: draftTest.unit || "1 Hour",
      notes: (draftTest.notes || "").trim()
    });
    draftTest.name = "";
    draftTest.notes = "";
    rerender();
  }

  function setRollInput(testId, val) {
    rollHitDrafts[testId] = Math.max(0, Math.min(30, parseInt(val, 10) || 0));
  }

  function logExtendedInterval(idx, customHits) {
    const et = stateData.extendedTests?.[idx];
    if (!et) return;
    const addH = customHits !== undefined ? Number(customHits) : Number(rollHitDrafts[et.id] ?? 2);
    et.hits = Math.max(0, Number(et.hits || 0) + Math.max(0, addH));
    et.intervals = Number(et.intervals || 0) + 1;
    rerender();
  }

  function resetExtendedTest(idx) {
    const et = stateData.extendedTests?.[idx];
    if (!et) return;
    et.hits = 0;
    et.intervals = 0;
    rerender();
  }

  function removeExtendedTest(idx) {
    if (idx >= 0 && idx < stateData.extendedTests.length) {
      stateData.extendedTests.splice(idx, 1);
      rerender();
    }
  }

  function renderPanel() {
    const clk = getClockInfo();
    const cal = window.SR5Calendar ? window.SR5Calendar.getState() : null; const upkeepDue = cal ? cal.isUpkeepDue : (clk.month > Number(stateData.lastPaidMonth || 1));
    const estHrs = estimateTaskHours(draftTask.type, draftTask.targetRating, draftTask.customHours);

    const st = window.AppStore?.state || {};
    const sh = window.SR5Calculator ? window.SR5Calculator.compute(st) : {};
    const bod = Number(sh.attrs?.BOD?.total || 3);
    const wil = Number(sh.attrs?.WIL?.total || 3);
    const physHealPool = bod * 2;
    const stunHealPool = bod + wil;
    const monthlyLife = (sh.lifestylesDetails || []).reduce((s, l) => s + Number(l.monthlyCost || 0), 0);

    return `
      <div class="space-y-5 text-xs">
        <!-- TOP CALENDAR & LIFESTYLE UPKEEP STRIP -->
        <section class="md-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b md-divider">
            <div>
              <span class="md-overline">Campaign Calendar &amp; Upkeep</span>
              <h2 class="md-headline">${esc(cal ? cal.fullDisplay : "Mon, 10 March 2075 (08:00)")}</h2>
              ${cal ? `<div class="flex flex-wrap items-center gap-2 mt-1.5 mono text-[11px]"><span class="md-badge-secondary px-2 py-0.5">${esc(cal.season)} &bull; ${esc(cal.moonPhase)}</span>${cal.sixthWorldEvent ? `<span class="md-badge-tertiary px-2 py-0.5 font-bold">${esc(cal.sixthWorldEvent)}</span>` : ""}<label class="inline-flex items-center gap-1"><span class="md-body-sm">Jump Date:</span><input type="date" min="2075-01-01" max="2080-12-31" value="${esc(cal.isoDate)}" onchange="SR5CampaignDowntime.setCalendarDate(this.value)" class="md-input py-0 px-1.5 text-[11px]" /></label></div>` : ""}
            </div>
            <div class="flex flex-wrap items-center gap-1.5 mono">
              <button type="button" onclick="SR5CampaignDowntime.advanceTime(1)" class="md-btn-outlined py-1.5 px-2.5">+1 Hr</button>
              <button type="button" onclick="SR5CampaignDowntime.advanceTime(8)" class="md-btn-outlined py-1.5 px-2.5">+8 Hrs</button>
              <button type="button" onclick="SR5CampaignDowntime.advanceTime(24)" class="md-btn-tonal py-1.5 px-3">+1 Day</button>
              <button type="button" onclick="SR5CampaignDowntime.advanceTime(168)" class="md-btn-tonal py-1.5 px-3">+1 Week</button>
              <button type="button" onclick="SR5CampaignDowntime.advanceMonthReal()" class="md-btn-filled py-1.5 px-3">+1 Month</button>
              <button type="button" onclick="SR5CampaignDowntime.resetCalendar()" class="md-btn-outlined py-1.5 px-2.5">Reset</button>
            </div>
          </div>

          <div class="gm-grid-4 mono">
            <div class="md-card-inner p-3">
              <div class="md-overline text-[10px]">Active Runner Healing</div>
              <div class="font-bold mt-1" style="color: var(--md-primary);">Phys ${physHealPool}d6 (1d) | Stun ${stunHealPool}d6 (1h)</div>
              <div class="md-body-sm">Damage: P:${st.damage?.physical || 0} / S:${st.damage?.stun || 0}</div>
            </div>
            <div class="md-card-inner p-3">
              <div class="md-overline text-[10px]">Monthly Lifestyle Upkeep</div>
              <div class="font-bold mt-1" style="color: var(--md-tertiary);">${monthlyLife.toLocaleString()}&yen; / month</div>
              <div class="md-body-sm">Last Paid: ${esc(cal ? cal.lastPaidMonthKey : "2075-03")}</div>
            </div>
            <div class="md-card-inner p-3">
              <div class="md-overline text-[10px]">Active Tasks</div>
              <div class="font-bold mt-1">${stateData.tasks.filter(t => t.elapsedHours < t.totalHours).length} In Progress / ${stateData.tasks.filter(t => t.elapsedHours >= t.totalHours).length} Done</div>
              <div class="md-body-sm">Auto-ticks with calendar</div>
            </div>
            <div class="${upkeepDue ? 'md-badge-error' : 'md-card-inner'} p-3 flex items-center justify-between gap-2">
              <div>
                <div class="md-overline text-[10px]">Upkeep Status</div>
                <div class="font-bold mt-0.5">${upkeepDue ? `Month #${clk.month} Due!` : 'Current'}</div>
              </div>
              <button type="button" onclick="SR5CampaignDowntime.payMonthUpkeep()" class="${upkeepDue ? 'md-btn-filled' : 'md-btn-tonal'} py-1 px-2.5 text-xs shrink-0">Pay ${monthlyLife.toLocaleString()}&yen;</button>
            </div>
          </div>
        </section>

        <!-- 2-COLUMN WORKSPACE: EXTENDED TEST INTERVALS + TRAINING/DELIVERY TIMELINE -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
          <!-- LEFT: EXTENDED TEST INTERVAL TRACKERS (SR5 CORE p. 48) -->
          <section class="md-card p-5 space-y-4">
            <div class="flex items-center justify-between gap-2 pb-2 border-b md-divider">
              <div>
                <span class="md-overline">SR5 p. 48 (-1 die per retry)</span>
                <h3 class="md-title">Extended Tests (${stateData.extendedTests.length})</h3>
              </div>
              <span class="md-body-sm mono">Physical Dice Only</span>
            </div>

            <div class="md-card-inner p-3.5 space-y-2">
              <input type="text" value="${esc(draftTest.name)}" oninput="SR5CampaignDowntime.setDraftTest('name', this.value)" placeholder="Task (e.g. Craft Mod, Decrypt Host File, Track Contact)..." class="md-input w-full py-1.5" />
              <div class="flex flex-wrap items-center gap-2 mono">
                <label class="flex items-center gap-1"><span>Pool:</span><input type="number" min="1" max="40" value="${draftTest.basePool}" oninput="SR5CampaignDowntime.setDraftTest('basePool', this.value)" class="md-input w-14 py-1 text-center font-bold" /></label>
                <label class="flex items-center gap-1"><span>Thresh:</span><input type="number" min="1" max="100" value="${draftTest.threshold}" oninput="SR5CampaignDowntime.setDraftTest('threshold', this.value)" class="md-input w-14 py-1 text-center font-bold" /></label>
                <select onchange="SR5CampaignDowntime.setDraftTest('unit', this.value)" class="md-select flex-1 min-w-[110px] py-1 text-xs">
                  ${INTERVAL_UNITS.map(u => `<option value="${u}" ${draftTest.unit === u ? 'selected' : ''}>${u}</option>`).join("")}
                </select>
                <button type="button" onclick="SR5CampaignDowntime.addExtendedTest()" class="md-btn-filled py-1 px-3">+ Add Test</button>
              </div>
            </div>

            <div class="space-y-2.5">
              ${stateData.extendedTests.map((et, idx) => {
                const effPool = Math.max(0, Number(et.basePool || 1) - Number(et.intervals || 0));
                const done = Number(et.hits || 0) >= Number(et.threshold || 1);
                const stalled = !done && effPool === 0;
                const pct = Math.min(100, Math.round((Number(et.hits || 0) / Math.max(1, Number(et.threshold || 1))) * 100));
                const curRollVal = rollHitDrafts[et.id] !== undefined ? rollHitDrafts[et.id] : 2;
                return `
                  <div class="md-card-inner p-3.5 space-y-2.5 mono" style="${done ? 'outline: 1px solid var(--md-primary);' : (stalled ? 'outline: 1px solid var(--md-error);' : '')}">
                    <div class="flex items-start justify-between gap-2">
                      <div class="min-w-0">
                        <div class="text-sm font-bold truncate">${esc(et.name)}</div>
                        <div class="md-body-sm">Interval: <b>${esc(et.unit)}</b> | Elapsed: <b>${et.intervals}</b> (-${et.intervals}d6)</div>
                        ${et.notes ? `<div class="md-body-sm">${esc(et.notes)}</div>` : ''}
                      </div>
                      <div class="flex items-center gap-1.5 shrink-0">
                        <span class="${done ? 'md-badge-primary' : (stalled ? 'md-badge-error' : 'md-badge-tertiary')} px-2.5 py-0.5 font-bold">
                          ${done ? 'COMPLETE' : (stalled ? 'POOL ZEROED' : `${et.hits}/${et.threshold} Hits`)}
                        </span>
                        <button type="button" onclick="SR5CampaignDowntime.removeExtendedTest(${idx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
                      </div>
                    </div>

                    <div class="w-full h-2 rounded-full overflow-hidden" style="background-color: var(--md-surface-container-highest);">
                      <div style="width: ${pct}%; height: 100%; background-color: ${done ? 'var(--md-primary)' : 'var(--md-tertiary)'};"></div>
                    </div>

                    <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div>Roll Next Pool: <b class="text-sm" style="color: ${effPool > 0 ? 'var(--md-primary)' : 'var(--md-error)'};">${effPool}d6</b> <span class="md-body-sm">(Base ${et.basePool})</span></div>
                      <div class="flex items-center gap-1.5">
                        <input type="number" min="0" max="30" value="${curRollVal}" oninput="SR5CampaignDowntime.setRollInput('${esc(et.id)}', this.value)"
                          class="md-input w-12 py-0.5 text-center font-bold text-xs" title="Physical dice hits rolled" />
                        <button type="button" onclick="SR5CampaignDowntime.logExtendedInterval(${idx})" ${done || stalled ? 'disabled' : ''} class="md-btn-filled py-1 px-2.5 text-xs disabled:opacity-35">+ Log Roll</button>
                        <button type="button" onclick="SR5CampaignDowntime.resetExtendedTest(${idx})" class="md-btn-outlined py-1 px-2 text-xs">Reset</button>
                      </div>
                    </div>
                  </div>
                `;
              }).join("") || '<div class="md-body-sm">No extended tests active. Add repairs, crafting, or decryption tests above!</div>'}
            </div>
          </section>

          <!-- RIGHT: TRAINING, BINDING, AVAILABILITY & HEALING TIMELINE -->
          <section class="md-card p-5 space-y-4">
            <div class="flex items-center justify-between gap-2 pb-2 border-b md-divider">
              <div>
                <span class="md-overline">Training, Foci &amp; Gear Delivery</span>
                <h3 class="md-title">Downtime Queue (${stateData.tasks.length})</h3>
              </div>
              <span class="md-badge-secondary px-2.5 py-0.5 mono font-bold">Est: ${formatDuration(estHrs)}</span>
            </div>

            <div class="md-card-inner p-3.5 space-y-2">
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select onchange="SR5CampaignDowntime.setDraftTask('type', this.value)" class="md-select w-full py-1.5 text-xs">
                  ${Object.entries(TASK_TYPES).map(([k, v]) => `<option value="${k}" ${draftTask.type === k ? 'selected' : ''}>${esc(v.label)}</option>`).join("")}
                </select>
                ${draftTask.type === "custom" ? `
                  <input type="number" min="1" max="5000" value="${draftTask.customHours}" oninput="SR5CampaignDowntime.setDraftTask('customHours', this.value)" placeholder="Hours..." class="md-input w-full py-1 text-center mono font-bold" />
                ` : `
                  <label class="flex items-center gap-2 mono md-card px-3 py-1">
                    <span class="md-body-sm whitespace-nowrap">${draftTask.type === 'bind_focus' ? 'Force:' : (draftTask.type === 'avail_wait' ? 'Availability:' : 'New Rating:')}</span>
                    <input type="number" min="1" max="24" value="${draftTask.targetRating}" oninput="SR5CampaignDowntime.setDraftTask('targetRating', this.value)" class="md-input w-16 py-0.5 text-center font-bold" />
                  </label>
                `}
              </div>
              <div class="flex flex-wrap gap-1.5">
                <input type="text" value="${esc(draftTask.name)}" oninput="SR5CampaignDowntime.setDraftTask('name', this.value)" placeholder="Task description (e.g. Train Pistols 6, Bind Power Focus F4)..." class="md-input flex-1 min-w-[160px] py-1" />
                <button type="button" onclick="SR5CampaignDowntime.addTask()" class="md-btn-filled py-1 px-3">+ Queue (${formatDuration(estHrs)})</button>
              </div>
            </div>

            <div class="space-y-2.5">
              ${stateData.tasks.map((t, idx) => {
                const done = Number(t.elapsedHours || 0) >= Number(t.totalHours || 1);
                const pct = Math.min(100, Math.round((Number(t.elapsedHours || 0) / Math.max(1, Number(t.totalHours || 1))) * 100));
                return `
                  <div class="md-card-inner p-3.5 space-y-2 mono" style="${done ? 'outline: 1px solid var(--md-primary);' : ''}">
                    <div class="flex items-start justify-between gap-2">
                      <div class="min-w-0">
                        <div class="text-sm font-bold truncate">${esc(t.name)}</div>
                        <div class="md-body-sm">${formatDuration(t.elapsedHours)} / ${formatDuration(t.totalHours)} (${pct}%)</div>
                      </div>
                      <div class="flex items-center gap-1 shrink-0">
                        <span class="${done ? 'md-badge-primary' : 'md-badge-secondary'} px-2 py-0.5 font-bold">${done ? 'READY' : 'ACTIVE'}</span>
                        <button type="button" onclick="SR5CampaignDowntime.removeTask(${idx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
                      </div>
                    </div>
                    <div class="w-full h-2 rounded-full overflow-hidden" style="background-color: var(--md-surface-container-highest);">
                      <div style="width: ${pct}%; height: 100%; background-color: ${done ? 'var(--md-primary)' : 'var(--md-tertiary)'};"></div>
                    </div>
                    <div class="flex flex-wrap gap-1.5">
                      <button type="button" onclick="SR5CampaignDowntime.tickTask(${idx}, 6)" class="md-btn-outlined py-0.5 px-2 text-[11px]">+6h</button>
                      <button type="button" onclick="SR5CampaignDowntime.tickTask(${idx}, 24)" class="md-btn-tonal py-0.5 px-2 text-[11px]">+1d</button>
                      <button type="button" onclick="SR5CampaignDowntime.tickTask(${idx}, 168)" class="md-btn-tonal py-0.5 px-2 text-[11px]">+1w</button>
                      <button type="button" onclick="SR5CampaignDowntime.tickTask(${idx}, 99999)" class="md-btn-outlined py-0.5 px-2 text-[11px] ml-auto">Finish</button>
                    </div>
                  </div>
                `;
              }).join("") || '<div class="md-body-sm">No downtime tasks queued.</div>'}
            </div>
          </section>
        </div>
      </div>
    `;
  }

  function ensureModalDOM() {
    if (document.getElementById("sr5-downtime-modal")) return;
    const m = document.createElement("div");
    m.id = "sr5-downtime-modal";
    m.className = "fixed inset-0 z-50 hidden flex items-center justify-center p-4";
    m.style.backgroundColor = "rgba(12, 14, 19, 0.85)";
    m.innerHTML = `
      <div class="md-dialog max-w-6xl w-full max-h-[90vh] flex flex-col">
        <div class="px-5 py-3.5 flex items-center justify-between border-b md-divider" style="background-color: var(--md-surface-container);">
          <div>
            <span class="md-overline block">CAMPAIGN TIMELINE &amp; DOWNTIME</span>
            <h3 class="md-title">Downtime, Extended Tests &amp; Training</h3>
          </div>
          <button type="button" onclick="SR5CampaignDowntime.closeModal()" class="md-btn-outlined py-1 px-3">Close</button>
        </div>
        <div id="sr5-downtime-modal-body" class="p-5 overflow-y-auto" style="background-color: var(--md-surface);"></div>
      </div>
    `;
    document.body.appendChild(m);
  }

  function refreshModalIfOpen() {
    const m = document.getElementById("sr5-downtime-modal");
    const b = document.getElementById("sr5-downtime-modal-body");
    if (m && !m.classList.contains("hidden") && b) b.innerHTML = renderPanel();
  }

  function openModal() {
    ensureModalDOM();
    document.getElementById("sr5-downtime-modal").classList.remove("hidden");
    refreshModalIfOpen();
  }

  function closeModal() {
    const m = document.getElementById("sr5-downtime-modal");
    if (m) m.classList.add("hidden");
  }

  return {
    advanceTime, advanceMonthReal, setCalendarDate,
    resetCalendar,
    payMonthUpkeep,
    setDraftTask,
    addTask,
    tickTask,
    removeTask,
    setDraftTest,
    addExtendedTest,
    setRollInput,
    logExtendedInterval,
    resetExtendedTest,
    removeExtendedTest,
    renderPanel,
    openModal,
    closeModal
  };
})();
