/**
 * SIXTH WORLD NEXUS UI - BUILDER TAB 6: MAGIC, ADEPT, INITIATION, CYBERDECKS, TECHNOMANCER & VEHICLES
 * Registered on window.SR5BuilderTabs.magic_vehicles (loaded before ui/omni_builder_view.js).
 */
window.SR5BuilderTabs = window.SR5BuilderTabs || {};

window.SR5BuilderTabs.magic_vehicles = function renderMagicVehiclesTab(state, sheet) {
  const esc = window.escHtml || (s => String(s ?? ""));
  const mg = sheet.magic || {};
  const mx = sheet.matrix || {};
  const foci = mg.foci || { list: [], totalBondedForce: 0, addictionThreshold: 0, overAddictionRisk: false };
  const adept = mg.adeptPowers || { available: 0, spent: 0, remaining: 0, list: [] };
  const allDecks = window.SR5Registry.getCollection("gear", "gears").filter(g => /cyberdeck|rigger command console/i.test(g.category || ""));
  const isTechnomancer = /technomancer/i.test(String(state.selectedTalent || "")) || Number(sheet.attrs?.RES?.total || 0) > 0;
  const hasSelectedDeck = Boolean(state.cyberdeck && state.cyberdeck.name);

  return `
    <div class="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-3 gap-5 items-start">
      <!-- COL 1: MAGIC, MENTOR SPIRIT, ADEPT POWERS, FOCI & INITIATION -->
      <div class="md-card p-5 space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span class="md-overline">Awakened Systems</span>
            <h3 class="md-title">Magic, Adept &amp; Initiation</h3>
          </div>
          <div class="flex flex-wrap items-center gap-1.5 mono text-xs">
            <span class="md-body-sm">Init G:</span>
            <button onclick="SR5OmniBuilder.modInitiateGrade(-1)" class="md-icon-btn w-7 h-7">-</button>
            <span class="w-6 text-center font-bold" style="color: var(--md-tertiary);">${mg.initiateGrade || 0}</span>
            <button onclick="SR5OmniBuilder.modInitiateGrade(1)" class="md-icon-btn w-7 h-7">+</button>
            <button onclick="SR5OmniBuilder.toggleBool('initOrdeal')" class="md-chip ${state.initOrdeal ? 'selected' : ''}" style="height:26px; padding:0 8px;">${state.initOrdeal ? '&#10003; ' : ''}Ordeal -10%</button>
            <button onclick="SR5OmniBuilder.toggleBool('initGroup')" class="md-chip ${state.initGroup ? 'selected' : ''}" style="height:26px; padding:0 8px;">${state.initGroup ? '&#10003; ' : ''}Group -10%</button>
            <button onclick="AppStore.resetSection('magic', 'Magic & Adept')" class="md-btn-outlined py-0.5 px-2 text-xs">Reset</button>
          </div>
        </div>

        <!-- MENTOR SPIRIT (81 IN DB) -->
        <div class="md-card-inner p-3.5 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span class="md-overline">Mentor Spirit</span>
            <div class="flex gap-1.5">
              <button onclick="SR5OmniBuilder.openMentorCatalog()" class="md-btn-tonal py-1 px-3">${mg.mentor ? 'Change' : '+ Select'}</button>
              ${mg.mentor ? `<button onclick="SR5OmniBuilder.clearMentor()" class="md-icon-btn w-7 h-7 text-xs">X</button>` : ''}
            </div>
          </div>
          ${mg.mentor ? `
            <div class="text-sm font-semibold" style="color: var(--md-primary);">${esc(mg.mentor.name)} <span class="md-body-sm mono">(${esc(mg.mentor.source)})</span></div>
            <div class="md-body-sm"><b>Adv:</b> ${esc(mg.mentor.advantage || '--')}</div>
            <div class="md-body-sm"><b>Disadv:</b> ${esc(mg.mentor.disadvantage || '--')}</div>
          ` : '<div class="md-body-sm">No Mentor Spirit chosen.</div>'}
        </div>

        <!-- SPELLS (363) -->
        <div class="space-y-2">
          <div class="flex items-center justify-between">
            <span class="md-overline">Spells (${(mg.spells || []).length})</span>
            <button onclick="SR5OmniBuilder.openCatalog('spells', 'spells', 'Browse 363 Spells')" class="md-btn-filled py-1 px-3">+ Add Spell</button>
          </div>
          <div class="space-y-1.5 max-h-48 overflow-y-auto pr-1">
            ${(mg.spells || []).map((sp, idx) => {
              const rawSp = state.spells?.[idx] || {};
              const castForm = rawSp.castForm || "Spell";
              return `
                <div class="md-card-inner px-3 py-2 flex items-center justify-between gap-2">
                  <div class="min-w-0">
                    <div class="text-sm font-semibold truncate">${esc(sp.name)}</div>
                    <div class="md-body-sm mono">${esc(sp.category)} | Drain ${esc(sp.dvFormula)} | Pool ${sp.dicePool}d6</div>
                  </div>
                  <div class="flex items-center gap-1.5 shrink-0">
                    <button onclick="SR5OmniBuilder.toggleSpellFetish(${idx})" class="md-chip ${rawSp.fetish ? 'selected' : ''}" style="height: 24px; padding: 0 8px;" title="Spellcasting Fetish (-2 Drain)">
                      ${rawSp.fetish ? '&#10003; Fetish -2DV' : 'Fetish?'}
                    </button>
                    <button onclick="SR5OmniBuilder.cycleSpellForm(${idx})" class="${castForm === 'Spell' ? 'md-badge-secondary' : 'md-badge-tertiary'} px-2 py-0.5 text-xs font-semibold mono border-0 cursor-pointer" title="Click to cycle: Standard Spell -> Alchemy Prep -> Ritual">
                      ${esc(castForm)}
                    </button>
                    <button onclick="SR5OmniBuilder.removeListIndex('spells', ${idx})" class="md-icon-btn w-7 h-7 text-xs">X</button>
                  </div>
                </div>
              `;
            }).join("") || '<div class="md-body-sm">No spells learned.</div>'}
          </div>
        </div>

        <!-- ADEPT POWERS (109) + MYSTIC ADEPT PP BUYER -->
        <div class="space-y-2 pt-3 border-t md-divider">
          ${/mystic/i.test(state.selectedTalent || "") ? `
            <div class="md-card-inner p-3 flex items-center justify-between gap-2 text-xs mono">
              <div>
                <div class="font-semibold" style="color: var(--md-tertiary);">Mystic Adept Power Points (5 Karma / PP)</div>
                <div class="md-body-sm">Max purchasable: MAG (${sheet.attrs.MAG?.total || 0} PP)</div>
              </div>
              <div class="flex items-center gap-1.5">
                <button onclick="SR5OmniBuilder.modMysticPP(-1)" class="md-icon-btn w-7 h-7">-</button>
                <span class="w-8 text-center font-bold" style="color: var(--md-tertiary);">${state.mysticPowerPointsBought || 0}</span>
                <button onclick="SR5OmniBuilder.modMysticPP(1)" class="md-icon-btn w-7 h-7">+</button>
              </div>
            </div>
          ` : ''}
          <div class="flex items-center justify-between">
            <div>
              <span class="md-overline block">Adept Powers</span>
              <span class="md-body-sm mono">PP: <b style="color: ${adept.remaining < 0 ? 'var(--md-error)' : 'var(--md-tertiary)'};">${adept.spent} / ${adept.available}</b></span>
            </div>
            <button onclick="SR5OmniBuilder.openCatalog('powers', 'powers', 'Browse 109 Adept Powers')" class="md-btn-tonal py-1 px-3">+ Add Power</button>
          </div>
          <div class="space-y-1.5">
            ${(adept.list || []).map((pw, idx) => {
              const rawEntry = state.powers?.[idx] || {};
              const pDef = window.SR5Registry.getByName("powers", "powers", pw.name || pw.id);
              return `
                <div class="md-card-inner px-3 py-2 flex items-start justify-between gap-2">
                  <div class="flex-1 min-w-0">
                    <div class="text-sm font-semibold">${esc(pw.name)} ${rawEntry.selectedTarget ? `<span style="color: var(--md-tertiary);">[${esc(rawEntry.selectedTarget)}]</span>` : ''} ${pw.hasLevels ? `(R${pw.rating})` : ''}</div>
                    <div class="md-body-sm mono">${pw.pointsCost} PP | ${esc(pw.action)}</div>
                    ${window.SR5OmniBuilder.renderSelectableControl('powers', idx, rawEntry, pDef)}
                  </div>
                  <div class="flex items-center gap-1 shrink-0 mono">
                    ${pw.canWayDiscount ? `
                      <button onclick="SR5OmniBuilder.togglePowerWay(${idx})" class="md-chip ${pw.wayDiscounted ? 'selected' : ''}" style="height:24px; padding:0 8px;" title="Adept Way 50% PP Discount">
                        ${pw.wayDiscounted ? '&#10003; 50% Way' : 'Way 50%?'}
                      </button>
                    ` : ''}
                    ${pw.hasLevels ? `
                      <button onclick="SR5OmniBuilder.modEntryRating('powers', ${idx}, -1)" class="md-icon-btn w-6 h-6 text-xs">-</button>
                      <span class="w-5 text-center text-xs font-bold">${pw.rating}</span>
                      <button onclick="SR5OmniBuilder.modEntryRating('powers', ${idx}, 1)" class="md-icon-btn w-6 h-6 text-xs">+</button>
                    ` : ''}
                    <button onclick="SR5OmniBuilder.removeListIndex('powers', ${idx})" class="md-icon-btn w-7 h-7 text-xs">X</button>
                  </div>
                </div>
              `;
            }).join("") || '<div class="md-body-sm">No adept powers selected.</div>'}
          </div>
        </div>

        <!-- FOCI, SPIRITS, ARTS (18), METAMAGICS (63) & CRITTER POWERS (291) -->
        <div class="space-y-3 pt-3 border-t md-divider">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span class="md-overline block">Foci &amp; Spirits</span>
              <span class="md-body-sm mono">Bonded Force: <b class="${foci.overAddictionRisk ? 'md-badge-error px-1.5' : ''}">${foci.totalBondedForce}/${foci.addictionThreshold}</b></span>
            </div>
            <div class="flex flex-wrap gap-1.5">
              <button onclick="SR5OmniBuilder.addFocus()" class="md-btn-outlined py-1 px-2.5">+ Focus</button>
              <select onchange="SR5OmniBuilder.addTraditionSpirit(this.value); this.value='';" class="md-select py-1 px-2 text-xs">
                <option value="">+ Spirit (${esc(mg.spiritForm || 'Materialization')})...</option>
                ${Object.entries(mg.traditionSpirits || {}).map(([cat, sName]) => `<option value="${esc(sName)}">${esc(cat)}: ${esc(sName)}</option>`).join("")}
              </select>
              <button onclick="SR5OmniBuilder.openArtCatalog()" class="md-btn-outlined py-1 px-2.5">+ Art</button>
              <button onclick="SR5OmniBuilder.openMetamagicCatalog()" class="md-btn-outlined py-1 px-2.5">+ Metamagic</button>
              <button onclick="SR5OmniBuilder.openCritterPowerCatalog()" class="md-btn-outlined py-1 px-2.5">+ Critter Power</button>
            </div>
          </div>
          <div class="space-y-1.5">
            ${foci.list.map((f, idx) => `
              <div class="md-card-inner px-3 py-1.5 flex items-center justify-between text-xs mono">
                <span><b>${esc(f.name)}</b> (${esc(f.type)}, F${f.force} | ${f.karmaCost}K)</span>
                <button onclick="SR5OmniBuilder.removeListIndex('foci', ${idx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
              </div>
            `).join("")}
            ${(mg.spirits || []).map((s, idx) => `
              <div class="md-card-inner px-3 py-1.5 flex items-center justify-between text-xs mono">
                <span><b>${esc(s.name)}</b> (F${s.force} | ${s.services} Svc ${s.bound ? '| Bound' : ''})</span>
                <button onclick="SR5OmniBuilder.removeListIndex('spirits', ${idx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
              </div>
            `).join("")}
            ${(mg.arts || []).map((a, idx) => `
              <div class="md-card-inner px-3 py-1.5 flex items-center justify-between text-xs">
                <span><b style="color: var(--md-tertiary);">Art:</b> ${esc(a.name)}</span>
                <button onclick="SR5OmniBuilder.removeListIndex('arts', ${idx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
              </div>
            `).join("")}
            ${(mg.metamagics || []).map((m, idx) => `
              <div class="md-card-inner px-3 py-1.5 flex items-center justify-between text-xs">
                <span><b>Metamagic:</b> ${esc(m.name)}</span>
                <button onclick="SR5OmniBuilder.removeListIndex('metamagics', ${idx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
              </div>
            `).join("")}
            ${(state.critterPowers || []).map((cp, idx) => `
              <div class="md-card-inner px-3 py-1.5 flex items-center justify-between text-xs">
                <span><b style="color: var(--md-primary);">Critter Power:</b> ${esc(cp.name)}</span>
                <button onclick="SR5OmniBuilder.removeListIndex('critterPowers', ${idx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
              </div>
            `).join("")}
          </div>
        </div>
      </div>

      <!-- COL 2: CYBERDECKS/RCCS, 71 MATRIX PROGRAMS & TECHNOMANCER -->
      <div class="md-card p-5 space-y-5">
        <div>
          <span class="md-overline">Matrix &amp; Resonance</span>
          <h3 class="md-title">Cyberdecks, Programs &amp; Technomancer</h3>
        </div>

        ${isTechnomancer ? `
        <div class="md-card-inner p-3.5 space-y-1">
          <span class="md-overline block">Living Persona (Resonance)</span>
          <div class="md-body-sm">Technomancers access the Matrix via Living Persona; Cyberdeck/RCC selection is hidden.</div>
        </div>
        ` : `
        <div class="md-card-inner p-3.5 space-y-2.5">
          <label class="md-overline block">Active Cyberdeck / RCC (from gear.xml)</label>
          <select onchange="SR5OmniBuilder.selectDeck(this.value)" class="md-select w-full text-xs">
            <option value="">-- Select Cyberdeck or RCC (${allDecks.length} in DB) --</option>
            ${allDecks.map(dk => {
              const arr = window.SR5MagicMatrixMechanics.parseDeckArray ? window.SR5MagicMatrixMechanics.parseDeckArray(dk).join("/") : "--";
              const active = state.cyberdeck?.name === dk.name;
              const rawCost = Number(dk.cost);
              const costText = Number.isFinite(rawCost) ? rawCost.toLocaleString() : esc(dk.cost || "--");
              return `<option value="${esc(dk.name)}" ${active ? 'selected' : ''}>${esc(dk.name)} [DR ${dk.devicerating || dk.rating || 3} | ${arr} | ${costText}&yen;]</option>`;
            }).join("")}
          </select>
          ${hasSelectedDeck ? `
          <div class="flex flex-wrap items-center justify-between gap-2 text-xs mono pt-1">
            <span>Active: <b style="color: var(--md-primary);">${esc(mx.deckModel || state.cyberdeck.name)}</b></span>
            <span>Slots: <b>${mx.runningProgramsCount || 0}/${mx.maxProgramSlots || 3}</b></span>
          </div>
          ` : `<div class="md-body-sm mono pt-1">No Cyberdeck or RCC selected.</div>`}
        </div>
        `}

        <!-- 71 MATRIX PROGRAMS -->
        <div class="space-y-2">
          <div class="flex items-center justify-between">
            <span class="md-overline">Owned Matrix Programs (${(mx.programs || []).length})</span>
            <button onclick="SR5OmniBuilder.openProgramCatalog()" class="md-btn-filled py-1 px-3">+ Browse Programs</button>
          </div>
          <div class="space-y-1.5 max-h-48 overflow-y-auto pr-1">
            ${(mx.programs || []).map((pr, idx) => `
              <div class="md-card-inner px-3 py-2 flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <div class="text-sm font-semibold truncate">${esc(pr.name)}</div>
                  <div class="md-body-sm">${esc(pr.category)}</div>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                  <button onclick="SR5OmniBuilder.toggleProgramRunning(${idx})" class="md-chip ${pr.running ? 'selected' : ''}" style="height: 28px; padding: 0 10px;">
                    ${pr.running ? '&#10003; Running' : 'Loaded'}
                  </button>
                  <button onclick="SR5OmniBuilder.removeListIndex('programs', ${idx})" class="md-icon-btn w-7 h-7 text-xs">X</button>
                </div>
              </div>
            `).join("") || '<div class="md-body-sm">No Matrix programs purchased yet.</div>'}
          </div>
        </div>

        <!-- TECHNOMANCER: COMPLEX FORMS (38), SUBMERSION, ECHOES (29) & SPRITES -->
        <div class="space-y-3 pt-3 border-t md-divider">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span class="md-overline block">Technomancer (Resonance)</span>
              <span class="md-body-sm mono">Fading Resist: <b>${mx.fadingResistancePool || 0}d6</b> | Submersion: <b>G${mx.submersionGrade || 0}</b></span>
            </div>
            <div class="flex items-center gap-1 mono">
              <button onclick="SR5OmniBuilder.modSubmersionGrade(-1)" class="md-icon-btn w-7 h-7">-</button>
              <button onclick="SR5OmniBuilder.modSubmersionGrade(1)" class="md-icon-btn w-7 h-7">+</button>
            </div>
          </div>
          <div class="md-card-inner p-3 space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <span class="md-overline">Technomancer Paragon</span>
              <div class="flex gap-1.5">
                <button onclick="SR5OmniBuilder.openParagonCatalog()" class="md-btn-tonal py-0.5 px-2.5 text-xs">${mx.paragon ? 'Change' : '+ Select'}</button>
                ${mx.paragon ? `<button onclick="SR5OmniBuilder.clearParagon()" class="md-icon-btn w-6 h-6 text-xs">X</button>` : ''}
              </div>
            </div>
            ${mx.paragon ? `
              <div class="text-xs font-semibold" style="color: var(--md-primary);">${esc(mx.paragon.name)} <span class="md-body-sm mono">(${esc(mx.paragon.source)})</span></div>
              <div class="md-body-sm"><b>Adv:</b> ${esc(mx.paragon.advantage)}</div>
              <div class="md-body-sm"><b>Disadv:</b> ${esc(mx.paragon.disadvantage)}</div>
            ` : `<div class="md-body-sm">No Paragon chosen.${mx.stream ? " Stream: " + esc(mx.stream.name) : ""}</div>`}
          </div>
          <div class="flex flex-wrap gap-1.5">
            <button onclick="SR5OmniBuilder.openComplexFormCatalog()" class="md-btn-tonal py-1 px-2.5">+ Complex Form</button>
            <button onclick="SR5OmniBuilder.openEchoCatalog()" class="md-btn-outlined py-1 px-2.5">+ Echo</button>
            <button onclick="SR5OmniBuilder.addSprite()" class="md-btn-outlined py-1 px-2.5">+ Sprite</button>
          </div>
          <div class="space-y-1.5">
            ${(mx.complexForms || []).map((cf, idx) => `
              <div class="md-card-inner px-3 py-1.5 flex items-center justify-between text-xs mono">
                <span><b>${esc(cf.name)}</b> (${esc(cf.target)} | Fade ${esc(cf.fvFormula)} | ${cf.dicePool}d6)</span>
                <button onclick="SR5OmniBuilder.removeListIndex('complexForms', ${idx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
              </div>
            `).join("")}
            ${(mx.sprites || []).map((sp, idx) => `
              <div class="md-card-inner px-3 py-1.5 flex items-center justify-between text-xs mono">
                <span><b>${esc(sp.name)}</b> (L${sp.level} | ${sp.tasks} Tasks)</span>
                <button onclick="SR5OmniBuilder.removeListIndex('sprites', ${idx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
              </div>
            `).join("")}
            ${(mx.echoes || []).map((ec, idx) => `
              <div class="md-card-inner px-3 py-1.5 flex items-center justify-between text-xs">
                <span><b>Echo:</b> ${esc(ec.name)}</span>
                <button onclick="SR5OmniBuilder.removeListIndex('echoes', ${idx})" class="md-icon-btn w-6 h-6 text-xs">X</button>
              </div>
            `).join("")}
          </div>
        </div>
      </div>

      <!-- COL 3: VEHICLES, DRONES & RIGGER COMMAND CONSOLE (RCC) -->
      <div class="md-card p-5 space-y-4">
        <div class="flex items-center justify-between gap-2">
          <div>
            <span class="md-overline">Rigger 5.0 Fleet</span>
            <h3 class="md-title">Vehicles, Drones &amp; RCC</h3>
          </div>
          <div class="flex items-center gap-1.5">
            <button onclick="AppStore.resetSection('vehicles', 'Vehicles & Drones')" class="md-btn-outlined py-1 px-2.5 text-xs">Reset</button>
            <button onclick="SR5OmniBuilder.openCatalog('vehicles', 'vehicles', 'Browse 380 Vehicles & Drones')" class="md-btn-filled">+ Add Vehicle</button>
          </div>
        </div>

        <!-- RIGGER COMMAND CONSOLE (RCC) QUICK PICKER -->
        ${(() => {
          const allRccs = window.SR5Registry.getCollection("gear", "gears").filter(g => /rigger command console/i.test(String(g.category || "")));
          const ownedRccs = [];
          (state.gear || []).forEach((g, gIdx) => {
            const gd = window.SR5Registry.getByName("gear", "gears", g.name || g.id);
            if (gd && /rigger command console/i.test(String(gd.category || ""))) {
              ownedRccs.push({ name: gd.name, dr: parseInt(String(gd.devicerating || gd.rating || g.rating || 3), 10) || 3, gearIdx: gIdx });
            }
          });
          if (state.cyberdeck?.name) {
            const dk = window.SR5Registry.getByName("gear", "gears", state.cyberdeck.name);
            if (dk && /rigger command console/i.test(String(dk.category || ""))) {
              ownedRccs.push({ name: dk.name, dr: parseInt(String(dk.devicerating || dk.rating || 3), 10) || 3, gearIdx: -1 });
            }
          }
          return `
            <div class="md-card-inner p-3.5 space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="md-overline">Rigger Command Console (RCC)</span>
                <select onchange="if(this.value){ SR5OmniBuilder.addRcc(this.value); this.value=''; }" class="md-select text-xs py-1 px-2 max-w-[220px]" aria-label="Add Rigger Command Console">
                  <option value="">+ Add RCC (${allRccs.length})...</option>
                  ${allRccs.map(r => `<option value="${esc(r.name)}">${esc(r.name)} (DR ${esc(r.devicerating || r.rating || '?')} | ${Number(r.cost || 0).toLocaleString()}&yen;)</option>`).join("")}
                </select>
              </div>
              ${ownedRccs.length ? ownedRccs.map(r => `
                <div class="flex items-center justify-between text-xs mono pt-1 border-t md-divider">
                  <span><b style="color: var(--md-primary);">${esc(r.name)}</b> (DR ${r.dr})</span>
                  ${r.gearIdx >= 0 ? `<button onclick="SR5OmniBuilder.removeListIndex('gear', ${r.gearIdx})" class="md-icon-btn w-6 h-6 text-xs" title="Remove RCC">X</button>` : '<span class="md-body-sm">Equipped in Deck slot</span>'}
                </div>
              `).join("") : '<div class="md-body-sm">No RCC owned. Select one above to enable the Play Sheet RCC console.</div>'}
            </div>
          `;
        })()}
        <div class="space-y-2.5">
          ${sheet.computedVehicles.map((v, idx) => `
            <div class="md-card-inner p-3.5 flex items-start justify-between gap-3">
              <div class="min-w-0">
                <div class="text-sm font-semibold truncate">${esc(v.name)}</div>
                <div class="md-body-sm mono mt-1">Hnd ${esc(v.stats.handling)} | Spd ${v.stats.speed} | Bod ${v.stats.body} | Arm ${v.stats.armor} | Pil ${v.stats.pilot} | <b style="color: var(--md-primary);">${v.activePools.pilotPool}d6</b></div>
                ${(v.installedMods?.length > 0) ? `<div class="text-xs mono mt-1" style="color: var(--md-tertiary);">&rarr; ${esc(v.installedMods.map(m => m.name).join(", "))}</div>` : ''}
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <button onclick="SR5Workbench.open('vehicle', ${idx})" class="md-btn-tonal py-1.5 px-3">Mod</button>
                <button onclick="SR5OmniBuilder.removeListIndex('vehicles', ${idx})" class="md-icon-btn text-xs">X</button>
              </div>
            </div>
          `).join("") || '<div class="md-body-sm">No vehicles or drones owned.</div>'}
        </div>
      </div>
    </div>
  `;
};
