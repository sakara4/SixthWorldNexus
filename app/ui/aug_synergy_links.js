/**
 * SIXTH WORLD NEXUS UI - NIVÅ 4A.7: BIDIRECTIONAL AUGMENTATION LINKS
 * Connects Cyberware / Bioware / Geneware (Builder Tab 4) <-> Play Sheet domains:
 *  1) Gear / Loadouts / Encumbrance / Movement
 *  2) Visibility / Senses / Environment
 *  3) Social / Reputation / Lifestyle
 * Exposed on window.SR5AugLinks. 100% Offline (file:///), M3 Design System v2.
 */
window.SR5AugLinks = (function() {
  let highlightedAugIdx = null;
  let highlightTimer = null;

  const DOMAIN_META = {
    encumbrance: {
      id: "encumbrance",
      shortLabel: "Carry & Move",
      title: "Gear, Loadouts & Encumbrance",
      badgeCls: "md-badge-tertiary",
      tip: "Jump to Play Sheet -> Gear / Stash & Movement"
    },
    senses: {
      id: "senses",
      shortLabel: "Senses / Env",
      title: "Visibility, Senses & Environment",
      badgeCls: "md-badge-primary",
      tip: "Jump to Play Sheet -> Environmental Modifier Matrix"
    },
    social: {
      id: "social",
      shortLabel: "Social & Limit",
      title: "Social, Reputation & Lifestyle",
      badgeCls: "md-badge-secondary",
      tip: "Jump to Play Sheet -> Social, Disguise & Con"
    }
  };

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")))(s);
  }

  function getAugKindLabel(aug) {
    const raw = `${aug?.name || ""} ${aug?.category || ""} ${aug?.type || ""}`.toLowerCase();
    if (/geneware|genetic|transgenic|phenotypic|exotic metagenetics/i.test(raw)) return "Geneware";
    if (/nanoware|nanohive|nanite/i.test(raw)) return "Nanoware";
    if (aug?.type === "bioware" || /bioware|cultured/i.test(raw)) return "Bioware";
    return "Cyberware";
  }

  function isLimbAug(aug) {
    if (!aug) return false;
    const n = String(aug.name || "").toLowerCase();
    const c = String(aug.category || "").toLowerCase();
    return c.includes("cyberlimb")
      || /cyberarm|cyberleg|cybertorso|cyberskull|cyberhand|cyberfoot|obvious full|synthetic full|obvious lower|synthetic lower/i.test(n)
      || Number(aug.customStr || 0) > 0
      || Number(aug.customAgi || 0) > 0
      || Number(aug.enhancedStr || 0) > 0
      || Number(aug.enhancedAgi || 0) > 0
      || Number(aug.enhancedArmor || 0) > 0;
  }

  function classifyAug(aug, idx) {
    if (!aug) return { idx, domains: [], tagsByDomain: { encumbrance: [], senses: [], social: [] } };
    const childNames = Array.isArray(aug.children) ? aug.children.map(ch => String(ch?.name || "")).join(" ") : "";
    const text = `${aug.name || ""} ${aug.category || ""} ${aug.location || ""} ${childNames}`.toLowerCase();
    const tagsByDomain = { encumbrance: [], senses: [], social: [] };
    const rating = Math.max(1, Number(aug.rating || 1));
    const limb = isLimbAug(aug);

    // --- DOMAIN 1: GEAR / LOADOUTS / ENCUMBRANCE / MOVEMENT ---
    if (limb) {
      const parts = [];
      if (Number(aug.customStr || 0) || Number(aug.enhancedStr || 0)) parts.push(`STR ${Number(aug.customStr || 3) + Number(aug.enhancedStr || 0)}`);
      if (Number(aug.customAgi || 0) || Number(aug.enhancedAgi || 0)) parts.push(`AGI ${Number(aug.customAgi || 3) + Number(aug.enhancedAgi || 0)}`);
      if (Number(aug.enhancedArmor || 0) > 0) parts.push(`Arm +${Number(aug.enhancedArmor)}`);
      tagsByDomain.encumbrance.push(parts.length ? `Cyberlimb (${parts.join(" / ")})` : "Cyberlimb Chassis");
    }
    if (/muscle replacement|muscle augmentation|suprathyroid|adrenaline pump|bulk modification/i.test(text)) {
      tagsByDomain.encumbrance.push(`STR / Carry +${rating * 10}kg`);
    }
    if (/muscle toner|skimmer|hydraulic jack|move-by-wire|synaptic booster|wired reflexes|reaction enhancer|metabolic/i.test(text)) {
      tagsByDomain.encumbrance.push("Movement / Agility / Speed");
    }
    if (/bone lacing|bone density|dermal plating|orthoskin|platelet/i.test(text)) {
      tagsByDomain.encumbrance.push("Armor / Soak & Physical");
    }
    if (/smartlink|gyromount|smuggling compartment|holster|cyber weapon|spur|cybergun|hand blade|hand razor/i.test(text)) {
      tagsByDomain.encumbrance.push("Weapon / Loadout Sync");
    }

    // --- DOMAIN 2: VISIBILITY / SENSES / ENVIRONMENT ---
    if (/low-light|cat'?s eyes/i.test(text)) tagsByDomain.senses.push("Low-Light (Light Mod)");
    if (/thermographic/i.test(text)) tagsByDomain.senses.push("Thermographic (Dark/Smoke)");
    if (/flare comp/i.test(text)) tagsByDomain.senses.push("Flare Comp (-2 Glare)");
    if (/ultrasound|sonar/i.test(text)) tagsByDomain.senses.push("Ultrasound (50m)");
    if (/vision magnification|vision enhancement|cybereye|image link|microscopic|tetrachromatic|eyelight|camera/i.test(text) && !tagsByDomain.senses.length) {
      tagsByDomain.senses.push("Optics / Visual Perception");
    }
    if (/cyberear|audio enhancement|spatial recognizer|select sound|damper|sound link|bat ears/i.test(text)) {
      tagsByDomain.senses.push("Audio / Sound Filtering");
    }
    if (/radar sensor|olfactory|orientation|balance augmenter|tactile|smartlink/i.test(text)) {
      tagsByDomain.senses.push("Env / Tactical Sensors");
    }

    // --- DOMAIN 3: SOCIAL / REPUTATION / LIFESTYLE ---
    if (/tailored pheromone/i.test(text)) {
      tagsByDomain.social.push(`+${rating} Social Pool & Limit`);
    }
    if (/voice modulator|vocal range/i.test(text)) {
      tagsByDomain.social.push(`+${rating} Impersonation / Voice`);
    }
    if (/false face|synthskin|cosmetic|dynamic handprint|retinal duplication|breast implant/i.test(text)) {
      tagsByDomain.social.push("Disguise / Cover ID");
    }
    if (/sleep regulator|clean metabolism|gastric|nephritic|toxin extractor|tracheal|diet|symbiont/i.test(text)) {
      tagsByDomain.social.push("Lifestyle / Downtime Upkeep");
    }
    if (/mnemonic|attention coprocessor|cerebral|cerebellum|datajack|skilljack|skillwire/i.test(text)) {
      tagsByDomain.social.push("Mental / Knowledge Support");
    }
    if (limb && /obvious/i.test(text)) {
      tagsByDomain.social.push("Obvious Chrome (Street/Corp Vis.)");
    }

    const domains = Object.keys(tagsByDomain).filter(k => tagsByDomain[k].length > 0);
    return {
      idx,
      name: aug.name || aug.label || "Augmentation",
      rating,
      kind: getAugKindLabel(aug),
      wireless: Boolean(aug.wireless),
      plugins: Array.isArray(aug.children) ? aug.children.map(c => c?.name).filter(Boolean) : [],
      domains,
      tagsByDomain
    };
  }

  function analyzeCharacter(state) {
    const list = Array.isArray(state?.augmentations) ? state.augmentations : [];
    const byDomain = { encumbrance: [], senses: [], social: [] };
    const perAug = list.map((aug, idx) => {
      const info = classifyAug(aug, idx);
      info.domains.forEach(d => byDomain[d].push(info));
      return info;
    });
    return { perAug, byDomain, totalAugs: list.length };
  }

  function detectVisionFlags(state) {
    const flags = { lowLight: false, thermographic: false, flareComp: false, ultrasound: false };
    const list = Array.isArray(state?.augmentations) ? state.augmentations : [];
    list.forEach(aug => {
      if (!aug) return;
      const childNames = Array.isArray(aug.children) ? aug.children.map(ch => String(ch?.name || "")).join(" ") : "";
      const txt = `${aug.name || ""} ${childNames}`.toLowerCase();
      if (/low-light|cat'?s eyes/i.test(txt)) flags.lowLight = true;
      if (/thermographic/i.test(txt)) flags.thermographic = true;
      if (/flare comp/i.test(txt)) flags.flareComp = true;
      if (/ultrasound|sonar/i.test(txt)) flags.ultrasound = true;
    });
    return flags;
  }

  function isHighlighted(idx) {
    return highlightedAugIdx !== null && Number(highlightedAugIdx) === Number(idx);
  }

  function jumpToBuilderAugs(augIdx) {
    if (highlightTimer) { clearTimeout(highlightTimer); highlightTimer = null; }
    highlightedAugIdx = (augIdx !== undefined && augIdx !== null && augIdx !== "") ? Number(augIdx) : null;

    if (window.AppStore) {
      if (typeof window.AppStore.setView === "function") window.AppStore.setView("builder");
      if (typeof window.AppStore.setBuilderTab === "function") window.AppStore.setBuilderTab("augs");
      else if (typeof window.AppStore.setTab === "function") window.AppStore.setTab("augs");
      else if (window.SR5OmniBuilder && typeof window.SR5OmniBuilder.setTab === "function") window.SR5OmniBuilder.setTab("augs");
    }

    if (highlightedAugIdx !== null) {
      const targetId = `swn-aug-card-${highlightedAugIdx}`;
      setTimeout(() => {
        const el = document.getElementById(targetId);
        if (el && typeof el.scrollIntoView === "function") {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }, 60);
      highlightTimer = setTimeout(() => {
        highlightedAugIdx = null;
        if (window.AppStore && typeof window.AppStore.update === "function") {
          window.AppStore.update(() => {});
        }
      }, 4500);
    }
  }

  function jumpToPlayDomain(domain) {
    const modMap = {
      encumbrance: "gear",
      body: "gear",
      senses: "combat",
      social: "social"
    };
    const targetMod = modMap[domain] || "gear";

    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(st => {
        st.activeModules = { combat: true, matrix: false, magic: false, rigger: false, social: true, gear: false, ...(st.activeModules || {}) };
        st.activeModules[targetMod] = true;
        if (st.mobilePlayTab && st.mobilePlayTab !== "all") {
          st.mobilePlayTab = targetMod;
        }
      });
    }

    if (window.AppStore && typeof window.AppStore.setView === "function") {
      window.AppStore.setView("play");
    }

    let anchorId = "";
    if (domain === "encumbrance") {
      if (window.SR5PlayPanels?.setGearSubTab) window.SR5PlayPanels.setGearSubTab("stash");
      if (window.SR5EncumbranceMovement?.ensureExpanded) window.SR5EncumbranceMovement.ensureExpanded();
      anchorId = "swn-encumbrance-anchor";
    } else if (domain === "body") {
      if (window.SR5PlayPanels?.setGearSubTab) window.SR5PlayPanels.setGearSubTab("body");
      anchorId = "swn-gear-dashboard-anchor";
    } else if (domain === "senses") {
      if (window.SR5EnvModifierMatrix?.ensureExpanded) window.SR5EnvModifierMatrix.ensureExpanded();
      anchorId = "swn-env-matrix-anchor";
    } else if (domain === "social") {
      if (window.SR5SocialDisguiseCon?.ensureExpanded) window.SR5SocialDisguiseCon.ensureExpanded();
      anchorId = "swn-social-aug-anchor";
    }

    if (anchorId) {
      setTimeout(() => {
        const el = document.getElementById(anchorId);
        if (el && typeof el.scrollIntoView === "function") {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }, 100);
    }
  }

  function toggleWireless(idx) {
    if (window.SR5OmniBuilder && typeof window.SR5OmniBuilder.toggleAugWireless === "function") {
      window.SR5OmniBuilder.toggleAugWireless(idx);
      return;
    }
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(st => {
        if (st.augmentations && st.augmentations[idx]) {
          st.augmentations[idx].wireless = !st.augmentations[idx].wireless;
        }
      });
    }
  }

  // --- BUILDER TAB 4: OVERVIEW BAR ---
  function renderBuilderOverviewBar(state, sheet) {
    const analysis = analyzeCharacter(state);
    const ess = Number(sheet?.essence ?? 6);
    const essContrib = Math.ceil(ess);
    return `
      <div class="md-card-inner p-3.5 flex flex-wrap items-center justify-between gap-2.5 text-xs mono">
        <div class="space-y-0.5">
          <span class="md-overline block text-[10px]">Linked Augmentations</span>
          <div class="md-body-sm">Open domain in Play Sheet &bull; ESS <b>${ess.toFixed(2)}</b> (+${essContrib} Social Limit)</div>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          ${["encumbrance", "senses", "social"].map(dKey => {
            const meta = DOMAIN_META[dKey];
            const cnt = analysis.byDomain[dKey].length;
            return `
              <button type="button" onclick="SR5AugLinks.jumpToPlayDomain('${dKey}')" title="${esc(meta.tip)}"
                class="md-chip ${cnt > 0 ? 'selected' : ''}" style="height:28px;">
                <span>${esc(meta.shortLabel)} (${cnt}) &rarr;</span>
              </button>
            `;
          }).join("")}
          <button type="button" onclick="SR5AugLinks.jumpToPlayDomain('body')" title="Inspect Cyberware &amp; Armor on Paper Doll Silhouette"
            class="md-btn-outlined py-1 px-2.5 text-xs">Paper Doll &rarr;</button>
        </div>
      </div>
    `;
  }

  // --- BUILDER TAB 4: PER-AUGMENTATION DOMAIN CHIPS ---
  function renderBuilderCardLinks(aug, idx) {
    const info = classifyAug(aug, idx);
    if (!info.domains.length) return "";
    return `
      <div class="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] mono">
        ${info.domains.map(dKey => {
          const meta = DOMAIN_META[dKey];
          const tags = info.tagsByDomain[dKey].join(" · ");
          return `
            <button type="button"
              onclick="SR5AugLinks.jumpToPlayDomain('${dKey}')"
              title="${esc(meta.title)}: ${esc(tags)} (Open in Play Sheet)"
              class="${meta.badgeCls} px-2 py-0.5 border-0 cursor-pointer font-semibold hover:brightness-110">
              &rarr; ${esc(meta.shortLabel)}: ${esc(tags)}
            </button>
          `;
        }).join("")}
      </div>
    `;
  }

  // --- PLAY SHEET: INLINE LINKED AUGMENTATIONS STRIP FOR EACH DOMAIN ---
  function renderDomainStrip(domain, state, sheet) {
    const meta = DOMAIN_META[domain];
    if (!meta) return "";
    const analysis = analyzeCharacter(state);
    const items = analysis.byDomain[domain] || [];
    const ess = Number(sheet?.essence ?? 6);
    const essContrib = Math.ceil(ess);

    const socialExtra = (domain === "social") ? `
      <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
        <span class="${ess < 3 ? 'md-badge-error' : 'md-badge-secondary'} px-2 py-0.5 font-semibold" title="SR5 Social Limit formula includes ceil(Essence)">
          ESS ${ess.toFixed(2)} &rarr; +${essContrib} Social Limit${ess < 3 ? ' (Heavy Chrome)' : ''}
        </span>
      </div>
    ` : "";

    return `
      <div class="pt-2.5 mt-2 border-t md-divider space-y-2 text-xs mono">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="md-overline text-[10px]">Linked Augmentations (${items.length})</span>
            ${socialExtra}
          </div>
          <button type="button" onclick="SR5AugLinks.jumpToBuilderAugs()" class="md-btn-tonal py-0.5 px-2.5 text-[11px]" title="Open Builder Tab 4: Cyberware &amp; Bioware">
            Edit Augs in Builder &rarr;
          </button>
        </div>

        ${items.length > 0 ? `
          <div class="flex flex-wrap gap-1.5">
            ${items.map(it => {
              const tagStr = (it.tagsByDomain[domain] || []).join(" · ");
              return `
                <div class="md-card-high px-2.5 py-1 rounded-lg flex flex-wrap items-center gap-1.5 max-w-full">
                  <button type="button" onclick="SR5AugLinks.jumpToBuilderAugs(${it.idx})"
                    title="Jump to ${esc(it.name)} in Builder Tab 4"
                    class="bg-transparent border-0 p-0 text-left cursor-pointer text-inherit font-semibold hover:underline">
                    ${esc(it.name)}${it.rating > 1 ? ` R${it.rating}` : ''}
                  </button>
                  <span class="md-body-sm text-[10px]">(${esc(tagStr)})</span>
                  <button type="button" onclick="SR5AugLinks.toggleWireless(${it.idx})"
                    title="Toggle Wireless Bonus for ${esc(it.name)}"
                    class="${it.wireless ? 'md-badge-primary' : 'md-badge-secondary'} px-1.5 py-0 border-0 cursor-pointer text-[10px] font-bold">
                    ${it.wireless ? 'WL ON' : 'WL OFF'}
                  </button>
                </div>
              `;
            }).join("")}
          </div>
        ` : `
          <div class="md-body-sm">No ${esc(meta.title.toLowerCase())} augmentations installed yet. Click <b>Edit Augs in Builder</b> to add cyberware, bioware or geneware.</div>
        `}
      </div>
    `;
  }

  return {
    analyzeCharacter,
    detectVisionFlags,
    isHighlighted,
    jumpToBuilderAugs,
    jumpToPlayDomain,
    toggleWireless,
    renderBuilderOverviewBar,
    renderBuilderCardLinks,
    renderDomainStrip
  };
})();
