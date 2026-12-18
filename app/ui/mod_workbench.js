/**
 * SIXTH WORLD NEXUS UI - MODULE 6: M3 MODDING WORKBENCH DIALOG (v3)
 */
window.SR5Workbench = (function() {
  let activeCtx = null, searchQuery = "", modRating = 1, showLocked = true;

  function ensureModalDOM() {
    if (document.getElementById("sr5-workbench-modal")) return;
    const modal = document.createElement("div");
    modal.id = "sr5-workbench-modal";
    modal.className = "fixed inset-0 z-50 hidden flex items-center justify-center p-6";
    modal.style.backgroundColor = "rgba(12, 14, 19, 0.82)";
    modal.innerHTML = `
      <div class="md-dialog max-w-6xl w-full max-h-[88vh] flex flex-col">
        <div class="px-6 py-4 flex items-center justify-between border-b md-divider" style="background-color: var(--md-surface-container);">
          <div>
            <span id="wb-subtitle" class="md-overline block">MODDING WORKBENCH</span>
            <h3 id="wb-title" class="md-headline">Customize Item</h3>
          </div>
          <button onclick="SR5Workbench.close()" class="md-btn-outlined">Close</button>
        </div>
        <div id="wb-body" class="flex-1 overflow-y-auto p-6 space-y-5" style="background-color: var(--md-surface);"></div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  function open(type, index) {
    ensureModalDOM();
    activeCtx = { type, index }; searchQuery = ""; modRating = 1;
    document.getElementById("sr5-workbench-modal").classList.remove("hidden");
    renderWorkbench();
  }
  function close() { const m = document.getElementById("sr5-workbench-modal"); if (m) m.classList.add("hidden"); activeCtx = null; }
  function onSearch(q) { searchQuery = q.trim().toLowerCase(); renderCatalogList(); }
  function onRating(r) { modRating = Math.max(1, Math.min(12, parseInt(r, 10) || 1)); renderCatalogList(); }
  function onToggleLocked(checked) { showLocked = checked; renderCatalogList(); }

  function getCapacityCost(item, rating) {
    const c = item._capacity || item._armorcapacity;
    if (!c) {
      const parsed = parseInt(String(item.capacity ?? item.armorcapacity ?? "0").replace(/[\[\]]/g, ""), 10);
      return isNaN(parsed) ? 0 : parsed;
    }
    return c.per_rating ? (c.value * rating) : c.value;
  }

  function parseMountOptions(mountStr) {
    if (!mountStr) return [];
    const s = String(mountStr).trim();
    if (!s || s.toLowerCase() === "none" || s.toLowerCase() === "internal") return [];
    return s.split("/").map(x => x.trim()).filter(Boolean);
  }

  function validateModCandidate(item, state, sheet) {
    const reasons = []; let chosenMount = null;
    const ensureArray = window.SR5Registry.ensureArray;
    const itemNameLower = String(item.name || "").toLowerCase();

    if (activeCtx.type === "weapon") {
      const wEntry = state.weapons?.[activeCtx.index];
      const wDef = window.SR5Registry.getByName("weapons", "weapons", wEntry?.name || wEntry?.id);
      if (!wDef) return { allowed: false, reasons: ["Weapon not found"], chosenMount: null };
      if (wDef.allowaccessory === false) reasons.push("This weapon does not accept accessories");

      const builtIn = wDef.accessories?.accessory ? ensureArray(wDef.accessories.accessory) : [];
      const allInstalled = [
        ...builtIn.map(a => ({ name: typeof a === "object" ? a.name : a, mount: a.mount || null, builtIn: true })),
        ...(wEntry.accessories || []).map(a => ({ name: a.name, mount: a.mount || null, builtIn: false }))
      ];
      const dup = allInstalled.find(a => String(a.name || "").toLowerCase() === itemNameLower);
      if (dup) reasons.push(`Duplicate: Already installed (${dup.builtIn ? 'built-in' : 'aftermarket'})`);

      const availMounts = wDef.accessorymounts?.mount ? ensureArray(wDef.accessorymounts.mount) : [];
      const occupiedMounts = new Map();
      for (const inst of allInstalled) {
        let mSlot = inst.mount;
        if (!mSlot) {
          const defA = window.SR5Registry.getByName("weapons", "accessories", inst.name);
          const opts = parseMountOptions(defA?.mount);
          if (opts.length === 1) mSlot = opts[0];
        }
        if (mSlot && mSlot !== "Internal") occupiedMounts.set(mSlot.toLowerCase(), inst.name);
      }

      const reqMounts = parseMountOptions(item.mount);
      if (reqMounts.length > 0) {
        if (wDef.type === "Melee") reasons.push(`Melee weapon cannot mount firearm accessory (${item.mount})`);
        else {
          const matching = reqMounts.filter(rm => availMounts.some(am => am.toLowerCase() === rm.toLowerCase()));
          if (matching.length === 0) reasons.push(`Missing mount '${item.mount}' (Weapon has: ${availMounts.join(", ") || "None"})`);
          else {
            const freeM = matching.find(m => !occupiedMounts.has(m.toLowerCase()));
            if (!freeM) reasons.push(`Mount occupied: ${matching.map(m => `${m} (${occupiedMounts.get(m.toLowerCase())})`).join(", ")}`);
            else chosenMount = freeM;
          }
        }
      } else chosenMount = "Internal";

      if (item.required) {
        const wd = item.required.weapondetails || item.required.allof?.[0]?.weapondetails;
        if (wd && typeof wd === "object") {
          if (wd.type && String(wd.type).toLowerCase() !== String(wDef.type || "").toLowerCase()) reasons.push(`Requires weapon type: ${wd.type}`);
          if (wd.category && String(wd.category).toLowerCase() !== String(wDef.category || "").toLowerCase()) reasons.push(`Requires category: ${wd.category}`);
        }
        const gv = window.SR5Requirements.validateItem(item, sheet, window.SR5Registry, { hasParent: true, parentName: wDef.name });
        if (!gv.allowed) reasons.push(...gv.reasons);
      }
    } else if (activeCtx.type === "armor") {
      const arEntry = state.armors?.[activeCtx.index], arDef = window.SR5Registry.getByName("armor", "armors", arEntry?.name || arEntry?.id);
      const maxCap = parseInt(String(arDef?.armorcapacity || 12), 10) || 12;
      const installed = arEntry?.mods || [], usedCap = installed.reduce((s, m) => s + Number(m.capacityCost || 1), 0);
      const capCost = getCapacityCost(item, modRating);
      if (installed.some(m => String(m.name || "").toLowerCase() === itemNameLower)) reasons.push("Duplicate: Already installed on armor");
      if (item.maxrating && modRating > Number(item.maxrating)) reasons.push(`Max rating for this mod is ${item.maxrating}`);
      if (usedCap + capCost > maxCap) reasons.push(`Exceeds Capacity: Needs [${capCost}], [${Math.max(0, maxCap - usedCap)}] left`);
      const gv = window.SR5Requirements.validateItem(item, sheet, window.SR5Registry, { hasParent: true, parentName: arEntry?.name });
      if (!gv.allowed) reasons.push(...gv.reasons);
    } else if (activeCtx.type === "aug") {
      const aug = state.augmentations?.[activeCtx.index];
      const augDef = window.SR5Registry.getByName(aug.type === "bioware" ? "bioware" : "cyberware", aug.type === "bioware" ? "biowares" : "cyberwares", aug?.name || aug?.id);
      const isLimb = augDef?.category === "Cyberlimb";
      const baseCap = augDef?._capacity ? (augDef._capacity.per_rating ? augDef._capacity.value * (aug.rating || 1) : augDef._capacity.value) : (parseInt(String(augDef?.capacity || 0), 10) || 0);
      const installed = aug?.children || [];
      const usedCap = (isLimb ? (Number(aug.enhancedAgi || 0) + Number(aug.enhancedStr || 0) + Number(aug.enhancedArmor || 0)) : 0) + installed.reduce((s, c) => s + Number(c.capacityCost || 1), 0);
      const capCost = getCapacityCost(item, modRating);
      if (installed.some(c => String(c.name || "").toLowerCase() === itemNameLower)) reasons.push("Duplicate: Already installed in implant");
      const allowedCats = augDef?.allowsubsystems?.category ? ensureArray(augDef.allowsubsystems.category) : [];
      if (allowedCats.length > 0 && item.category && !allowedCats.some(c => String(c).toLowerCase() === String(item.category).toLowerCase())) {
        reasons.push(`Incompatible: ${aug.name} accepts [${allowedCats.join(", ")}] only`);
      }
      if (usedCap + capCost > baseCap) reasons.push(`Exceeds Capacity: Needs [${capCost}], [${Math.max(0, baseCap - usedCap)}] left`);
      const gv = window.SR5Requirements.validateItem(item, sheet, window.SR5Registry, { hasParent: true, parentName: aug?.name });
      if (!gv.allowed) reasons.push(...gv.reasons);

    } else if (activeCtx.type === "vehicle") {
      const vEntry = state.vehicles?.[activeCtx.index], compV = sheet.computedVehicles?.[activeCtx.index];
      const installed = vEntry?.mods || [], cat = item.category || "Weapons", slotCost = Number(item.slots || 1);
      if (installed.some(m => String(m.name || "").toLowerCase() === itemNameLower)) reasons.push("Duplicate: Already installed on vehicle");
      // BLOCK1B_WB_DRONE_MOD_POINTS
      const slotBucket = compV?.isDrone ? compV?.modSlots?.["Drone Mod Points"] : compV?.modSlots?.[cat];
      const slotLabel = compV?.isDrone ? "Drone Mod Points" : `${cat} slots`;
      if (slotBucket && slotCost > (slotBucket.max - slotBucket.used)) {
        reasons.push(`Exceeds ${slotLabel}: Needs ${slotCost}, ${Math.max(0, slotBucket.max - slotBucket.used)} left`);
      }
      const gv = window.SR5Requirements.validateItem(item, sheet, window.SR5Registry, { hasParent: true, parentName: vEntry?.name });
      if (!gv.allowed) reasons.push(...gv.reasons);
    }

    // NIVA2C_WB_VALIDATE_GEAR: Validate Gear [Capacity] container plugins (Goggles, Glasses, Contacts, Earbuds)
    if (activeCtx.type === "gear") {
      const gEntry = state.gear?.[activeCtx.index];
      const gDef = window.SR5Registry.getByName("gear", "gears", gEntry?.name || gEntry?.id);
      const maxCap = gDef?._capacity ? (gDef._capacity.per_rating ? gDef._capacity.value * Number(gEntry?.rating || 1) : gDef._capacity.value) : (parseInt(String(gDef?.capacity || gDef?.armorcapacity || gEntry?.rating || 4).replace(/[\[\]]/g, ""), 10) || Number(gEntry?.rating || 4));
      const installed = gEntry?.children || [];
      const usedCap = installed.reduce((s, c) => s + Number(c.capacityCost || 1), 0);
      const capCost = getCapacityCost(item, modRating);

      if (installed.some(c => String(c.name || "").toLowerCase() === itemNameLower)) {
        reasons.push("Duplicate: Already installed in this gear container");
      }
      if (usedCap + capCost > maxCap) {
        reasons.push(`Exceeds Capacity: Needs [${capCost}], [${Math.max(0, maxCap - usedCap)}] left`);
      }
    }

    const avCheck = window.SR5ChargenSystems.checkItemAvailability(item, state, { rating: modRating });
    if (!avCheck.allowed) reasons.push(...avCheck.reasons);
    return { allowed: reasons.length === 0, reasons, chosenMount, avInfo: avCheck };
  }

  function renderWorkbench() {
    if (!activeCtx) return;
    const state = window.AppStore.state, sheet = window.SR5Calculator.compute(state);
    const bodyEl = document.getElementById("wb-body");

    if (activeCtx.type === "weapon") {
      const wEntry = state.weapons?.[activeCtx.index]; if (!wEntry) return close();
      const wDef = window.SR5Registry.getByName("weapons", "weapons", wEntry.name || wEntry.id);
      const compW = sheet.computedWeapons?.[activeCtx.index] || {};
      const builtIn = wDef?.accessories?.accessory ? window.SR5Registry.ensureArray(wDef.accessories.accessory) : [];
      const availMounts = wDef?.accessorymounts?.mount ? window.SR5Registry.ensureArray(wDef.accessorymounts.mount) : [];
      const installed = wEntry.accessories || [];

      document.getElementById("wb-subtitle").textContent = "WEAPON WORKBENCH // MOUNT, DUPLICATE & AVAIL VALIDATION";
      document.getElementById("wb-title").textContent = `${wEntry.name} (Acc ${compW.accuracy} | RC ${compW.rc} | Pool ${compW.dicePool}d6)`;
      bodyEl.innerHTML = `
        <div class="md-card p-4 space-y-3">
          <div class="flex flex-wrap justify-between gap-2 text-xs mono">
            <span style="color: var(--md-primary); font-weight: 600;">MOUNTS: ${availMounts.join(" | ") || "None (Internal/Melee)"}</span>
            <span class="md-body-sm">Built-In: ${builtIn.length} | Aftermarket: ${installed.length}</span>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            ${builtIn.map(b => `<div class="md-card-inner px-3 py-2 flex items-center justify-between"><span class="text-sm font-medium">${escHtml(typeof b === "object" ? b.name : b)}</span><span class="md-badge-secondary px-2 py-0.5 text-xs mono">BUILT-IN</span></div>`).join("")}
            ${installed.map((a, i) => `<div class="md-card-high px-3 py-2 flex items-center justify-between gap-2"><div><span class="text-sm font-semibold">${escHtml(a.name) /* weapon */}</span> <span class="md-badge-primary px-1.5 py-0.5 text-xs mono ml-1">${escHtml(a.mount)}</span></div><button onclick="SR5Workbench.removeChild(${i})" class="md-icon-btn w-7 h-7 text-xs">X</button></div>`).join("")}
          </div>
        </div>
        ${renderSearchBar()}
        <div id="wb-catalog-list" class="grid grid-cols-1 lg:grid-cols-2 gap-2.5"></div>
      `;
    } else if (activeCtx.type === "armor") {
      const arEntry = state.armors?.[activeCtx.index]; if (!arEntry) return close();
      const arDef = window.SR5Registry.getByName("armor", "armors", arEntry.name || arEntry.id);
      const maxCap = parseInt(String(arDef?.armorcapacity || 12), 10) || 12;
      const installed = arEntry.mods || [], usedCap = installed.reduce((s, m) => s + Number(m.capacityCost || 1), 0);
      document.getElementById("wb-subtitle").textContent = "ARMOR WORKBENCH // CAPACITY & AVAIL VALIDATION";
      document.getElementById("wb-title").textContent = `${arEntry.name} (Capacity [${usedCap} / ${maxCap}])`;
      bodyEl.innerHTML = `
        <div class="md-card p-4 space-y-3">
          <div class="flex justify-between text-xs mono">
            <span class="md-overline">Installed Armor Mods</span>
            <span class="${usedCap > maxCap ? 'md-badge-error' : 'md-badge-primary'} px-2.5 py-0.5 font-semibold">Remaining: [${maxCap - usedCap}] of ${maxCap}</span>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            ${installed.map((m, i) => `<div class="md-card-high px-3 py-2 flex items-center justify-between gap-2"><span class="text-sm font-semibold">${escHtml(m.name) /* armor */} (R${m.rating}) <span class="mono text-xs" style="color: var(--md-tertiary);">[Cap ${m.capacityCost}]</span></span><button onclick="SR5Workbench.removeChild(${i})" class="md-icon-btn w-7 h-7 text-xs">X</button></div>`).join("") || '<div class="md-body-sm">No armor mods installed.</div>'}
          </div>
        </div>
        ${renderSearchBar()}
        <div id="wb-catalog-list" class="grid grid-cols-1 lg:grid-cols-2 gap-2.5"></div>
      `;
    } else if (activeCtx.type === "aug") {
      const aug = state.augmentations?.[activeCtx.index]; if (!aug) return close();
      const augDef = window.SR5Registry.getByName(aug.type === "bioware" ? "bioware" : "cyberware", aug.type === "bioware" ? "biowares" : "cyberwares", aug.name || aug.id);
      const isLimb = augDef?.category === "Cyberlimb";
      const baseCap = augDef?._capacity ? (augDef._capacity.per_rating ? augDef._capacity.value * (aug.rating || 1) : augDef._capacity.value) : (parseInt(String(augDef?.capacity || 0), 10) || 0);
      const allowedCats = augDef?.allowsubsystems?.category ? window.SR5Registry.ensureArray(augDef.allowsubsystems.category) : [];
      const meta = window.SR5Registry.getMetatype(state.metatype || "Human");
      const maxA = Number(meta?.agimax || 6), maxS = Number(meta?.strmax || 6);
      const cA = Number(aug.customAgi || 3), cS = Number(aug.customStr || 3), eA = Number(aug.enhancedAgi || 0), eS = Number(aug.enhancedStr || 0), eArm = Number(aug.enhancedArmor || 0);
      const installed = aug.children || [], usedCap = (isLimb ? (eA + eS + eArm) : 0) + installed.reduce((s, c) => s + Number(c.capacityCost || 1), 0);

      document.getElementById("wb-subtitle").textContent = `CYBERWARE WORKBENCH // ALLOWED: ${allowedCats.join(", ") || "CAPACITY PLUGINS"}`;
      document.getElementById("wb-title").textContent = `${aug.name} [${aug.grade || 'Standard'}] (Capacity [${usedCap} / ${baseCap}])`;
      bodyEl.innerHTML = `
        ${isLimb ? `
          <div class="md-card p-4 space-y-3">
            <div class="flex justify-between items-center">
              <span class="md-overline">Cyberlimb Customization &amp; Enhancements</span>
              <span class="md-badge-primary px-3 py-1 mono text-xs font-bold">AGI ${cA + eA} | STR ${cS + eS} | Armor +${eArm}</span>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs mono">
              <div class="md-card-inner p-3 space-y-2">
                <div class="text-sm font-semibold">Agility (Max Nat ${maxA})</div>
                <div class="flex justify-between items-center"><span class="md-body-sm">Custom (0 Cap):</span><input type="number" min="3" max="${maxA}" value="${cA}" onchange="SR5Workbench.setLimbStat('customAgi', this.value)" class="md-input w-14 py-0.5 text-center font-bold" /></div>
                <div class="flex justify-between items-center"><span class="md-body-sm">Enhanced ([1]/pt):</span><input type="number" min="0" max="3" value="${eA}" onchange="SR5Workbench.setLimbStat('enhancedAgi', this.value)" class="md-input w-14 py-0.5 text-center font-bold" /></div>
              </div>
              <div class="md-card-inner p-3 space-y-2">
                <div class="text-sm font-semibold">Strength (Max Nat ${maxS})</div>
                <div class="flex justify-between items-center"><span class="md-body-sm">Custom (0 Cap):</span><input type="number" min="3" max="${maxS}" value="${cS}" onchange="SR5Workbench.setLimbStat('customStr', this.value)" class="md-input w-14 py-0.5 text-center font-bold" /></div>
                <div class="flex justify-between items-center"><span class="md-body-sm">Enhanced ([1]/pt):</span><input type="number" min="0" max="3" value="${eS}" onchange="SR5Workbench.setLimbStat('enhancedStr', this.value)" class="md-input w-14 py-0.5 text-center font-bold" /></div>
              </div>
              <div class="md-card-inner p-3 space-y-2">
                <div class="text-sm font-semibold">Cyberlimb Armor</div>
                <div class="flex justify-between items-center"><span class="md-body-sm">Bonus (+0..3):</span><input type="number" min="0" max="3" value="${eArm}" onchange="SR5Workbench.setLimbStat('enhancedArmor', this.value)" class="md-input w-14 py-0.5 text-center font-bold" /></div>
                <div class="md-body-sm">3,000&yen; &amp; [1] Cap per point</div>
              </div>
            </div>
          </div>
        ` : ''}
        <div class="md-card p-4 space-y-3">
          <div class="flex justify-between text-xs mono">
            <span class="md-overline">Installed [Capacity] Plugins (0.00 Essence)</span>
            <span class="${usedCap > baseCap ? 'md-badge-error' : 'md-badge-primary'} px-2.5 py-0.5 font-semibold">Remaining: [${baseCap - usedCap}] of ${baseCap}</span>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            ${installed.map((c, i) => `<div class="md-card-high px-3 py-2 flex items-center justify-between gap-2"><span class="text-sm font-semibold">${escHtml(c.name) /* aug */} ${c.rating > 1 ? '(R'+c.rating+')' : ''} <span class="mono text-xs" style="color: var(--md-primary);">[Cap ${c.capacityCost}]</span></span><button onclick="SR5Workbench.removeChild(${i})" class="md-icon-btn w-7 h-7 text-xs">X</button></div>`).join("") || '<div class="md-body-sm">No capacity plugins installed.</div>'}
          </div>
        </div>
        ${renderSearchBar()}
        <div id="wb-catalog-list" class="grid grid-cols-1 lg:grid-cols-2 gap-2.5"></div>
      `;
    } else if (activeCtx.type === "gear") {
      // NIVA2C_WB_RENDER_GEAR
      const gEntry = state.gear?.[activeCtx.index]; if (!gEntry) return close();
      const gDef = window.SR5Registry.getByName("gear", "gears", gEntry.name || gEntry.id);
      const maxGearRating = Math.max(1, Number(gDef?.rating) || Number(gDef?.maxrating) || 1);
      const curGearRating = Math.max(1, Math.min(maxGearRating, Number(gEntry.rating || 1)));
      const maxCap = gDef?._capacity ? (gDef._capacity.per_rating ? gDef._capacity.value * curGearRating : gDef._capacity.value) : (parseInt(String(gDef?.capacity || gDef?.armorcapacity || curGearRating || 4).replace(/[\[\]]/g, ""), 10) || Number(curGearRating || 4));
      const installed = gEntry.children || [];
      const usedCap = installed.reduce((s, c) => s + Number(c.capacityCost || 1), 0);
      document.getElementById("wb-subtitle").textContent = "GEAR CAPACITY WORKBENCH // VISION, AUDIO & SENSOR ENHANCEMENTS";
      document.getElementById("wb-title").textContent = `${gEntry.name} (R${curGearRating}) -- Capacity [${usedCap} / ${maxCap}]`;
      bodyEl.innerHTML = `
        <div class="md-card p-4 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2 text-xs mono">
            <span class="md-overline">Installed Gear Enhancements</span>
            <div class="flex flex-wrap items-center gap-2">
              ${maxGearRating > 1 ? `
                <label class="flex items-center gap-1.5">
                  <span class="md-body-sm">Item Rating (1-${maxGearRating}):</span>
                  <input type="number" min="1" max="${maxGearRating}" value="${curGearRating}" onchange="SR5Workbench.setGearRating(this.value)" class="md-input w-14 py-0.5 text-center font-bold" />
                </label>
              ` : ''}
              <span class="${usedCap > maxCap ? 'md-badge-error' : 'md-badge-primary'} px-2.5 py-0.5 font-semibold">Remaining: [${maxCap - usedCap}] of ${maxCap}</span>
            </div>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            ${installed.map((c, i) => `<div class="md-card-high px-3 py-2 flex items-center justify-between gap-2"><span class="text-sm font-semibold">${escHtml(c.name) /* gear */} ${c.rating > 1 ? '(R'+c.rating+')' : ''} <span class="mono text-xs" style="color: var(--md-primary);">[Cap ${c.capacityCost}]</span></span><button onclick="SR5Workbench.removeChild(${i})" class="md-icon-btn w-7 h-7 text-xs">X</button></div>`).join("") || '<div class="md-body-sm">No enhancements installed in this gear item.</div>'}
          </div>
        </div>
        ${renderSearchBar()}
        <div id="wb-catalog-list" class="grid grid-cols-1 lg:grid-cols-2 gap-2.5"></div>
      `;
    } else if (activeCtx.type === "vehicle") {
      const vEntry = state.vehicles?.[activeCtx.index]; if (!vEntry) return close();
      const compV = sheet.computedVehicles?.[activeCtx.index] || {}, installed = vEntry.mods || [];
      document.getElementById("wb-subtitle").textContent = "RIGGER 5.0 WORKBENCH // SLOT, DUPLICATE & AVAIL VALIDATION";
      document.getElementById("wb-title").textContent = `${vEntry.name} (Body ${compV.stats?.body} | Armor ${compV.stats?.armor} | Pilot ${compV.stats?.pilot})`;
      bodyEl.innerHTML = `
        <!-- NIVA2D_WB_DRONE_WEAPON_PICKER -->
        <div class="md-card p-4 space-y-3">
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs mono">
            <div class="md-card-inner p-3 flex justify-between items-center"><span class="text-sm font-medium">Targeting Autosoft (0-6)</span><input type="number" min="0" max="6" value="${vEntry.targetingAutosoft || 0}" onchange="SR5Workbench.setVehicleAutosoft('targetingAutosoft', this.value)" class="md-input w-14 py-0.5 text-center font-bold" /></div>
            <div class="md-card-inner p-3 flex justify-between items-center"><span class="text-sm font-medium">Maneuvering Autosoft (0-6)</span><input type="number" min="0" max="6" value="${vEntry.maneuverAutosoft || 0}" onchange="SR5Workbench.setVehicleAutosoft('maneuverAutosoft', this.value)" class="md-input w-14 py-0.5 text-center font-bold" /></div>
          </div>
          <div class="md-card-inner p-3 flex flex-wrap items-center justify-between gap-2">
            <span class="text-sm font-medium">Mounted Weapon (in Weapon Mount):</span>
            <select onchange="SR5Workbench.setVehicleWeapon(this.value)" class="md-select text-xs flex-1 min-w-[220px]">
              <option value="">-- No Weapon Mounted --</option>
              ${window.SR5Registry.getCollection("weapons", "weapons").filter(w => w.type === "Ranged").map(w => `<option value="${w.name.replace(/"/g, '&quot;')}" ${vEntry.mountedWeapon === w.name ? 'selected' : ''}>${w.name} (${w.category} | DV ${w.damage} | AP ${w.ap || 0} | ${window.SR5Formula.evalCost(w, {rating:1}).toLocaleString()}&yen;)</option>`).join("")}
            </select>
          </div>
        </div>
        <div class="md-card p-4 space-y-3">
          <span class="md-overline block">Installed Vehicle &amp; Drone Mods (${installed.length})</span>
          <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            ${installed.map((m, i) => `<div class="md-card-high px-3 py-2 flex items-center justify-between gap-2"><span class="text-sm font-semibold">${m.name} <span class="md-body-sm mono">(${m.category} | ${m.slots}s)</span></span><button onclick="SR5Workbench.removeChild(${i})" class="md-icon-btn w-7 h-7 text-xs">X</button></div>`).join("") || '<div class="md-body-sm">No vehicle mods installed.</div>'}
          </div>
        </div>
        ${renderSearchBar()}
        <div id="wb-catalog-list" class="grid grid-cols-1 lg:grid-cols-2 gap-2.5"></div>
      `;
    }
    renderCatalogList();
  }

  function renderSearchBar() {
    return `
      <div class="flex flex-wrap items-center gap-3">
        <input type="text" placeholder="Search compatible modifications or accessories..." value="${searchQuery}" oninput="SR5Workbench.onSearch(this.value)" class="md-search-bar flex-1 min-w-[240px]" />
        <div class="flex items-center gap-2 md-card-inner px-3 py-1.5 text-xs mono">
          <span class="md-body-sm">Rating:</span>
          <input type="number" min="1" max="12" value="${modRating}" onchange="SR5Workbench.onRating(this.value)" class="md-input w-14 py-0.5 text-center font-bold" />
        </div>
        <label class="md-chip ${showLocked ? 'selected' : ''} cursor-pointer select-none">
          <input type="checkbox" ${showLocked ? "checked" : ""} onchange="SR5Workbench.onToggleLocked(this.checked)" class="accent-cyan-400" />
          <span>Show Locked</span>
        </label>
      </div>
    `;
  }

  function renderCatalogList() {
    const listEl = document.getElementById("wb-catalog-list");
    if (!listEl || !activeCtx) return;
    const state = window.AppStore.state, sheet = window.SR5Calculator.compute(state);

    let candidates = [];
    if (activeCtx.type === "weapon") candidates = window.SR5Registry.getCollection("weapons", "accessories");
    else if (activeCtx.type === "armor") candidates = window.SR5Registry.getCollection("armor", "mods");
    else if (activeCtx.type === "aug") candidates = window.SR5Registry.getCollection("cyberware", "cyberwares").filter(c => String(c.capacity || "").includes("["));
    else if (activeCtx.type === "vehicle") candidates = [...window.SR5Registry.getCollection("vehicles", "weaponmounts"), ...window.SR5Registry.getCollection("vehicles", "weaponmountmods"), ...window.SR5Registry.getCollection("vehicles", "mods")];
    else if (activeCtx.type === "gear") {
      // NIVA2C_WB_CANDIDATES_GEAR
      const gEntry = state.gear?.[activeCtx.index];
      const gDef = window.SR5Registry.getByName("gear", "gears", gEntry?.name || gEntry?.id);
      const pText = `${gEntry?.name || ""} ${gDef?.category || ""}`.toLowerCase();
      const allGears = window.SR5Registry.getCollection("gear", "gears");
      if (/goggles|glasses|contacts|monocle|binoculars|camera|vision|optical|mage sight/i.test(pText)) {
        candidates = allGears.filter(g => g.category === "Vision Enhancements");
      } else if (/earbuds|headphones|microphone|audio/i.test(pText)) {
        candidates = allGears.filter(g => g.category === "Audio Enhancements");
      } else {
        candidates = allGears.filter(g => ["Vision Enhancements", "Audio Enhancements", "Sensor Functions", "Electronic Accessories"].includes(g.category) || String(g.capacity || g.armorcapacity || "").includes("["));
      }
    }

    const evaluated = [];
    for (const item of candidates) {
      if (searchQuery && !`${item.name} ${item.category || ""} ${item.mount || ""} ${item.source || ""}`.toLowerCase().includes(searchQuery)) continue;
      const val = validateModCandidate(item, state, sheet);
      if (!showLocked && !val.allowed) continue;
      evaluated.push({ item, val });
    }
    evaluated.sort((a, b) => (a.val.allowed === b.val.allowed) ? 0 : (a.val.allowed ? -1 : 1));

    listEl.innerHTML = evaluated.slice(0, 75).map(({ item, val }) => {
      const evalWorkbenchCost = (it) => {
        if (it.cost && String(it.cost).includes("Slots")) {
          return window.SR5Formula.resolveDynamicNumber(String(it.cost).replace(/\bSlots\b/gi, String(it.slots || 1)), { rating: modRating });
        }
        return window.SR5Formula.evalCost(it, { rating: modRating });
      };
      const locked = !val.allowed, cost = evalWorkbenchCost(item), cap = getCapacityCost(item, modRating);
      const safeId = escAttr(String(item.id || item.name).replace(/'/g, "\\'"));
      const avCls = val.avInfo?.avail.legality === "F" ? "md-badge-error" : (val.avInfo?.avail.legality === "R" ? "md-badge-tertiary" : "md-badge-primary");

      let meta = `<b style="color: var(--md-tertiary);">${cost.toLocaleString()}&yen;</b> | ${escHtml(item.source || 'SR5')} p.${escHtml(item.page || '?')}`;
      if (activeCtx.type === "weapon") meta = `Mount <b>${escHtml(item.mount || 'Internal')}</b> | RC ${item.rc || 0} | Acc ${item.accuracy || 0} | ` + meta;
      else if (activeCtx.type === "armor" || activeCtx.type === "aug" || activeCtx.type === "gear") meta = `${escHtml(item.category || activeCtx.type)} | Cap <b>[${cap}]</b> | ` + meta;
      else if (activeCtx.type === "vehicle") meta = `${escHtml(item.category || 'Weapons')} | Slots <b>${item.slots || 1}</b> | ` + meta;

      return `
        <div class="${locked ? 'md-card' : 'md-card-inner'} p-3.5 flex flex-col justify-between gap-2" style="${locked ? 'opacity: 0.85;' : ''}">
          <div class="space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <span class="text-sm font-semibold">${escHtml(item.name) /* wb-cat */}</span>
              ${val.avInfo ? `<span class="${avCls} px-2 py-0.5 text-xs font-semibold mono">AVAIL ${escHtml(val.avInfo.avail.display)}</span>` : ''}
            </div>
            <div class="md-body-sm mono">${meta}</div>
            ${locked ? `<div class="md-badge-error px-2.5 py-1 text-xs font-medium">[LOCKED] ${escHtml(val.reasons.join(" | "))}</div>` : ''}
          </div>
          <div class="flex justify-end">
            <button onclick="SR5Workbench.installMod('${safeId}', ${locked})" class="${locked ? 'md-btn-outlined' : 'md-btn-filled'} py-1.5">
              ${locked ? 'Force Add' : '+ Install'}
            </button>
          </div>
        </div>
      `;
    }).join("") || '<div class="md-body-sm p-2">No matching modifications found.</div>';
  }

  function installMod(name, isForced) {
    if (!activeCtx) return;
    const state = window.AppStore.state, sheet = window.SR5Calculator.compute(state);
    let itemDef = window.SR5Registry.getById(name) || null;
    if (!itemDef && activeCtx.type === "weapon") itemDef = window.SR5Registry.getByName("weapons", "accessories", name);
    else if (!itemDef && activeCtx.type === "armor") itemDef = window.SR5Registry.getByName("armor", "mods", name);
    else if (!itemDef && activeCtx.type === "aug") itemDef = window.SR5Registry.getByName("cyberware", "cyberwares", name);
    else if (!itemDef && activeCtx.type === "vehicle") itemDef = window.SR5Registry.getByName("vehicles", "mods", name) || window.SR5Registry.getByName("vehicles", "weaponmounts", name) || window.SR5Registry.getByName("vehicles", "weaponmountmods", name);
    else if (!itemDef && activeCtx.type === "gear") itemDef = window.SR5Registry.getByName("gear", "gears", name);
    if (!itemDef) return;

    const val = validateModCandidate(itemDef, state, sheet);
    if (!val.allowed && !isForced) return;

    window.AppStore.update(c => {
      if (activeCtx.type === "weapon") (c.weapons[activeCtx.index].accessories = c.weapons[activeCtx.index].accessories || []).push({ id: itemDef.id, name: itemDef.name, mount: val.chosenMount || itemDef.mount || "Internal", rating: modRating, cost: window.SR5Formula.evalCost(itemDef, { rating: modRating }) });
      else if (activeCtx.type === "armor") (c.armors[activeCtx.index].mods = c.armors[activeCtx.index].mods || []).push({ id: itemDef.id, name: itemDef.name, rating: modRating, capacityCost: getCapacityCost(itemDef, modRating), cost: window.SR5Formula.evalCost(itemDef, { rating: modRating }) });
      else if (activeCtx.type === "aug") (c.augmentations[activeCtx.index].children = c.augmentations[activeCtx.index].children || []).push({ id: itemDef.id, name: itemDef.name, rating: modRating, capacityCost: getCapacityCost(itemDef, modRating), cost: window.SR5Formula.evalCost(itemDef, { rating: modRating }) });
      else if (activeCtx.type === "vehicle") (c.vehicles[activeCtx.index].mods = c.vehicles[activeCtx.index].mods || []).push({ id: itemDef.id, name: itemDef.name, category: itemDef.category || "Weapons", slots: Number(itemDef.slots || 1), rating: modRating, cost: window.SR5Formula.evalCost(itemDef, { rating: modRating }) });
      else if (activeCtx.type === "gear") (c.gear[activeCtx.index].children = c.gear[activeCtx.index].children || []).push({ id: itemDef.id, name: itemDef.name, rating: modRating, capacityCost: getCapacityCost(itemDef, modRating), cost: window.SR5Formula.evalCost(itemDef, { rating: modRating }) });
    });
    renderWorkbench();
  }

  function removeChild(childIdx) {
    if (!activeCtx) return;
    window.AppStore.update(c => {
      if (activeCtx.type === "weapon") c.weapons?.[activeCtx.index]?.accessories?.splice(childIdx, 1);
      else if (activeCtx.type === "armor") c.armors?.[activeCtx.index]?.mods?.splice(childIdx, 1);
      else if (activeCtx.type === "aug") c.augmentations?.[activeCtx.index]?.children?.splice(childIdx, 1);
      else if (activeCtx.type === "vehicle") c.vehicles?.[activeCtx.index]?.mods?.splice(childIdx, 1);
      else if (activeCtx.type === "gear") c.gear?.[activeCtx.index]?.children?.splice(childIdx, 1);
    });
    renderWorkbench();
  }

  function setLimbStat(field, val) { if (activeCtx?.type === "aug") { window.AppStore.update(c => { if (c.augmentations?.[activeCtx.index]) c.augmentations[activeCtx.index][field] = parseInt(val, 10) || 0; }); renderWorkbench(); } }
  function setGearRating(val) {
    if (activeCtx?.type !== "gear") return;
    window.AppStore.update(c => {
      const gEntry = c.gear?.[activeCtx.index];
      if (!gEntry) return;
      const gDef = window.SR5Registry.getByName("gear", "gears", gEntry.name || gEntry.id);
      const maxR = Math.max(1, Number(gDef?.rating) || Number(gDef?.maxrating) || 12);
      gEntry.rating = Math.max(1, Math.min(maxR, parseInt(val, 10) || 1));
    });
    renderWorkbench();
  }
  function setVehicleAutosoft(field, val) { if (activeCtx?.type === "vehicle") { window.AppStore.update(c => { if (c.vehicles?.[activeCtx.index]) c.vehicles[activeCtx.index][field] = Math.max(0, Math.min(6, parseInt(val, 10) || 0)); }); renderWorkbench(); } }
  function setVehicleWeapon(wName) { if (activeCtx?.type === "vehicle") { window.AppStore.update(c => { if (c.vehicles?.[activeCtx.index]) c.vehicles[activeCtx.index].mountedWeapon = wName || null; }); renderWorkbench(); } }

  return { open, close, onSearch, onRating, onToggleLocked, installMod, removeChild, setLimbStat, setGearRating, setVehicleAutosoft, setVehicleWeapon };
})();
