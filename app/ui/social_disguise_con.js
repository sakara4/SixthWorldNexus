/**
 * SIXTH WORLD NEXUS UI - PHASE 2 MODULE: SOCIAL MODIFIER, DISGUISE & CON MATRIX
 * 100% Offline (file:///), zero external dependencies.
 */
window.SR5SocialDisguiseCon = (function() {
  let isExpanded = false;
  const stateByUid = {};

  const SOCIAL_SKILLS = ["Con", "Etiquette", "Intimidation", "Leadership", "Negotiation"];

  const ATTITUDES = [
    { label: "Friendly (+2)", val: 2 },
    { label: "Neutral (0)", val: 0 },
    { label: "Suspicious (-1)", val: -1 },
    { label: "Prejudiced (-2)", val: -2 },
    { label: "Hostile (-3)", val: -3 },
    { label: "Enemy (-4)", val: -4 }
  ];

  const OUTCOMES = [
    { label: "Advantageous (+1)", val: 1 },
    { label: "Standard (0)", val: 0 },
    { label: "Annoying (-1)", val: -1 },
    { label: "Harmful (-3)", val: -3 },
    { label: "Disastrous (-4)", val: -4 }
  ];

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getUid(state) {
    return String(state?.uid || window.AppStore?.state?.uid || "default");
  }

  function ensureLocal(state) {
    const uid = getUid(state);
    if (!stateByUid[uid]) {
      stateByUid[uid] = { activeSkill: "Con", attitudeMod: 0, outcomeMod: 0, contextMod: 0 };
    }
    return stateByUid[uid];
  }

  function rerender() {
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  function togglePanel() { isExpanded = !isExpanded; rerender(); }
  function ensureExpanded() { if (!isExpanded) { isExpanded = true; rerender(); } }

  function setActiveSkill(sk) {
    ensureLocal().activeSkill = SOCIAL_SKILLS.includes(sk) ? sk : "Con";
    rerender();
  }

  function setAttitudeMod(v) {
    const n = parseInt(v, 10);
    ensureLocal().attitudeMod = isNaN(n) ? 0 : Math.max(-6, Math.min(6, n));
    rerender();
  }

  function setOutcomeMod(v) {
    const n = parseInt(v, 10);
    ensureLocal().outcomeMod = isNaN(n) ? 0 : Math.max(-6, Math.min(6, n));
    rerender();
  }

  function setContextMod(v) {
    const n = parseInt(v, 10);
    ensureLocal().contextMod = isNaN(n) ? 0 : Math.max(-10, Math.min(10, n));
    rerender();
  }

  function getSkillRating(state, sheet, name) {
    const target = String(name || "").toLowerCase();
    if (sheet?.skillRatings && sheet.skillRatings[target] !== undefined) {
      return Math.max(0, Number(sheet.skillRatings[target]) || 0);
    }
    const srcObj = state?.skills;
    if (srcObj && typeof srcObj === "object") {
      for (const [k, v] of Object.entries(srcObj)) {
        if (String(k || "").toLowerCase() === target) {
          const num = typeof v === "object" && v !== null ? Number(v.rating ?? v.total ?? v.base ?? 0) : Number(v);
          if (!isNaN(num)) return Math.max(0, num);
        }
      }
    }
    return 0;
  }

  function renderPanel(state, sheet) {
    const loc = ensureLocal(state);
    const cha = Number(sheet?.attrs?.CHA?.total ?? 1);
    const wil = Number(sheet?.attrs?.WIL?.total ?? 1);
    const intAttr = Number(sheet?.attrs?.INT?.total ?? 1);
    const ess = Number(sheet?.essence ?? 6);
    const wound = Number(sheet?.derived?.woundPenalty ?? 0);

    const skRating = getSkillRating(state || {}, sheet || {}, loc.activeSkill);
    const disguiseRating = getSkillRating(state || {}, sheet || {}, "Disguise");
    const impersonationRating = getSkillRating(state || {}, sheet || {}, "Impersonation");

    const totalMod = Number(loc.attitudeMod || 0) + Number(loc.outcomeMod || 0) + Number(loc.contextMod || 0);
    const basePool = skRating > 0 ? Math.max(0, cha + skRating + wound) : Math.max(0, cha - 1 + wound);
    const netPool = Math.max(0, basePool + totalMod);
    const disguisePool = disguiseRating > 0 ? Math.max(0, intAttr + disguiseRating + wound) : Math.max(0, intAttr - 1 + wound);
    const impersonationPool = impersonationRating > 0 ? Math.max(0, cha + impersonationRating + wound) : Math.max(0, cha - 1 + wound);
    const socialLimit = Number(sheet?.derived?.limits?.Social ?? Math.ceil((cha * 2 + wil + Math.ceil(ess)) / 3));

    return `
      <div id="swn-social-aug-anchor" class="pt-3 mt-3 border-t md-divider space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onclick="SR5SocialDisguiseCon.togglePanel()" title="Expand or collapse Social Modifiers, Disguise and Con matrix" class="flex items-center gap-2.5 text-left bg-transparent border-0 cursor-pointer py-0.5 px-0 text-inherit min-w-0">
            <span class="md-icon-btn w-6 h-6 mono text-xs font-bold shrink-0 self-center">${isExpanded ? "v" : ">"}</span>
            <div class="min-w-0">
              <span class="md-overline block leading-tight">Social, Disguise &amp; Con</span>
              <div class="text-sm font-bold leading-snug">Social Modifiers, Cover &amp; Deception</div>
            </div>
          </button>
          <div class="flex flex-wrap items-center gap-1.5 mono text-xs shrink-0">
            <button type="button" onclick="if(window.SR5CampaignContactsMap) SR5CampaignContactsMap.openModal()" class="md-btn-tonal py-0.5 px-2 text-xs">Contact Map</button>
            <span class="md-badge-secondary px-2 py-0.5 font-semibold" title="Social limit for social tests">Lim ${socialLimit}</span>
            <span class="md-badge-primary px-2.5 py-0.5 font-bold" title="Net dice pool for selected social skill">${esc(loc.activeSkill)}: ${netPool}d6</span>
          </div>
        </div>

        ${isExpanded ? `
          <div class="md-card-inner p-3.5 space-y-3 text-xs mono">
            <div class="flex flex-wrap gap-1.5">
              ${SOCIAL_SKILLS.map(sk => `
                <button type="button"
                        onclick="SR5SocialDisguiseCon.setActiveSkill('${sk}')"
                        class="md-chip py-1 px-2.5 text-xs ${loc.activeSkill === sk ? "selected" : ""}">
                  ${esc(sk)}
                </button>
              `).join("")}
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <label class="block min-w-0" title="NPC attitude toward the character">
                <span class="md-overline block text-[10px] mb-0.5 opacity-80">NPC Attitude</span>
                <select onchange="SR5SocialDisguiseCon.setAttitudeMod(this.value)" class="md-select py-1 text-xs mono w-full">
                  ${ATTITUDES.map(a => `<option value="${a.val}" ${loc.attitudeMod === a.val ? "selected" : ""}>${esc(a.label)}</option>`).join("")}
                </select>
              </label>

              <label class="block min-w-0" title="Desired outcome relative to NPC interests">
                <span class="md-overline block text-[10px] mb-0.5 opacity-80">Outcome</span>
                <select onchange="SR5SocialDisguiseCon.setOutcomeMod(this.value)" class="md-select py-1 text-xs mono w-full">
                  ${OUTCOMES.map(o => `<option value="${o.val}" ${loc.outcomeMod === o.val ? "selected" : ""}>${esc(o.label)}</option>`).join("")}
                </select>
              </label>

              <label class="block min-w-0" title="Con evidence (+1/+2), attire/distraction or disguise/situation modifier">
                <span class="md-overline block text-[10px] mb-0.5 opacity-80">Con / Situational</span>
                <input type="number"
                       min="-10"
                       max="10"
                       value="${loc.contextMod}"
                       onchange="SR5SocialDisguiseCon.setContextMod(this.value)"
                       class="md-input w-full py-1 px-2 text-xs mono font-bold text-center" />
              </label>
            </div>

            <div class="md-card-high p-2.5 rounded-xl flex flex-wrap items-center justify-between gap-2">
              <div>
                <div class="font-bold">${esc(loc.activeSkill)} (CHA ${cha} + Skill ${skRating}${wound < 0 ? ` ${wound} Wound` : ""} ${totalMod >= 0 ? "+" + totalMod : totalMod} Mod)</div>
                <div class="md-body-sm">Disguise: <b>${disguisePool}d6</b> | Impersonation: <b>${impersonationPool}d6</b></div>
              </div>
              <span class="md-badge-primary px-2.5 py-1 font-bold">${netPool} DICE [Lim ${socialLimit}]</span>
            </div>
            ${window.SR5AugLinks ? window.SR5AugLinks.renderDomainStrip("social", state, sheet) : ""}
          </div>
        ` : ""}
      </div>
    `;
  }

  return { renderPanel, togglePanel, ensureExpanded, setActiveSkill, setAttitudeMod, setOutcomeMod, setContextMod };
})();
