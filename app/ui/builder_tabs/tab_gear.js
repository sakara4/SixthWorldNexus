/**
 * SIXTH WORLD NEXUS UI - BUILDER TAB 5: ARMORY, AMMO, ARMOR, CONTACTS, GEAR/SINS, DRUGS & LIFESTYLES
 * Registered on window.SR5BuilderTabs.gear (loaded before ui/omni_builder_view.js).
 */
window.SR5BuilderTabs = window.SR5BuilderTabs || {};
window.__chummerAmmoBuyCats = window.__chummerAmmoBuyCats || {};
window.__chummerAmmoBuyQtys = window.__chummerAmmoBuyQtys || {};

window.SR5BuilderTabs.gear = function renderArmoryGearTab(state, sheet) {
  const esc = window.escHtml || (s => String(s ?? ""));
  const escJs = (s) => (window.escJs ? window.escJs(s) : esc(String(s ?? "").replace(/\\/g, "\\\\").replace(/'/g, "\\'")));
  const ammoTypes = Object.keys(window.SR5EquipmentMechanics.AMMO_MODIFIERS);
  const allLifestyles = window.SR5Registry.getCollection("lifestyles", "lifestyles");
  const cp = sheet.budgets.contactPoints;

  const ammoStockList = [
    { name: "Regular Ammo", cost: 20 },
    { name: "Gel Rounds", cost: 25 },
    { name: "Flechette Rounds", cost: 65 },
    { name: "Hollow Points", cost: 70 },
    { name: "Explosive Rounds", cost: 80 },
    { name: "Stick-n-Shock", cost: 80 },
    { name: "APDS", cost: 120 },
    { name: "EX-Explosive", cost: 120 }
  ];

  const rawLics = window.SR5Registry.getCollection("licenses", "licenses", true);
  const allLicNames = rawLics.map(l => typeof l === "string" ? l : (l?._val || l?.name || "")).filter(Boolean);

  return `
    <div class="space-y-5">
      ${window.SR5Calculators?.renderCraftingHub ? window.SR5Calculators.renderCraftingHub(state, false) : ""}
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div class="lg:col-span-7 space-y-5">
        <!-- WEAPONS -->
        <div class="md-card p-5 space-y-4">
          <div class="flex items-center justify-between">
            <h3 class="md-title">Weapons &amp; Accessories</h3>
            <div class="flex items-center gap-1.5">
              <button onclick="AppStore.resetSection('weapons', 'Weapons')" class="md-btn-outlined py-1.5 px-2.5 text-xs">Reset</button>
              <button onclick="SR5OmniBuilder.openCatalog('weapons', 'weapons', 'Browse Weapons')" class="md-btn-filled">+ Add Weapon</button>
            </div>
          </div>
          <div class="space-y-2.5">
            ${sheet.computedWeapons.map((w, idx) => `
              <div class="md-card-inner p-4 space-y-2">
                <div class="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div class="text-sm font-semibold">${esc(w.name)} <span class="md-body-sm mono ml-1">(${esc(w.category)} | ${esc(w.source)})</span></div>
                    <div class="text-xs mono mt-1" style="color: var(--md-on-surface-variant);">
                      DV <b style="color: var(--md-error);">${esc(w.damage)}</b> | AP <b style="color: var(--md-tertiary);">${w.ap}</b> | Acc <b>${w.accuracy}</b> | RC <b>${w.rc}</b>
                    </div>
                    ${w.rangeDisplay ? `<div class="md-body-sm mono mt-0.5">Range: ${esc(w.rangeDisplay)}</div>` : `<div class="md-body-sm mono mt-0.5">Melee Reach: ${w.reach}</div>`}
                  </div>
                  <div class="md-badge-primary px-3 py-1.5 mono text-xs font-bold">${w.dicePool} DICE [Lim ${w.accuracy}]</div>
                </div>
                ${w.underbarrel ? `<div class="md-card-high px-3 py-1.5 text-xs mono flex items-center justify-between"><span><b>Underbarrel:</b> ${esc(w.underbarrel.name)} (${esc(w.underbarrel.skillUsed)} | DV ${esc(w.underbarrel.damage)} | Ammo ${esc(w.underbarrel.ammo)})</span><span style="color: var(--md-primary); font-weight: 700;">${w.underbarrel.dicePool}d6 [Lim ${w.underbarrel.accuracy}]</span></div>` : ''}
                ${(state.weapons?.[idx]?.accessories?.length > 0) ? `<div class="text-xs mono" style="color: var(--md-primary);">&rarr; Mods: ${esc(state.weapons[idx].accessories.map(a => `${a.name} (${a.mount})`).join(", "))}</div>` : ''}
                <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t md-divider">
                  <div class="flex flex-wrap items-center gap-2">
                    ${w.rangeDisplay ? `<select onchange="SR5OmniBuilder.setWeaponAmmo(${idx}, this.value)" class="md-select text-xs py-1">
                      ${ammoTypes.map(a => `<option value="${esc(a)}" ${w.ammoType === a ? 'selected' : ''}>${esc(a)}</option>`).join("")}
                    </select>` : ''}
                    ${(sheet.cyberlimbs?.limbs?.length > 0) ? `
                      <select onchange="SR5OmniBuilder.setWeaponLimb(${idx}, this.value)" class="md-select text-xs py-1">
                        <option value="">Body AGI (${sheet.attrs.AGI.total}) / STR (${sheet.attrs.STR.total})</option>
                        ${sheet.cyberlimbs.limbs.map((l, lIdx) => `<option value="${lIdx}" ${w.useCyberlimbIndex === lIdx ? 'selected' : ''}>${esc(l.name)} (AGI ${l.agi}/STR ${l.str})</option>`).join("")}
                      </select>
                    ` : ''}
                  </div>
                  <div class="flex items-center gap-2">
                    <button onclick="SR5Workbench.open('weapon', ${idx})" class="md-btn-tonal py-1.5 px-3">Mod Weapon</button>
                    <button onclick="SR5OmniBuilder.removeListIndex('weapons', ${idx})" class="md-icon-btn text-xs">X</button>
                  </div>
                </div>
              </div>
            `).join("") || '<div class="md-body-sm">No weapons equipped.</div>'}
          </div>
        </div>

        <!-- AMMUNITION STOCKPILE -->
        <div class="md-card p-5 space-y-4">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h3 class="md-title">Ammunition Store &amp; Inventory</h3>
              <div class="md-body-sm">Buy rounds per weapon category above; manage or sell owned stock separately below</div>
            </div>
            <button onclick="AppStore.resetSection('ammo', 'Ammunition')" class="md-btn-outlined py-1 px-2.5 text-xs">Reset All</button>
          </div>
          ${(() => {
            const baseCats = ["Heavy Pistols", "Light Pistols", "Machine Pistols", "Holdouts", "Submachine Guns", "Assault Rifles", "Shotguns", "Sniper Rifles", "Heavy Weapons"];
            const ownedCats = (sheet.computedWeapons || []).map(w => String(w.category || "").trim()).filter(Boolean);
            const allCats = [...new Set([...ownedCats, ...baseCats])];
            const defaultCat = ownedCats[0] || "Heavy Pistols";
            const costMap = Object.fromEntries(ammoStockList.map(x => [x.name, x.cost]));
            const pile = state.ammoStockpile || {};
            const ownedEntries = Object.entries(pile).filter(([, v]) => Number(v || 0) > 0);

            return `
              <!-- 1. STORE / BUY ROWS (DECOUPLED FROM INVENTORY, PERSISTENT CATEGORY & CUSTOM QTY) -->
              <div class="grid grid-cols-1 gap-2">
                ${ammoStockList.map((a, i) => {
                  const catSelId = `ammo-buy-cat-${i}`;
                  const qtyInpId = `ammo-buy-qty-${i}`;
                  const safeA = escJs(a.name);
                  const chosenCat = window.__chummerAmmoBuyCats[a.name] || defaultCat;
                  const chosenQty = window.__chummerAmmoBuyQtys[a.name] ?? 30;
                  return `
                    <div class="md-card-inner px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div class="min-w-0">
                        <div class="font-semibold truncate">${esc(a.name)}</div>
                        <div class="md-body-sm mono">${a.cost}&yen;/10 rds</div>
                      </div>
                      <div class="flex flex-wrap items-center gap-1.5 mono shrink-0">
                        <select id="${catSelId}"
                                onchange="window.__chummerAmmoBuyCats['${safeA}'] = this.value;"
                                class="md-select py-1 text-xs">
                          ${allCats.map(cat => `<option value="${esc(cat)}" ${cat === chosenCat ? 'selected' : ''}>${esc(cat)}</option>`).join("")}
                        </select>
                        <input id="${qtyInpId}"
                               type="number"
                               min="1"
                               step="10"
                               value="${Number(chosenQty) || 30}"
                               onchange="window.__chummerAmmoBuyQtys['${safeA}'] = Math.max(1, parseInt(this.value || '10', 10) || 10);"
                               title="Custom round count (any number, e.g. 10, 30, 40, 70)"
                               class="md-input py-1 px-2 text-xs mono font-bold" style="width: 78px; min-width: 78px; flex: 0 0 78px; text-align: center;" />
                        <button onclick="(function(){ var cEl = document.getElementById('${catSelId}'); var qEl = document.getElementById('${qtyInpId}'); var c = (cEl && cEl.value) || window.__chummerAmmoBuyCats['${safeA}'] || '${escJs(defaultCat)}'; var rawQ = parseInt((qEl && qEl.value) || window.__chummerAmmoBuyQtys['${safeA}'] || '10', 10); var q = isNaN(rawQ) || rawQ < 1 ? 10 : rawQ; window.__chummerAmmoBuyCats['${safeA}'] = c; window.__chummerAmmoBuyQtys['${safeA}'] = q; SR5OmniBuilder.modAmmoStock(c + ': ${safeA}', q); })()"
                                class="md-btn-filled py-1 px-2.5 text-xs">+ Buy</button>
                      </div>
                    </div>
                  `;
                }).join("")}
              </div>

              <!-- 2. SEPARATE OWNED AMMUNITION INVENTORY (COLLAPSIBLE PER WEAPON CATEGORY) -->
              <div class="pt-3 border-t md-divider space-y-2">
                <div class="flex items-center justify-between">
                  <span class="md-overline">Owned Ammunition Inventory (${ownedEntries.reduce((s, [, v]) => s + Number(v || 0), 0)} rds total)</span>
                </div>
                ${ownedEntries.length ? (() => {
                  const grouped = new Map();
                  for (const [rawKey, rawQty] of ownedEntries) {
                    const qty = Number(rawQty || 0);
                    const hasCat = rawKey.includes(":");
                    const catLabel = hasCat ? rawKey.split(":")[0].trim() : "Unassigned";
                    const ammoLabel = hasCat ? rawKey.split(":").slice(1).join(":").trim() : rawKey.trim();
                    if (!grouped.has(catLabel)) grouped.set(catLabel, []);
                    grouped.get(catLabel).push({ rawKey, ammoLabel, qty });
                  }

                  return `
                    <div class="space-y-1.5">
                      ${Array.from(grouped.entries()).map(([catLabel, items]) => {
                        const isOpen = window.SR5AmmoRecoil ? window.SR5AmmoRecoil.isAmmoCategoryExpanded(catLabel) : true;
                        const catTotalRds = items.reduce((sum, it) => sum + it.qty, 0);
                        const safeCatJs = escJs(catLabel);
                        return `
                          <div class="md-card-inner p-2.5 space-y-2">
                            <button onclick="SR5AmmoRecoil.toggleAmmoCategory('${safeCatJs}')" class="w-full flex items-center justify-between gap-2 text-left bg-transparent border-0 cursor-pointer p-0 text-inherit">
                              <div class="flex items-center gap-2 min-w-0">
                                <span class="mono text-xs font-bold shrink-0">${isOpen ? 'v' : '>'}</span>
                                <span class="md-badge-secondary px-2 py-0.5 text-xs font-bold mono truncate">${esc(catLabel)}</span>
                                <span class="md-body-sm mono text-xs">(${items.length} type${items.length === 1 ? '' : 's'})</span>
                              </div>
                              <span class="mono text-xs font-bold shrink-0" style="color: var(--md-primary);">${catTotalRds} rds</span>
                            </button>

                            ${isOpen ? `
                              <div class="space-y-1.5 pt-1.5 border-t md-divider">
                                ${items.map(it => {
                                  const p10 = costMap[it.ammoLabel] || 20;
                                  const totalCost = Math.ceil(it.qty / 10) * p10;
                                  const keyArg = esc(JSON.stringify(it.rawKey));
                                  return `
                                    <div class="md-card-high px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                                      <div class="min-w-0">
                                        <div class="font-semibold">${esc(it.ammoLabel)}</div>
                                        <div class="md-body-sm mono">${totalCost.toLocaleString()}&yen; (${p10}&yen;/10 rds)</div>
                                      </div>
                                      <div class="flex items-center gap-1.5 mono shrink-0">
                                        <button onclick="SR5OmniBuilder.modAmmoStock(${keyArg}, -10)" class="md-icon-btn w-6 h-6 text-xs">-10</button>
                                        <span class="w-14 text-center font-bold" style="color: var(--md-primary);">${it.qty} rds</span>
                                        <button onclick="SR5OmniBuilder.modAmmoStock(${keyArg}, 10)" class="md-icon-btn w-6 h-6 text-xs">+10</button>
                                        <button onclick="SR5OmniBuilder.removeAmmoStock(${keyArg})" class="md-icon-btn w-7 h-7 text-xs" title="Remove / Sell stack">X</button>
                                      </div>
                                    </div>
                                  `;
                                }).join("")}
                              </div>
                            ` : ''}
                          </div>
                        `;
                      }).join("")}
                    </div>
                  `;
                })() : '<div class="md-body-sm">No ammunition in inventory yet. Select weapon category and click + Buy above.</div>'}
              </div>
            `;
          })()}
        </div>

        <!-- ARMOR -->
        <div class="md-card p-5 space-y-3">
          <div class="flex items-center justify-between">
            <div>
              <h3 class="md-title">Armor</h3>
              <div class="md-body-sm mono">Total Armor: ${sheet.derived.armor.total} | Soak: ${sheet.derived.soakPool}d6</div>
            </div>
            <div class="flex items-center gap-1.5">
              <button onclick="AppStore.resetSection('armor', 'Armor')" class="md-btn-outlined py-1 px-2.5 text-xs">Reset</button>
              <button onclick="SR5OmniBuilder.openCatalog('armor', 'armors', 'Browse Armor')" class="md-btn-tonal">+ Add Armor</button>
            </div>
          </div>
          <div class="space-y-2">
            ${(state.armors || []).map((ar, idx) => {
              const arDef = window.SR5Registry.getByName("armor", "armors", ar.name || ar.id);
              const hasStack = Boolean(arDef?.armoroverride);
              return `
                <div class="md-card-inner p-3.5 flex items-center justify-between gap-2">
                  <div>
                    <div class="text-sm font-semibold">${esc(ar.name)} ${arDef ? `<span class="md-body-sm mono">(${ar.stacked && hasStack ? arDef.armoroverride : arDef.armor})</span>` : ''}</div>
                    ${(ar.mods?.length > 0) ? `<div class="text-xs mono mt-0.5" style="color: var(--md-tertiary);">&rarr; Mods: ${esc(ar.mods.map(m => `${m.name} R${m.rating}`).join(", "))}</div>` : ''}
                  </div>
                  <div class="flex items-center gap-2">
                    ${hasStack ? `<button onclick="SR5OmniBuilder.toggleArmorStacked(${idx})" class="md-chip ${ar.stacked ? 'selected' : ''}" style="height:30px; padding:0 10px;">${ar.stacked ? '&#10003; Stacked ' + esc(arDef.armoroverride) : 'Stack ' + esc(arDef.armoroverride) + '?'}</button>` : ''}
                    <button onclick="SR5Workbench.open('armor', ${idx})" class="md-btn-tonal py-1.5 px-3">Mod</button>
                    <button onclick="SR5OmniBuilder.removeListIndex('armors', ${idx})" class="md-icon-btn text-xs">X</button>
                  </div>
                </div>
              `;
            }).join("") || '<div class="md-body-sm">No armor equipped.</div>'}
          </div>
        </div>
      </div>

      <div class="lg:col-span-5 space-y-5">
        <!-- CONTACTS -->
        <div class="md-card p-5 space-y-3">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h3 class="md-title">Contacts (CHA x 3 = ${cp.available} Free)</h3>
              <div class="md-body-sm mono">Spent: ${cp.spent} Pts (${sheet.budgets.karma.contactOverflowKarma}K overflow)</div>
            </div>
            <div class="flex items-center gap-1.5">
              <button onclick="AppStore.resetSection('contacts', 'Contacts')" class="md-btn-outlined py-1 px-2.5 text-xs">Reset</button>
              <button onclick="SR5OmniBuilder.addContact()" class="md-btn-filled">+ Add</button>
            </div>
          </div>
          <div class="space-y-2">
            ${(state.contacts || []).map((c, idx) => `
              <div class="md-card-inner p-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div class="text-sm font-semibold">${esc(c.name)} <span class="md-body-sm">(${esc(c.role || 'Contact')})</span></div>
                  <div class="text-xs mono" style="color: var(--md-tertiary);">Favor Pool: ${Number(c.connection)+Number(c.loyalty)}d6</div>
                </div>
                <div class="flex items-center gap-1.5 mono text-xs">
                  <span>C:</span>
                  <input type="number" min="1" max="12" value="${c.connection}" onchange="SR5OmniBuilder.setContactStat(${idx}, 'connection', this.value)" class="md-input w-12 py-1 px-1 text-center font-bold" />
                  <span>L:</span>
                  <input type="number" min="1" max="6" value="${c.loyalty}" onchange="SR5OmniBuilder.setContactStat(${idx}, 'loyalty', this.value)" class="md-input w-11 py-1 px-1 text-center font-bold" />
                  <button onclick="SR5OmniBuilder.removeListIndex('contacts', ${idx})" class="md-icon-btn w-7 h-7 text-xs">X</button>
                </div>
              </div>
            `).join("") || '<div class="md-body-sm">No contacts added.</div>'}
          </div>
        </div>

        <!-- GEAR, FAKE SINS & CAPACITY WORKBENCH -->
        <div class="md-card p-5 space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="md-title">Gear &amp; Equipment Packs</h3>
            <div class="flex gap-1.5">
              <button onclick="SR5OmniBuilder.openPackCatalog()" class="md-btn-filled py-1.5 px-3">+ Gear Packs</button>
              <button onclick="SR5OmniBuilder.openCatalog('gear', 'gears', 'Browse Gear &amp; Explosives')" class="md-btn-tonal py-1.5 px-3">+ Gear</button>
              <button onclick="AppStore.resetSection('gear', 'Gear')" class="md-btn-outlined py-1.5 px-2 text-xs">Reset</button>
            </div>
          </div>
          <div class="space-y-2">
            ${(state.gear || []).map((g, idx) => {
              const gDef = window.SR5Registry.getByName("gear", "gears", g.name || g.id);
              const unitCost = gDef ? window.SR5Formula.evalCost(gDef, { rating: g.rating || 1 }) : 0;
              const qty = Number(g.qty || 1);
              const isFakeSin = /fake sin/i.test(g.name || "");
              const maxGearRating = Math.max(1, Number(gDef?.rating) || Number(gDef?.maxrating) || 1);
              const lics = g.licenses || [];
              const plugins = g.children || [];

              return `
                <div class="md-card-inner p-3 space-y-2">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="min-w-0">
                      <div class="text-sm font-semibold truncate">${esc(g.name)} ${maxGearRating > 1 || g.rating > 1 ? `(R${g.rating || 1})` : ''}</div>
                      <div class="md-body-sm mono">${(unitCost * qty).toLocaleString()}&yen; ${plugins.length > 0 ? `| +${plugins.length} Mod(s)` : ''}</div>
                      ${plugins.length > 0 ? `<div class="text-xs mono mt-0.5" style="color: var(--md-primary);">&rarr; ${esc(plugins.map(p => `${p.name}${p.rating > 1 ? ' R'+p.rating : ''}`).join(", "))}</div>` : ''}
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5 mono shrink-0">
                      ${maxGearRating > 1 ? `
                        <button onclick="SR5OmniBuilder.modEntryRating('gear', ${idx}, -1)" class="md-icon-btn w-6 h-6 text-xs" title="Decrease Rating">-</button>
                        <span class="w-7 text-center text-xs font-bold" style="color: var(--md-primary);" title="Item Rating (1-${maxGearRating})">R${g.rating || 1}</span>
                        <button onclick="SR5OmniBuilder.modEntryRating('gear', ${idx}, 1)" class="md-icon-btn w-6 h-6 text-xs" title="Increase Rating">+</button>
                      ` : ''}
                      ${!isFakeSin ? `<button onclick="SR5Workbench.open('gear', ${idx})" class="md-btn-tonal py-1 px-2.5 text-xs">Mod</button>` : ''}
                      <button onclick="SR5OmniBuilder.modGearQty(${idx}, -1)" class="md-icon-btn w-6 h-6 text-xs" title="Decrease Quantity">-</button>
                      <span class="w-7 text-center text-xs font-bold">x${qty}</span>
                      <button onclick="SR5OmniBuilder.modGearQty(${idx}, 1)" class="md-icon-btn w-6 h-6 text-xs" title="Increase Quantity">+</button>
                      <button onclick="SR5OmniBuilder.removeListIndex('gear', ${idx})" class="md-icon-btn w-7 h-7 text-xs">X</button>
                    </div>
                  </div>
                  <!-- BLOCK2B2_ACTIVESOFT_SELECT -->
                  ${/activesoft/i.test(g.name || "") ? `
                    <div class="pt-2 border-t md-divider flex items-center justify-between gap-2">
                      <span class="md-body-sm">Skillsoft Target:</span>
                      <select onchange="SR5OmniBuilder.setEntryTarget('gear', ${idx}, this.value)" class="md-select text-xs flex-1 py-1">
                        <option value="">-- Select Active Skill --</option>
                        ${window.SR5Registry.getCollection("skills", "skills").map(sk => `<option value="${esc(sk.name)}" ${g.selectedTarget === sk.name ? 'selected' : ''}>${esc(sk.name)}</option>`).join("")}
                      </select>
                    </div>
                  ` : ''}
                  ${isFakeSin ? `
                    <div class="pt-2 border-t md-divider space-y-2">
                      <input type="text" value="${esc(g.identityName || '')}" placeholder="Fake Identity Name (e.g. John Corbin - Wage Slave)..."
                        onchange="SR5OmniBuilder.setSinIdentity(${idx}, this.value)" class="md-input w-full py-1 px-2 text-xs" />
                      <div class="flex flex-wrap gap-1.5">
                        ${lics.map((lic, lIdx) => `
                          <span class="md-badge-tertiary px-2 py-0.5 text-xs font-medium mono flex items-center gap-1.5">
                            <span>${esc(lic.name)} (R${lic.rating || g.rating || 1})</span>
                            <button onclick="SR5OmniBuilder.removeSinLicense(${idx}, ${lIdx})" class="border-0 bg-transparent cursor-pointer font-bold" style="color: inherit;">x</button>
                          </span>
                        `).join("")}
                      </div>
                      <select onchange="SR5OmniBuilder.addSinLicense(${idx}, this.value); this.value='';" class="md-select text-xs w-full py-1">
                        <option value="">+ Attach Fake License (R${g.rating || 1} -- ${(Number(g.rating || 1) * 200).toLocaleString()}&yen;)...</option>
                        ${allLicNames.map(ln => `<option value="${esc(ln)}">${esc(ln)}</option>`).join("")}
                      </select>
                    </div>
                  ` : ''}
                </div>
              `;
            }).join("") || '<div class="md-body-sm">No general gear added.</div>'}
          </div>
        </div>

        <!-- 71 COMBAT & STREET DRUGS + CUSTOM DRUG LAB -->
        <div class="md-card p-5 space-y-3">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h3 class="md-title">Combat &amp; Street Drugs</h3>
              <div class="md-body-sm">Toggle 'Active Dose' to apply drug buffs to stats</div>
            </div>
            <div class="flex gap-1.5">
              <button onclick="SR5OmniBuilder.openDrugCatalog()" class="md-btn-tonal py-1.5 px-3">+ Drugs</button>
              <button onclick="SR5OmniBuilder.openCustomDrugModal()" class="md-btn-filled py-1.5 px-3" title="Open Chrome Flesh Custom Drug Lab (combine 22 drug components)">+ Craft Custom Drug</button>
            </div>
          </div>
          <div class="space-y-1.5">
            ${(state.drugs || []).map((dr, idx) => {
              const drDef = dr.isCustom ? null : window.SR5Registry.getByName("drugcomponents", "drugs", dr.name || dr.id);
              const cost = dr.isCustom ? Number(dr.customCost || 0) : (drDef ? window.SR5Formula.evalCost(drDef, { rating: 1 }) : 0);
              const qty = Number(dr.qty || 1);
              return `
                <div class="md-card-inner px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
                  <div class="min-w-0">
                    <div class="text-sm font-semibold truncate">${esc(dr.name)}</div>
                    <div class="md-body-sm mono">${(cost * qty).toLocaleString()}&yen; | Spd: ${esc(drDef?.speed || '--')} | Dur: ${esc(drDef?.duration || '--')}</div>
                  </div>
                  <div class="flex items-center gap-1.5 mono shrink-0">
                    <button onclick="SR5OmniBuilder.toggleDrugActive(${idx})" class="md-chip ${dr.active ? 'selected' : ''}" style="height: 28px; padding: 0 10px;">
                      ${dr.active ? '&#10003; Active Dose' : 'Take Dose'}
                    </button>
                    <button onclick="SR5OmniBuilder.modDrugQty(${idx}, -1)" class="md-icon-btn w-6 h-6 text-xs">-</button>
                    <span class="w-6 text-center text-xs font-bold">x${qty}</span>
                    <button onclick="SR5OmniBuilder.modDrugQty(${idx}, 1)" class="md-icon-btn w-6 h-6 text-xs">+</button>
                    <button onclick="SR5OmniBuilder.removeListIndex('drugs', ${idx})" class="md-icon-btn w-7 h-7 text-xs">X</button>
                  </div>
                </div>
              `;
            }).join("") || '<div class="md-body-sm">No combat or street drugs in inventory.</div>'}
          </div>
        </div>

        <!-- MULTI-LIFESTYLES, LP TIERS & 112 LIFESTYLE QUALITIES -->
        <div class="md-card p-5 space-y-4">
          <div class="flex items-center justify-between gap-2">
            <div>
              <h3 class="md-title">Lifestyles, LP Tiers &amp; Qualities</h3>
              <div class="md-body-sm">Extra LP over budget adds +10% monthly rent per point</div>
            </div>
            <div class="flex items-center gap-1.5">
              <button onclick="AppStore.resetSection('lifestyles', 'Lifestyles')" class="md-btn-outlined py-1.5 px-2.5 text-xs">Reset</button>
              <button onclick="SR5OmniBuilder.addLifestyle()" class="md-btn-filled py-1.5 px-3">+ Add Lifestyle</button>
            </div>
          </div>
          <div class="space-y-3">
            ${(sheet.lifestylesDetails || [sheet.lifestyleDetails]).map((lfd, lIdx) => `
              <div class="md-card-inner p-3.5 space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex items-center gap-2 flex-1 min-w-[180px]">
                    <select onchange="SR5OmniBuilder.setLifestyleAt(${lIdx}, this.value)" class="md-select flex-1 py-1 text-xs">
                      ${allLifestyles.map(lf => `<option value="${esc(lf.name)}" ${lfd.name === lf.name ? 'selected' : ''}>${esc(lf.name)} (${Number(lf.cost || 0).toLocaleString()}&yen; | ${lf.lp} LP)</option>`).join("")}
                    </select>
                    ${(sheet.lifestylesDetails?.length || 1) > 1 ? `<button onclick="SR5OmniBuilder.removeLifestyleAt(${lIdx})" class="md-icon-btn w-7 h-7 text-xs">X</button>` : ''}
                  </div>
                  <div class="flex items-center gap-2 mono text-xs">
                    <span style="color: var(--md-tertiary); font-weight: 700;">${lfd.monthlyCost.toLocaleString()}&yen;/mo</span>
                    <span class="${lfd.lpRemaining < 0 ? 'md-badge-tertiary' : 'md-badge-primary'} px-2 py-0.5 font-semibold">${lfd.lpRemaining}/${lfd.lpAvailable} LP</span>
                  </div>
                </div>

                <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs mono">
                  ${lfd.tiers ? ['comforts', 'neighborhood', 'security'].map(tKey => {
                    const t = lfd.tiers[tKey];
                    return `
                      <div class="md-card-high p-2 flex flex-col items-center gap-1">
                        <span class="md-overline">${tKey.slice(0, 6)}</span>
                        <div class="flex items-center gap-1">
                          <button onclick="SR5OmniBuilder.modLifestyleTier(${lIdx}, '${tKey}', -1)" ${t.val <= t.min ? 'disabled' : ''} class="md-icon-btn w-6 h-6 text-xs disabled:opacity-30">-</button>
                          <span class="w-7 text-center font-bold">${t.val}/${t.max}</span>
                          <button onclick="SR5OmniBuilder.modLifestyleTier(${lIdx}, '${tKey}', 1)" ${t.val >= t.max ? 'disabled' : ''} class="md-icon-btn w-6 h-6 text-xs disabled:opacity-30">+</button>
                        </div>
                      </div>
                    `;
                  }).join("") : ''}
                  <div class="md-card-high p-2 flex flex-col items-center gap-1">
                    <span class="md-overline">Months</span>
                    <div class="flex items-center gap-1">
                      <button onclick="SR5OmniBuilder.modLifestyleMonthsAt(${lIdx}, -1)" class="md-icon-btn w-6 h-6 text-xs">-</button>
                      <span class="w-7 text-center font-bold">${lfd.months}</span>
                      <button onclick="SR5OmniBuilder.modLifestyleMonthsAt(${lIdx}, 1)" class="md-icon-btn w-6 h-6 text-xs">+</button>
                    </div>
                  </div>
                </div>

                <div class="flex flex-wrap items-center justify-between gap-2 pt-1 border-t md-divider">
                  <div class="flex flex-wrap gap-1.5">
                    ${lfd.qualities.map((lq, qIdx) => `
                      <span class="md-badge-secondary px-2 py-0.5 text-xs mono flex items-center gap-1">
                        <span>${esc(lq.name)} (${lq.lp}LP)</span>
                        <button onclick="SR5OmniBuilder.removeLifestyleQualityAt(${lIdx}, ${qIdx})" class="border-0 bg-transparent cursor-pointer font-bold" style="color: inherit;">x</button>
                      </span>
                    `).join("") || '<span class="md-body-sm">No lifestyle qualities</span>'}
                  </div>
                  <button onclick="SR5OmniBuilder.openLifestyleQualityCatalogAt(${lIdx})" class="md-btn-tonal py-1 px-2.5 text-xs">+ Quality</button>
                </div>
              </div>
            `).join("")}
          </div>
        </div>
      </div>
    </div>
    </div>
  `;
};
