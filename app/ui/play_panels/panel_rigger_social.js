window.SR5PlayPanels = window.SR5PlayPanels || {};
(function(P) {
  function renderRiggerDashboard(state, sheet) {
    const mode = state.riggerMode || "jumped_in";
    return `
      <section class="md-card p-5 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span class="md-overline">Control Rig +${sheet.controlRigRating ?? 0}</span>
            <h3 class="md-title">Drone &amp; Vehicle Network</h3>
          </div>
          <div class="flex gap-1.5">
            <button onclick="SR5AdaptivePlaySheet.setRiggerMode('ar')" data-tip="Autopilot / Remote AR: Drones use Pilot + Autosofts (or your skills without Control Rig bonus)." class="md-chip ${mode === 'ar' ? 'selected' : ''}">${mode === 'ar' ? '&#10003; ' : ''}Autopilot</button>
            <button onclick="SR5AdaptivePlaySheet.setRiggerMode('jumped_in')" data-tip="Jumped-In VR: Adds Control Rig rating to dice pools &amp; limits, and reduces Vehicle test thresholds by Control Rig rating (min 1)." class="md-chip ${mode === 'jumped_in' ? 'selected' : ''}">${mode === 'jumped_in' ? '&#10003; ' : ''}Jumped-In VR</button>
          </div>
        </div>

        <!-- NIVA2_GAP_RCC_NOISE_SHARING_SPLIT: Split RCC Device Rating between Noise Reduction & Autosoft Sharing -->
        ${(() => {
          // Auto-detect equipped RCC from cyberdeck or gear catalog
          let detectedRcc = null;
          if (window.SR5Registry?.getByName) {
            if (state.cyberdeck?.name) {
              const dk = window.SR5Registry.getByName("gear", "gears", state.cyberdeck.name);
              if (dk && /rigger command console/i.test(String(dk.category || ""))) {
                detectedRcc = { name: dk.name, dr: parseInt(String(dk.devicerating || dk.rating || 3), 10) || 3 };
              }
            }
            if (!detectedRcc) {
              for (const g of (state.gear || [])) {
                const gd = window.SR5Registry.getByName("gear", "gears", g.name || g.id);
                if (gd && /rigger command console/i.test(String(gd.category || ""))) {
                  detectedRcc = { name: gd.name, dr: parseInt(String(gd.devicerating || gd.rating || g.rating || 3), 10) || 3 };
                  break;
                }
              }
            }
          }
          const escR = window.escHtml || (s => String(s ?? ""));
          if (!detectedRcc) {
            return `
              <div class="md-card-inner p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span class="md-overline block">Rigger Command Console (RCC)</span>
                  <div class="md-body-sm mt-0.5">No RCC equipped. Purchase an RCC in Builder &rarr; 6. Magic, Matrix &amp; Rigging to unlock Noise Reduction &amp; Autosoft Sharing.</div>
                </div>
                <span class="md-badge-secondary px-2.5 py-0.5 mono font-semibold">No RCC</span>
              </div>
            `;
          }
          const rccName = detectedRcc.name;
          const rccDR = detectedRcc.dr;
          const noiseRed = Math.min(rccDR, Math.max(0, Number(state.rccConfig?.noiseReduction ?? Math.ceil(rccDR / 2))));
          const sharing = rccDR - noiseRed;
          return `
            <div class="md-card-inner p-3.5 space-y-2.5">
              <div class="flex flex-wrap items-center justify-between gap-2 text-xs mono">
                <div class="flex items-center gap-2">
                  <span class="md-overline">RCC: ${escR(rccName)}</span>
                  <b class="text-sm" style="color: var(--md-primary);">DR ${rccDR}</b>
                </div>
                <div class="flex gap-2">
                  <span id="sheet-rcc-noise-badge" data-rcc-dr="${rccDR}" class="md-badge-primary px-2.5 py-0.5 font-semibold">Noise Red: -${noiseRed}</span>
                  <span id="sheet-rcc-share-badge" class="md-badge-tertiary px-2.5 py-0.5 font-semibold">Shared Autosofts: ${sharing}</span>
                </div>
              </div>
              <div class="flex items-center gap-3 text-xs">
                <span class="md-body-sm shrink-0">0 Noise</span>
                <input type="range" min="0" max="${rccDR}" value="${noiseRed}" oninput="SR5AdaptivePlaySheet.previewRccNoiseSplit(this.value)" onchange="SR5AdaptivePlaySheet.setRccNoiseSplit(this.value)" class="w-full accent-cyan-400" />
                <span class="md-body-sm shrink-0">${rccDR} Noise</span>
              </div>
            </div>
          `;
        })()}

        <div class="space-y-2.5">
          ${sheet.computedVehicles.map((v, idx) => `
            <div class="md-card-inner p-3.5 space-y-2.5">
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <div class="text-sm font-semibold truncate">${v.name}</div>
                  <div class="md-body-sm mono">Hnd ${v.stats.handling} | Spd ${v.stats.speed} | Bod ${v.stats.body} | Arm ${v.stats.armor} | Sen ${v.stats.sensor}</div>
                  <!-- NIVA2D_RIGGER_WEAPON_AND_RCC -->
                  ${v.mountedWeaponInfo ? `<div class="text-xs mono mt-1" style="color: var(--md-error);">Mounted: <b>${v.mountedWeaponInfo.name}</b> (DV ${v.mountedWeaponInfo.damage} | AP ${v.mountedWeaponInfo.ap} | ${v.mountedWeaponInfo.mode} | Ammo ${v.mountedWeaponInfo.ammo})</div>` : ''}
                  ${(v.installedMods?.length > 0) ? `<div class="text-xs mono mt-0.5" style="color: var(--md-tertiary);">&rarr; ${v.installedMods.map(m => m.name).join(", ")}</div>` : ''}
                </div>
                <div class="flex gap-1.5 mono shrink-0">
                  <div tabindex="0" data-tip="Piloting / Maneuvering dice pool in the selected Rigger mode." class="md-badge-secondary px-2.5 py-1 text-right text-xs"><div class="opacity-80">Pilot</div><b>${v.activePools.pilotPool}d6</b></div>
                  <div tabindex="0" data-tip="Gunnery / Targeting dice pool for mounted vehicle or drone weapons." class="md-badge-primary px-2.5 py-1 text-right text-xs"><div class="opacity-80">Gun</div><b>${v.activePools.gunneryPool}d6</b></div>
                </div>
              </div>
              <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t md-divider mono text-xs">
                <span style="color: var(--md-error); font-weight: 600;">Hull: ${v.monitors.physicalCurrent} / ${v.monitors.physicalMax}</span>
                <div class="flex items-center gap-1.5">
                  ${v.isDrone ? `<button onclick="SR5AdaptivePlaySheet.toggleDroneSwarm(${idx})" class="md-chip ${v.inSwarm ? 'selected' : ''}" style="height:24px; padding:0 8px;">${v.inSwarm ? `&#10003; Swarm (+${v.swarmBonus}d6)` : 'Swarm?'}</button>` : ''}
                  <button onclick="SR5AdaptivePlaySheet.modVehicleDmg(${idx}, 1)" class="md-btn-error py-0.5 px-2.5">+1 Dmg</button>
                  <button onclick="SR5AdaptivePlaySheet.modVehicleDmg(${idx}, -1)" class="md-btn-outlined py-0.5 px-2.5">Repair</button>
                </div>
              </div>
            </div>
          `).join("") || '<div class="md-body-sm">No vehicles or drones in bay.</div>'}
        </div>
      </section>
    `;
  }

  // 5. SOCIAL, CONTACTS & LIFESTYLE
  function renderSocialDashboard(state, sheet) {
    const d = sheet.derived;
    return `
      <section class="md-card p-5 space-y-4">
        <div class="flex items-center justify-between gap-2">
          <div>
            <span class="md-overline">Lifestyles: ${(sheet.lifestylesDetails || (sheet.lifestyleDetails ? [sheet.lifestyleDetails] : [])).map(l => l.name).join(" + ") || "None"}</span>
            <h3 class="md-title">Social, Contacts &amp; Mental Pools</h3>
          </div>
          <span class="md-badge-tertiary px-3 py-1 mono text-xs font-bold">Social Lim ${d.limits.Social}</span>
        </div>

        <div class="grid grid-cols-3 gap-2 text-center mono">
          <div tabindex="0" data-tip="Composure (CHA + WIL): Resist fear, intimidation, trauma, or keeping cool under pressure." class="md-card-inner p-2.5"><div class="md-overline">Composure</div><div class="text-base font-bold mt-0.5">${d.composure ?? 0}d6</div></div>
          <div tabindex="0" data-tip="Judge Intentions (CHA + INT): Read body language, detect lies, or gauge trustworthiness." class="md-card-inner p-2.5"><div class="md-overline">Judge Int.</div><div class="text-base font-bold mt-0.5">${d.judgeIntentions ?? 0}d6</div></div>
          <div tabindex="0" data-tip="Memory (LOG + WIL): Recall specific details, codes, faces, or memorized facts." class="md-card-inner p-2.5"><div class="md-overline">Memory</div><div class="text-base font-bold mt-0.5">${d.memory ?? 0}d6</div></div>
        </div>

        <div class="space-y-2">
          ${(state.contacts || []).map(c => `
            <div class="md-card-inner px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div class="min-w-0">
                <div class="text-sm font-semibold truncate">${escHtml(c.name)}</div>
                <div class="md-body-sm">${escHtml(c.role || 'Contact')}</div>
              </div>
              <div class="text-right mono text-xs shrink-0">
                <div style="color: var(--md-tertiary);">C:${c.connection} / L:${c.loyalty}</div>
                <div tabindex="0" data-tip="Favor Pool = Connection + Loyalty. Legwork / Info Pool = (Connection x 2) + Loyalty." class="font-bold">Favor ${Number(c.connection)+Number(c.loyalty)}d6 | Legwork ${(Number(c.connection)*2)+Number(c.loyalty)}d6</div>
              </div>
            </div>
          `).join("") || '<div class="md-body-sm">No contacts added.</div>'}
        </div>
        ${window.SR5SocialDisguiseCon ? `
          <details class="swn-hud-fold">
            <summary class="swn-hud-fold-sum">
              <span class="swn-fold-left"><span class="swn-fold-chevron">&gt;</span><span>Disguise &amp; Social Modifiers</span></span>
              <span class="swn-fold-meta">Con / Etiquette</span>
            </summary>
            <div class="swn-hud-fold-body">${window.SR5SocialDisguiseCon.renderPanel(state, sheet)}</div>
          </details>
        ` : ""}
        ${window.SR5SinWallet ? `
          <details class="swn-hud-fold">
            <summary class="swn-hud-fold-sum">
              <span class="swn-fold-left"><span class="swn-fold-chevron">&gt;</span><span>Fake SINs &amp; Licenses</span></span>
              <span class="swn-fold-meta">ID Wallet</span>
            </summary>
            <div class="swn-hud-fold-body">${window.SR5SinWallet.renderCard(state)}</div>
          </details>
        ` : ""}
    </section>
    `;
  }

  // 6. TRAINED ACTIVE SKILLS (FULL-WIDTH PINNED STRIP UNDER STATS & MONITORS)
  let isSkillsExpanded = false;
  let skillSearchQuery = "";
  let pinnedSkillsOnly = false;

  P.toggleSkillsStrip = function() {
    isSkillsExpanded = !isSkillsExpanded;
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  };

  P.setSkillSearch = function(q) {
    skillSearchQuery = String(q || "");
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  };

  P.togglePinnedSkillsOnly = function() {
    pinnedSkillsOnly = !pinnedSkillsOnly;
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  };

  P.togglePinSkill = function(skillName) {
    if (!skillName || !window.AppStore?.update) return;
    window.AppStore.update(st => {
      st.pinnedSkills = Array.isArray(st.pinnedSkills) ? st.pinnedSkills : [];
      const i = st.pinnedSkills.indexOf(skillName);
      if (i >= 0) st.pinnedSkills.splice(i, 1);
      else st.pinnedSkills.push(skillName);
    });
  };

  function renderSkillsSummaryCard(state, sheet) {
    const skills = Array.isArray(sheet.computedSkills) ? sheet.computedSkills : [];
    const pinnedSet = new Set(Array.isArray(state?.pinnedSkills) ? state.pinnedSkills : []);
    const esc = window.escHtml || (s => String(s ?? ""));
    const escJs = (s) => (window.escJs ? window.escJs(s) : esc(String(s ?? "").replace(/\\/g, "\\\\").replace(/'/g, "\\'")));
    const q = skillSearchQuery.trim().toLowerCase();

    const filtered = skills
      .filter(sk => {
        if (pinnedSkillsOnly && !pinnedSet.has(sk.name)) return false;
        if (!q) return true;
        return `${sk.name} ${sk.attribute || ""} ${sk.spec || ""}`.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        const pa = pinnedSet.has(a.name) ? 1 : 0;
        const pb = pinnedSet.has(b.name) ? 1 : 0;
        if (pa !== pb) return pb - pa;
        return String(a.name || "").localeCompare(String(b.name || ""));
      });

    return `
      <section class="md-card p-3.5 space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <button type="button" onclick="SR5PlayPanels.toggleSkillsStrip()" data-tip="Expand or collapse Trained Active Skills" class="flex items-center gap-2 text-left bg-transparent border-0 cursor-pointer p-0 text-inherit">
            <span class="md-icon-btn w-6 h-6 mono text-xs font-bold shrink-0">${isSkillsExpanded ? "v" : ">"}</span>
            <span class="md-overline">Active Skill Pools</span>
            <span class="text-sm font-bold">Trained Skills &amp; Limits</span>
          </button>
          <div class="flex flex-wrap items-center gap-1.5">
            ${isSkillsExpanded ? `
              <input id="ps-skills-search-input" type="text" value="${esc(skillSearchQuery)}" oninput="SR5PlayPanels.setSkillSearch(this.value)" placeholder="Filter skills..." class="md-input py-0.5 px-2 text-xs w-36 sm:w-44" />
              <button type="button" onclick="SR5PlayPanels.togglePinnedSkillsOnly()" class="md-chip ${pinnedSkillsOnly ? 'selected' : ''}" style="height:26px; padding:0 9px;" title="Show only pinned favorite skills">
                &#9733; Pinned (${pinnedSet.size})
              </button>
            ` : ''}
            <span class="md-badge-secondary px-2.5 py-0.5 mono text-xs font-semibold">${filtered.length}/${skills.length}</span>
          </div>
        </div>
        ${isSkillsExpanded ? `
          <div class="ps-skills-strip-grid">
            ${filtered.map(sk => {
              const isPin = pinnedSet.has(sk.name);
              return `
                <div class="${isPin ? 'md-card-high' : 'md-card-inner'} px-2.5 py-1.5 flex items-center justify-between gap-1.5 min-w-0" style="${isPin ? 'outline: 1px solid var(--md-tertiary);' : ''}">
                  <button type="button" onclick="SR5PlayPanels.togglePinSkill('${escJs(sk.name)}')" title="${isPin ? 'Unpin favorite skill' : 'Pin favorite skill to top'}"
                    class="bg-transparent border-0 cursor-pointer p-0 text-xs shrink-0" style="color: ${isPin ? 'var(--md-tertiary)' : 'var(--md-on-surface-variant)'};">${isPin ? '&#9733;' : '&#9734;'}</button>
                  <div class="min-w-0 flex-1">
                    <div class="text-xs font-semibold truncate" title="${esc(sk.name)}">${esc(sk.name)}</div>
                    <div class="md-body-sm mono text-[11px] truncate">${esc(sk.attribute)}+${sk.rating}${sk.spec ? ` (+2 ${esc(sk.spec)})` : ''}</div>
                  </div>
                  <div class="text-right mono shrink-0 leading-tight">
                    <div class="text-sm font-bold" style="color: var(--md-primary);">${sk.dicePool ?? sk.pool ?? 0}d6</div>
                    <div class="text-[10px]" style="color: var(--md-on-surface-variant);">L${sk.limit ?? "-"}</div>
                  </div>
                </div>
              `;
            }).join("") || '<div class="md-body-sm">No matching skills found.</div>'}
          </div>
        ` : ""}
      </section>
    `;
  }

  P.renderRiggerDashboard = renderRiggerDashboard;
  P.renderSocialDashboard = renderSocialDashboard;
  P.renderSkillsSummaryCard = renderSkillsSummaryCard;
})(window.SR5PlayPanels);
