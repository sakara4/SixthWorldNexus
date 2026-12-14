/**
 * SIXTH WORLD NEXUS UI - PHASE 2 MODULE: MARTIAL ARTS, WEAPON SYNERGY & CALLED SHOTS (SR5 + RUN & GUN)
 * 100% Offline (file:///), zero external dependencies.
 * - Maps each Martial Arts style strictly to its allowed SR5 skills/weapons (ranged & melee).
 * - Links styles & learned techniques bidirectionally between Martial Arts cards and standard weapon cards.
 * - Separates general SR5/R&G Called Shots (no MA required) from MA-technique-gated Called Shots.
 * - Upgrades Martial Arts cards with full weapon-card controls (Melee Positioning / Ranged Firing & Recoil / Grouped Called Shots / M3 tooltips).
 */
window.SR5MartialCalledShots = (function() {
  let isExpanded = false;
  const weaponShotMap = {};
  const weaponGroupMap = {};
  const martialShotMap = {};
  const martialGroupMap = {};
  const martialActiveWeaponMap = {};
  const collapsedWeapons = new Set();
  const collapsedMartial = new Set();

  function ck(key) {
    return `${window.AppStore?.state?.uid || "default"}:${key}`;
  }

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escJs(s) { return window.escJs ? window.escJs(s) : esc(String(s ?? "").replace(/\\\\/g, "\\\\\\\\").replace(/'/g, "\\\\'")); }

  function cleanText(raw) {
    if (!raw) return "";
    if (typeof raw === "string") return raw.trim();
    if (typeof raw === "object") {
      if (typeof raw._val === "string") return raw._val.trim();
      if (typeof raw["#text"] === "string") return raw["#text"].trim();
    }
    return String(raw).trim();
  }

  function rerender() {
    if (window.AppStore && typeof window.AppStore.update === "function") {
      window.AppStore.update(() => {});
    }
  }

  // --------------------------------------------------------------------------
  // SR5 RUN & GUN STYLE -> ALLOWED SKILLS / WEAPONS MATRIX
  // --------------------------------------------------------------------------
  const STYLE_RULES = [
    // Pure Unarmed Combat styles
    { match: /52\s*blocks/i, skills: ["Unarmed Combat"], allowUnarmed: true, label: "Unarmed Combat" },
    { match: /\baikido\b/i, skills: ["Unarmed Combat"], allowUnarmed: true, label: "Unarmed Combat" },
    { match: /boxing|drunken\s*boxing/i, skills: ["Unarmed Combat"], allowUnarmed: true, label: "Unarmed Combat" },
    { match: /capoeira/i, skills: ["Unarmed Combat"], allowUnarmed: true, label: "Unarmed Combat" },
    { match: /carromeleg/i, skills: ["Unarmed Combat"], allowUnarmed: true, label: "Unarmed Combat" },
    { match: /jeet\s*kune\s*do/i, skills: ["Unarmed Combat"], allowUnarmed: true, label: "Unarmed Combat" },
    { match: /jujitsu|jiu[\s-]*jitsu/i, skills: ["Unarmed Combat"], allowUnarmed: true, label: "Unarmed Combat" },
    { match: /\bkarate\b/i, skills: ["Unarmed Combat"], allowUnarmed: true, label: "Unarmed Combat" },
    { match: /kung\s*fu/i, skills: ["Unarmed Combat"], allowUnarmed: true, label: "Unarmed Combat" },
    { match: /muay\s*thai/i, skills: ["Unarmed Combat"], allowUnarmed: true, label: "Unarmed Combat" },
    { match: /\bsambo\b/i, skills: ["Unarmed Combat"], allowUnarmed: true, label: "Unarmed Combat" },
    { match: /\bsumo\b/i, skills: ["Unarmed Combat"], allowUnarmed: true, label: "Unarmed Combat" },
    { match: /tae\s*kwon\s*do|taekwondo/i, skills: ["Unarmed Combat"], allowUnarmed: true, label: "Unarmed Combat" },
    { match: /tai\s*chi/i, skills: ["Unarmed Combat"], allowUnarmed: true, label: "Unarmed Combat" },
    { match: /wildcat/i, skills: ["Unarmed Combat"], allowUnarmed: true, label: "Unarmed Combat" },
    { match: /wrestling|mma/i, skills: ["Unarmed Combat"], allowUnarmed: true, label: "Unarmed Combat" },
    { match: /parkour/i, skills: ["Gymnastics", "Unarmed Combat"], allowUnarmed: true, label: "Gymnastics / Unarmed" },
    { match: /barrens\s*brawling|brawling/i, skills: ["Unarmed Combat", "Clubs"], allowUnarmed: true, label: "Unarmed / Clubs" },

    // Blades styles
    { match: /fiore\s*dei\s*liberi/i, skills: ["Blades"], allowUnarmed: false, label: "Blades (Two-Weapon)" },
    { match: /kenjutsu/i, skills: ["Blades"], allowUnarmed: false, label: "Blades" },
    { match: /kunst\s*des\s*fechtens/i, skills: ["Blades"], allowUnarmed: false, label: "Blades (Longsword)" },
    { match: /verdadera\s*destreza/i, skills: ["Blades"], allowUnarmed: false, label: "Blades (Rapier)" },
    { match: /wudang\s*sword/i, skills: ["Blades"], allowUnarmed: false, label: "Blades (Sword)" },
    { match: /pentjak|pencak|silat/i, skills: ["Blades", "Unarmed Combat"], allowUnarmed: true, label: "Blades / Unarmed" },
    { match: /sangre\s*y\s*acero/i, skills: ["Blades", "Unarmed Combat"], allowUnarmed: true, label: "Blades / Unarmed" },
    { match: /ninjutsu/i, skills: ["Unarmed Combat", "Blades", "Throwing Weapons"], allowUnarmed: true, label: "Unarmed / Blades / Throwing" },

    // Clubs & hybrid melee styles
    { match: /arnis\s*de\s*mano|eskrima|kali/i, skills: ["Clubs", "Blades", "Unarmed Combat"], allowUnarmed: true, label: "Clubs / Blades / Unarmed" },
    { match: /bartitsu/i, skills: ["Clubs", "Unarmed Combat"], allowUnarmed: true, label: "Clubs / Unarmed" },
    { match: /jogo\s*du\s*pau/i, skills: ["Clubs"], allowUnarmed: false, label: "Clubs (Staff)" },
    { match: /okich[ia]taw/i, skills: ["Clubs", "Blades", "Unarmed Combat"], allowUnarmed: true, label: "Clubs / Blades / Unarmed" },
    { match: /quarterstaff/i, skills: ["Clubs"], allowUnarmed: false, label: "Clubs (Staff)" },

    // Firearms & Tactical Ranged/CQB styles
    { match: /gun\s*kata/i, skills: ["Pistols", "Automatics", "Longarms"], allowUnarmed: false, label: "Firearms (Pistols / Automatics / Longarms)" },
    { match: /firefight/i, skills: ["Pistols", "Automatics", "Longarms", "Unarmed Combat"], allowUnarmed: true, label: "Firearms / CQB Unarmed" },
    { match: /knight\s*errant\s*tactical/i, skills: ["Pistols", "Automatics", "Longarms", "Clubs", "Unarmed Combat"], allowUnarmed: true, label: "Firearms / Clubs / Unarmed" },
    { match: /lone\s*star\s*tactical/i, skills: ["Pistols", "Automatics", "Longarms", "Clubs", "Unarmed Combat"], allowUnarmed: true, label: "Firearms / Clubs / Unarmed" },
    { match: /cowboy\s*way/i, skills: ["Pistols", "Longarms"], allowUnarmed: false, label: "Pistols / Longarms" },
    { match: /krav\s*maga/i, skills: ["Unarmed Combat", "Blades", "Pistols"], allowUnarmed: true, label: "Unarmed / Blades / Pistols" },

    // Archery & Exotic styles
    { match: /kyujutsu/i, skills: ["Archery"], allowUnarmed: false, label: "Archery (Bows)" },
    { match: /chakram/i, skills: ["Exotic Melee Weapon", "Exotic Ranged Weapon", "Throwing Weapons"], allowUnarmed: false, weaponFilter: /chakram|throw/i, label: "Chakram (Melee / Ranged)" }
  ];

  function getStyleRule(maName, maDef) {
    const nm = String(maName || "").trim();
    for (const r of STYLE_RULES) {
      if (r.match.test(nm)) return r;
    }
    // Fallback: inspect style name/description if custom/unlisted
    const desc = cleanText(maDef?.description || maDef?.desc || "");
    const blob = `${nm} ${desc}`.toLowerCase();
    const skills = [];
    if (/\bpistol|firearm|gun|rifle|shotgun|shoot/i.test(blob)) skills.push("Pistols", "Automatics", "Longarms");
    if (/\bsword|blade|knife|katana|rapier/i.test(blob)) skills.push("Blades");
    if (/\bclub|staff|baton|stick/i.test(blob)) skills.push("Clubs");
    if (/\bbow|archery/i.test(blob)) skills.push("Archery");
    if (/\bthrow|shuriken|chakram/i.test(blob)) skills.push("Throwing Weapons");
    if (skills.length === 0 || /\bunarmed|punch|kick|grapple|martial/i.test(blob)) {
      skills.push("Unarmed Combat");
    }
    const uniq = [...new Set(skills)];
    return {
      skills: uniq,
      allowUnarmed: uniq.includes("Unarmed Combat"),
      label: uniq.join(" / ")
    };
  }

  function isMeleeWeapon(w) {
    if (!w) return true;
    const t = String(w.type || "").toLowerCase();
    const c = String(w.category || "").toLowerCase();
    const sk = String(w.skillUsed || "").toLowerCase();
    if (t === "melee") return true;
    if (/blades|clubs|unarmed|exotic melee/i.test(sk + " " + c)) return true;
    if (!w.mode && Number(w.ammoLoaded || 0) === 0 && String(w.ammoCapacity || "—") === "—") return true;
    return false;
  }

  function weaponKind(w) {
    if (!w) return "unarmed";
    const sk = String(w.skillUsed || "").toLowerCase();
    const c = String(w.category || "").toLowerCase();
    if (sk.includes("unarmed") || c.includes("unarmed")) return "unarmed";
    return isMeleeWeapon(w) ? "melee" : "ranged";
  }

  function weaponMatchesStyle(w, rule) {
    if (!w || !rule) return false;
    const sk = String(w.skillUsed || "").toLowerCase().trim();
    const cat = String(w.category || "").toLowerCase().trim();
    const nm = String(w.name || "").toLowerCase().trim();

    if (rule.weaponFilter && !rule.weaponFilter.test(nm + " " + cat + " " + sk)) {
      return false;
    }

    const allowed = rule.skills.map(s => s.toLowerCase());
    if (allowed.some(a => sk === a || sk.startsWith(a))) return true;

    // Fallback category match if skillUsed is missing or generic
    if (allowed.includes("blades") && /\bblade|sword|knife|katana|dagger|axe\b/i.test(cat)) return true;
    if (allowed.includes("clubs") && /\bclub|staff|baton|hammer|mace|sap|tonfa\b/i.test(cat)) return true;
    if (allowed.includes("unarmed combat") && /\bunarmed|knuck|glove|claw|spur|cyber.?implant/i.test(cat + " " + nm)) return true;
    if (allowed.includes("pistols") && /pistol|taser|holdout|revolver/i.test(cat)) return true;
    if (allowed.includes("automatics") && /submachine|smg|assault\s*rifle|machine\s*pistol/i.test(cat)) return true;
    if (allowed.includes("longarms") && /shotgun|sniper|sporting\s*rifle|rifle/i.test(cat) && !/assault\s*rifle/i.test(cat)) return true;
    if (allowed.includes("archery") && /bow|crossbow/i.test(cat)) return true;
    if (allowed.includes("throwing weapons") && /throw|grenade|shuriken/i.test(cat)) return true;
    return false;
  }

  function getMatchingStylesForWeapon(w, state) {
    const styles = Array.isArray(state?.martialArts) ? state.martialArts : [];
    const matched = [];
    styles.forEach((ma, mIdx) => {
      if (!ma || !ma.name) return;
      const def = getStyleDef(ma);
      const rule = getStyleRule(ma.name, def);
      if (weaponMatchesStyle(w, rule)) {
        matched.push({
          idx: mIdx,
          name: ma.name,
          rule,
          techniques: Array.isArray(ma.techniques) ? ma.techniques : []
        });
      }
    });
    return matched;
  }

  // --------------------------------------------------------------------------
  // TECHNIQUE DESCRIPTIONS & CALLED SHOT DEFINITIONS (SR5 CORE + RUN & GUN)
  // --------------------------------------------------------------------------
  const TECH_GUIDES = {
    "called shot (disarm)": "Melee/Ranged Disarm (-4): Opposed test vs target Physical Limit (or AGI+REA) to knock held weapon/item free (R&G p.136).",
    "called shot (entanglement)": "Entanglement (-4): Tangled/bound limb or weapon; restricts target actions until breaking free (R&G p.136).",
    "called shot (feint)": "Feint (-4): No damage; net hits reduce target's next Defense test dice pool (R&G p.136).",
    "called shot (pin)": "Pin (-4): Pins target's limb/clothing to surface or locks movement (R&G p.136).",
    "called shot (vitals)": "Vitals mastery: Improves Vitals called shot (+2 DV) or reduces penalty per R&G rules.",
    "kick attack": "Unarmed kick strike: Uses Unarmed Combat, adds +1 Reach and +1 DV over standard punch (R&G p.138).",
    "sweep": "Sweep (-2/-3): Trips target's legs in melee; forces Knockdown / Prone test (R&G p.140).",
    "clinch": "Clinch: Enter close grapple range; restricts ranged/long melee weapons and sets up throws/subdual (R&G p.137).",
    "clinches": "Clinch: Enter close grapple range; restricts ranged/long melee weapons and sets up throws/subdual (R&G p.137).",
    "riposte": "Riposte (-7 Init Interrupt): Counter-attack immediately after successfully defending against a melee attack (R&G p.139).",
    "counterstrike": "Counterstrike (-7 Init Interrupt): Add extra defense/counter dice in melee exchange (R&G p.137).",
    "knucklebreaker": "Knucklebreaker (-4 Called Shot): Deals Stun damage while attempting to disarm target's weapon (R&G p.138).",
    "reversal": "Reversal (-4): Turns a grapple/close exchange into an advantageous position (R&G p.139).",
    "two-weapon style attack": "Adds +1 DV and +1 Accuracy per rank when wielding two compatible one-handed weapons (R&G p.140).",
    "bending of the reed": "Defensive maneuver using momentum/positioning to boost melee defense (R&G p.136).",
    "close quarter defense": "Improves defense against firearms/attacks at point-blank range (R&G p.137).",
    "firearm defense": "Close-quarters defense against ranged firearm attacks (R&G p.137)."
  };

  // Standard SR5 Core & Run & Gun Called Shots (requiresTech: null = available to ALL characters without Martial Arts)
  // MA-gated Called Shots specify requiresTech (RegExp matched against learned techniques on matching styles)
  const CALLED_SHOTS = [
    // --- STANDARD TACTICAL CALLED SHOTS (NO MARTIAL ARTS REQUIRED) ---
    { id: "vitals", name: "Vitals", group: "tactical", poolMod: -4, dvMod: "+2 DV", armorMod: "Base AP", categories: ["ranged", "melee", "unarmed"], requiresTech: null, summary: "Targets vital organs/arteries (+2 DV on hit; stacks with weapon/ammo AP). SR5 p.195." },
    { id: "blast_out_of_hands", name: "Blast Out of Hands", group: "tactical", poolMod: -4, dvMod: "No DV / Drop", armorMod: "N/A", categories: ["ranged"], requiresTech: null, summary: "Shoots held item out of target's hand; target rolls STR + BOD vs net hits + weapon DV threshold or drops item. R&G p.111." },
    { id: "break_weapon", name: "Break Weapon", group: "tactical", poolMod: -4, dvMod: "Gear Dmg", armorMod: "Item Armor", categories: ["ranged", "melee"], requiresTech: null, summary: "Targets enemy weapon/device directly to damage or disable it (Barrier/Device rules). R&G p.111." },
    { id: "bullseye_burst", name: "Bullseye Double-Tap / Burst", group: "tactical", poolMod: -4, dvMod: "Base DV", armorMod: "x2-x3 Base AP", categories: ["ranged"], requiresMode: /SA|BF|FA/i, requiresTech: null, summary: "Fires 2-3 AP rounds into same point; multiplies weapon/ammo negative AP (up to x3) instead of defense penalty. R&G p.111." },
    { id: "dirty_trick", name: "Dirty Trick", group: "tactical", poolMod: -4, dvMod: "-2 Next Pool", armorMod: "Base AP", categories: ["melee", "unarmed"], requiresTech: null, summary: "Low blow, sand in eyes, or cheap shot; imposes -2 dice pool penalty to target's next action. R&G p.111." },
    { id: "harder_knock", name: "Harder Knock", group: "tactical", poolMod: -4, dvMod: "+2 DV (Stun)", armorMod: "Base AP", categories: ["melee", "unarmed"], requiresTech: null, summary: "Heavy non-lethal strike: +2 DV, but damage becomes Stun instead of Physical. R&G p.111." },
    { id: "knock_down", name: "Knock Down", group: "tactical", poolMod: -4, dvMod: "Prone Risk", armorMod: "Base AP", categories: ["ranged", "melee", "unarmed"], requiresTech: null, summary: "Attempts to knock target prone if net hits/damage exceed target's Physical Limit. R&G p.112." },
    { id: "ricochet", name: "Ricochet", group: "tactical", poolMod: -3, dvMod: "Base DV (-1/bounce)", armorMod: "Base AP", categories: ["ranged"], requiresTech: null, summary: "Bounces shot off hard surface around cover (-3 pool, -1 per extra bounce; halves cover bonus). R&G p.112." },
    { id: "shake_up", name: "Shake Up", group: "tactical", poolMod: -4, dvMod: "-5 Init", armorMod: "Base AP", categories: ["ranged", "melee", "unarmed"], requiresTech: null, summary: "Rattles/staggers target; if attack deals damage, target loses -5 Initiative Score. R&G p.112." },
    { id: "specific_target", name: "Specific Target / Bypass Armor", group: "tactical", poolMod: -4, dvMod: "Base DV", armorMod: "Ignore Armor", categories: ["ranged", "melee", "unarmed"], requiresTech: null, summary: "Aims at exposed unarmored spot or specific sub-component; bypasses standard armor (GM sets penalty -4 to -6). R&G p.112." },
    { id: "splitting_damage", name: "Splitting the Damage", group: "tactical", poolMod: -4, dvMod: "Split P/S", armorMod: "Base AP", categories: ["ranged", "melee", "unarmed"], requiresTech: null, summary: "Splits final unresisted damage evenly between Physical and Stun Condition Monitors. R&G p.112." },
    { id: "trick_shot", name: "Trick Shot", group: "tactical", poolMod: -4, dvMod: "+Intimidation", armorMod: "Base AP", categories: ["ranged", "melee", "unarmed"], requiresTech: null, summary: "Showy/intimidating strike; net hits grant a bonus to a follow-up Intimidation test. R&G p.112." },

    // --- MARTIAL ARTS TECHNIQUE-GATED CALLED SHOTS (ONLY SHOWN WHEN LEARNED ON MATCHING STYLE) ---
    { id: "ma_disarm", name: "Disarm [MA]", group: "tactical", poolMod: -4, dvMod: "No DV / Opposed", armorMod: "N/A", categories: ["ranged", "melee", "unarmed"], requiresTech: /disarm/i, summary: "Martial Arts Technique: Opposed test vs Physical Limit (or AGI+REA) to disarm opponent cleanly. R&G p.136." },
    { id: "ma_entanglement", name: "Entanglement [MA]", group: "tactical", poolMod: -4, dvMod: "Bind / Restrict", armorMod: "N/A", categories: ["melee", "unarmed", "ranged"], requiresTech: /entanglement/i, summary: "Martial Arts Technique: Traps target's weapon or limb, hindering movement/actions. R&G p.136." },
    { id: "ma_feint", name: "Feint [MA]", group: "tactical", poolMod: -4, dvMod: "No DV / -Def", armorMod: "N/A", categories: ["melee", "unarmed"], requiresTech: /feint/i, summary: "Martial Arts Technique: No damage; net hits subtract from target's next Defense test. R&G p.136." },
    { id: "ma_pin", name: "Pin [MA]", group: "tactical", poolMod: -4, dvMod: "Pin Target", armorMod: "Base AP", categories: ["ranged", "melee", "unarmed"], requiresTech: /\bpin\b/i, summary: "Martial Arts Technique: Pins target's limb or gear to a surface, restricting movement. R&G p.136." },
    { id: "ma_sweep", name: "Sweep [MA]", group: "tactical", poolMod: -2, dvMod: "Knockdown", armorMod: "Base AP", categories: ["melee", "unarmed"], requiresTech: /sweep/i, summary: "Martial Arts Technique: Sweeps target's legs in melee to force prone/knockdown. R&G p.140." },
    { id: "ma_knucklebreaker", name: "Knucklebreaker [MA]", group: "tactical", poolMod: -4, dvMod: "Stun + Disarm", armorMod: "Base AP", categories: ["melee", "unarmed"], requiresTech: /knucklebreaker/i, summary: "Martial Arts Technique: Inflicts Stun damage while forcing target to drop held weapon. R&G p.138." },
    { id: "ma_reversal", name: "Reversal [MA]", group: "tactical", poolMod: -4, dvMod: "Position Shift", armorMod: "N/A", categories: ["melee", "unarmed"], requiresTech: /reversal/i, summary: "Martial Arts Technique: Reverses grapple or melee disadvantage into superior positioning. R&G p.139." },

    // --- BODY LOCATIONS (RUN & GUN p.113-122 - NO MARTIAL ARTS REQUIRED) ---
    { id: "loc_hand_arm", name: "Hand / Forearm", group: "body", poolMod: -4, dvMod: "Drop / -2 Arm", armorMod: "Base AP", categories: ["ranged", "melee", "unarmed"], requiresTech: null, summary: "Targets hand/forearm; can force drop of held item or apply -2 penalty to arm actions. R&G p.115." },
    { id: "loc_shoulder_arm", name: "Shoulder / Upper Arm", group: "body", poolMod: -4, dvMod: "Limb Impair", armorMod: "Base AP", categories: ["ranged", "melee", "unarmed"], requiresTech: null, summary: "Targets shoulder/upper arm; impairs arm tests and weapon handling. R&G p.114." },
    { id: "loc_leg_foot", name: "Knee / Ankle / Foot", group: "body", poolMod: -4, dvMod: "Half Move / Prone", armorMod: "Base AP", categories: ["ranged", "melee", "unarmed"], requiresTech: null, summary: "Targets lower leg/foot; halves movement speed or risks Knockdown. R&G p.117." },
    { id: "loc_torso_gut", name: "Gut / Sternum", group: "body", poolMod: -2, dvMod: "Winded / Stun", armorMod: "Base AP", categories: ["ranged", "melee", "unarmed"], requiresTech: null, summary: "Targets midsection/sternum; can wind target or inflict nausea/action penalties. R&G p.116." },
    { id: "loc_head_jaw", name: "Head / Jaw / Neck", group: "body", poolMod: -4, dvMod: "Disorient / High Dmg", armorMod: "Base AP", categories: ["ranged", "melee", "unarmed"], requiresTech: null, summary: "Targets head/jaw/neck; risks disorientation, nausea, or heavy trauma on unarmored areas. R&G p.114." },
    { id: "eye_shot", name: "Eye / Optics", group: "body", poolMod: -6, dvMod: "Blind / Vision Loss", armorMod: "Bypass Facial", categories: ["ranged", "melee", "unarmed"], requiresTech: null, summary: "Precision strike to eyes/optics (-6); can blind target or disable vision enhancements. R&G p.114." }
  ];

  function getStyleDef(ma) {
    const reg = window.SR5Registry;
    if (!reg || typeof reg.getByName !== "function") return null;
    return (typeof reg.getById === "function" && ma.id ? reg.getById(ma.id) : null) ||
      reg.getByName("martialarts", "martialarts", ma.name || ma.id);
  }

  function getStyleInfo(ma) {
    const def = getStyleDef(ma);
    if (!def) return { def: null, desc: "", src: "Run & Gun" };
    return {
      def,
      desc: cleanText(def.description || def.desc || def.text || ""),
      src: [cleanText(def.source), def.page ? "p." + def.page : ""].filter(Boolean).join(" ") || "Run & Gun"
    };
  }

  function getTechInfo(tName) {
    const reg = window.SR5Registry;
    const def = reg && typeof reg.getByName === "function"
      ? (reg.getByName("martialarts", "techniques", tName) || reg.getByName("martialarts", "technique", tName))
      : null;
    const key = String(tName || "").toLowerCase().trim();
    const regDesc = def ? cleanText(def.description || def.desc || def.text || def.effect || "") : "";
    const guideDesc = TECH_GUIDES[key] || "";
    const src = def
      ? ([cleanText(def.source), def.page ? "p." + def.page : ""].filter(Boolean).join(" ") || "Run & Gun")
      : "Run & Gun";
    return {
      desc: regDesc || guideDesc || "Martial arts technique (Run & Gun).",
      src
    };
  }

  function getAvailableCalledShots(w, learnedTechs) {
    const kind = weaponKind(w);
    const modeStr = String(w?.mode || "").toUpperCase();
    const techs = Array.isArray(learnedTechs) ? learnedTechs : [];

    return CALLED_SHOTS.filter(cs => {
      if (!cs.categories.includes(kind)) return false;
      if (cs.requiresMode && !cs.requiresMode.test(modeStr)) return false;
      if (cs.requiresTech) {
        return techs.some(t => cs.requiresTech.test(String(t || "")));
      }
      return true;
    });
  }

  // --------------------------------------------------------------------------
  // ACTIONS / TOGGLES
  // --------------------------------------------------------------------------
  function togglePanel() { isExpanded = !isExpanded; rerender(); }
  function setWeaponShot(idx, shotId) { weaponShotMap[ck(idx)] = String(shotId || "none"); rerender(); }
  function setWeaponShotGroup(idx, grp) {
    weaponGroupMap[ck(idx)] = ["all", "tactical", "body"].includes(grp) ? grp : "all";
    rerender();
  }
  function setMartialShot(mIdx, shotId) { martialShotMap[ck(mIdx)] = String(shotId || "none"); rerender(); }
  function setMartialShotGroup(mIdx, grp) {
    martialGroupMap[ck(mIdx)] = ["all", "tactical", "body"].includes(grp) ? grp : "all";
    rerender();
  }
  function setMartialWeaponChoice(mIdx, choice) {
    martialActiveWeaponMap[ck(mIdx)] = String(choice || "unarmed");
    rerender();
  }
  function toggleWeaponCard(idx) {
    const k = ck(idx);
    if (collapsedWeapons.has(k)) collapsedWeapons.delete(k);
    else collapsedWeapons.add(k);
    rerender();
  }
  function isWeaponCardExpanded(idx) { return !collapsedWeapons.has(ck(idx)); }
  function toggleMartialCard(mIdx) {
    const k = ck(mIdx);
    if (collapsedMartial.has(k)) collapsedMartial.delete(k);
    else collapsedMartial.add(k);
    rerender();
  }

  // --------------------------------------------------------------------------
  // UNARMED VIRTUAL WEAPON CALCULATION FOR MARTIAL ARTS STYLES
  // --------------------------------------------------------------------------
  function buildUnarmedVirtualWeapon(state, sheet, ma) {
    const agi = Number(sheet?.attrs?.AGI?.total ?? 1);
    const str = Number(sheet?.attrs?.STR?.total ?? 1);
    const d = sheet?.derived || {};
    const physLimit = Number(d.limits?.Physical ?? Math.max(1, Math.ceil((str * 2 + agi + 1) / 3)));
    const wound = Number(d.woundPenalty ?? 0);
    const enc = Number(d.armor?.encumbrancePenalty ?? 0);
    const edgeBonus = Number(d.edge?.pushBonus ?? 0);

    const unarmedRating = Number(
      sheet?.skillRatings?.["unarmed combat"] ??
      state?.skills?.["Unarmed Combat"] ??
      state?.skills?.["unarmed combat"] ??
      0
    );

    // Check if character took Unarmed Combat specialization matching this style
    const specText = String(state?.skillSpecs?.["Unarmed Combat"] || "").toLowerCase();
    const styleSpecBonus = (specText && ma?.name && specText.includes(String(ma.name).toLowerCase())) ? 2 : 0;

    const techs = Array.isArray(ma?.techniques) ? ma.techniques : [];
    const hasKick = techs.some(t => /kick/i.test(String(t || "")));
    const dvBonus = hasKick ? 1 : 0;
    const reach = hasKick ? 1 : 0;

    const rawPool = unarmedRating > 0
      ? (agi + unarmedRating + styleSpecBonus + wound + enc + edgeBonus)
      : (agi - 1 + wound + enc + edgeBonus);

    return {
      name: `${ma?.name || "Martial Arts"} (Unarmed${hasKick ? " / Kick" : ""})`,
      type: "Melee",
      category: "Unarmed / Martial Arts",
      skillUsed: "Unarmed Combat",
      damage: `${Math.max(1, str + dvBonus)}S`,
      ap: 0,
      reach,
      accuracy: physLimit,
      dicePool: Math.max(0, rawPool),
      isVirtualUnarmed: true,
      hasKick,
      styleSpecBonus
    };
  }

  // --------------------------------------------------------------------------
  // 1. BADGE / TECHNIQUES SHOWN ON STANDARD WEAPON CARDS
  // --------------------------------------------------------------------------
  function renderWeaponMartialBadge(w, state) {
    const st = state || window.AppStore?.state;
    const matched = getMatchingStylesForWeapon(w, st);
    if (!matched.length) return "";

    return `
      <div class="flex flex-wrap items-center gap-1.5 text-xs mono pt-1">
        <span class="md-overline text-[10px]" data-tip="Learned Martial Arts styles &amp; techniques applicable to this weapon.">Martial Arts</span>
        ${matched.map(m => {
          const tipLines = m.techniques.length
            ? m.techniques.map(tn => `${tn}: ${getTechInfo(tn).desc}`).join(" | ")
            : `Style applies to ${m.rule.label}.`;
          return `
            <span tabindex="0" class="md-badge-tertiary px-2 py-0.5 text-[11px] font-bold" data-tip="${esc(m.name)} (${esc(m.rule.label)}) - ${esc(tipLines)}">
              MA: ${esc(m.name)}
            </span>
            ${m.techniques.map(tn => {
              const info = getTechInfo(tn);
              return `<span tabindex="0" class="md-badge-secondary px-1.5 py-0.5 text-[10px]" data-tip="${esc(tn)}: ${esc(info.desc)}">${esc(tn)}</span>`;
            }).join("")}
          `;
        }).join("")}
      </div>
    `;
  }

  // --------------------------------------------------------------------------
  // 2. SHARED GROUPED CALLED SHOT BAR (FOR BOTH WEAPON CARDS & MARTIAL ARTS CARDS)
  // --------------------------------------------------------------------------
  function renderShotBarInternal(w, scopeKey, grp, curId, learnedTechs, onGroupFn, onShotFn) {
    const basePool = Number(w?.dicePool || 0);
    const hasSfp = Number(window.AppStore?.sheet?.derived?.calledShotBasePenalty ?? -4) === -2;
    const effMod = (m) => hasSfp ? Math.trunc(Number(m || 0) / 2) : Number(m || 0);
    const allAvail = getAvailableCalledShots(w, learnedTechs);
    const shot = allAvail.find(s => s.id === curId) || null;
    const netPool = shot ? Math.max(0, basePool + effMod(shot.poolMod)) : basePool;

    const showTactical = grp === "all" || grp === "tactical";
    const showBody = grp === "all" || grp === "body";

    const tacticalStd = showTactical ? allAvail.filter(s => s.group === "tactical" && !s.requiresTech) : [];
    const tacticalMA = showTactical ? allAvail.filter(s => s.group === "tactical" && Boolean(s.requiresTech)) : [];
    const bodyShots = showBody ? allAvail.filter(s => s.group === "body") : [];

    const renderOpts = (list) => list.map(cs => {
      const p = Math.max(0, basePool + cs.poolMod);
      return `<option value="${cs.id}" ${shot && shot.id === cs.id ? "selected" : ""}>${esc(cs.name)} (${cs.poolMod} &rarr; ${p}d6)</option>`;
    }).join("");

    return `
      <div class="w-full pt-2 mt-1 border-t md-divider space-y-1.5 text-xs mono">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="ps-shot-row">
            <span class="md-overline" data-tip="SR5 Core &amp; Run &amp; Gun Called Shots (Free Action). Includes general shots plus unlocked Martial Arts techniques.">Called Shot</span> ${hasSfp ? `<span tabindex="0" class="md-badge-tertiary px-1.5 py-0.5 text-[10px] font-semibold" data-tip="Strive For Perfection (Assassin's Primer): Halves Called Shot dice pool penalties.">&frac12; Pen</span>` : ""}
            <select onchange="${onGroupFn}(${scopeKey}, this.value)" data-tip="Filter Called Shots by category" class="md-select py-1 text-xs mono">
              <option value="all" ${grp === "all" ? "selected" : ""}>All Groups</option>
              <option value="tactical" ${grp === "tactical" ? "selected" : ""}>Tactical</option>
              <option value="body" ${grp === "body" ? "selected" : ""}>Body Parts</option>
            </select>
            <select onchange="${onShotFn}(${scopeKey}, this.value)" data-tip="Select a Called Shot to calculate modified dice pool and combat effect" class="md-select ps-shot-select py-1 text-xs mono">
              <option value="none" ${!shot ? "selected" : ""}>Standard Attack (${basePool}d6)</option>
              ${tacticalMA.length ? `<optgroup label="Martial Arts Techniques">${renderOpts(tacticalMA)}</optgroup>` : ""}
              ${tacticalStd.length ? `<optgroup label="Tactical &amp; Effects (No MA Req.)">${renderOpts(tacticalStd)}</optgroup>` : ""}
              ${bodyShots.length ? `<optgroup label="Body Locations (Run &amp; Gun)">${renderOpts(bodyShots)}</optgroup>` : ""}
            </select>
            ${shot ? `<span tabindex="0" class="md-body-sm" data-tip="${esc(shot.summary)}">${esc(shot.dvMod)} | ${esc(shot.armorMod)}</span>` : ""}
          </div>
          ${shot ? `
            <span tabindex="0" class="md-badge-primary px-2.5 py-0.5 font-bold shrink-0" data-tip="${esc(shot.summary)}">${esc(shot.name)}: ${netPool} DICE</span>
          ` : ""}
        </div>
        ${shot ? `<div class="md-body-sm">${esc(shot.summary)}</div>` : ""}
      </div>
    `;
  }

  function renderWeaponCardShotBar(w, idx, state) {
    const st = state || window.AppStore?.state;
    const k = ck(idx);
    const grp = weaponGroupMap[k] || "all";
    const curId = weaponShotMap[k] || "none";
    const matchedStyles = getMatchingStylesForWeapon(w, st);
    const learnedTechs = matchedStyles.flatMap(m => m.techniques || []);
    return renderShotBarInternal(
      w,
      idx,
      grp,
      curId,
      learnedTechs,
      "SR5MartialCalledShots.setWeaponShotGroup",
      "SR5MartialCalledShots.setWeaponShot"
    );
  }

  // --------------------------------------------------------------------------
  // 3. UPGRADED MARTIAL ARTS CARDS (FULL WEAPON-CARD PARITY FOR MELEE & RANGED)
  // --------------------------------------------------------------------------
  function renderMartialWeaponCards(state, sheet) {
    const styles = Array.isArray(state?.martialArts) ? state.martialArts : [];
    if (!styles.length) return "";

    const ownedWeapons = Array.isArray(sheet?.computedWeapons) ? sheet.computedWeapons : [];
    const ammoTypes = Object.keys(window.SR5EquipmentMechanics?.AMMO_MODIFIERS || {});

    return `
      <div class="space-y-3">
        ${styles.map((ma, mIdx) => {
          const isCardOpen = !collapsedMartial.has(ck(mIdx));
          const stInfo = getStyleInfo(ma);
          const rule = getStyleRule(ma.name, stInfo.def);
          const techs = Array.isArray(ma.techniques) ? ma.techniques : [];

          // Find owned weapons that genuinely match this style's SR5 rules
          const matchingWeapons = ownedWeapons
            .map((w, wIdx) => ({ w, wIdx }))
            .filter(({ w }) => weaponMatchesStyle(w, rule));

          // Build selectable weapon options for this style card
          const options = [];
          if (rule.allowUnarmed || matchingWeapons.length === 0) {
            options.push({ key: "unarmed", label: "Unarmed Strike", weapon: buildUnarmedVirtualWeapon(state, sheet, ma), weaponIdx: null });
          }
          matchingWeapons.forEach(({ w, wIdx }) => {
            options.push({ key: `wpn_${wIdx}`, label: `${w.name} [${w.skillUsed || w.category || w.type}]`, weapon: w, weaponIdx: wIdx });
          });

          const savedChoice = martialActiveWeaponMap[ck(mIdx)];
          const chosen = options.find(o => o.key === savedChoice) || (matchingWeapons.length > 0 && !rule.allowUnarmed ? options[0] : options[0]);
          const activeW = chosen.weapon;
          const isActiveMelee = isMeleeWeapon(activeW);
          const catLabel = String(activeW.category || activeW.type || rule.label);
          const safeCat = escJs(catLabel);

          const mGrp = martialGroupMap[ck(mIdx)] || "all";
          const mShotId = martialShotMap[ck(mIdx)] || "none";
          const mCardKey = `ma_${mIdx}`;

          return `
            <div class="md-card-inner p-4 space-y-3">
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <div class="text-sm font-semibold flex flex-wrap items-center gap-2">
                    <button type="button" onclick="SR5MartialCalledShots.toggleMartialCard(${mIdx})" class="md-icon-btn w-6 h-6 mono text-xs font-bold shrink-0">${isCardOpen ? "v" : ">"}</button>
                    <span>${esc(ma.name)}</span>
                    <span class="md-badge-secondary px-2 py-0.5 text-xs" data-tip="Active combat skill used by the selected weapon/form">${esc(activeW.skillUsed)}</span>
                    ${rule.skills.filter(sk => sk.toLowerCase() !== String(activeW.skillUsed || "").toLowerCase()).map(sk => `<span class="md-badge-tertiary px-2 py-0.5 text-xs mono" data-tip="Allowed skill for ${esc(ma.name)}">${esc(sk)}</span>`).join("")}
                  </div>
                  <div tabindex="0" class="text-xs mono mt-1.5" style="color: var(--md-on-surface-variant);" data-tip="DV = Base Damage Value | AP = Armor Penetration${isActiveMelee ? ' | Reach = Melee reach advantage' : ' | Mode = Firing modes | RC = Recoil Compensation'}">
                    DV <b style="color: var(--md-error);">${esc(activeW.damage)}</b> | AP <b style="color: var(--md-tertiary);">${esc(activeW.ap)}</b>${isActiveMelee ? ` | Reach <b>${activeW.reach ?? 0}</b>` : ` | Mode <b>${esc(activeW.mode || "SA")}</b> | RC <b>${activeW.rc ?? 0}</b>`} | <span class="md-body-sm">${esc(stInfo.src)}</span>
                  </div>
                </div>
                <div tabindex="0" class="md-badge-primary px-3.5 py-2 text-right mono shrink-0" data-tip="Attack Dice Pool (${esc(activeW.skillUsed)}): Roll ${activeW.dicePool}d6. Max kept hits capped at Limit ${activeW.accuracy} unless spending Edge.">
                  <div class="text-[11px] uppercase font-semibold opacity-90">Pick Up</div>
                  <div class="text-base font-bold">${activeW.dicePool} DICE</div>
                  <div class="text-xs opacity-90">Limit ${activeW.accuracy}</div>
                </div>
              </div>

              ${isCardOpen ? `
                ${options.length > 1 ? `
                  <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t md-divider text-xs mono">
                    <span class="md-overline" data-tip="Switch between compatible owned weapons (melee or ranged) for this Martial Arts style">Active Style Weapon</span>
                    <select onchange="SR5MartialCalledShots.setMartialWeaponChoice(${mIdx}, this.value)" class="md-select py-1 text-xs mono flex-1 min-w-[180px]">
                      ${options.map(o => `<option value="${esc(o.key)}" ${o.key === chosen.key ? "selected" : ""}>${esc(o.label)} (${o.weapon.dicePool}d6)</option>`).join("")}
                    </select>
                  </div>
                ` : (!rule.allowUnarmed && matchingWeapons.length === 0 ? `
                  <div class="md-body-sm mono">No owned ${esc(rule.label)} weapon equipped - showing base unarmed fallback.</div>
                ` : "")}

                ${stInfo.desc ? `<div class="md-body-sm leading-relaxed">${esc(stInfo.desc)}</div>` : ""}

                ${techs.length ? `
                  <div class="space-y-1.5 pt-2 border-t md-divider text-xs">
                    ${techs.map(tName => {
                      const tInfo = getTechInfo(tName);
                      return `
                        <div>
                          <span class="font-semibold mono" style="color: var(--md-primary);" data-tip="${esc(tInfo.src)}">${esc(tName)}</span>
                          <span class="md-body-sm ml-1.5">${esc(tInfo.desc)}</span>
                        </div>
                      `;
                    }).join("")}
                  </div>
                ` : ""}

                ${matchingWeapons.length ? `
                  <div class="text-xs mono" style="color: var(--md-primary);">
                    &rarr; Compatible Owned Weapons: ${esc(matchingWeapons.map(({ w }) => `${w.name} [${w.skillUsed || w.category || w.type}]`).join(", "))}
                  </div>
                ` : ""}

                ${!isActiveMelee && chosen.weaponIdx !== null ? `
                  ${activeW.rangeDisplay ? `<div class="md-body-sm mono">${esc(activeW.rangeDisplay)}</div>` : ""}
                  <div class="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t md-divider">
                    <select onchange="if (window.SR5AmmoRecoil) { SR5AmmoRecoil.bindCategoryAmmo(${chosen.weaponIdx}, '${safeCat}', this.value); } else { SR5OmniBuilder.setWeaponAmmo(${chosen.weaponIdx}, this.value); }" class="md-select py-1 text-xs">
                      ${ammoTypes.map(a => `<option value="${esc(a)}" ${activeW.ammoType === a ? "selected" : ""}>${esc(a)} [${esc(catLabel)}]</option>`).join("")}
                    </select>
                    <div class="flex flex-wrap items-center gap-1.5">
                      <span class="md-body-sm mono mr-1"><b>${activeW.ammoLoaded}</b>/${activeW.ammoCapacity}</span>
                      ${window.SR5PlayPanels?.renderFiringButtons ? window.SR5PlayPanels.renderFiringButtons(activeW, chosen.weaponIdx) : ""}
                    </div>
                  </div>
                  ${window.SR5AmmoRecoil ? window.SR5AmmoRecoil.renderRecoilBar(state, activeW.rc, activeW, chosen.weaponIdx) : ""}
                ` : `
                  ${window.SR5MeleePositioning ? window.SR5MeleePositioning.renderMeleeCardBar(activeW, mCardKey, sheet) : `<div class="pt-2 border-t md-divider"><span class="md-body-sm mono">Reach ${activeW.reach ?? 0}</span></div>`}
                `}

                ${renderShotBarInternal(
                  activeW,
                  mIdx,
                  mGrp,
                  mShotId,
                  techs,
                  "SR5MartialCalledShots.setMartialShotGroup",
                  "SR5MartialCalledShots.setMartialShot"
                )}
              ` : ""}
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  function renderPanel(state, sheet) {
    const styles = Array.isArray(state?.martialArts) ? state.martialArts : [];
    if (!styles.length) return "";
    const totalTechs = styles.reduce((sum, ma) => sum + (Array.isArray(ma.techniques) ? ma.techniques.length : 0), 0);

    return `
      <div class="pt-3 mt-3 border-t md-divider space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onclick="SR5MartialCalledShots.togglePanel()" data-tip="Expand or collapse learned Martial Arts styles, weapon links &amp; techniques" class="flex items-center gap-2.5 text-left bg-transparent border-0 cursor-pointer py-0.5 px-0 text-inherit min-w-0">
            <span class="md-icon-btn w-6 h-6 mono text-xs font-bold shrink-0 self-center">${isExpanded ? "v" : ">"}</span>
            <div class="min-w-0">
              <span class="md-overline block leading-tight">Martial Arts &amp; Techniques</span>
              <div class="text-sm font-bold leading-snug">Styles, Linked Weapons &amp; Called Shots</div>
            </div>
          </button>
          <div class="flex flex-wrap items-center gap-2 mono text-xs shrink-0">
            <span class="md-badge-secondary px-2.5 py-1 font-semibold">${styles.length} Style${styles.length === 1 ? "" : "s"}</span>
            <span class="md-badge-primary px-2.5 py-1 font-bold">${totalTechs} Tech${totalTechs === 1 ? "" : "s"}</span>
          </div>
        </div>

        ${isExpanded ? renderMartialWeaponCards(state, sheet) : ""}
      </div>
    `;
  }

  return {
    renderPanel,
    renderWeaponCardShotBar,
    renderWeaponMartialBadge,
    getMatchingStylesForWeapon,
    togglePanel,
    setWeaponShot,
    setWeaponShotGroup,
    setMartialShot,
    setMartialShotGroup,
    setMartialWeaponChoice,
    toggleWeaponCard,
    isWeaponCardExpanded,
    toggleMartialCard
  };
})();
