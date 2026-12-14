/**
 * SIXTH WORLD NEXUS UI - PHASE 5: GROUP FUND & PAYDATA LEDGER (window.SR5CampaignLedger)
 * Shared campaign fund, mission payout splitter across Roster runners, Paydata/loot
 * fencing queue, and group Street Cred / Notoriety / Public Awareness tracking.
 */
window.SR5CampaignLedger = (function() {
  const STORAGE_KEY = "chummernext_campaign_ledger_v1";

  let ledgerState = {
    groupNuyen: 12500,
    totalDistributedKarma: 12,
    groupRep: { streetCred: 2, notoriety: 1, publicAwareness: 0 },
    paydataVault: [
      { id: "pd_1", name: "Renraku Prototype Schematics (.enc)", baseValue: 12000, fenceRatePct: 35, sold: false, notes: "Requires Decryption or Fixer fence" },
      { id: "pd_2", name: "Stolen KE Patrol Roster", baseValue: 2500, fenceRatePct: 40, sold: true, notes: "Sold to Info Broker" }
    ],
    transactions: [
      { id: "tx_1", date: "2075-03-10", note: "Initial Team Safe-Fund Reserve", nuyen: 12500, karma: 0, type: "Fund" },
      { id: "tx_2", date: "2075-03-12", note: "Run Payout: Redmond Extraction (4 Runners)", nuyen: 20000, karma: 12, type: "Payout" }
    ]
  };

  let payoutDraft = {
    missionName: "Shadowrun Contract Payout",
    totalNuyen: 24000,
    karmaEach: 6,
    groupCutPct: 15,
    selectedUids: null // null = all roster runners
  };

  let txDraft = { note: "", nuyen: -1000 };
  let pdDraft = { name: "", baseValue: 5000, fenceRatePct: 30, notes: "" };

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && typeof p === "object") {
          ledgerState = {
            groupNuyen: Number(p.groupNuyen ?? 0),
            totalDistributedKarma: Number(p.totalDistributedKarma ?? 0),
            groupRep: { streetCred: 0, notoriety: 0, publicAwareness: 0, ...(p.groupRep || {}) },
            paydataVault: Array.isArray(p.paydataVault) ? p.paydataVault : ledgerState.paydataVault,
            transactions: Array.isArray(p.transactions) ? p.transactions : ledgerState.transactions
          };
        }
      }
    } catch (_) {}
  }

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(ledgerState)); } catch (_) {}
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

  function getRosterList() {
    return Object.values(window.AppStore?.roster || {}).filter(c => c && c.uid && c.metatype);
  }

  function getSelectedUids() {
    const roster = getRosterList();
    if (!Array.isArray(payoutDraft.selectedUids)) {
      return roster.map(r => r.uid);
    }
    const valid = new Set(roster.map(r => r.uid));
    return payoutDraft.selectedUids.filter(u => valid.has(u));
  }

  function setPayoutDraft(field, val) {
    if (field === "missionName") payoutDraft.missionName = String(val ?? "");
    else if (field === "groupCutPct") {
      payoutDraft.groupCutPct = Math.max(0, Math.min(100, parseInt(val, 10) || 0));
      rerender();
    } else if (field === "totalNuyen" || field === "karmaEach") {
      payoutDraft[field] = Math.max(0, parseInt(val, 10) || 0);
      rerender();
    }
  }

  function toggleRunnerInSplit(uid) {
    const cur = new Set(getSelectedUids());
    if (cur.has(uid)) cur.delete(uid);
    else cur.add(uid);
    payoutDraft.selectedUids = Array.from(cur);
    rerender();
  }

  function calcSplit() {
    const total = Math.max(0, Number(payoutDraft.totalNuyen || 0));
    const cutPct = Math.max(0, Math.min(100, Number(payoutDraft.groupCutPct || 0)));
    const groupCut = Math.round(total * (cutPct / 100));
    const poolForRunners = Math.max(0, total - groupCut);
    const uids = getSelectedUids();
    const count = Math.max(1, uids.length);
    const perRunnerNuyen = uids.length > 0 ? Math.floor(poolForRunners / count) : 0;
    const karmaEach = Math.max(0, Number(payoutDraft.karmaEach || 0));
    return { total, cutPct, groupCut, poolForRunners, uids, perRunnerNuyen, karmaEach };
  }

  function distributePayout() {
    const sp = calcSplit();
    const today = new Date().toISOString().slice(0, 10);
    const title = (payoutDraft.missionName || "").trim() || "Mission Payout";

    ledgerState.groupNuyen = Number(ledgerState.groupNuyen || 0) + sp.groupCut;
    ledgerState.totalDistributedKarma = Number(ledgerState.totalDistributedKarma || 0) + (sp.karmaEach * sp.uids.length);
    ledgerState.transactions.unshift({
      id: "tx_" + Date.now(),
      date: today,
      note: `${title} (${sp.uids.length} Runner(s), ${sp.cutPct}% Group Cut: +${sp.groupCut.toLocaleString()}¥)`,
      nuyen: sp.total,
      karma: sp.karmaEach * sp.uids.length,
      type: "Payout"
    });

    if (window.AppStore && sp.uids.length > 0) {
      const activeUid = window.AppStore.state?.uid;
      for (const uid of sp.uids) {
        if (uid !== activeUid && window.AppStore.roster?.[uid]) {
          const rc = window.AppStore.roster[uid];
          rc.careerLedger = rc.careerLedger || [];
          rc.careerLedger.unshift({
            date: today,
            note: `${title} (Split Share)`,
            karma: sp.karmaEach,
            nuyen: sp.perRunnerNuyen
          });
        }
      }
      window.AppStore.update(c => {
        if (sp.uids.includes(c.uid)) {
          c.careerLedger = c.careerLedger || [];
          c.careerLedger.unshift({
            date: today,
            note: `${title} (Split Share)`,
            karma: sp.karmaEach,
            nuyen: sp.perRunnerNuyen
          });
        }
      });
    }

    save();
    refreshModalIfOpen();
  }

  function setTxDraft(field, val) {
    if (field === "nuyen") txDraft.nuyen = parseInt(val, 10) || 0;
    else txDraft.note = String(val ?? "");
  }

  function addGroupTransaction() {
    const amt = Number(txDraft.nuyen || 0);
    const note = (txDraft.note || "").trim() || (amt >= 0 ? "Group Deposit" : "Group Expense");
    ledgerState.groupNuyen = Math.max(0, Number(ledgerState.groupNuyen || 0) + amt);
    ledgerState.transactions.unshift({
      id: "tx_" + Date.now(),
      date: new Date().toISOString().slice(0, 10),
      note,
      nuyen: amt,
      karma: 0,
      type: amt >= 0 ? "Deposit" : "Expense"
    });
    txDraft.note = "";
    rerender();
  }

  function removeTransaction(idx) {
    if (idx >= 0 && idx < ledgerState.transactions.length) {
      ledgerState.transactions.splice(idx, 1);
      rerender();
    }
  }

  function setPdDraft(field, val) {
    if (field === "baseValue") pdDraft.baseValue = Math.max(0, parseInt(val, 10) || 0);
    else if (field === "fenceRatePct") pdDraft.fenceRatePct = Math.max(5, Math.min(100, parseInt(val, 10) || 25));
    else pdDraft[field] = String(val ?? "");
  }

  function addPaydataItem() {
    const nm = (pdDraft.name || "").trim();
    if (!nm) return;
    ledgerState.paydataVault.unshift({
      id: "pd_" + Date.now(),
      name: nm,
      baseValue: Math.max(0, Number(pdDraft.baseValue || 1000)),
      fenceRatePct: Math.max(5, Math.min(100, Number(pdDraft.fenceRatePct || 25))),
      sold: false,
      notes: (pdDraft.notes || "").trim()
    });
    pdDraft.name = "";
    pdDraft.notes = "";
    rerender();
  }

  function sellPaydataItem(idx) {
    const item = ledgerState.paydataVault?.[idx];
    if (!item || item.sold) return;
    const payout = Math.round(Number(item.baseValue || 0) * (Number(item.fenceRatePct || 25) / 100));
    item.sold = true;
    ledgerState.groupNuyen = Number(ledgerState.groupNuyen || 0) + payout;
    ledgerState.transactions.unshift({
      id: "tx_" + Date.now(),
      date: new Date().toISOString().slice(0, 10),
      note: `Fenced Paydata/Loot: ${item.name} (${item.fenceRatePct}%)`,
      nuyen: payout,
      karma: 0,
      type: "Paydata"
    });
    rerender();
  }

  function removePaydataItem(idx) {
    if (idx >= 0 && idx < ledgerState.paydataVault.length) {
      ledgerState.paydataVault.splice(idx, 1);
      rerender();
    }
  }

  function modGroupRep(field, delta) {
    ledgerState.groupRep = ledgerState.groupRep || { streetCred: 0, notoriety: 0, publicAwareness: 0 };
    ledgerState.groupRep[field] = Math.max(0, Number(ledgerState.groupRep[field] || 0) + Number(delta || 0));
    rerender();
  }

  function exportJson() {
    const payload = { format: "SixthWorldNexus.CampaignLedger.v1", exportedAt: new Date().toISOString(), ...ledgerState };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "sixthworldnexus_campaign_ledger.json";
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
        if (!data || typeof data !== "object") throw new Error("Invalid JSON.");
        if (data.groupNuyen !== undefined) ledgerState.groupNuyen = Number(data.groupNuyen);
        if (data.totalDistributedKarma !== undefined) ledgerState.totalDistributedKarma = Number(data.totalDistributedKarma);
        if (data.groupRep) ledgerState.groupRep = { ...ledgerState.groupRep, ...data.groupRep };
        if (Array.isArray(data.paydataVault)) ledgerState.paydataVault = data.paydataVault;
        if (Array.isArray(data.transactions)) ledgerState.transactions = data.transactions;
        rerender();
      } catch (err) {
        alert("Could not import campaign ledger JSON: " + err.message);
      }
      inputEl.value = "";
    };
    reader.readAsText(file);
  }

  function renderPanel() {
    const roster = getRosterList();
    const sp = calcSplit();
    const unsoldPaydata = ledgerState.paydataVault.filter(p => !p.sold);
    const estPaydataTotal = unsoldPaydata.reduce((s, p) => s + Math.round(Number(p.baseValue || 0) * (Number(p.fenceRatePct || 25) / 100)), 0);
    const rep = ledgerState.groupRep || { streetCred: 0, notoriety: 0, publicAwareness: 0 };

    return `
      <div class="space-y-5 text-xs">
        <!-- TOP SUMMARY & GROUP REPUTATION BAR -->
        <section class="md-card p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b md-divider">
            <div>
              <span class="md-overline">Shared Campaign Economy &amp; Reputation</span>
              <h2 class="md-headline">Group Fund &amp; Paydata Ledger</h2>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" onclick="SR5CampaignLedger.exportJson()" class="md-btn-outlined py-1.5 px-3">Export (.json)</button>
              <label class="md-btn-tonal py-1.5 px-3 cursor-pointer">
                <span>Import (.json)</span>
                <input type="file" accept=".json" onchange="SR5CampaignLedger.importJson(this)" class="hidden" />
              </label>
            </div>
          </div>

          <div class="gm-grid-4 mono">
            <div class="md-card-inner p-3.5">
              <div class="md-overline text-[10px]">Shared Group Fund</div>
              <div class="text-xl font-bold mt-1" style="color: var(--md-tertiary);">${Number(ledgerState.groupNuyen || 0).toLocaleString()}&yen;</div>
              <div class="md-body-sm">Available for bribes, bail &amp; team gear</div>
            </div>
            <div class="md-card-inner p-3.5">
              <div class="md-overline text-[10px]">Pending Paydata / Loot</div>
              <div class="text-xl font-bold mt-1" style="color: var(--md-primary);">${estPaydataTotal.toLocaleString()}&yen;</div>
              <div class="md-body-sm">${unsoldPaydata.length} unfenced file(s)/item(s)</div>
            </div>
            <div class="md-card-inner p-3.5">
              <div class="md-overline text-[10px]">Team Karma Distributed</div>
              <div class="text-xl font-bold mt-1">${Number(ledgerState.totalDistributedKarma || 0)} K</div>
              <div class="md-body-sm">${ledgerState.transactions.length} logged ledger entries</div>
            </div>
            <div class="md-card-inner p-3.5 space-y-1.5">
              <div class="md-overline text-[10px]">Group Reputation</div>
              <div class="flex items-center justify-between">
                <span>SC <b style="color: var(--md-primary);">${rep.streetCred}</b></span>
                <div class="flex gap-1"><button type="button" onclick="SR5CampaignLedger.modGroupRep('streetCred', -1)" class="md-icon-btn w-5 h-5 text-xs">-</button><button type="button" onclick="SR5CampaignLedger.modGroupRep('streetCred', 1)" class="md-icon-btn w-5 h-5 text-xs">+</button></div>
              </div>
              <div class="flex items-center justify-between">
                <span>Not <b style="color: var(--md-error);">${rep.notoriety}</b> | PA <b>${rep.publicAwareness}</b></span>
                <div class="flex gap-1">
                  <button type="button" onclick="SR5CampaignLedger.modGroupRep('notoriety', 1)" title="+1 Notoriety" class="md-btn-error py-0 px-1.5 text-[10px]">+N</button>
                  <button type="button" onclick="SR5CampaignLedger.modGroupRep('publicAwareness', 1)" title="+1 Public Awareness" class="md-btn-outlined py-0 px-1.5 text-[10px]">+P</button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- 2-COLUMN WORKSPACE: PAYOUT SPLITTER + PAYDATA VAULT / LOG -->
        <div class="gm-split-main">
          <!-- LEFT: PAYOUT SPLITTER & SHARED TRANSACTION LOG -->
          <div class="min-w-0 space-y-5">
            <!-- MISSION PAYOUT SPLITTER -->
            <section class="md-card p-5 space-y-3.5">
              <div class="flex items-center justify-between">
                <div>
                  <span class="md-overline">Nuyen &amp; Karma Distribution</span>
                  <h3 class="md-title">Split Mission Payout Across Roster</h3>
                </div>
                <span class="md-badge-primary px-2.5 py-0.5 mono font-bold">${sp.uids.length} Selected</span>
              </div>

              <div class="gm-grid-4 mono">
                <div>
                  <label class="md-overline block text-[10px] mb-1">Mission / Run Note</label>
                  <input type="text" value="${esc(payoutDraft.missionName)}" onchange="SR5CampaignLedger.setPayoutDraft('missionName', this.value)" class="md-input w-full py-1" />
                </div>
                <div>
                  <label class="md-overline block text-[10px] mb-1">Total Payout (&yen;)</label>
                  <input type="number" step="500" min="0" value="${payoutDraft.totalNuyen}" onchange="SR5CampaignLedger.setPayoutDraft('totalNuyen', this.value)" class="md-input w-full py-1 text-center font-bold" />
                </div>
                <div>
                  <label class="md-overline block text-[10px] mb-1">Group Cut (%)</label>
                  <input type="number" step="5" min="0" max="100" value="${payoutDraft.groupCutPct}" onchange="SR5CampaignLedger.setPayoutDraft('groupCutPct', this.value)" class="md-input w-full py-1 text-center font-bold" />
                </div>
                <div>
                  <label class="md-overline block text-[10px] mb-1">Karma / Runner</label>
                  <input type="number" min="0" max="50" value="${payoutDraft.karmaEach}" onchange="SR5CampaignLedger.setPayoutDraft('karmaEach', this.value)" class="md-input w-full py-1 text-center font-bold" />
                </div>
              </div>

              <div class="flex flex-wrap gap-1.5">
                ${roster.map(r => {
                  const on = sp.uids.includes(r.uid);
                  return `
                    <button type="button" onclick="SR5CampaignLedger.toggleRunnerInSplit('${esc(r.uid)}')" class="md-chip py-0.5 px-2.5 text-xs ${on ? 'selected' : ''}">
                      ${esc(r.name || 'Runner')}
                    </button>
                  `;
                }).join("")}
              </div>

              <div class="md-card-high p-3 rounded-xl flex flex-wrap items-center justify-between gap-3 mono">
                <div class="space-y-0.5">
                  <div>Group Fund Cut (${sp.cutPct}%): <b style="color: var(--md-tertiary);">+${sp.groupCut.toLocaleString()}&yen;</b></div>
                  <div>Each Selected Runner Receives: <b style="color: var(--md-primary);">+${sp.perRunnerNuyen.toLocaleString()}&yen;</b> &amp; <b>+${sp.karmaEach} K</b></div>
                </div>
                <button type="button" onclick="SR5CampaignLedger.distributePayout()" ${sp.uids.length === 0 ? 'disabled' : ''} class="md-btn-filled py-1.5 px-4 disabled:opacity-40">
                  Distribute Payout to Roster &rarr;
                </button>
              </div>
            </section>

            <!-- GROUP LEDGER TRANSACTION HISTORY -->
            <section class="md-card p-5 space-y-3.5">
              <div>
                <span class="md-overline">Shared Expense &amp; Income Log</span>
                <h3 class="md-title">Group Ledger History (${ledgerState.transactions.length})</h3>
              </div>

              <div class="flex flex-wrap gap-1.5 mono">
                <input type="text" value="${esc(txDraft.note)}" oninput="SR5CampaignLedger.setTxDraft('note', this.value)" placeholder="Expense or deposit note (e.g. Bribed Doc, Team Ammo)..." class="md-input flex-1 min-w-[180px] py-1" />
                <input type="number" step="100" value="${txDraft.nuyen}" oninput="SR5CampaignLedger.setTxDraft('nuyen', this.value)" class="md-input w-24 py-1 text-center font-bold" title="Positive for deposit, negative for expense" />
                <button type="button" onclick="SR5CampaignLedger.addGroupTransaction()" class="md-btn-tonal py-1 px-3">+ Log Fund</button>
              </div>

              <div class="space-y-1.5 max-h-72 overflow-y-auto pr-1 mono">
                ${ledgerState.transactions.map((tx, idx) => `
                  <div class="md-card-inner px-3 py-2 flex items-center justify-between gap-2">
                    <div class="min-w-0">
                      <div class="font-semibold truncate"><span class="md-badge-secondary px-1.5 py-0 text-[10px] mr-1.5">${esc(tx.type || 'Log')}</span>${esc(tx.note)}</div>
                      <div class="md-body-sm text-[11px]">${esc(tx.date)}</div>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                      ${tx.nuyen ? `<span class="${tx.nuyen > 0 ? 'md-badge-tertiary' : 'md-badge-error'} px-2 py-0.5 font-bold">${tx.nuyen > 0 ? '+' : ''}${Number(tx.nuyen).toLocaleString()}&yen;</span>` : ''}
                      ${tx.karma ? `<span class="md-badge-primary px-2 py-0.5 font-bold">+${tx.karma}K</span>` : ''}
                      <button type="button" onclick="SR5CampaignLedger.removeTransaction(${idx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
                    </div>
                  </div>
                `).join("") || '<div class="md-body-sm">No transactions logged yet.</div>'}
              </div>
            </section>
          </div>

          <!-- RIGHT: PAYDATA & STOLEN LOOT VAULT -->
          <aside class="min-w-0 md-card p-5 space-y-3.5">
            <div>
              <span class="md-overline">Team Fence Queue</span>
              <h3 class="md-title">Paydata &amp; Stolen Loot (${ledgerState.paydataVault.length})</h3>
            </div>

            <div class="space-y-2 mono">
              <input type="text" value="${esc(pdDraft.name)}" oninput="SR5CampaignLedger.setPdDraft('name', this.value)" placeholder="Paydata file or stolen gear..." class="md-input w-full py-1" />
              <div class="grid grid-cols-2 gap-2">
                <label class="flex items-center gap-1.5 min-w-0"><span class="whitespace-nowrap">Base &yen;:</span><input type="number" step="500" min="0" value="${pdDraft.baseValue}" oninput="SR5CampaignLedger.setPdDraft('baseValue', this.value)" class="md-input w-full min-w-0 py-1 text-center font-bold" /></label>
                <label class="flex items-center gap-1.5 min-w-0"><span class="whitespace-nowrap">Fence %:</span><input type="number" min="5" max="100" value="${pdDraft.fenceRatePct}" oninput="SR5CampaignLedger.setPdDraft('fenceRatePct', this.value)" class="md-input w-full min-w-0 py-1 text-center font-bold" /></label>
              </div>
              <div class="flex gap-1.5">
                <input type="text" value="${esc(pdDraft.notes)}" oninput="SR5CampaignLedger.setPdDraft('notes', this.value)" placeholder="Source / encryption notes..." class="md-input flex-1 min-w-0 py-1" />
                <button type="button" onclick="SR5CampaignLedger.addPaydataItem()" class="md-btn-filled py-1 px-3 shrink-0">+ Store</button>
              </div>
            </div>

            <div class="space-y-2 max-h-[420px] overflow-y-auto pr-1 mono">
              ${ledgerState.paydataVault.map((p, idx) => {
                const netSale = Math.round(Number(p.baseValue || 0) * (Number(p.fenceRatePct || 25) / 100));
                return `
                  <div class="md-card-inner p-3 space-y-2" style="${p.sold ? 'opacity:0.62;' : ''}">
                    <div class="flex items-start justify-between gap-2">
                      <div class="min-w-0">
                        <div class="font-bold truncate">${esc(p.name)}</div>
                        <div class="md-body-sm">Base ${Number(p.baseValue || 0).toLocaleString()}&yen; &times; ${p.fenceRatePct}% = <b style="color: var(--md-tertiary);">${netSale.toLocaleString()}&yen;</b></div>
                        ${p.notes ? `<div class="md-body-sm">${esc(p.notes)}</div>` : ''}
                      </div>
                      <button type="button" onclick="SR5CampaignLedger.removePaydataItem(${idx})" class="md-icon-btn w-6 h-6 text-xs shrink-0">X</button>
                    </div>
                    <div class="flex items-center justify-between pt-1.5 border-t md-divider">
                      <span class="${p.sold ? 'md-badge-secondary' : 'md-badge-primary'} px-2 py-0.5 text-[10px] font-bold">${p.sold ? 'SOLD & BANKED' : 'UNFENCED'}</span>
                      ${!p.sold ? `<button type="button" onclick="SR5CampaignLedger.sellPaydataItem(${idx})" class="md-btn-tonal py-0.5 px-2.5 text-[11px]">Sell &amp; Bank (+${netSale.toLocaleString()}&yen;)</button>` : ''}
                    </div>
                  </div>
                `;
              }).join("") || '<div class="md-body-sm">Paydata vault is empty.</div>'}
            </div>
          </aside>
        </div>
      </div>
    `;
  }

  function ensureModalDOM() {
    if (document.getElementById("sr5-group-ledger-modal")) return;
    const m = document.createElement("div");
    m.id = "sr5-group-ledger-modal";
    m.className = "fixed inset-0 z-50 hidden flex items-center justify-center p-4";
    m.style.backgroundColor = "rgba(12, 14, 19, 0.85)";
    m.innerHTML = `
      <div class="md-dialog max-w-6xl w-full max-h-[90vh] flex flex-col">
        <div class="px-5 py-3.5 flex items-center justify-between border-b md-divider" style="background-color: var(--md-surface-container);">
          <div>
            <span class="md-overline block">SHARED CAMPAIGN ECONOMY</span>
            <h3 class="md-title">Group Fund &amp; Paydata Ledger</h3>
          </div>
          <button type="button" onclick="SR5CampaignLedger.closeModal()" class="md-btn-outlined py-1 px-3">Close</button>
        </div>
        <div id="sr5-group-ledger-modal-body" class="p-5 overflow-y-auto" style="background-color: var(--md-surface);"></div>
      </div>
    `;
    document.body.appendChild(m);
  }

  function refreshModalIfOpen() {
    const m = document.getElementById("sr5-group-ledger-modal");
    const b = document.getElementById("sr5-group-ledger-modal-body");
    if (m && !m.classList.contains("hidden") && b) b.innerHTML = renderPanel();
  }

  function openModal() {
    ensureModalDOM();
    document.getElementById("sr5-group-ledger-modal").classList.remove("hidden");
    refreshModalIfOpen();
  }

  function closeModal() {
    const m = document.getElementById("sr5-group-ledger-modal");
    if (m) m.classList.add("hidden");
  }

  return {
    setPayoutDraft,
    toggleRunnerInSplit,
    distributePayout,
    setTxDraft,
    addGroupTransaction,
    removeTransaction,
    setPdDraft,
    addPaydataItem,
    sellPaydataItem,
    removePaydataItem,
    modGroupRep,
    exportJson,
    importJson,
    renderPanel,
    openModal,
    closeModal
  };
})();
