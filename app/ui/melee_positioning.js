/**
 * SIXTH WORLD NEXUS UI - PHASE 2 MODULE: MELEE REACH, MULTIPLE OPPONENTS & POSITIONING HELPER
 * 100% Offline (file:///), zero external dependencies.
 */
window.SR5MeleePositioning = (function() {
  let isExpanded = true;
  const cardEnemyReachMap = {};
  const cardOpponentsMap = {};
  const cardPositionMap = {};

  function ck(cardIdx) {
    return `${window.AppStore?.state?.uid || "default"}:${cardIdx}`;
  }

  let extraOpponents = 0;
  let enemyReach = 0;
  let positionMode = "front"; // front | flank | rear
  let selectedMeleeIdx = 0;

  const POSITIONS = [
    { id: "front", label: "Front / Engaged", shortLabel: "Front", atkMod: 0, defMod: 0, note: "Standard frontal engagement (0 modifier)." },
    { id: "flank", label: "Flanking / Side", shortLabel: "Flank", atkMod: 2, defMod: -2, note: "Attacking from side arc; grants +2 attack / -2 target defense." },
    { id: "rear", label: "Rear / Unaware", shortLabel: "Rear", atkMod: 4, defMod: -4, note: "Attacking from behind or against unaware/surprised target (+4 attack)." }
  ];

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function rerender() {
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  function getMeleeSources(sheet) {
    const list = [];
    const weapons = Array.isArray(sheet?.computedWeapons) ? sheet.computedWeapons : [];
    weapons.forEach((w, idx) => {
      const t = String(w?.type || "").toLowerCase();
      const c = String(w?.category || "").toLowerCase();
      if (t === "melee" || /melee|blades|clubs|unarmed|exotic melee/i.test(t + " " + c)) {
        list.push({
          id: `w_${idx}`,
          name: w.name || `Melee #${idx + 1}`,
          reach: Number(w.reach ?? 0) || 0,
          pool: Number(w.dicePool ?? 0) || 0
        });
      }
    });
    list.push({
      id: "unarmed_base",
      name: "Unarmed / Base",
      reach: 0,
      pool: Number(sheet?.derived?.defensePool ?? 0) || 0
    });
    return list;
  }

  function togglePanel() { isExpanded = !isExpanded; rerender(); }

  function setExtraOpponents(v, cardIdx) {
    const n = parseInt(v, 10);
    const clean = isNaN(n) ? 0 : Math.max(0, Math.min(12, n));
    if (cardIdx !== undefined && cardIdx !== null && cardIdx !== "") {
      cardOpponentsMap[ck(cardIdx)] = clean;
    } else {
      extraOpponents = clean;
    }
    rerender();
  }

  function setEnemyReach(v, cardIdx) {
    const n = parseInt(v, 10);
    const clean = isNaN(n) ? 0 : Math.max(0, Math.min(6, n));
    if (cardIdx !== undefined && cardIdx !== null && cardIdx !== "") {
      cardEnemyReachMap[ck(cardIdx)] = clean;
    } else {
      enemyReach = clean;
    }
    rerender();
  }

  function setPositionMode(m, cardIdx) {
    const clean = ["front", "flank", "rear"].includes(m) ? m : "front";
    if (cardIdx !== undefined && cardIdx !== null && cardIdx !== "") {
      cardPositionMap[ck(cardIdx)] = clean;
    } else {
      positionMode = clean;
    }
    rerender();
  }

  function setSelectedMelee(i) {
    const n = parseInt(i, 10);
    selectedMeleeIdx = isNaN(n) ? 0 : Math.max(0, n);
    rerender();
  }

  function renderMeleeCardBar(w, idx, sheet) {
    const k = String(idx ?? 0);
    const mk = ck(k);
    const myReach = Number((w && w.reach) ?? 0) || 0;
    const basePool = Number((w && w.dicePool) || 0) || 0;
    const baseDef = Number(sheet?.derived?.defensePool ?? 0) || 0;

    const cEnemyReach = cardEnemyReachMap[mk] !== undefined ? cardEnemyReachMap[mk] : enemyReach;
    const cOpponents = cardOpponentsMap[mk] !== undefined ? cardOpponentsMap[mk] : extraOpponents;
    const cPosMode = cardPositionMap[mk] !== undefined ? cardPositionMap[mk] : positionMode;

    const reachDiff = myReach - Number(cEnemyReach || 0);
    const reachDefMod = reachDiff > 0 ? reachDiff : 0;
    const multiOppPenalty = -Number(cOpponents || 0);
    const pos = POSITIONS.find(p => p.id === cPosMode) || POSITIONS[0];

    const netDef = Math.max(0, baseDef + reachDefMod + multiOppPenalty);
    const netAtk = Math.max(0, basePool + Number(pos.atkMod || 0));

    return `
      <div class="w-full pt-2.5 mt-1 border-t md-divider space-y-2 text-xs mono">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2 min-w-0">
            <span class="md-overline" data-tip="Melee reach and positioning modifiers for this weapon">Melee Reach &amp; Position</span>
            <span class="md-badge-secondary px-2 py-0.5 text-[11px] font-semibold" data-tip="Weapon base reach in close combat">Reach ${myReach}</span>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <span class="md-badge-secondary px-2 py-0.5 font-bold" data-tip="Net melee defense dice pool (Base Defense + Reach advantage - Extra opponents)">Def ${netDef}d6</span>
            <span class="md-badge-primary px-2.5 py-0.5 font-bold" data-tip="Net melee attack dice pool with positional modifier (${esc(pos.label)})">Atk ${netAtk}d6</span>
          </div>
        </div>

        <div class="ps-melee-controls">
          <label class="block min-w-0" data-tip="Opponent's melee reach; +1 defense per point your reach exceeds theirs">
            <span class="md-overline block text-[10px] mb-0.5 opacity-80">Enemy Reach</span>
            <select onchange="SR5MeleePositioning.setEnemyReach(this.value, '${esc(k)}')" data-tip="Opponent's melee reach; +1 defense per point your reach exceeds theirs" class="md-select mono">
              ${[0,1,2,3,4].map(r => `<option value="${r}" ${cEnemyReach === r ? "selected" : ""}>Reach ${r}</option>`).join("")}
            </select>
          </label>

          <label class="block min-w-0" data-tip="Friends in Melee: additional opponents engaging you (-1 defense each)">
            <span class="md-overline block text-[10px] mb-0.5 opacity-80">Opponents</span>
            <select onchange="SR5MeleePositioning.setExtraOpponents(this.value, '${esc(k)}')" data-tip="Additional opponents engaging you in melee (-1 defense each)" class="md-select mono">
              ${[0,1,2,3,4,5,6].map(n => `<option value="${n}" ${cOpponents === n ? "selected" : ""}>+${n} (${n === 0 ? "0" : -n})</option>`).join("")}
            </select>
          </label>

          <label class="block min-w-0" data-tip="${esc(pos.label)}: ${esc(pos.note)}">
            <span class="md-overline block text-[10px] mb-0.5 opacity-80">Position</span>
            <select onchange="SR5MeleePositioning.setPositionMode(this.value, '${esc(k)}')" data-tip="${esc(pos.label)}: ${esc(pos.note)}" class="md-select mono">
              ${POSITIONS.map(p => `<option value="${p.id}" ${cPosMode === p.id ? "selected" : ""}>${esc(p.shortLabel)} (${p.atkMod > 0 ? "+" + p.atkMod : p.atkMod})</option>`).join("")}
            </select>
          </label>
        </div>
      </div>
    `;
  }

  return {
    renderMeleeCardBar,
    togglePanel,
    setExtraOpponents,
    setEnemyReach,
    setPositionMode,
    setSelectedMelee
  };
})();
