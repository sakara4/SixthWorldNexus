/**
 * SIXTH WORLD NEXUS UI - MODULE 3: THE OMNI-BUILDER (M3 SUPPORTING PANE LAYOUT)
 * Strictly follows M3_DESIGN_SPEC.md: Tonal Surfaces, WCAG AAA Color Roles,
 * Inter (90%) + JetBrains Mono (10% tabular-nums), min 12px data size.
 */
window.SR5OmniBuilder = (function() {

  // NIVA1D_HELPER_FN: Renders inline M3 target selector for <selectattribute>, <selectskill>, <selecttext>
  function renderSelectableControl(listKey, idx, entry, dbItem) {
    const b = dbItem?.bonus;
    if (!b || typeof b !== "object") return "";
    const ensureArray = window.SR5Registry.ensureArray;

    // BLOCK1B_BIOCOMPAT_SELECTOR: Cyberware vs Bioware target picker for Biocompatibility
    if (/biocompatibility/i.test(dbItem?.name || "")) {
      const cur = entry.selectedTarget || "Cyberware";
      return `
        <div class="mt-1.5 flex items-center gap-2">
          <span class="md-body-sm">Applies To (-10% Ess):</span>
          <select onchange="SR5OmniBuilder.setEntryTarget('${listKey}', ${idx}, this.value)" class="md-select py-0.5 px-2 text-xs">
            <option value="Cyberware" ${cur === 'Cyberware' ? 'selected' : ''}>Cyberware</option>
            <option value="Bioware" ${cur === 'Bioware' ? 'selected' : ''}>Bioware</option>
          </select>
        </div>
      `;
    }
    if (b.selectattribute) {
      const sa = b.selectattribute;
      let allowed = ["BOD", "AGI", "REA", "STR", "WIL", "LOG", "INT", "CHA", "EDG", "MAG", "RES"];
      if (sa.attribute) allowed = ensureArray(sa.attribute).map(x => String(x).toUpperCase());
      if (sa.excludeattribute) {
        const excl = new Set(ensureArray(sa.excludeattribute).map(x => String(x).toUpperCase()));
        allowed = allowed.filter(a => !excl.has(a));
      }
      const cur = entry.selectedTarget || "";
      return `
        <div class="mt-1.5 flex items-center gap-2">
          <span class="md-body-sm">Target Attr:</span>
          <select onchange="SR5OmniBuilder.setEntryTarget('${listKey}', ${idx}, this.value)" class="md-select py-0.5 px-2 text-xs">
            <option value="">-- Select Attribute --</option>
            ${allowed.map(a => `<option value="${a}" ${cur === a ? 'selected' : ''}>${a}</option>`).join("")}
          </select>
        </div>
      `;
    }

    if (b.selectskill) {
      const ss = b.selectskill;
      let allSk = window.SR5Registry.getCollection("skills", "skills");
      if (ss?.skillcategories?.category) {
        const cats = new Set(ensureArray(ss.skillcategories.category).map(c => String(c).toLowerCase()));
        allSk = allSk.filter(s => cats.has(String(s.category || "").toLowerCase()));
      }
      const cur = entry.selectedTarget || "";
      return `
        <div class="mt-1.5 flex items-center gap-2">
          <span class="md-body-sm">Target Skill:</span>
          <select onchange="SR5OmniBuilder.setEntryTarget('${listKey}', ${idx}, this.value)" class="md-select py-0.5 px-2 text-xs max-w-[180px]">
            <option value="">-- Select Skill --</option>
            ${allSk.map(s => `<option value="${escHtml(s.name)}" ${cur === s.name ? 'selected' : ''}>${escHtml(s.name)}</option>`).join("")}
          </select>
        </div>
      `;
    }

    if ("selecttext" in b || "selectweapon" in b || "selectspell" in b || "selectmentorspirit" in b) {
      const cur = escHtml(entry.selectedTarget || "");
      return `
        <div class="mt-1.5 flex items-center gap-2">
          <span class="md-body-sm">Specify:</span>
          <input type="text" value="${cur}" placeholder="e.g. Silver, Kamikaze, Matrix Action..."
            onchange="SR5OmniBuilder.setEntryTarget('${listKey}', ${idx}, this.value)"
            class="md-input py-0.5 px-2 text-xs flex-1 min-w-[140px]" />
        </div>
      `;
    }

    return "";
  }

  function renderSupportingPane(state, sheet) {
    const b = sheet.budgets;
    const d = sheet.derived;
    const leg = sheet.legality;
    const isPrio = (state.buildMethod === "priority" || state.buildMethod === "sum10");

    const budgetRow = (label, valText, isErr) => `
      <div class="flex items-center justify-between py-1.5 border-b md-divider last:border-b-0">
        <span class="md-body-sm">${label}</span>
        <span class="mono text-xs font-semibold px-2 py-0.5 rounded ${isErr ? 'md-badge-error' : ''}" style="${isErr ? '' : 'color: var(--md-on-surface);'}">${valText}</span>
      </div>
    `;

    return `
      <aside class="w-full xl:w-[340px] 2xl:w-[370px] shrink-0 xl:sticky xl:top-[88px] space-y-4">
        <!-- LIVE BUDGETS CARD -->
        <div class="md-card p-4 space-y-2">
          <div class="flex items-center justify-between pb-1">
            <span class="md-overline">Live Budgets</span>
            <span class="mono text-xs font-semibold" style="color: var(--md-primary);">${state.careerMode ? 'CAREER' : 'CHARGEN'}</span>
          </div>
          <div>
            ${isPrio ? budgetRow("Attribute Points", `${b.attrPoints.remaining} / ${b.attrPoints.available}`, b.attrPoints.remaining < 0) : ''}
            ${isPrio ? budgetRow("Special Points", `${b.specialPoints.remaining} / ${b.specialPoints.available}`, b.specialPoints.remaining < 0) : ''}
            ${isPrio ? budgetRow("Active Skill Points", `${b.skillPoints.remaining} / ${b.skillPoints.available}`, b.skillPoints.remaining < 0) : ''}
            ${isPrio ? budgetRow("Skill Group Points", `${b.skillGroupPoints.remaining} / ${b.skillGroupPoints.available}`, b.skillGroupPoints.remaining < 0) : ''}
            ${budgetRow("Knowledge Free Pts", `${b.knowledgePoints.remaining} / ${b.knowledgePoints.available}`, b.knowledgePoints.remaining < 0)}
            ${budgetRow("Contacts Free (CHAx3)", `${b.contactPoints.remaining} / ${b.contactPoints.available}`, false)}
            ${(b.karma.metagenic?.budget > 0) ? budgetRow("SURGE Metagenic Pool", `+${b.karma.metagenic.pos} / -${b.karma.metagenic.neg} (Max ${b.karma.metagenic.budget})`, b.karma.metagenic.pos > b.karma.metagenic.budget || b.karma.metagenic.neg > b.karma.metagenic.budget) : ''}
            ${budgetRow("Karma Remaining", `${b.karma.remainingKarma} K`, b.karma.remainingKarma < 0)}
            ${budgetRow("Nuyen Remaining", `${b.nuyen.remaining.toLocaleString()}&yen;`, b.nuyen.remaining < 0)}
            ${budgetRow("Essence", `${sheet.essence.toFixed(2)} / 6.00`, sheet.essence <= 0)}
          </div>
        </div>

        <!-- DERIVED SNAPSHOT (COLLAPSIBLE HUD FOLD) -->
        <details class="swn-hud-fold">
          <summary class="swn-hud-fold-sum">
            <span class="swn-fold-left"><span class="swn-fold-chevron">&gt;</span><span>Derived Snapshot</span></span>
            <span class="swn-fold-meta">Init ${d.initiative.display} &middot; Soak ${d.soakPool}d6</span>
          </summary>
          <div class="swn-hud-fold-body space-y-3">
            <div class="grid grid-cols-2 gap-2">
              <div class="md-card-inner p-2.5">
                <div class="md-body-sm">Initiative</div>
                <div class="mono text-sm font-bold" style="color: var(--md-primary);">${d.initiative.display}</div>
              </div>
              <div class="md-card-inner p-2.5">
                <div class="md-body-sm">Armor / Soak</div>
                <div class="mono text-sm font-bold" style="color: var(--md-tertiary);">${d.armor.total} / ${d.soakPool}d6</div>
              </div>
              <div class="md-card-inner p-2.5">
                <div class="md-body-sm">Dodge / Full Def</div>
                <div class="mono text-sm font-bold">${d.defensePool} / ${d.fullDefensePool}d6</div>
              </div>
              <div class="md-card-inner p-2.5">
                <div class="md-body-sm">Limits (P/M/S/A)</div>
                <div class="mono text-sm font-bold">${d.limits.Physical} / ${d.limits.Mental} / ${d.limits.Social} / ${d.limits.Astral}</div>
              </div>
              <!-- NIVA2A_SUPPORT_SNAPSHOT -->
              <div class="md-card-inner p-2.5">
                <div class="md-body-sm">Move (Walk/Run)</div>
                <div class="mono text-xs font-bold">${d.movement?.display || '--'}</div>
              </div>
              <div class="md-card-inner p-2.5">
                <div class="md-body-sm">VR / Astral Init</div>
                <div class="mono text-xs font-bold">Hot ${d.initiatives?.matrixHot || '--'} | Ast ${d.initiatives?.astral || '--'}</div>
              </div>
            </div>
            ${(d.conditionalLimits && d.conditionalLimits.length > 0) ? `
              <div class="pt-2 border-t md-divider space-y-1">
                <span class="md-overline block">Conditional Limits</span>
                ${d.conditionalLimits.map(cl => `<div class="text-xs mono" style="color: var(--md-primary);">+${cl.value} ${escHtml(cl.limit)} (${escHtml((window.fmtXmlText || (s=>s))(cl.source))})</div>`).join("")}
              </div>
            ` : ''}
          </div>
        </details>

        <!-- LEGALITY VALIDATOR CARD -->
        <div class="md-card p-4 space-y-2.5">
          <div class="flex items-center justify-between">
            <span class="md-overline">Rule Validation</span>
            <span class="text-xs font-semibold px-2.5 py-0.5 rounded-full ${leg.isLegal ? 'md-badge-primary' : 'md-badge-error'}">
              ${leg.isLegal ? 'LEGAL' : `${leg.errors.length} ERROR(S)`}
            </span>
          </div>
          ${(leg.errors.length === 0 && leg.warnings.length === 0) ? `
            <div class="md-body-sm" style="color: var(--md-primary);">All SR5 creation rules, budgets &amp; availability caps satisfied.</div>
          ` : `
            <div class="space-y-1.5">
              ${leg.errors.map(e => {
                const m = String(e || "").match(/^\[([A-Z0-9_]+)\]\s*(.*)$/);
                const code = m ? m[1] : "";
                const msg = m ? m[2] : String(e || "");
                return `<div class="md-badge-error px-2.5 py-1.5 text-xs font-medium leading-snug" ${code ? `title="Rule code: ${escAttr(code)}"` : ""}>${escHtml(msg)}</div>`;
              }).join("")}
              ${leg.warnings.map(w => {
                const m = String(w || "").match(/^\[([A-Z0-9_]+)\]\s*(.*)$/);
                const code = m ? m[1] : "";
                const msg = m ? m[2] : String(w || "");
                return `<div class="md-badge-tertiary px-2.5 py-1.5 text-xs font-medium leading-snug" ${code ? `title="Rule code: ${escAttr(code)}"` : ""}>${escHtml(msg)}</div>`;
              }).join("")}
            </div>
          `}
        </div>
        ${window.SR5BuildAdvisor ? window.SR5BuildAdvisor.renderSupportingCard(state, sheet) : ""}
      </aside>
    `;
  }

  function render(state, sheet, activeTab) {
    const cap = window.SR5ChargenSystems.getAvailabilityCap(state);
    return `
      <div class="flex flex-col xl:flex-row gap-6 items-start">
        <!-- MAIN FLUID WORKSPACE -->
        <div class="flex-1 min-w-0 w-full space-y-5">
          <!-- COMPACT SETTINGS BAR -->
          <div class="md-card p-4 flex flex-wrap items-end justify-between gap-4">
            <div class="flex flex-wrap items-end gap-3">
              <div>
                <label class="md-overline block mb-1">Runner Alias</label>
                <div class="flex items-center gap-2">
                  <input type="text" value="${escHtml(state.name)}" onchange="SR5OmniBuilder.setName(this.value)" class="md-input font-semibold w-56" />
                  <button onclick="AppStore.resetWholeCharacter()" class="md-btn-outlined py-1.5 px-3" title="Reset entire character">Reset Char</button>
                <button onclick="AppStore.deleteWithConfirm('${escAttr(state.uid)}')" class="md-btn-error" title="Delete Character">Delete</button>
                </div>
              </div>
              <div>
                <label class="md-overline block mb-1">Creation System</label>
                <select onchange="SR5OmniBuilder.setBuildMethod(this.value)" class="md-select font-medium">
                  <option value="priority" ${state.buildMethod === 'priority' ? 'selected' : ''}>Standard Priority (A-E)</option>
                  <option value="sum10" ${state.buildMethod === 'sum10' ? 'selected' : ''}>Sum-to-Ten (10 Pts)</option>
                  <option value="karma" ${state.buildMethod === 'karma' ? 'selected' : ''}>Point Buy (800 Karma)</option>
                  <option value="lifemodules" ${state.buildMethod === 'lifemodules' ? 'selected' : ''}>Life Modules (750 Karma)</option>
                </select>
              </div>
              <div>
                <label class="md-overline block mb-1">Gameplay Level</label>
                <select onchange="SR5OmniBuilder.setGameplayLevel(this.value)" class="md-select font-medium">
                  <option value="Standard" ${state.gameplayLevel === 'Standard' ? 'selected' : ''}>Established Runner (450k&yen; | Avail 12)</option>
                  <option value="Prime Runner" ${state.gameplayLevel === 'Prime Runner' ? 'selected' : ''}>Prime Runner (500k&yen; | Avail 15)</option>
                  <option value="Street Level" ${state.gameplayLevel === 'Street Level' ? 'selected' : ''}>Street Level (75k&yen; | Avail 10)</option>
                </select>
              </div>
            </div>

            <!-- NIVA1C_BOOKS_BTN -->
            <div class="flex flex-wrap items-end gap-2">
              <div>
                <label class="md-overline block mb-1">Sourcebooks</label>
                <button onclick="SR5OmniBuilder.openBooksModal()" class="md-btn-outlined">
                  Books (${63 - (state.disabledBooks?.length || 0)}/63)
                </button>
              </div>
              <div>
                <label class="md-overline block mb-1">Purchasing Mode</label>
                <button onclick="SR5OmniBuilder.toggleCareerMode()" class="${state.careerMode ? 'md-btn-filled' : 'md-btn-tonal'}">
                  ${state.careerMode ? 'In-Game / Career (No Avail Cap)' : `Chargen Mode (Max Avail ${cap || 12})`}
                </button>
              </div>
            </div>
          </div>

          <!-- M3 PRIMARY TABS -->
          <div class="md-tabs">
            ${[
              { id: "heritage", label: "1. Heritage" },
              { id: "attributes", label: "2. Attributes & Qualities" },
              { id: "skills", label: "3. Skills" },
              { id: "augs", label: "4. Augmentations" },
              { id: "gear", label: "5. Gear & Contacts" },
              { id: "magic_vehicles", label: "6. Magic, Matrix & Rigging" },
              { id: "career", label: "7. Career" }
            ].map(t => `
              <button onclick="AppStore.setBuilderTab('${t.id}')" class="md-tab ${activeTab === t.id ? 'active' : ''}">${t.label}</button>
            `).join("")}
          </div>

          <!-- ACTIVE TAB WORKSPACE -->
          <div>
            ${activeTab === "heritage" ? window.SR5BuilderTabs.heritage(state, sheet) : ""}
            ${activeTab === "attributes" ? window.SR5BuilderTabs.attributes(state, sheet) : ""}
            ${activeTab === "skills" ? window.SR5BuilderTabs.skills(state, sheet) : ""}
            ${activeTab === "augs" ? window.SR5BuilderTabs.augs(state, sheet) : ""}
            ${activeTab === "gear" ? window.SR5BuilderTabs.gear(state, sheet) : ""}
            ${activeTab === "magic_vehicles" ? window.SR5BuilderTabs.magic_vehicles(state, sheet) : ""}
            ${activeTab === "career" ? window.SR5BuilderTabs.career(state, sheet) : ""}
          </div>
        </div>

        <!-- RIGHT: PERSISTENT M3 SUPPORTING PANE -->
        ${renderSupportingPane(state, sheet)}
      </div>
    `;
  }

  // TAB 1 delegated to ui/builder_tabs/tab_heritage.js (window.SR5BuilderTabs.heritage)

  // TAB 2 delegated to ui/builder_tabs/tab_attributes.js (window.SR5BuilderTabs.attributes)

  // TAB 3 delegated to ui/builder_tabs/tab_skills.js (window.SR5BuilderTabs.skills)

  // TAB 4 delegated to ui/builder_tabs/tab_augs.js (window.SR5BuilderTabs.augs)

  // TAB 5 delegated to ui/builder_tabs/tab_gear.js (window.SR5BuilderTabs.gear)

  // TAB 6 delegated to ui/builder_tabs/tab_magic_vehicles.js (window.SR5BuilderTabs.magic_vehicles)

  // ETAPP_C2A_HANDLERS
  function openParagonCatalog() { window.SR5CatalogModal.open({ domain: "paragons", collection: "mentors", title: "Technomancer Paragons (Kill Code)", onSelect: (item) => AppStore.update(c => { c.paragon = item.name; }) }); }
  function clearParagon() { AppStore.update(c => { c.paragon = null; }); }
  function toggleArmorStacked(idx) { AppStore.update(c => { if (c.armors?.[idx]) c.armors[idx].stacked = !c.armors[idx].stacked; }); }
  function openMentorCatalog() { window.SR5CatalogModal.open({ domain: "mentors", collection: "mentors", title: "Mentor Spirits", onSelect: (item) => AppStore.update(c => { c.mentorSpirit = item.name; }) }); }
  function clearMentor() { AppStore.update(c => { c.mentorSpirit = null; }); }
  function modInitiateGrade(d) { AppStore.update(c => { c.initiateGrade = Math.max(0, (c.initiateGrade || 0) + d); }); }
  function openCritterPowerCatalog() {
    window.SR5CatalogModal.open({
      domain: "critterpowers",
      collection: "powers",
      title: "Critter, Infected & Shapeshifter Powers",
      onSelect: (item) => AppStore.update(c => {
        c.critterPowers = c.critterPowers || [];
        c.critterPowers.push({ id: item.id, name: item.name });
      })
    });
  }
  function setBio(field, val) {
    AppStore.update(c => {
      c.bio = c.bio || {};
      c.bio[field] = val;
    });
  }
  function toggleBool(key) { AppStore.update(c => { c[key] = !c[key]; }); }
  function toggleSpellFetish(idx) { AppStore.update(c => { if (c.spells?.[idx]) c.spells[idx].fetish = !c.spells[idx].fetish; }); }
  function togglePowerWay(idx) { AppStore.update(c => { if (c.powers?.[idx]) c.powers[idx].wayDiscount = !c.powers[idx].wayDiscount; }); }
  function openArtCatalog() { window.SR5CatalogModal.open({ domain: "metamagic", collection: "arts", title: "High Magical Arts (Street Grimoire)", onSelect: (item) => AppStore.update(c => { (c.arts = c.arts || []).push({ id: item.id, name: item.name }); }) }); }
  function addTraditionSpirit(sName) {
    if (!sName) return;
    window.SR5BuilderModals.openFormModal({
      title: `Summon ${sName}`,
      subtitle: "CONJURING // TRADITION SPIRIT",
      fields: [
        { key: "force", label: "Spirit Force (1-12)", type: "number", min: 1, max: 12, value: 6 },
        { key: "services", label: "Services Owed", type: "number", min: 1, max: 20, value: 3 }
      ],
      onSubmit: (v) => AppStore.update(c => { (c.spirits = c.spirits || []).push({ name: sName, force: v.force, services: v.services, bound: false }); })
    });
  }
  function openMetamagicCatalog() { window.SR5CatalogModal.open({ domain: "metamagic", collection: "metamagics", title: "Metamagics", onSelect: (item) => AppStore.update(c => { (c.metamagics = c.metamagics || []).push({ id: item.id, name: item.name }); }) }); }
  function addFocus() {
    window.SR5BuilderModals.openFormModal({
      title: "Add & Bond Magical Focus",
      subtitle: "ENCHANTING & FOCI",
      fields: [
        { key: "name", label: "Focus Type / Name", type: "select", options: ["Power Focus", "Weapon Focus", "Spellcasting Focus", "Summoning Focus", "Sustaining Focus", "Qi Focus", "Counterspelling Focus"], value: "Power Focus" },
        { key: "force", label: "Force (1-12)", type: "number", min: 1, max: 12, value: 2 }
      ],
      onSubmit: (v) => { if (v.name) AppStore.update(c => { (c.foci = c.foci || []).push({ name: v.name, type: v.name, force: v.force, karmaMult: 3, bonded: true, active: true }); }); }
    });
  }
  function addSpirit() {
    window.SR5BuilderModals.openFormModal({
      title: "Summon Spirit",
      subtitle: "CONJURING // CUSTOM SPIRIT",
      fields: [
        { key: "name", label: "Spirit Type", type: "text", value: "Spirit of Fire", placeholder: "e.g. Spirit of Fire, Spirit of Man" },
        { key: "force", label: "Force (1-12)", type: "number", min: 1, max: 12, value: 6 },
        { key: "services", label: "Services", type: "number", min: 1, max: 20, value: 3 }
      ],
      onSubmit: (v) => { if (v.name) AppStore.update(c => { (c.spirits = c.spirits || []).push({ name: v.name, force: v.force, services: v.services, bound: false }); }); }
    });
  }
  function selectDeck(deckName) {
    if (!deckName) return;
    const dk = window.SR5Registry.getByName("gear", "gears", deckName);
    if (!dk) return;
    const arr = window.SR5MagicMatrixMechanics.parseDeckArray ? window.SR5MagicMatrixMechanics.parseDeckArray(dk) : [6, 5, 4, 3];
    const dr = parseInt(String(dk.devicerating || dk.rating || 3), 10) || 3;
    const isRcc = /rigger command console/i.test(String(dk.category || ""));
    AppStore.update(c => {
      c.cyberdeck = { active: true, name: dk.name, model: `${dk.name} (DR ${dr})`, assignment: { attack: arr[0], sleaze: arr[1], dataProc: arr[2], firewall: arr[3], deviceRating: dr }, overwatchScore: c.cyberdeck?.overwatchScore || 0 };
      if (isRcc) {
        const prevNoise = c.rccConfig?.noiseReduction;
        c.rccConfig = { ...(c.rccConfig || {}), name: dk.name, deviceRating: dr, noiseReduction: prevNoise != null ? Math.min(dr, prevNoise) : Math.ceil(dr / 2) };
      }
    });
  }
  function addRcc(rccName) {
    if (!rccName) return;
    const item = window.SR5Registry.getByName("gear", "gears", rccName);
    if (!item) return;
    const dr = parseInt(String(item.devicerating || item.rating || 3), 10) || 3;
    AppStore.update(c => {
      c.gear = c.gear || [];
      c.gear.push({ id: item.id || item.name, name: item.name, qty: 1, rating: dr });
      const prevNoise = c.rccConfig?.noiseReduction;
      c.rccConfig = { ...(c.rccConfig || {}), name: item.name, deviceRating: dr, noiseReduction: prevNoise != null ? Math.min(dr, prevNoise) : Math.ceil(dr / 2) };
    });
  }
  function openProgramCatalog() { window.SR5CatalogModal.open({ domain: "programs", collection: "programs", title: "Matrix Programs", onSelect: (item) => AppStore.update(c => { (c.programs = c.programs || []).push({ id: item.id, name: item.name, running: true }); }) }); }
  function toggleProgramRunning(idx) { AppStore.update(c => { if (c.programs?.[idx]) c.programs[idx].running = !c.programs[idx].running; }); }
  function openComplexFormCatalog() { window.SR5CatalogModal.open({ domain: "complexforms", collection: "complexforms", title: "Technomancer Complex Forms", onSelect: (item) => AppStore.update(c => { (c.complexForms = c.complexForms || []).push({ id: item.id, name: item.name }); }) }); }
  function modSubmersionGrade(d) { AppStore.update(c => { c.submersionGrade = Math.max(0, (c.submersionGrade || 0) + d); }); }
  function openEchoCatalog() { window.SR5CatalogModal.open({ domain: "echoes", collection: "echoes", title: "Technomancer Echoes", onSelect: (item) => AppStore.update(c => { (c.echoes = c.echoes || []).push({ id: item.id, name: item.name }); }) }); }
  function addSprite() {
    window.SR5BuilderModals.openFormModal({
      title: "Compile / Register Sprite",
      subtitle: "RESONANCE // COMPILE SPRITE",
      fields: [
        { key: "name", label: "Sprite Type", type: "select", options: ["Crack Sprite", "Courier Sprite", "Data Sprite", "Fault Sprite", "Machine Sprite", "Companion Sprite", "Generalist Sprite"], value: "Crack Sprite" },
        { key: "level", label: "Level (1-12)", type: "number", min: 1, max: 12, value: 6 },
        { key: "tasks", label: "Tasks Owed", type: "number", min: 1, max: 20, value: 3 }
      ],
      onSubmit: (v) => { if (v.name) AppStore.update(c => { (c.sprites = c.sprites || []).push({ name: v.name, level: v.level, tasks: v.tasks, registered: true }); }); }
    });
  }

  // TAB 7 delegated to ui/builder_tabs/tab_career.js (window.SR5BuilderTabs.career)

  function lockIntoCareerMode() {
    AppStore.update(c => {
      c.careerMode = true;
      c.careerLedger = c.careerLedger || [];
      if (c.careerLedger.length === 0) {
        c.careerLedger.push({
          date: new Date().toISOString().slice(0, 10),
          note: "Character Created -- Entered Career Mode",
          karma: 0,
          nuyen: 0
        });
      }
    });
  }

  function unlockCreateMode() {
    AppStore.update(c => { c.careerMode = false; });
  }

  function addLedgerEntry() {
    const dt = document.getElementById("ledger-date")?.value?.trim() || new Date().toISOString().slice(0, 10);
    const note = document.getElementById("ledger-note")?.value?.trim() || "Session Log";
    const karma = parseInt(document.getElementById("ledger-karma")?.value || "0", 10) || 0;
    const nuyen = parseInt(document.getElementById("ledger-nuyen")?.value || "0", 10) || 0;
    AppStore.update(c => {
      c.careerLedger = c.careerLedger || [];
      c.careerLedger.unshift({ date: dt, note, karma, nuyen });
    });
  }

  function modReputation(field, delta) {
    AppStore.update(c => {
      c[field] = Math.max(0, Number(c[field] || 0) + delta);
    });
  }

  // NIVA1C_BOOKS_MODAL_LOGIC: M3 Sourcebook Filter Modal (63 Books)
  // Delegated to ui/builder_extra_modals.js (window.SR5BuilderExtraModals)
  function openBooksModal() { return window.SR5BuilderExtraModals.openBooksModal(); }
  function closeBooksModal() { return window.SR5BuilderExtraModals.closeBooksModal(); }
  function onBookSearch(q) { return window.SR5BuilderExtraModals.onBookSearch(q); }
  function setBookPreset(p) { return window.SR5BuilderExtraModals.setBookPreset(p); }
  function toggleBookCode(c) { return window.SR5BuilderExtraModals.toggleBookCode(c); }

  function setEntryTarget(listKey, idx, targetVal) {
    AppStore.update(c => {
      if (c[listKey]?.[idx]) c[listKey][idx].selectedTarget = targetVal;
    });
  }

  // NIVA1D_CLAMP_MOD_ENTRY_RATING: Strictly clamp quality & power ratings at their individual maxRating
  function modEntryRating(listKey, idx, delta) {
    AppStore.update(c => {
      const entry = c[listKey]?.[idx];
      if (!entry) return;
      let maxR = 12;
      if (listKey === "qualities" && window.SR5QualityMechanics) {
        const qDef = window.SR5Registry.getByName("qualities", "qualities", entry.name || entry.id);
        maxR = window.SR5QualityMechanics.getMaxRating(qDef);
      } else if (listKey === "powers") {
        const pDef = window.SR5Registry.getByName("powers", "powers", entry.name || entry.id);
        maxR = Number(pDef?.limit) > 1 ? Number(pDef.limit) : 6;
      } else if (listKey === "gear") {
        const gDef = window.SR5Registry.getByName("gear", "gears", entry.name || entry.id);
        maxR = Math.max(1, Number(gDef?.rating) || Number(gDef?.maxrating) || 12);
      }
      entry.rating = Math.max(1, Math.min(maxR, Number(entry.rating || 1) + delta));
    });
  }

  function setName(v) { AppStore.update(c => { c.name = v; }); }
  function setBuildMethod(v) { AppStore.update(c => { c.buildMethod = v; }); }
  function setGameplayLevel(v) { AppStore.update(c => { c.gameplayLevel = v; }); }
  function toggleCareerMode() { AppStore.update(c => { c.careerMode = !c.careerMode; }); }
  function setPriority(cat, letter) { AppStore.update(c => { c.priorities[cat] = letter; }); }
  function setMetatype(m) { AppStore.update(c => { c.metatype = m; }); }
  function setTalent(t) { AppStore.update(c => { c.selectedTalent = t; c.talentFreeSkills = []; c.talentFreeSkillGroup = ""; }); }
  function setTalentFreeSkill(slotIdx, skillName) { AppStore.update(c => { c.talentFreeSkills = c.talentFreeSkills || []; c.talentFreeSkills[slotIdx] = skillName; }); }
  function setTalentFreeGroup(grpName) { AppStore.update(c => { c.talentFreeSkillGroup = grpName; }); }
  function setTradition(tr) { AppStore.update(c => { c.tradition = tr; }); }
  function ensureLifestylesArr(c) {
    if (!Array.isArray(c.lifestyles) || c.lifestyles.length === 0) {
      c.lifestyles = c.lifestyle ? [{ ...c.lifestyle }] : [{ name: "Low", months: 1, qualities: [] }];
    }
    return c.lifestyles;
  }
  function addLifestyle() { AppStore.update(c => { ensureLifestylesArr(c).push({ name: "Bolt Hole", months: 1, qualities: [] }); }); }
  function removeLifestyleAt(lIdx) { AppStore.update(c => { const arr = ensureLifestylesArr(c); if (arr.length > 1) arr.splice(lIdx, 1); }); }
  function setLifestyleAt(lIdx, lfName) { AppStore.update(c => { const arr = ensureLifestylesArr(c); if (arr[lIdx]) { arr[lIdx].name = lfName; delete arr[lIdx].comforts; delete arr[lIdx].neighborhood; delete arr[lIdx].security; } }); }
  function modLifestyleTier(lIdx, tierKey, delta) {
    AppStore.update(c => {
      const arr = ensureLifestylesArr(c), lf = arr[lIdx];
      if (!lf) return;
      const sheet = window.SR5Calculator.compute(c);
      const t = sheet.lifestylesDetails?.[lIdx]?.tiers?.[tierKey];
      if (!t) return;
      lf[tierKey] = Math.max(t.min, Math.min(t.max, t.val + delta));
    });
  }
  function modLifestyleMonthsAt(lIdx, d) { AppStore.update(c => { const arr = ensureLifestylesArr(c); if (arr[lIdx]) arr[lIdx].months = Math.max(1, Math.min(24, Number(arr[lIdx].months || 1) + d)); }); }
  function openLifestyleQualityCatalogAt(lIdx) {
    window.SR5CatalogModal.open({
      domain: "lifestyles", collection: "qualities", title: "Lifestyle Qualities",
      onSelect: (item) => AppStore.update(c => { const arr = ensureLifestylesArr(c); if (arr[lIdx]) { arr[lIdx].qualities = arr[lIdx].qualities || []; arr[lIdx].qualities.push({ id: item.id, name: item.name }); } })
    });
  }
  function removeLifestyleQualityAt(lIdx, qIdx) { AppStore.update(c => { ensureLifestylesArr(c)[lIdx]?.qualities?.splice(qIdx, 1); }); }
  function setEssenceHole(val) {
    AppStore.update(c => { c.essenceHole = Math.max(0, Math.min(5.99, parseFloat(val) || 0)); });
  }
  function cycleSpellForm(idx) {
    const forms = ["Spell", "Alchemy Prep", "Ritual"];
    AppStore.update(c => {
      const sp = c.spells?.[idx];
      if (!sp) return;
      const curIdx = forms.indexOf(sp.castForm || "Spell");
      sp.castForm = forms[(curIdx + 1) % forms.length];
    });
  }
  // NIVA1_POLISH_K2N_CLAMP_AND_GENEWARE
  function modKarmaToNuyen(d) {
    AppStore.update(c => {
      const hasBornRich = (c.qualities || []).some(q => /born rich/i.test(q.name || ""));
      const maxK = c.careerMode ? 9999 : ((c.buildMethod === "priority" || c.buildMethod === "sum10") ? (hasBornRich ? 40 : 10) : 200);
      c.karmaToNuyen = Math.max(0, Math.min(maxK, (c.karmaToNuyen || 0) + d));
    });
  }
  function canIncreaseAttr(c, key, isSpec) {
    if (!window.SR5Calculator || typeof window.SR5Calculator.compute !== "function") return true;
    const sheet = window.SR5Calculator.compute(c);
    const a = sheet?.attrs?.[key];
    if (!a) return true;
    const curVal = isSpec ? Number(a.total || 0) : Number(a.nat || 0);
    const maxVal = Number(a.max ?? 6);
    if (maxVal <= 0) {
      window.SR5Toast?.warn(`${key} is not available for the selected Talent/Metatype.`);
      return false;
    }
    if (curVal >= maxVal) {
      window.SR5Toast?.warn(`${key} is already at its natural maximum (${maxVal}).`);
      return false;
    }
    return true;
  }

  function modAttr(key, d, isSpec) {
    AppStore.update(c => {
      if (d > 0 && !canIncreaseAttr(c, key, isSpec)) return;
      const b = isSpec ? (c.specSpent = c.specSpent || {}) : (c.attrSpent = c.attrSpent || {});
      b[key] = Math.max(0, (b[key] || 0) + d);
    });
  }

  function modAttrKarma(key, d, isSpec) {
    AppStore.update(c => {
      if (d > 0 && !canIncreaseAttr(c, key, isSpec)) return;
      const b = isSpec ? (c.specKarmaSpent = c.specKarmaSpent || {}) : (c.attrKarmaSpent = c.attrKarmaSpent || {});
      b[key] = Math.max(0, (b[key] || 0) + d);
    });
  }
  function getSkillGroupForName(name) {
    const allSkills = window.SR5Registry?.getCollection ? (window.SR5Registry.getCollection("skills", "skills") || []) : [];
    const hit = allSkills.find(s => String(s?.name || "").toLowerCase() === String(name || "").toLowerCase());
    if (hit?.skillgroup) return Array.isArray(hit.skillgroup) ? hit.skillgroup[0] : hit.skillgroup;
    return null;
  }
  function getChargenSkillCap(c, name) {
    const hasAptitude = (c.qualities || []).some(q => {
      if (!/aptitude/i.test(String(q?.name || ""))) return false;
      const target = String(q?.selectedTarget || q?.extra || "").trim().toLowerCase();
      return !target || target === String(name || "").toLowerCase();
    });
    return hasAptitude ? 7 : 6;
  }
  function checkChargenSkillGuardrail(c, name, d) {
    if (c.careerMode || d <= 0) return true;
    const grpName = getSkillGroupForName(name);
    const grpRank = grpName ? (Number(c.skillGroups?.[grpName] || 0) + Number(c.skillGroupKarma?.[grpName] || 0)) : 0;
    if (grpRank > 0) {
      window.SR5Toast?.warn(`Cannot raise "${name}" individually while "${grpName}" Skill Group (R${grpRank}) is active in Chargen.`);
      return false;
    }
    const curTotal = Number(c.skills?.[name] || 0) + Number(c.skillKarma?.[name] || 0) + grpRank;
    const cap = getChargenSkillCap(c, name);
    if (curTotal + d > cap) {
      window.SR5Toast?.warn(`Chargen skill rating cap for "${name}" is ${cap}${cap === 6 ? " (7 with Aptitude)" : ""}.`);
      return false;
    }
    return true;
  }
  function modSkillKarma(name, d) {
    AppStore.update(c => {
      if (!checkChargenSkillGuardrail(c, name, d)) return;
      c.skillKarma = c.skillKarma || {};
      c.skillKarma[name] = Math.max(0, Math.min(12, (c.skillKarma[name] || 0) + d));
    });
  }
  function toggleSkillSpecKarma(name) { AppStore.update(c => { c.skillSpecKarma = c.skillSpecKarma || {}; c.skillSpecKarma[name] = !c.skillSpecKarma[name]; }); }
  function modSkillGroupKarma(grp, d) { AppStore.update(c => { c.skillGroupKarma = c.skillGroupKarma || {}; c.skillGroupKarma[grp] = Math.max(0, Math.min(6, (c.skillGroupKarma[grp] || 0) + d)); }); }
  function modMysticPP(d) { AppStore.update(c => { c.mysticPowerPointsBought = Math.max(0, Math.min(12, (c.mysticPowerPointsBought || 0) + d)); }); }
  function modSkill(name, d) {
    AppStore.update(c => {
      if (!checkChargenSkillGuardrail(c, name, d)) return;
      c.skills = c.skills || {};
      c.skills[name] = Math.max(0, Math.min(12, (c.skills[name] || 0) + d));
    });
  }
  function setSkillSpec(name, specVal) { AppStore.update(c => { c.skillSpecs = c.skillSpecs || {}; if (specVal) c.skillSpecs[name] = specVal; else delete c.skillSpecs[name]; }); }
  function modSkillGroup(grp, d) { AppStore.update(c => { c.skillGroups = c.skillGroups || {}; c.skillGroups[grp] = Math.max(0, Math.min(6, (c.skillGroups[grp] || 0) + d)); }); }
  function addCustomKnowledge() {
    window.SR5BuilderModals.openFormModal({
      title: "Add Custom Knowledge or Language",
      subtitle: "KNOWLEDGE & LANGUAGES",
      fields: [
        { key: "name", label: "Skill / Language Name", type: "text", value: "", placeholder: "e.g. Seattle Street Gangs, Sperethiel" },
        { key: "category", label: "Category", type: "select", options: ["Interest", "Street", "Academic", "Professional", "Language"], value: "Interest" },
        { key: "rating", label: "Initial Rating (1-6)", type: "number", min: 1, max: 6, value: 3 }
      ],
      onSubmit: (v) => { if (v.name) AppStore.update(c => { (c.knowledgeSkills = c.knowledgeSkills || []).push({ name: v.name, category: v.category, rating: v.rating }); }); }
    });
  }
  function openKnowledgeCatalog() { window.SR5CatalogModal.open({ domain: "skills", collection: "knowledgeskills", title: "Pre-Made Knowledge Skills", defaultRating: 3, onSelect: (item, opts) => AppStore.update(c => { (c.knowledgeSkills = c.knowledgeSkills || []).push({ name: item.name, category: item.category || "Interest", rating: opts.rating || 3 }); }) }); }
  function modKnowledge(idx, d) { AppStore.update(c => { if (c.knowledgeSkills?.[idx]) c.knowledgeSkills[idx].rating = Math.max(1, Math.min(12, c.knowledgeSkills[idx].rating + d)); }); }
  function openLifeModuleCatalog() { window.SR5CatalogModal.open({ domain: "lifemodules", collection: "modules", title: "Run Faster Life Modules", onSelect: (item) => AppStore.update(c => { c.buildMethod = "lifemodules"; (c.lifeModules = c.lifeModules || []).push({ id: item.id, name: item.name, versionName: null }); }) }); }
  function setLifeModuleVersion(idx, ver) { AppStore.update(c => { if (c.lifeModules?.[idx]) { if (typeof c.lifeModules[idx] === "string") c.lifeModules[idx] = { id: c.lifeModules[idx], versionName: ver }; else c.lifeModules[idx].versionName = ver; } }); }
  function openMartialArtsCatalog() { window.SR5CatalogModal.open({ domain: "martialarts", collection: "martialarts", title: "Run & Gun Martial Arts Styles", onSelect: (item) => AppStore.update(c => { (c.martialArts = c.martialArts || []).push({ id: item.id, name: item.name, techniques: [] }); }) }); }
  function addContact() {
    window.SR5BuilderModals.openFormModal({
      title: "Add Runner Contact",
      subtitle: "SOCIAL NETWORK // CONTACT",
      fields: [
        { key: "name", label: "Contact Name", type: "text", value: "", placeholder: "e.g. Miles Lanier" },
        { key: "role", label: "Role / Archetype", type: "text", value: "Fixer", placeholder: "e.g. Fixer, Street Doc, Talismonger" },
        { key: "connection", label: "Connection (1-12)", type: "number", min: 1, max: 12, value: 3 },
        { key: "loyalty", label: "Loyalty (1-6)", type: "number", min: 1, max: 6, value: 2 }
      ],
      onSubmit: (v) => { if (v.name) AppStore.update(c => { (c.contacts = c.contacts || []).push({ name: v.name, role: v.role || "Contact", connection: v.connection, loyalty: v.loyalty }); }); }
    });
  }
  function setContactStat(idx, field, val) { AppStore.update(c => { if (c.contacts?.[idx]) c.contacts[idx][field] = Math.max(1, Math.min(12, parseInt(val, 10) || 1)); }); }
  function toggleAugWireless(idx) { AppStore.update(c => { if (c.augmentations?.[idx]) c.augmentations[idx].wireless = !c.augmentations[idx].wireless; }); }
  function setWeaponAmmo(idx, ammo) { AppStore.update(c => { if (c.weapons?.[idx]) c.weapons[idx].ammoType = ammo; }); }
  function setWeaponLimb(idx, limbVal) { AppStore.update(c => { if (c.weapons?.[idx]) c.weapons[idx].useCyberlimbIndex = limbVal === "" ? "" : parseInt(limbVal, 10); }); }
  function modGearQty(idx, delta) { AppStore.update(c => { if (c.gear?.[idx]) c.gear[idx].qty = Math.max(1, Number(c.gear[idx].qty || 1) + delta); }); }
  function toggleNativeKnowledge(idx) { AppStore.update(c => { if (c.knowledgeSkills?.[idx]) c.knowledgeSkills[idx].isNative = !c.knowledgeSkills[idx].isNative; }); }
  // NIVA2_GAP_CUSTOM_DRUG_MODAL (22 Components from drugcomponents.xml)
  // Delegated to ui/builder_extra_modals.js (window.SR5BuilderExtraModals)
  function openCustomDrugModal() { return window.SR5BuilderExtraModals.openCustomDrugModal(); }
  function closeCustomDrugModal() { return window.SR5BuilderExtraModals.closeCustomDrugModal(); }
  function toggleDrugComp(n) { return window.SR5BuilderExtraModals.toggleDrugComp(n); }
  function setCustomDrugName(n) { return window.SR5BuilderExtraModals.setCustomDrugName(n); }
  function saveCustomDrug() { return window.SR5BuilderExtraModals.saveCustomDrug(); }
  function toggleDrugCompByIdx(i) { return window.SR5BuilderExtraModals.toggleDrugCompByIdx(i); }

  function removeAmmoStock(ammoKey) {
    const key = String(ammoKey || "").trim();
    if (!key) return;
    AppStore.update(c => {
      if (c.ammoStockpile && key in c.ammoStockpile) {
        delete c.ammoStockpile[key];
      }
    });
  }

  function modAmmoStock(ammoName, delta) {
    const key = String(ammoName || "").trim();
    if (!key) return;
    const d = Number(delta || 0);
    AppStore.update(c => {
      c.ammoStockpile = c.ammoStockpile || {};
      const pile = c.ammoStockpile;
      let cur = Number(pile[key] || 0);
      if (cur === 0 && d < 0 && !key.includes(":") && pile[`Heavy Pistols: ${key}`] !== undefined) {
        const matchKey = Object.keys(pile).find(k => k.endsWith(": " + key) && Number(pile[k] || 0) > 0);
        if (matchKey) {
          const nextVal = Number(pile[matchKey] || 0) + d;
          if (nextVal <= 0) delete pile[matchKey];
          else pile[matchKey] = nextVal;
          return;
        }
      }
      const nextVal = cur + d;
      if (nextVal <= 0) {
        delete pile[key];
      } else {
        pile[key] = nextVal;
      }
    });
  }

  // BLOCK2B2_PACK_UNPACKER: Unpack any of the 80 Run Faster Gear Packs into CharacterState
  function openPackCatalog() {
    window.SR5CatalogModal.open({
      domain: "packs",
      collection: "packs",
      title: "Ready-to-Play Gear Packs (Run Faster)",
      onSelect: (pack) => AppStore.update(c => {
        const ens = window.SR5Registry.ensureArray;
        for (const w of ens(pack.weapons?.weapon)) {
          const wName = typeof w === "object" ? (w.name?._val || w.name) : w;
          if (!wName) continue;
          const accs = ens(w.accessories?.accessory).map(a => {
            const aName = typeof a === "object" ? (a.name?._val || a.name) : a;
            const aDef = window.SR5Registry.getByName("weapons", "accessories", aName);
            return { name: aName, mount: (Array.isArray(a.mount) ? a.mount[0] : a.mount) || aDef?.mount || "Internal", rating: Number(a.rating || 1), cost: aDef ? window.SR5Formula.evalCost(aDef, { rating: Number(a.rating || 1) }) : 0 };
          }).filter(a => a.name);
          (c.weapons = c.weapons || []).push({ name: wName, ammoType: "Regular Ammo", wireless: true, accessories: accs });
        }
        for (const ar of ens(pack.armors?.armor)) {
          const arName = typeof ar === "object" ? (ar.name?._val || ar.name) : ar;
          if (arName) (c.armors = c.armors || []).push({ name: arName, rating: Number(ar.rating || 1), equipped: true, mods: [] });
        }
        for (const g of ens(pack.gears?.gear)) {
          const gName = typeof g.name === "object" ? (g.name._val || g.name.name) : g.name;
          if (!gName) continue;
          const children = ens(g.gears?.gear).map(cg => {
            const cName = typeof cg.name === "object" ? (cg.name._val || cg.name.name) : cg.name;
            const cDef = window.SR5Registry.getByName("gear", "gears", cName);
            const cR = Number(cg.rating || 1);
            return { name: cName, rating: cR, capacityCost: cR, cost: cDef ? window.SR5Formula.evalCost(cDef, { rating: cR }) : 0 };
          }).filter(x => x.name);
          (c.gear = c.gear || []).push({ name: gName, rating: Number(g.rating || 1), qty: Number(g.qty || 1), children });
        }
        for (const cw of ens(pack.cyberwares?.cyberware)) {
          const cwName = typeof cw === "object" ? (cw.name?._val || cw.name) : cw;
          if (cwName) (c.augmentations = c.augmentations || []).push({ name: cwName, type: "cyberware", rating: Number(cw.rating || 1), grade: cw.grade || "Standard", wireless: true, children: [] });
        }
      })
    });
  }
  function openDrugCatalog() { window.SR5CatalogModal.open({ domain: "drugcomponents", collection: "drugs", title: "Combat & Street Drugs", onSelect: (item) => AppStore.update(c => { (c.drugs = c.drugs || []).push({ id: item.id, name: item.name, qty: 3, active: false }); }) }); }
  function toggleDrugActive(idx) { AppStore.update(c => { if (c.drugs?.[idx]) c.drugs[idx].active = !c.drugs[idx].active; }); }
  function modDrugQty(idx, delta) { AppStore.update(c => { if (c.drugs?.[idx]) c.drugs[idx].qty = Math.max(1, Number(c.drugs[idx].qty || 1) + delta); }); }
  function addMartialTech(maIdx, techName) {
    if (!techName) return;
    AppStore.update(c => {
      const ma = c.martialArts?.[maIdx];
      if (!ma) return;
      ma.techniques = ma.techniques || [];
      if (!ma.techniques.includes(techName)) ma.techniques.push(techName);
    });
  }
  function removeMartialTech(maIdx, tIdx) {
    AppStore.update(c => { c.martialArts?.[maIdx]?.techniques?.splice(tIdx, 1); });
  }
  function setSinIdentity(gIdx, idName) {
    AppStore.update(c => { if (c.gear?.[gIdx]) c.gear[gIdx].identityName = idName; });
  }
  function addSinLicense(gIdx, licName) {
    if (!licName) return;
    AppStore.update(c => {
      const g = c.gear?.[gIdx];
      if (!g) return;
      g.licenses = g.licenses || [];
      g.licenses.push({ name: licName, rating: Number(g.rating || 1) });
    });
  }
  function removeSinLicense(gIdx, lIdx) {
    AppStore.update(c => { c.gear?.[gIdx]?.licenses?.splice(lIdx, 1); });
  }
  function removeListIndex(listKey, idx) { AppStore.update(c => { if (Array.isArray(c[listKey])) c[listKey].splice(idx, 1); }); }
  function openQualityCatalog() { window.SR5CatalogModal.open({ domain: "qualities", collection: "qualities", title: "Qualities", onSelect: (item, opts) => AppStore.update(c => { (c.qualities = c.qualities || []).push({ id: item.id, name: item.name, rating: opts.rating || 1 }); }) }); }
  // NIVA1_POLISH_FORCE_GENEWARE_STD: Geneware & fixed-grade ware always added as Standard Grade
  function openAugCatalog(type) { window.SR5CatalogModal.open({ domain: type, collection: type === "bioware" ? "biowares" : "cyberwares", title: `Browse ${type}`, onSelect: (item, opts) => AppStore.update(c => { const g = (item.isgeneware || item.forcegrade === "Standard") ? "Standard" : (opts.grade || "Standard"); (c.augmentations = c.augmentations || []).push({ id: item.id, name: item.name, type, rating: opts.rating || 1, grade: g, wireless: true, career: Boolean(c.careerMode) }); }) }); }
  function openCatalog(domain, collection, title) {
    const map = { weapons: "weapons", armor: "armors", gear: "gear", spells: "spells", powers: "powers", vehicles: "vehicles" };
    const key = map[domain] || "gear";
    window.SR5CatalogModal.open({
      domain,
      collection,
      title,
      onSelect: (item, opts) => AppStore.update(c => {
        const cat = String(item.category || "");
        const isDeck = /cyberdecks/i.test(cat);
        const isRcc = /rigger command console/i.test(cat);
        const isProg = /common programs|hacking programs|matrix programs/i.test(cat);
        if (key === "gear" && (isDeck || isRcc)) {
          const arr = window.SR5MagicMatrixMechanics?.parseDeckArray ? window.SR5MagicMatrixMechanics.parseDeckArray(item) : [6, 5, 4, 3];
          const dr = parseInt(String(item.devicerating || item.rating || opts.rating || 3), 10) || 3;
          c.cyberdeck = {
            active: true,
            name: item.name,
            model: `${item.name} (DR ${dr})`,
            assignment: { attack: arr[0], sleaze: arr[1], dataProc: arr[2], firewall: arr[3], deviceRating: dr },
            overwatchScore: c.cyberdeck?.overwatchScore || 0
          };
          if (isRcc) {
            c.rccConfig = { ...(c.rccConfig || {}), name: item.name, deviceRating: dr, noiseReduction: Math.ceil(dr / 2) };
          }
          window.SR5Toast?.info(`Equipped ${item.name} (DR ${dr}) in Matrix / Rigger.`);
        }
        if (key === "gear" && isProg) {
          c.programs = c.programs || [];
          if (!c.programs.some(p => String(p.name || "").toLowerCase() === String(item.name || "").toLowerCase())) {
            c.programs.push({ id: item.id, name: item.name, running: true });
          }
        }
        (c[key] = c[key] || []).push({ id: item.id, name: item.name, rating: opts.rating || 1, qty: 1, equipped: true, ammoType: "Regular Ammo" });
      })
    });
  }

  return { render, renderSelectableControl, setName, setBuildMethod, setGameplayLevel, toggleCareerMode, setPriority, setMetatype, setTalent, setTradition, addLifestyle, removeLifestyleAt, setLifestyleAt, modLifestyleTier, modLifestyleMonthsAt, openLifestyleQualityCatalogAt, removeLifestyleQualityAt, setEssenceHole, cycleSpellForm, modKarmaToNuyen, modAttr, modSkill, setSkillSpec, modSkillGroup, addCustomKnowledge, openKnowledgeCatalog, modKnowledge, openLifeModuleCatalog, setLifeModuleVersion, openMartialArtsCatalog, addContact, setContactStat, toggleAugWireless, setWeaponAmmo, setWeaponLimb, modGearQty, toggleNativeKnowledge, openDrugCatalog, openPackCatalog, openCustomDrugModal, closeCustomDrugModal, toggleDrugComp, toggleDrugCompByIdx, setCustomDrugName, saveCustomDrug, modAmmoStock, removeAmmoStock, toggleDrugActive, modDrugQty, addMartialTech, removeMartialTech, setSinIdentity, addSinLicense, removeSinLicense, removeListIndex, openQualityCatalog, openAugCatalog, openCatalog, openMentorCatalog, openParagonCatalog, clearParagon, toggleArmorStacked, clearMentor, modInitiateGrade, openMetamagicCatalog, toggleBool, toggleSpellFetish, togglePowerWay, openArtCatalog, addTraditionSpirit, openCritterPowerCatalog, setBio, addFocus, addSpirit, selectDeck, addRcc, openProgramCatalog, toggleProgramRunning, openComplexFormCatalog, modSubmersionGrade, openEchoCatalog, addSprite, lockIntoCareerMode, unlockCreateMode, addLedgerEntry, modReputation, setTalentFreeSkill, setTalentFreeGroup, modAttrKarma, modSkillKarma, toggleSkillSpecKarma, modSkillGroupKarma, modMysticPP, openBooksModal, closeBooksModal, onBookSearch, setBookPreset, toggleBookCode, setEntryTarget, modEntryRating };
})();
