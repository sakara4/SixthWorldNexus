/**
 * SIXTH WORLD NEXUS UI - PHASE 2: CAMPAIGN & HOUSE RULES (window.SR5CampaignRules)
 * Manages local campaign configuration & campaign_rules.json import/export.
 * All house rules default to OFF so core SR5 rules remain strictly untouched unless toggled.
 */
window.SR5CampaignRules = (function() {
  const STORAGE_KEY = "chummernext_campaign_rules_v1";

  const DEFAULT_RULES = {
    schemaVersion: 1,
    campaignName: "Seattle 2075 // Standard SR5",
    defaultPlayLevel: "Standard",
    bookPreset: "all",
    availCapOverride: "auto", // "auto" | "unlimited" | number
    k2nCapOverride: 0,        // 0 = SR5 standard (10K / 40K Born Rich)
    houseRules: {
      allowBetaChargen: false,
      allowGroupBreakChargen: false,
      ignoreGridPenalties: false,
      extraKnowledgeMult: false
    },
    conflictSelections: {},
    notes: ""
  };

  let rules = JSON.parse(JSON.stringify(DEFAULT_RULES));
  let conflictTopicFilter = "ALL";

  function classifyConflictTopic(cid) {
    const id = String(cid || "").toUpperCase();
    if (id.includes("-ERR-")) return "Errata";
    if (id.includes("-ESS-") || id.includes("-AUG-") || id.includes("-CYB-")) return "Ware & Essence";
    if (id.includes("-COM-") || id.includes("-ARM-") || id.includes("FIRST-AID") || id.includes("CALLED-SHOT") || id.includes("THROWN")) return "Combat";
    if (id.includes("-MAG-")) return "Magic";
    if (id.includes("-MTX-")) return "Matrix";
    if (id.includes("-RIG-") || id.includes("DRONE") || id.includes("REPAIR")) return "Rigging";
    return "Other";
  }

  function setConflictTopic(topic) {
    conflictTopicFilter = String(topic || "ALL");
    refreshModalIfOpen();
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          rules = {
            ...DEFAULT_RULES,
            ...parsed,
            houseRules: { ...DEFAULT_RULES.houseRules, ...(parsed.houseRules || {}) },
            conflictSelections: { ...(parsed.conflictSelections || {}) }
          };
        }
      }
    } catch (_) {}
  }

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(rules)); } catch (_) {}
  }

  load();

  function esc(s) {
    return (window.escHtml || (v => String(v ?? "")))(s);
  }

  function getRules() {
    return rules;
  }

  // Engelsk UI-översättning för de 26 regelkonflikterna i rule_graph/source_conflicts.json
  const CONFLICT_EN = {
    "CFL-ESS-USED-BIOCOMP-ADAPSIN": {
      title: "Essence Stacking: Grade + Biocompatibility + Adapsin",
      summary: "Core & Chrome Flesh don't specify how cyberware grade (Used 1.25, Alpha 0.80) combines with -10% Biocompatibility and -10% Adapsin.",
      opts: {
        opt_multiplicative: "Multiplicative chain (Base x Grade x 0.9 x 0.9)",
        opt_additive_discounts_on_grade: "Additive discounts on grade (Base x (Grade - 0.10 - 0.10))",
        opt_grade_times_summed_discounts: "Grade x summed discounts (Base x Grade x (1 - 0.20))"
      }
    },
    "CFL-AUG-INIT-STACKING-CAP": {
      title: "Initiative Stacking: Wired Reflexes + Reaction Enhancers",
      summary: "Wireless Wired Reflexes + Reaction Enhancers can stack above the +4 augmented attribute cap, while base rules say they don't combine.",
      opts: {
        opt_wireless_stack_above_4: "Allow wireless additive stacking above +4 cap",
        opt_strict_no_stack_highest_only: "Strict no-stacking: highest single Reaction bonus only"
      }
    },
    "CFL-COM-MULTI-ATTACK-DEFENSE": {
      title: "Multiple Attacks Defense Penalty (Burst / Full-Auto)",
      summary: "Unclear whether each target takes the full firing-mode defense penalty (-2/-5/-9) or a penalty split by bullets per target.",
      opts: {
        opt_split_rounds_per_target: "Split rounds per target: -(floor(bullets / targets) - 1)",
        opt_full_mode_penalty: "Full firing-mode penalty against every target (-2/-5/-9)"
      }
    },
    "CFL-COM-CHUNKY-SALSA": {
      title: "Confined Explosions (Chunky Salsa)",
      summary: "SR5 Core p. 183 describes both summing rebound waves directly and halving secondary simultaneous blast DV.",
      opts: {
        opt_direct_sum_rebounds: "Direct sum of initial blast + rebound waves (Classic Chunky Salsa)",
        opt_half_additional_waves: "Halved rebounds: initial DV + floor(rebounds / 2)"
      }
    },
    "CFL-CYB-LIMB-ATTRIBUTES": {
      title: "Cyberlimb Attribute Averaging",
      summary: "SR5 Core p. 455-456 lists skull/torso as cyberlimbs and mentions both averaging involved limbs and using the weakest limb.",
      opts: {
        opt_4_limbs_average: "4-limb average (arms + legs, excluding skull/torso)",
        opt_6_parts_average: "6-part full-body average (including skull & torso)",
        opt_weakest_limb_coordination: "Careful coordination: lowest value among involved limbs"
      }
    },
    "CFL-ARM-CUSTOM-FIT-STACK": {
      title: "Armor Accessory Stack & STR Encumbrance",
      summary: "SR5 Core p. 169 caps '+' armor accessories at STR and applies -1 AGI/REA per 2 points over STR; tables differ on whether excess '+' armor still counts.",
      opts: {
        opt_cap_armor_at_str_raw: "Strict STR cap on armor bonus: worn + min(accessory, STR)",
        opt_full_accessory_with_encumbrance: "Allow full '+' bonus above STR while taking encumbrance penalty"
      }
    },
    "CFL-MAG-FORCE1-REAGENTS-SUSTAIN": {
      title: "Force 1 + Reagents with Focused Concentration",
      summary: "Reagents raise a Force 1 spell's Limit, while Focused Concentration & Sustaining Foci literally check only Force <= Rating.",
      opts: {
        opt_force_only_raw: "Strict RAW: check Force <= Rating only (0 sustaining penalty)",
        opt_effective_limit_blocks_free_sustain: "Table cap: reagent-raised Limit > Rating takes normal -2 penalty"
      }
    },
    "CFL-RIG-GUNNERY-ATTRIBUTE": {
      title: "Remote / Rigged Gunnery Attribute",
      summary: "SR5 Core p. 183-184 uses Gunnery + Logic for remote/sensor attacks, while p. 146 & p. 238 use Gunnery + Agility.",
      opts: {
        opt_logic_remote_and_sensor: "Gunnery + Logic for remote, sensor-targeted & jumped-in weapons",
        opt_agility_control_device: "Gunnery + Agility even for remote / Control Device attacks"
      }
    },
    "CFL-MTX-PAN-DIRECT-NOISE": {
      title: "Host WAN Direct Connection & Noise",
      summary: "SR5 Core p. 232-233 treats Host WAN devices as directly connected (0 total Noise), while p. 267 only zeros distance Noise.",
      opts: {
        opt_host_wan_true_direct_connection: "True Direct Connection: ignore all distance & situational Noise (0)",
        opt_host_wan_zero_distance_only: "Zero distance Noise only: situational/spam Noise still applies"
      }
    },
    "CFL-RIG-HOTSIM-BONUS": {
      title: "Hot-Sim VR Bonus While Jumped In",
      summary: "SR5 Core p. 229 & p. 266 paragraph 1 give +2 dice in Hot-Sim VR, while p. 266 paragraph 2 literally says +1 for rigging.",
      opts: {
        opt_hotsim_plus_2_unified: "Unified +2 Hot-Sim VR bonus when Jumped In",
        opt_hotsim_plus_1_rigging_raw: "Literal p. 266 rigging text: +1 Hot-Sim bonus when Jumped In"
      }
    },
    "CFL-MTX-SUBMERSION-KARMA-COST": {
      title: "Technomancer Submersion Karma Cost",
      summary: "SR5 Core p. 257 prints '10 x (Grade x 3)' instead of '10 + (Grade x 3)' (parallel to Initiation on p. 325).",
      opts: {
        opt_submersion_errata_plus: "Errata / Initiation formula: 10 + (Grade x 3) Karma",
        opt_submersion_raw_printed: "Literal printed SR5 Core p. 257: 10 x (Grade x 3) Karma"
      }
    },
    "CFL-COM-BOW-DAMAGE-RATING": {
      title: "Bow Damage Rating Cap",
      summary: "SR5 Core p. 184 uses min(Bow, Arrow) for damage, while p. 424 also caps it by the archer's Strength.",
      opts: {
        opt_bow_min_str_bow_arrow: "SR5 Core p. 424: lowest of Strength, Bow Rating & Arrow Rating",
        opt_bow_min_bow_arrow_only: "SR5 Core p. 184: lowest of Bow Rating & Arrow Rating only"
      }
    },
    "CFL-SOC-TROLL-LIFESTYLE-COST": {
      title: "Troll Lifestyle Cost Multiplier",
      summary: "SR5 Core p. 96 lists +50% Lifestyle cost (150%) for Trolls, while p. 421 lists +100% (200%).",
      opts: {
        opt_troll_lifestyle_200_p421: "SR5 Core p. 421: +100% Troll Lifestyle cost (200%)",
        opt_troll_lifestyle_150_p96: "SR5 Core p. 96: +50% Troll Lifestyle cost (150%)"
      }
    },
    "CFL-ESS-HOLE-UPGRADE": {
      title: "Essence Holes & Augmentation Upgrades",
      summary: "Core p. 52 doesn't define Essence Holes, while Chrome Flesh assumes removed ware leaves a reusable Essence Hole.",
      opts: {
        opt_fill_essence_hole_standard: "Standard Essence Hole: new ware fills removed hole first",
        opt_strict_no_hole_reuse_core_raw: "Strict Core RAW: no reusable hole, every new ware pays full Essence",
        opt_upgrade_refunds_difference: "Upgrade difference: upgrading grade charges only net Essence change"
      }
    },
    "CFL-SKL-SKILL-GROUP-TRAINING-TIME": {
      title: "Skill Group Training Time",
      summary: "SR5 Core p. 105 text says Rating x 1 month (4 weeks), while the p. 107 table says Rating x 2 weeks.",
      opts: {
        opt_table_2_weeks: "SR5 Core p. 107 table: New Rating x 2 weeks",
        opt_text_1_month: "SR5 Core p. 105 text: New Rating x 1 month (4 weeks)"
      }
    },
    "CFL-COM-BLIND-FIRE-CONCEALED-DEFENSE": {
      title: "Blind Fire vs Fully Concealed Target",
      summary: "SR5 Core p. 190 grants +4 Good Cover with -6 Blind Fire, while p. 197 treats a fully hidden defender as unaware (0 defense).",
      opts: {
        opt_good_cover_plus4_p190: "SR5 Core p. 190: +4 Good Cover defense alongside -6 Blind Fire",
        opt_unaware_no_defense_p197: "SR5 Core p. 197: fully concealed defender is unaware (0 defense bonus)"
      }
    },
    "CFL-ERR-SPRITE-MAX-REGISTERED": {
      title: "Max Registered Sprites (Core vs Errata)",
      summary: "Printed SR5 Core p. 256 caps registered sprites at Charisma; 2014 Errata changes it to Logic.",
      opts: {
        opt_err14_logic: "Official Errata (2014): max registered sprites = Logic",
        opt_core_printed_charisma: "Printed Core p. 256: max registered sprites = Charisma"
      }
    },
    "CFL-ERR-PERISCOPE-CORNER-PENALTY": {
      title: "Wireless Periscope Corner Penalty (Core vs Errata)",
      summary: "Printed SR5 Core p. 432 reduces corner penalty to -2; 2014 Errata reduces it to -1.",
      opts: {
        opt_err14_minus_1: "Official Errata (2014): -1 dice penalty with wireless periscope",
        opt_core_printed_minus_2: "Printed Core p. 432: -2 dice penalty with wireless periscope"
      }
    },
    "CFL-ERR-RG-REPAIR-MATERIALS-PCT": {
      title: "Repair Material Cost % (Run & Gun vs Errata)",
      summary: "Printed Run & Gun p. 154 sets repair materials at 10%/box; 2014 Errata lowers it to 2%/box.",
      opts: {
        opt_rg_err14_2pct: "Official Errata (2014): 2% per damage box (+10%/5%/3%)",
        opt_rg_printed_10pct: "Printed Run & Gun p. 154: 10% per damage box (+50%/25%/15%)"
      }
    },
    "CFL-ERR-SG-ENDOWMENT-MAX-TARGETS": {
      title: "Endowment Max Targets (Street Grimoire vs Errata)",
      summary: "Printed Street Grimoire p. 195 caps Endowment at Magic x 2; 2014 Errata changes it to Magic.",
      opts: {
        opt_sg_err14_magic: "Official Errata (2014): max targets = Spirit's Magic",
        opt_sg_printed_2x_magic: "Printed Street Grimoire p. 195: max targets = Magic x 2"
      }
    },
    "CFL-ERR-SG-AMBIDEXTERITY-DURATION": {
      title: "Ambidexterity Spell Duration (Street Grimoire vs Errata)",
      summary: "Printed Street Grimoire lists Sustained (min 2 turns); 2014 Errata changes it to Instantaneous (1 turn/hit).",
      opts: {
        opt_sg_err14_hits: "Official Errata (2014): 1 Combat Turn per hit",
        opt_sg_printed_min2: "Printed Street Grimoire: minimum 2 turns (max(2, hits))"
      }
    },
    "CFL-CROSS-FIRST-AID-BOXES-CORE-VS-BB": {
      title: "First Aid Healing Cap (Core vs Bullets & Bandages)",
      summary: "Core caps healing at min(net hits, First Aid); Bullets & Bandages Care Under Fire doubles it and allows Medkit rating.",
      opts: {
        opt_bb_care_under_fire: "Bullets & Bandages (Care Under Fire): 2 x min(hits, max(Skill, Medkit))",
        opt_core_first_aid_cap: "SR5 Core: strict min(net hits, First Aid Skill)"
      }
    },
    "CFL-CROSS-DRONE-CM-CORE-VS-R5": {
      title: "Anthropomorphic Drone Condition Monitor (Core vs Rigger 5.0)",
      summary: "Core uses 6 + ceil(Body/2) for drones; Rigger 5.0 gives anthro drones 8 + floor(Body/2).",
      opts: {
        opt_r5_anthro_cm: "Rigger 5.0 (Anthro Drone): 8 + floor(Body/2)",
        opt_core_drone_cm: "SR5 Core standard formula: 6 + ceil(Body/2)"
      }
    },
    "CFL-CROSS-SMALL-THROWN-READY-CORE-VS-HT": {
      title: "Ready Small Thrown / Syringe Darts (Core vs Hard Targets)",
      summary: "Core readies ceil(AGI/2) small thrown weapons; Hard Targets uses floor(AGI/2) for syringe darts.",
      opts: {
        opt_ht_syringe_floor: "Hard Targets (Syringe Ready): floor(Agility/2)",
        opt_core_thrown_ceil: "SR5 Core (Ready Small Thrown): ceil(Agility/2)"
      }
    },
    "CFL-CROSS-REPAIR-PARTS-COST-RG-VS-R5": {
      title: "Vehicle Repair Parts Cost (Run & Gun vs Rigger 5.0)",
      summary: "Run & Gun p. 144 charges 10% of base cost per box; Rigger 5.0 p. 29 charges 5% for vehicles/drones.",
      opts: {
        opt_r5_vehicle_5pct: "Rigger 5.0 p. 29: 5% of base cost per repaired box",
        opt_rg_general_10pct: "Run & Gun p. 144: 10% of base cost per repaired box"
      }
    },
    "CFL-CROSS-CALLED-SHOT-RG-VS-SL": {
      title: "Called Shot Override Priority (Run & Gun vs Street Lethal)",
      summary: "Run & Gun Location Called Shots and Street Lethal Nausea (-6) both override the base -4 Called Shot penalty.",
      opts: {
        opt_rg_location_penalty: "Run & Gun Called Shot Location modifier",
        opt_sl_nausea_penalty: "Street Lethal Nausea Called Shot (-6)",
        opt_rg_through_and_through: "Run & Gun Through and Through (-(Armor + ceil(Body/2)))"
      }
    },
    "CFL-ERR-SG-DIGITAL-CELERITY-PERC": {
      title: "Digital Celerity Perception Penalty (Street Grimoire vs Errata)",
      summary: "Printed Street Grimoire p. 175 gives -1 per Nimble Fingers level; 2014 Errata changes it to -1 per Initiate Grade.",
      opts: {
        opt_sg_err14_initiate_grade: "Official Errata (2014): -1 Perception per Initiate Grade",
        opt_sg_printed_nimble_fingers: "Printed Street Grimoire p. 175: -1 per Nimble Fingers level"
      }
    },
    "CFL-ERR-SG-AUTHORITATIVE-TONE-VS-COMMANDING-VOICE": {
      title: "Commanding Voice vs Authoritative Tone (Street Grimoire Errata)",
      summary: "Street Grimoire 2014 Errata replaces the Commanding Voice adept power with Authoritative Tone (max +3).",
      opts: {
        opt_sg_err14_authoritative_tone: "Official Errata (2014): Authoritative Tone (max +3)",
        opt_sg_printed_commanding_voice: "Printed Street Grimoire p. 188: Commanding Voice"
      }
    }
  };

  function getOptionIdFromSelection(sel) {
    if (!sel) return "";
    if (typeof sel === "string") return sel;
    if (typeof sel === "object" && typeof sel.optionId === "string") return sel.optionId;
    return "";
  }

  function syncV2CampaignProfile() {
    if (!window.SR5Calculator || typeof window.SR5Calculator.rebuildWithProfile !== "function") return;
    const baseProf = typeof window.SR5Calculator.getDefaultProfile === "function"
      ? window.SR5Calculator.getDefaultProfile()
      : {
          schemaVersion: "1.0",
          profileId: "PROF-PILOT-MULTIPLICATIVE",
          mode: "campaign",
          enabledBooks: [{ bookId: "sr5_core", errataLevel: "latest_verified" }],
          missingBookPolicy: "allow_with_warning",
          conflictSelections: {},
          houseRules: []
        };
    const activeFlags = Object.entries(rules.houseRules || {})
      .filter(([, enabled]) => Boolean(enabled))
      .map(([id]) => ({ id, enabled: true }));
    const mergedConflicts = { ...(baseProf.conflictSelections || {}) };
    for (const [cid, rawSel] of Object.entries(rules.conflictSelections || {})) {
      const optId = getOptionIdFromSelection(rawSel);
      if (optId === "__unresolved__") {
        delete mergedConflicts[cid];
      } else if (optId) {
        mergedConflicts[cid] = { optionId: optId, note: "GM House Rules selection" };
      }
    }
    window.SR5Calculator.rebuildWithProfile({
      ...baseProf,
      campaignName: rules.campaignName,
      conflictSelections: mergedConflicts,
      houseRules: activeFlags
    });
  }

  function refreshAll() {
    save();
    syncV2CampaignProfile();
    refreshModalIfOpen();
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  function setField(key, val) {
    if (key === "availCapOverride") {
      if (val === "auto" || val === "unlimited") rules.availCapOverride = val;
      else rules.availCapOverride = Math.max(1, Math.min(30, parseInt(val, 10) || 12));
    } else if (key === "k2nCapOverride") {
      rules.k2nCapOverride = Math.max(0, Math.min(200, parseInt(val, 10) || 0));
    } else {
      rules[key] = String(val ?? "");
    }
    refreshAll();
  }

  function toggleHouseRule(flag) {
    rules.houseRules = rules.houseRules || {};
    rules.houseRules[flag] = !rules.houseRules[flag];
    refreshAll();
  }

  function setConflictSelection(conflictId, optionId) {
    if (!conflictId) return;
    rules.conflictSelections = rules.conflictSelections || {};
    if (!optionId) delete rules.conflictSelections[conflictId];
    else rules.conflictSelections[conflictId] = String(optionId);
    refreshAll();
  }

  function resetDefaults() {
    rules = JSON.parse(JSON.stringify(DEFAULT_RULES));
    refreshAll();
  }

  function applyToActiveRunner() {
    if (!window.AppStore) return;
    if (window.SR5OmniBuilder && typeof window.SR5OmniBuilder.setBookPreset === "function") {
      window.SR5OmniBuilder.setBookPreset(rules.bookPreset || "all");
    }
    window.AppStore.update(c => {
      c.gameplayLevel = rules.defaultPlayLevel || "Standard";
    });
    refreshModalIfOpen();
  }

  function exportJson() {
    const payload = {
      format: "SixthWorldNexus.CampaignRules.v1",
      exportedAt: new Date().toISOString(),
      ...rules
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "campaign_rules.json";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function importJson(inputEl) {
    const file = inputEl?.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target.result || "{}"));
        if (!parsed || typeof parsed !== "object") throw new Error("Invalid JSON object.");
        rules = {
          ...DEFAULT_RULES,
          ...parsed,
          houseRules: { ...DEFAULT_RULES.houseRules, ...(parsed.houseRules || {}) }
        };
        refreshAll();
      } catch (err) {
        alert("Could not import campaign_rules.json: " + err.message);
      }
      inputEl.value = "";
    };
    reader.readAsText(file);
  }

  function countActiveOverrides() {
    let n = 0;
    if (rules.availCapOverride !== "auto") n++;
    if (Number(rules.k2nCapOverride || 0) > 0) n++;
    for (const v of Object.values(rules.houseRules || {})) {
      if (v) n++;
    }
    return n;
  }

  function renderPanel() {
    const hr = rules.houseRules || {};
    const activeCount = countActiveOverrides();
    const toggles = [
      { id: "allowBetaChargen", label: "Allow Betaware at Chargen", desc: "Lifts the Prime Runner / Career lock on Betaware during Character Creation." },
      { id: "allowGroupBreakChargen", label: "Allow Breaking Skill Groups in Chargen", desc: "Allows adding individual ranks or specializations to grouped skills during Chargen." },
      { id: "ignoreGridPenalties", label: "Ignore Matrix Cross-Grid (-2) [Kill Code Rule]", desc: "Kill Code / table rule removing Cross-Grid (-2) while keeping Public Grid (-2)." },
      { id: "extraKnowledgeMult", label: "Expanded Knowledge Pool ((INT+LOG) x 3)", desc: "Notes table house rule granting (INT+LOG) x 3 free Knowledge points." }
    ];

    return `
      <section class="md-card p-5 space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b md-divider">
          <div>
            <h2 class="md-headline">House Rules</h2>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="${activeCount > 0 ? 'md-badge-tertiary' : 'md-badge-primary'} px-3 py-1 mono text-xs font-bold">
              ${activeCount > 0 ? `${activeCount} House Rule(s) Active` : 'Pure SR5 Core Rules'}
            </span>
            <button type="button" onclick="SR5CampaignRules.exportJson()" class="md-btn-filled py-1.5 px-3">Export campaign_rules.json</button>
            <label class="md-btn-tonal py-1.5 px-3 cursor-pointer">
              <span>Import .json</span>
              <input type="file" accept=".json" onchange="SR5CampaignRules.importJson(this)" class="hidden" />
            </label>
            <button type="button" onclick="SR5CampaignRules.resetDefaults()" class="md-btn-outlined py-1.5 px-3">Reset SR5 Default</button>
          </div>
        </div>

        <div class="gm-grid-4 text-xs">
          <div class="md-card-inner p-3.5 space-y-1.5">
            <label class="md-overline block">Campaign Name</label>
            <input type="text" value="${esc(rules.campaignName)}" onchange="SR5CampaignRules.setField('campaignName', this.value)" class="md-input w-full py-1.5" />
          </div>

          <div class="md-card-inner p-3.5 space-y-1.5">
            <label class="md-overline block">Starting Play Level</label>
            <select onchange="SR5CampaignRules.setField('defaultPlayLevel', this.value)" class="md-select w-full py-1.5 text-xs">
              <option value="Street Level" ${rules.defaultPlayLevel === 'Street Level' ? 'selected' : ''}>Street Level (75k&yen; | Avail 10)</option>
              <option value="Standard" ${rules.defaultPlayLevel === 'Standard' ? 'selected' : ''}>Standard Runner (450k&yen; | Avail 12)</option>
              <option value="Prime Runner" ${rules.defaultPlayLevel === 'Prime Runner' ? 'selected' : ''}>Prime Runner (500k&yen; | Avail 15)</option>
            </select>
          </div>

          <div class="md-card-inner p-3.5 space-y-1.5">
            <label class="md-overline block">Chargen Availability Cap</label>
            <select onchange="SR5CampaignRules.setField('availCapOverride', this.value)" class="md-select w-full py-1.5 text-xs mono">
              <option value="auto" ${rules.availCapOverride === 'auto' ? 'selected' : ''}>SR5 Auto (10 / 12 / 15)</option>
              <option value="10" ${rules.availCapOverride === 10 ? 'selected' : ''}>Max Avail 10</option>
              <option value="12" ${rules.availCapOverride === 12 ? 'selected' : ''}>Max Avail 12</option>
              <option value="14" ${rules.availCapOverride === 14 ? 'selected' : ''}>Max Avail 14</option>
              <option value="16" ${rules.availCapOverride === 16 ? 'selected' : ''}>Max Avail 16</option>
              <option value="18" ${rules.availCapOverride === 18 ? 'selected' : ''}>Max Avail 18</option>
              <option value="unlimited" ${rules.availCapOverride === 'unlimited' ? 'selected' : ''}>Unlimited (No Cap)</option>
            </select>
          </div>

          <div class="md-card-inner p-3.5 space-y-1.5">
            <label class="md-overline block">Karma-to-Nuyen Cap</label>
            <select onchange="SR5CampaignRules.setField('k2nCapOverride', this.value)" class="md-select w-full py-1.5 text-xs mono">
              <option value="0" ${Number(rules.k2nCapOverride) === 0 ? 'selected' : ''}>SR5 Standard (10K / 40K Born Rich)</option>
              <option value="20" ${Number(rules.k2nCapOverride) === 20 ? 'selected' : ''}>Up to 20 Karma (40,000&yen;)</option>
              <option value="25" ${Number(rules.k2nCapOverride) === 25 ? 'selected' : ''}>Up to 25 Karma (50,000&yen;)</option>
              <option value="50" ${Number(rules.k2nCapOverride) === 50 ? 'selected' : ''}>Up to 50 Karma (100,000&yen;)</option>
            </select>
          </div>
        </div>

        <div class="md-card-inner p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div class="flex flex-wrap items-center gap-2">
            <span class="md-overline">Allowed Sourcebooks Preset:</span>
            ${[
              { id: "core", label: "Core Only (SR5)" },
              { id: "big6", label: "Core + Big 6" },
              { id: "english", label: "All English" },
              { id: "all", label: "All Sourcebooks" }
            ].map(bp => `
              <button type="button" onclick="SR5CampaignRules.setField('bookPreset', '${bp.id}')" class="md-chip ${rules.bookPreset === bp.id ? 'selected' : ''}">
                ${bp.label}
              </button>
            `).join("")}
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" onclick="SR5CampaignRules.applyToActiveRunner()" class="md-btn-filled py-1.5 px-3">Apply Level &amp; Books to Active Runner</button>
            <button type="button" onclick="SR5OmniBuilder.openBooksModal()" class="md-btn-outlined py-1.5 px-3">Select Sourcebooks...</button>
          </div>
        </div>

        <div class="space-y-2.5">
          <span class="md-overline block">Optional Group House Rules</span>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            ${toggles.map(t => {
              const on = Boolean(hr[t.id]);
              return `
                <button type="button" onclick="SR5CampaignRules.toggleHouseRule('${t.id}')"
                  class="${on ? 'md-card-high' : 'md-card-inner'} p-3.5 text-left border-0 cursor-pointer flex items-start justify-between gap-3"
                  style="${on ? 'outline: 1px solid var(--md-tertiary);' : ''}">
                  <div class="min-w-0">
                    <div class="text-sm font-semibold">${esc(t.label)}</div>
                    <div class="md-body-sm mt-0.5">${esc(t.desc)}</div>
                  </div>
                  <span class="${on ? 'md-badge-tertiary' : 'md-badge-secondary'} px-2 py-0.5 mono text-[11px] font-bold shrink-0">${on ? 'ON' : 'OFF'}</span>
                </button>
              `;
            }).join("")}
          </div>
        </div>

        ${(() => {
          const cats = window.SR5Calculator?.getCatalogs ? window.SR5Calculator.getCatalogs() : null;
          const conflicts = Array.isArray(cats?.conflicts) ? cats.conflicts : [];
          if (!conflicts.length) return "";
          const defProf = window.SR5Calculator?.getDefaultProfile ? window.SR5Calculator.getDefaultProfile() : {};
          const defSel = defProf.conflictSelections || {};
          const customSel = rules.conflictSelections || {};
          const customCount = Object.keys(customSel).length;
          const topics = ["ALL", "Combat", "Ware & Essence", "Magic", "Matrix", "Rigging", "Errata", "Other"];
          const visibleConflicts = conflicts.filter(cf => conflictTopicFilter === "ALL" || classifyConflictTopic(cf.conflictId) === conflictTopicFilter);
          return `
            <div class="space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span class="md-overline block">Sourcebook Rule Conflicts (GM Table Rulings)</span>
                  <div class="md-body-sm">Where SR5 sourcebooks contradict each other, choose which ruling your table uses. Rebuilds the rules engine live.</div>
                </div>
                <span class="md-badge-primary px-2.5 py-0.5 mono text-xs font-bold">${visibleConflicts.length} / ${conflicts.length} Conflicts${customCount > 0 ? ` (${customCount} Custom)` : ''}</span>
              </div>
              <div class="flex flex-wrap items-center gap-1.5">
                ${topics.map(tp => `
                  <button type="button" onclick="SR5CampaignRules.setConflictTopic('${tp}')" class="md-chip py-0 px-2.5 text-xs ${conflictTopicFilter === tp ? 'selected' : ''}" style="height:26px;">${tp}</button>
                `).join("")}
              </div>
              <div class="grid grid-cols-1 lg:grid-cols-2 gap-3 max-h-[520px] overflow-y-auto pr-1 text-xs">
                ${visibleConflicts.map(cf => {
                  const cid = String(cf.conflictId || "");
                  const safeCid = (window.escJs ? window.escJs(cid) : esc(cid));
                  const en = CONFLICT_EN[cid] || null;
                  const activeOpt = Object.prototype.hasOwnProperty.call(customSel, cid)
                    ? getOptionIdFromSelection(customSel[cid])
                    : (getOptionIdFromSelection(defSel[cid]) || "__unresolved__");
                  const isCustom = Object.prototype.hasOwnProperty.call(customSel, cid);
                  const positions = Array.isArray(cf.positions) ? cf.positions : [];
                  return `
                    <div class="${isCustom ? 'md-card-high' : 'md-card-inner'} p-3.5 space-y-2 min-w-0 flex flex-col justify-between">
                      <div class="space-y-1.5">
                        <div class="flex items-start justify-between gap-2 min-w-0">
                          <span class="font-bold text-xs leading-snug" style="color: var(--md-primary);">${esc(en?.title || cid)}</span>
                          <span class="${isCustom ? 'md-badge-tertiary' : 'md-badge-secondary'} px-1.5 py-0 text-[10px] font-bold mono shrink-0">${isCustom ? 'CUSTOM' : esc(classifyConflictTopic(cid))}</span>
                        </div>
                        <div class="md-body-sm leading-snug">${esc(en?.summary || cf.summary || "")}</div>
                      </div>
                      <select onchange="SR5CampaignRules.setConflictSelection('${safeCid}', this.value)" class="md-select w-full py-1.5 px-2 text-xs" style="max-width:100%;">
                        <option value="__unresolved__" ${activeOpt === "__unresolved__" ? "selected" : ""}>No Table Ruling (Show Both Values)</option>
                        ${positions.map(p => `
                          <option value="${esc(p.optionId)}" ${activeOpt === p.optionId ? "selected" : ""}>${esc(en?.opts?.[p.optionId] || p.label || p.optionId)}</option>
                        `).join("")}
                      </select>
                    </div>
                  `;
                }).join("")}
              </div>
            </div>
          `;
        })()}

        <div class="space-y-1.5">
          <label class="md-overline block">Table House Rules &amp; Campaign Notes</label>
          <textarea rows="3" onchange="SR5CampaignRules.setField('notes', this.value)"
            placeholder="e.g. Edge refreshes every session; no AI/Pixies without GM sign-off; custom downtime rules..."
            class="md-input w-full text-xs">${esc(rules.notes || "")}</textarea>
        </div>
      </section>
    `;
  }

  function ensureModalDOM() {
    if (document.getElementById("sr5-campaign-rules-modal")) return;
    const m = document.createElement("div");
    m.id = "sr5-campaign-rules-modal";
    m.className = "fixed inset-0 z-50 hidden flex items-center justify-center p-4";
    m.style.backgroundColor = "rgba(12, 14, 19, 0.84)";
    m.innerHTML = `
      <div class="md-dialog max-w-5xl w-full max-h-[88vh] flex flex-col">
        <div class="px-5 py-3.5 flex items-center justify-between border-b md-divider" style="background-color: var(--md-surface-container);">
          <div>
            <span class="md-overline block">SIXTH WORLD NEXUS // CAMPAIGN CONFIGURATION</span>
            <h3 class="md-title">Campaign &amp; House Rules</h3>
          </div>
          <button type="button" onclick="SR5CampaignRules.closeModal()" class="md-btn-outlined py-1 px-3">Close</button>
        </div>
        <div id="sr5-campaign-rules-modal-body" class="p-4 overflow-y-auto" style="background-color: var(--md-surface);"></div>
      </div>
    `;
    document.body.appendChild(m);
  }

  function refreshModalIfOpen() {
    const m = document.getElementById("sr5-campaign-rules-modal");
    const body = document.getElementById("sr5-campaign-rules-modal-body");
    if (m && !m.classList.contains("hidden") && body) {
      body.innerHTML = renderPanel();
    }
  }

  function openModal() {
    ensureModalDOM();
    document.getElementById("sr5-campaign-rules-modal").classList.remove("hidden");
    refreshModalIfOpen();
  }

  function closeModal() {
    const m = document.getElementById("sr5-campaign-rules-modal");
    if (m) m.classList.add("hidden");
  }

  return {
    getRules,
    setField,
    toggleHouseRule,
    setConflictSelection,
    setConflictTopic,
    resetDefaults,
    applyToActiveRunner,
    exportJson,
    importJson,
    renderPanel,
    openModal,
    closeModal
  };
})();
