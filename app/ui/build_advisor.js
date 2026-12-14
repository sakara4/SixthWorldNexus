/**
 * SIXTH WORLD NEXUS UI - PHASE 4: BUILD ADVISOR, CONFLICT VALIDATOR & STARTER TEMPLATES
 * Exposed on window.SR5BuildAdvisor. 100% offline, zero dice rollers.
 */
window.SR5BuildAdvisor = (function() {
  let showTemplates = false;

  const EXTRA_TEMPLATES = {
    face: {
      uid: "tpl_face", name: "Velvet // Corporate Social Face", handle: "Velvet",
      buildMethod: "priority", gameplayLevel: "Standard", metatype: "Elf",
      priorities: { attributes: "A", skills: "B", resources: "C", heritage: "D", talent: "E" },
      selectedTalent: "Mundane", tradition: "Hermetic",
      attrSpent: { BOD: 2, AGI: 3, REA: 3, STR: 1, WIL: 4, LOG: 3, INT: 4, CHA: 4 },
      specSpent: { EDG: 0, MAG: 0, RES: 0 }, skillGroups: { Influence: 5 },
      skills: { Con: 6, Disguise: 5, Impersonation: 5, Perception: 5, Pistols: 4, Sneaking: 4, Palming: 4 },
      skillSpecs: { Con: "Fast Talk" },
      knowledgeSkills: [{ name: "English (Native)", category: "Language", isNative: true, rating: 0 }, { name: "Corporate Etiquette", category: "Professional", rating: 5 }, { name: "Seattle High Society", category: "Interest", rating: 4 }],
      qualities: [{ name: "First Impression", rating: 1 }, { name: "Blandness", rating: 1 }],
      augmentations: [
        { name: "Tailored Pheromones", rating: 3, type: "bioware", grade: "Standard", wireless: false },
        { name: "Datajack", rating: 1, type: "cyberware", grade: "Standard", wireless: true }
      ],
      weapons: [{ name: "Ares Light Fire 75", ammoType: "Regular Ammo", wireless: true }],
      armors: [{ name: "Actioneer Business Clothes", rating: 1, equipped: true }],
      gear: [
        { name: "Fake SIN", rating: 4, qty: 1, identityName: "Elena Vance (Corp Exec)", licenses: [{ name: "Firearms License", rating: 4 }, { name: "Concealed Carry Permit", rating: 4 }] },
        { name: "Transys Avalon", rating: 6, qty: 1 }
      ],
      contacts: [{ name: "Fixer Sterling", role: "High-End Fixer", connection: 5, loyalty: 3 }, { name: "Club Owner Jax", role: "Info Broker", connection: 4, loyalty: 3 }],
      lifestyles: [{ name: "Medium", months: 1, qualities: [] }],
      activeModules: { combat: true, matrix: false, magic: false, rigger: false, social: true }
    },
    adept: {
      uid: "tpl_adept", name: "Kaze // Stealth Blade Adept", handle: "Kaze",
      buildMethod: "priority", gameplayLevel: "Standard", metatype: "Elf",
      priorities: { attributes: "A", talent: "B", skills: "C", heritage: "D", resources: "E" },
      selectedTalent: "Adept - 6 Magic", tradition: "Hermetic",
      attrSpent: { BOD: 3, AGI: 5, REA: 5, STR: 3, WIL: 4, LOG: 1, INT: 3, CHA: 0 },
      specSpent: { EDG: 0, MAG: 0, RES: 0 }, skillGroups: { Athletics: 2 },
      skills: { Blades: 6, Sneaking: 6, Perception: 5, "Unarmed Combat": 4, Pistols: 3, Etiquette: 2 },
      skillSpecs: { Blades: "Swords" },
      knowledgeSkills: [{ name: "English (Native)", category: "Language", isNative: true, rating: 0 }, { name: "Seattle Syndicates", category: "Street", rating: 4 }],
      qualities: [{ name: "Mentor Spirit", rating: 1 }],
      powers: [
        { name: "Improved Reflexes", rating: 2 },
        { name: "Combat Sense", rating: 2 },
        { name: "Improved Ability (combat)", rating: 2, selectedTarget: "Blades" },
        { name: "Killing Hands", rating: 1 }
      ],
      weapons: [{ name: "Katana", ammoType: "Regular Ammo", wireless: false }],
      armors: [{ name: "Armor Jacket", rating: 1, equipped: true }],
      gear: [
        { name: "Fake SIN", rating: 3, qty: 1, identityName: "Kenji Sato", licenses: [{ name: "Weapon License", rating: 3 }] },
        { name: "Erika Elite", rating: 4, qty: 1 }
      ],
      contacts: [{ name: "Sensei Ken", role: "Martial Arts Master", connection: 3, loyalty: 4 }],
      lifestyles: [{ name: "Low", months: 1, qualities: [] }],
      activeModules: { combat: true, matrix: false, magic: true, rigger: false, social: true }
    },
    techno: {
      uid: "tpl_techno", name: "Pulse // Resonance Technomancer", handle: "Pulse",
      buildMethod: "priority", gameplayLevel: "Standard", metatype: "Human",
      priorities: { talent: "A", attributes: "B", skills: "C", heritage: "D", resources: "E" },
      selectedTalent: "Technomancer - 6 Resonance/7 Complex Forms", tradition: "Hermetic",
      attrSpent: { BOD: 2, AGI: 2, REA: 2, STR: 1, WIL: 5, LOG: 5, INT: 4, CHA: 3 },
      specSpent: { EDG: 2, MAG: 0, RES: 0 }, skillGroups: { Tasking: 2 },
      skills: { Hacking: 6, Computer: 5, Software: 6, Compiling: 5, Registering: 4, Sneaking: 4, Perception: 4 },
      skillSpecs: { Software: "Threading" },
      knowledgeSkills: [{ name: "English (Native)", category: "Language", isNative: true, rating: 0 }, { name: "Matrix Architecture", category: "Professional", rating: 5 }, { name: "Resonance Realms", category: "Academic", rating: 4 }],
      qualities: [{ name: "Focused Concentration", rating: 2 }],
      complexForms: [{ name: "Resonance Spike" }, { name: "Cleaner" }, { name: "Editor" }, { name: "Puppeteer" }, { name: "Static Veil" }],
      sprites: [{ name: "Crack Sprite", level: 5, tasks: 3, registered: true }],
      weapons: [{ name: "Defiance EX Shocker", ammoType: "Regular Ammo", wireless: true }],
      armors: [{ name: "Armor Jacket", rating: 1, equipped: true }],
      gear: [{ name: "Fake SIN", rating: 3, qty: 1, identityName: "Alex Mercer", licenses: [] }],
      contacts: [{ name: "BitBroker", role: "Matrix Info Broker", connection: 4, loyalty: 3 }],
      lifestyles: [{ name: "Low", months: 1, qualities: [] }],
      activeModules: { combat: true, matrix: true, magic: false, rigger: false, social: true }
    },
    shaman: {
      uid: "tpl_shaman", name: "Coyote // Street Spirit Shaman", handle: "Coyote",
      buildMethod: "priority", gameplayLevel: "Standard", metatype: "Human",
      priorities: { talent: "A", attributes: "B", skills: "C", heritage: "D", resources: "E" },
      selectedTalent: "Magician - 6 Magic/10 Spells", tradition: "Shamanic", mentorSpirit: "Coyote",
      attrSpent: { BOD: 2, AGI: 2, REA: 3, STR: 1, WIL: 5, LOG: 2, INT: 4, CHA: 5 },
      specSpent: { EDG: 2, MAG: 0, RES: 0 }, skillGroups: { Conjuring: 2 },
      skills: { Summoning: 6, Spellcasting: 6, Assensing: 5, Counterspelling: 4, Con: 4, Perception: 4, Sneaking: 4 },
      skillSpecs: { Summoning: "Spirits of Man" },
      knowledgeSkills: [{ name: "English (Native)", category: "Language", isNative: true, rating: 0 }, { name: "Astral Topography", category: "Interest", rating: 4 }],
      qualities: [{ name: "Mentor Spirit", rating: 1 }],
      spells: [{ name: "Stunbolt" }, { name: "Heal" }, { name: "Improved Invisibility" }, { name: "Physical Mask" }, { name: "Spirit Barrier" }, { name: "Levitate" }],
      spirits: [{ name: "Spirit of Man", force: 5, services: 3, bound: false }],
      weapons: [{ name: "Ares Light Fire 75", ammoType: "Regular Ammo", wireless: true }],
      armors: [{ name: "Lined Coat", rating: 1, equipped: true }],
      gear: [{ name: "Fake SIN", rating: 3, qty: 1, identityName: "Sam Redfeather", licenses: [{ name: "Magic License", rating: 3 }] }, { name: "Meta Link", rating: 1, qty: 1 }],
      contacts: [{ name: "Mama Rosa", role: "Talismonger", connection: 4, loyalty: 4 }],
      lifestyles: [{ name: "Low", months: 1, qualities: [] }],
      activeModules: { combat: true, matrix: false, magic: true, rigger: false, social: true }
    }
  };

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function toggleTemplates() {
    showTemplates = !showTemplates;
    if (window.AppStore) window.AppStore.update(() => {});
  }

  function loadTemplate(key) {
    if (!window.AppStore) return;
    if (["samurai", "decker", "mage", "rigger"].includes(key)) {
      window.AppStore.loadArchetype(key);
      return;
    }
    const tpl = EXTRA_TEMPLATES[key];
    if (!tpl) return;
    const fresh = JSON.parse(JSON.stringify(tpl));
    fresh.uid = `tpl_${key}_${Date.now()}`;
    const migrated = window.SR5Schema ? window.SR5Schema.migrateCharacterState(fresh) : fresh;
    window.AppStore.roster[migrated.uid] = migrated;
    window.AppStore.loadFromRoster(migrated.uid);
  }

  function analyzeBuild(state, sheet) {
    const conflicts = [];
    const pitfalls = [];
    const reg = window.SR5Registry;
    const req = window.SR5Requirements;

    // 1. CONFLICT VALIDATION: Augmentation & Quality <forbidden>/<required>
    if (reg && req) {
      for (const aug of (state.augmentations || [])) {
        const dom = aug.type === "bioware" ? "bioware" : "cyberware";
        const col = aug.type === "bioware" ? "biowares" : "cyberwares";
        const def = reg.getById(aug.id) || reg.getByName(dom, col, aug.name || aug.id);
        if (!def) continue;
        const v = req.validateItem(def, sheet, reg);
        if (!v.allowed) {
          conflicts.push({ tab: "augs", msg: `Aug Conflict (${aug.name}): ${v.reasons[0]}` });
        }
      }
    }

    // 2. Adept Way discount cap check
    const hasWay = (state.qualities || []).some(q => /'s way|way of the/i.test(q.name || ""));
    if (hasWay) {
      const mag = Number(sheet.attrs?.MAG?.total || 0);
      const maxWay = Math.floor(mag / 2);
      const wayCount = (state.powers || []).filter(p => p.wayDiscount).length;
      if (wayCount > maxWay) {
        conflicts.push({ tab: "magic_vehicles", msg: `Adept Way discounts (${wayCount}) exceed floor(MAG/2) = ${maxWay}.` });
      }
    }

    // 3. Focus Addiction check
    if (sheet.magic?.foci?.overAddictionRisk) {
      conflicts.push({ tab: "magic_vehicles", msg: `Focus Addiction Risk: Bonded Force (${sheet.magic.foci.totalBondedForce}) > MAG x 2 (${sheet.magic.foci.addictionThreshold}).` });
    }

    // 4. Awakened / Techno Essence loss warning
    if ((sheet.attrs?.MAG?.min > 0 || sheet.attrs?.RES?.min > 0) && Number(sheet.essenceLost || 0) >= 1) {
      pitfalls.push({ tab: "augs", msg: `Essence loss (-${sheet.essenceLost.toFixed(2)}) reduced Magic/Resonance by -${Math.ceil(sheet.essenceLost)}.` });
    }

    // 5. Missing Fake SIN & Licenses for Restricted items
    const sins = (state.gear || []).filter(g => /fake sin/i.test(g.name || ""));
    if (sins.length === 0) {
      pitfalls.push({ tab: "gear", msg: "No Fake SIN (add one in Gear)." });
    } else {
      const totalLics = sins.reduce((s, g) => s + (g.licenses?.length || 0), 0);
      const hasGearNeedingLic = (state.weapons?.length || 0) > 0 || (state.augmentations?.length || 0) > 0 || Boolean(state.cyberdeck?.active);
      if (totalLics === 0 && hasGearNeedingLic) {
        pitfalls.push({ tab: "gear", msg: "No Fake Licenses attached to Fake SIN (attach Firearms/Augmentation/Matrix licenses)." });
      }
    }

    // 6. Missing Commlink / Cyberdeck / Living Persona
    const hasComm = (state.gear || []).some(g => {
      const gd = reg?.getByName?.("gear", "gears", g.name || g.id);
      return (gd && /commlinks|cyberdecks/i.test(gd.category || "")) || /commlink|meta link|erika|hermes|transys|fairlight|renraku|sony/i.test(g.name || "");
    });
    if (!hasComm && !state.cyberdeck?.active && !sheet.matrix?.useLivingPersona && !sheet.isAI) {
      pitfalls.push({ tab: "gear", msg: "No Commlink or Cyberdeck. Add one in Gear." });
    }

    // 7. Low Damage Soak (< 12d6)
    const soak = Number(sheet.derived?.soakPool || 0);
    if (!sheet.isAI && soak < 12) {
      pitfalls.push({ tab: "gear", msg: `Low Damage Soak (${soak}d6). Consider higher armor.` });
    }

    // 8. Low Composure or Judge Intentions (< 6d6)
    const comp = Number(sheet.derived?.composure || 0);
    const judge = Number(sheet.derived?.judgeIntentions || 0);
    if (comp < 6 || judge < 6) {
      pitfalls.push({ tab: "attributes", msg: `Low Mental/Social Resist (Composure ${comp}d6, Judge Intentions ${judge}d6).` });
    }

    // 9. Missing Perception or Sneaking (case-insensitive lookup across aggregated skillRatings & computedSkills)
    const getSkillR = (targetName) => {
      const low = targetName.toLowerCase();
      if (sheet.skillRatings) {
        if (typeof sheet.skillRatings[targetName] === "number") return sheet.skillRatings[targetName];
        if (typeof sheet.skillRatings[low] === "number") return sheet.skillRatings[low];
        for (const [k, v] of Object.entries(sheet.skillRatings)) {
          if (String(k).toLowerCase() === low) return Number(v || 0);
        }
      }
      const comp = Array.isArray(sheet.computedSkills)
        ? sheet.computedSkills.find((s) => String(s?.name || "").toLowerCase() === low)
        : null;
      return Number(comp?.rating || 0);
    };
    const percR = getSkillR("Perception");
    const snkR  = getSkillR("Sneaking");
    if (percR === 0 || snkR === 0) {
      const miss = [percR === 0 ? "Perception" : "", snkR === 0 ? "Sneaking" : ""].filter(Boolean).join(" & ");
      pitfalls.push({ tab: "skills", msg: `Untrained core skills: ${miss}.` });
    }

    // 10. Unused Free Contact / Knowledge Points
    if ((sheet.budgets?.contactPoints?.remaining || 0) >= 3) {
      pitfalls.push({ tab: "gear", msg: `${sheet.budgets.contactPoints.remaining} free Contact Points unspent (CHA x 3).` });
    }
    if ((sheet.budgets?.knowledgePoints?.remaining || 0) >= 4) {
      pitfalls.push({ tab: "skills", msg: `${sheet.budgets.knowledgePoints.remaining} free Knowledge Skill Points unspent.` });
    }

    return { conflicts, pitfalls };
  }

  function renderSupportingCard(state, sheet) {
    const { conflicts, pitfalls } = analyzeBuild(state, sheet);
    const totalIssues = conflicts.length + pitfalls.length;
    const badgeCls = conflicts.length > 0 ? "md-badge-error" : (pitfalls.length > 0 ? "md-badge-tertiary" : "md-badge-primary");
    const badgeText = conflicts.length > 0 ? `${conflicts.length} CONFLICT(S)` : (pitfalls.length > 0 ? `${pitfalls.length} TIP(S)` : "RUN READY");

    return `
      <details class="swn-hud-fold" ${conflicts.length > 0 ? "open" : ""}>
        <summary class="swn-hud-fold-sum">
          <span class="swn-fold-left"><span class="swn-fold-chevron">&gt;</span><span>Build Advisor</span></span>
          <span class="${badgeCls} px-2 py-0.5 mono text-[11px] font-bold">${badgeText}</span>
        </summary>
        <div class="swn-hud-fold-body space-y-3">
          ${totalIssues === 0 ? `
            <div class="md-body-sm" style="color: var(--md-primary);">No build issues found.</div>
          ` : `
            <div class="space-y-1.5">
              ${conflicts.map(c => `
                <button type="button" onclick="AppStore.setBuilderTab('${c.tab}')" class="md-badge-error w-full text-left px-2.5 py-1.5 text-xs font-medium border-0 cursor-pointer">
                  [CONFLICT] ${esc(c.msg)}
                </button>
              `).join("")}
              ${pitfalls.slice(0, 6).map(p => `
                <button type="button" onclick="AppStore.setBuilderTab('${p.tab}')" class="md-card-inner w-full text-left px-2.5 py-1.5 text-xs border-0 cursor-pointer hover:brightness-110" style="color: var(--md-tertiary);">
                  &bull; ${esc(p.msg)}
                </button>
              `).join("")}
            </div>
          `}

        <div class="pt-2 border-t md-divider space-y-2">
          <button type="button" onclick="SR5BuildAdvisor.toggleTemplates()" class="md-btn-tonal w-full py-1.5 text-xs">
            ${showTemplates ? 'Hide Archetype Starter Templates' : 'Load Classic Archetype Template (8)'}
          </button>
          ${showTemplates ? `
            <div class="grid grid-cols-2 gap-1.5 text-xs">
              <button type="button" onclick="SR5BuildAdvisor.loadTemplate('samurai')" class="md-btn-outlined py-1 px-2">Street Sam</button>
              <button type="button" onclick="SR5BuildAdvisor.loadTemplate('decker')" class="md-btn-outlined py-1 px-2">Decker</button>
              <button type="button" onclick="SR5BuildAdvisor.loadTemplate('mage')" class="md-btn-outlined py-1 px-2">Combat Mage</button>
              <button type="button" onclick="SR5BuildAdvisor.loadTemplate('rigger')" class="md-btn-outlined py-1 px-2">Drone Rigger</button>
              <button type="button" onclick="SR5BuildAdvisor.loadTemplate('face')" class="md-btn-tonal py-1 px-2">Social Face</button>
              <button type="button" onclick="SR5BuildAdvisor.loadTemplate('adept')" class="md-btn-tonal py-1 px-2">Blade Adept</button>
              <button type="button" onclick="SR5BuildAdvisor.loadTemplate('techno')" class="md-btn-tonal py-1 px-2">Technomancer</button>
              <button type="button" onclick="SR5BuildAdvisor.loadTemplate('shaman')" class="md-btn-tonal py-1 px-2">Street Shaman</button>
            </div>
          ` : ''}
        </div>
        </div>
      </details>
    `;
  }

  return { analyzeBuild, renderSupportingCard, toggleTemplates, loadTemplate };
})();
