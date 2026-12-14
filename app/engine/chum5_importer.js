/**
 * SIXTH WORLD NEXUS ENGINE - MODULE 9: LEGACY CHUMMER5A (.chum5) XML IMPORTER (v2)
 * Modular offline DOMParser importer supporting v2 CharacterState schema, nested
 * SIN licenses & gear children, base vs. karma splits, and all SR5 subsystems.
 */
window.SR5Chum5Importer = (function() {

  function getText(parent, tagName, fallback = "") {
    if (!parent) return fallback;
    const tLow = tagName.toLowerCase();
    for (const child of parent.children) {
      if (child.tagName.toLowerCase() === tLow) return (child.textContent || "").trim();
    }
    return fallback;
  }

  function getDirectChildren(parent, tagName) {
    if (!parent) return [];
    const tLow = tagName.toLowerCase();
    const res = [];
    for (const child of parent.children) {
      if (child.tagName.toLowerCase() === tLow) res.push(child);
    }
    return res;
  }

  function getFirstChild(parent, tagName) {
    if (!parent) return null;
    const tLow = tagName.toLowerCase();
    for (const child of parent.children) {
      if (child.tagName.toLowerCase() === tLow) return child;
    }
    return null;
  }

  // 1. Attributes, Priorities & Dynamic Talent Matching
  function parseAttributesAndTalent(root, prio, gameplayLevel, isCreated, registry) {
    const attrSpent = { BOD: 0, AGI: 0, REA: 0, STR: 0, WIL: 0, LOG: 0, INT: 0, CHA: 0 };
    const attrKarmaSpent = { BOD: 0, AGI: 0, REA: 0, STR: 0, WIL: 0, LOG: 0, INT: 0, CHA: 0 };
    const specSpent = { EDG: 0, MAG: 0, RES: 0, DEP: 0 };
    const specKarmaSpent = { EDG: 0, MAG: 0, RES: 0, DEP: 0 };
    let hasMagic = getText(root, "magenabled").toLowerCase() === "true";
    let hasResonance = getText(root, "resenabled").toLowerCase() === "true";

    const attrsNode = getFirstChild(root, "attributes");
    for (const aNode of getDirectChildren(attrsNode, "attribute")) {
      const k = getText(aNode, "name").toUpperCase();
      const basePts = Math.max(0, parseInt(getText(aNode, "base", "0"), 10) || 0);
      const karmaPts = Math.max(0, parseInt(getText(aNode, "karma", "0"), 10) || 0);
      if (attrSpent[k] !== undefined) {
        attrSpent[k] = basePts;
        attrKarmaSpent[k] = karmaPts;
      } else if (specSpent[k] !== undefined) {
        specSpent[k] = basePts;
        specKarmaSpent[k] = karmaPts;
        const mMin = parseInt(getText(aNode, "metatypemin", "0"), 10) || 0;
        if (k === "MAG" && (basePts + karmaPts + mMin > 0)) hasMagic = true;
        if (k === "RES" && (basePts + karmaPts + mMin > 0)) hasResonance = true;
      }
    }

    const tradNode = getFirstChild(root, "tradition");
    const tradition = (tradNode ? (getText(tradNode, "name") || tradNode.textContent.trim()) : "") || "Hermetic";
    const adeptOn = getText(root, "adept").toLowerCase() === "true";
    const magOn = getText(root, "magician").toLowerCase() === "true";
    const aspOn = getText(root, "aspectedmagician").toLowerCase() === "true";

    let desiredRole = "Mundane";
    if (hasResonance) desiredRole = "Technomancer";
    else if (adeptOn && magOn) desiredRole = "Mystic Adept";
    else if (aspOn) desiredRole = "Aspected Magician";
    else if (magOn || hasMagic) desiredRole = "Magician";
    else if (adeptOn) desiredRole = "Adept";

    // Match talent name against the actual Talent Priority row
    const tRow = registry.getPriorityRow("Talent", prio.talent, gameplayLevel);
    const tList = tRow?.talents ? registry.ensureArray(tRow.talents.talent) : [];
    const matchedTal = tList.find(t => String(t.name || "").toLowerCase().startsWith(desiredRole.toLowerCase()));
    const selectedTalent = matchedTal ? matchedTal.name : (tList[0]?.name || desiredRole);

    return { attrSpent, attrKarmaSpent, specSpent, specKarmaSpent, hasMagic, hasResonance, tradition, selectedTalent };
  }

  // 2. Skills, Skill Groups & Knowledge Skills (with base/karma split & <isnative>)
  function parseSkillsAndKnowledge(root) {
    const skills = {}, skillKarma = {}, skillSpecs = {}, skillGroups = {}, skillGroupKarma = {}, knowledgeSkills = [];
    const newSkillsNode = getFirstChild(root, "newskills");
    if (!newSkillsNode) return { skills, skillKarma, skillSpecs, skillGroups, skillGroupKarma, knowledgeSkills };

    for (const gNode of getDirectChildren(getFirstChild(newSkillsNode, "groups"), "group")) {
      const gName = getText(gNode, "name");
      const bVal = Math.max(0, parseInt(getText(gNode, "base", "0"), 10) || 0);
      const kVal = Math.max(0, parseInt(getText(gNode, "karma", "0"), 10) || 0);
      if (gName && (bVal > 0 || kVal > 0)) {
        if (bVal > 0) skillGroups[gName] = bVal;
        if (kVal > 0) skillGroupKarma[gName] = kVal;
      }
    }

    for (const sNode of getDirectChildren(getFirstChild(newSkillsNode, "skills"), "skill")) {
      const sName = getText(sNode, "name");
      const bVal = Math.max(0, parseInt(getText(sNode, "base", "0"), 10) || 0);
      const kVal = Math.max(0, parseInt(getText(sNode, "karma", "0"), 10) || 0);
      if (sName && (bVal > 0 || kVal > 0)) {
        if (bVal > 0) skills[sName] = bVal;
        if (kVal > 0) skillKarma[sName] = kVal;
        const firstSpec = getFirstChild(getFirstChild(sNode, "specs"), "spec");
        const spName = firstSpec ? getText(firstSpec, "name") : "";
        if (spName) skillSpecs[sName] = spName;
      }
    }

    for (const kNode of getDirectChildren(getFirstChild(newSkillsNode, "knoskills"), "skill")) {
      const kName = getText(kNode, "name");
      if (!kName) continue;
      const kType = getText(kNode, "type", "Interest");
      const kVal = Math.max(0, (parseInt(getText(kNode, "base", "0"), 10) || 0) + (parseInt(getText(kNode, "karma", "0"), 10) || 0));
      const isNative = getText(kNode, "isnativelanguage").toLowerCase() === "true" || getText(kNode, "isnative").toLowerCase() === "true";
      knowledgeSkills.push({ name: kName, category: kType, rating: kVal, isNative });
    }

    return { skills, skillKarma, skillSpecs, skillGroups, skillGroupKarma, knowledgeSkills };
  }

  // 3. Qualities (with <extra>) & Cyberware/Bioware (with true DB capacityCost)
  function parseQualitiesAndAugs(root, registry) {
    const qualities = [];
    const qualMap = new Map();
    for (const qNode of getDirectChildren(getFirstChild(root, "qualities"), "quality")) {
      const qName = getText(qNode, "name");
      if (!qName) continue;
      const extra = getText(qNode, "extra");
      const key = `${qName}||${extra}`;
      const cur = qualMap.get(key) || { name: qName, rating: 0, ...(extra ? { selectedTarget: extra } : {}) };
      cur.rating += 1;
      qualMap.set(key, cur);
    }
    for (const qObj of qualMap.values()) qualities.push(qObj);

    const augmentations = [];
    let hasControlRig = false;
    let essenceHole = parseFloat(getText(root, "essencehole", "0")) || 0;

    for (const cNode of getDirectChildren(getFirstChild(root, "cyberwares"), "cyberware")) {
      const cName = getText(cNode, "name");
      if (!cName) continue;
      if (cName === "Essence Hole") {
        essenceHole += parseFloat(getText(cNode, "ess", "0")) || 0;
        continue;
      }
      const srcType = getText(cNode, "improvementsource", "Cyberware").toLowerCase();
      const type = srcType.includes("bio") ? "bioware" : "cyberware";
      const rating = parseInt(getText(cNode, "rating", "1"), 10) || 1;
      const grade = getText(cNode, "grade", "Standard");
      const wireless = getText(cNode, "wirelesson", "True").toLowerCase() === "true";
      const extra = getText(cNode, "extra");
      if (/control rig/i.test(cName)) hasControlRig = true;

      const augObj = { name: cName, type, rating, grade, wireless, installOrder: augmentations.length + 1, ...(extra ? { selectedTarget: extra } : {}), children: [] };
      const childWrap = getFirstChild(cNode, "children");
      for (const chNode of getDirectChildren(childWrap, "cyberware")) {
        const chName = getText(chNode, "name");
        const chR = parseInt(getText(chNode, "rating", "1"), 10) || 1;
        if (/customized agility/i.test(chName)) augObj.customAgi = chR;
        else if (/customized strength/i.test(chName)) augObj.customStr = chR;
        else if (/enhanced agility/i.test(chName)) augObj.enhancedAgi = chR;
        else if (/enhanced strength/i.test(chName)) augObj.enhancedStr = chR;
        else if (/^armor$/i.test(chName)) augObj.enhancedArmor = chR;
        else if (chName) {
          const chDef = registry.getByName("cyberware", "cyberwares", chName) || registry.getByName("bioware", "biowares", chName);
          let capCost = 0;
          if (chDef?._capacity) {
            capCost = chDef._capacity.per_rating ? chDef._capacity.value * chR : chDef._capacity.value;
          } else if (chDef?.capacity) {
            capCost = parseInt(String(chDef.capacity).replace(/[\[\]]/g, ""), 10) || 0;
          }
          augObj.children.push({ name: chName, rating: chR, capacityCost: capCost });
        }
      }
      augmentations.push(augObj);
    }

    return { qualities, augmentations, hasControlRig, essenceHole };
  }

  // 4. Weapons, Armors & Nested Gear (Fake SIN Licenses + Parent Children + Cyberdeck)
  function parseArmoryAndGear(root, registry) {
    const weapons = [];
    for (const wNode of getDirectChildren(getFirstChild(root, "weapons"), "weapon")) {
      const wName = getText(wNode, "name");
      if (!wName || /unarmed attack/i.test(wName)) continue;
      const accs = [];
      for (const aNode of getDirectChildren(getFirstChild(wNode, "accessories"), "accessory")) {
        const aName = getText(aNode, "name");
        const isIncluded = getText(aNode, "includedinweapon", "False").toLowerCase() === "true";
        if (aName && !isIncluded) accs.push({ name: aName, mount: getText(aNode, "mount", "Internal"), rating: parseInt(getText(aNode, "rating", "1"), 10) || 1 });
      }
      weapons.push({ name: wName, ammoType: "Regular Ammo", wireless: true, accessories: accs });
    }

    const armors = [];
    for (const arNode of getDirectChildren(getFirstChild(root, "armors"), "armor")) {
      const arName = getText(arNode, "name");
      if (!arName) continue;
      const mods = [];
      for (const mNode of getDirectChildren(getFirstChild(arNode, "armormods"), "armormod")) {
        const mName = getText(mNode, "name");
        const mR = parseInt(getText(mNode, "rating", "1"), 10) || 1;
        const mDef = registry.getByName("armor", "mods", mName);
        const capCost = mDef?._capacity ? (mDef._capacity.per_rating ? mDef._capacity.value * mR : mDef._capacity.value) : mR;
        if (mName) mods.push({ name: mName, rating: mR, capacityCost: capCost });
      }
      armors.push({ name: arName, rating: 1, equipped: getText(arNode, "equipped", "True").toLowerCase() === "true", mods });
    }

    const gear = [], programs = [];
    let cyberdeck = null;

    function parseGearNode(gNode) {
      const gName = getText(gNode, "name");
      const gCat = getText(gNode, "category");
      const gR = parseInt(getText(gNode, "rating", "1"), 10) || 1;
      const qty = parseInt(getText(gNode, "qty", "1"), 10) || 1;
      const extra = getText(gNode, "extra");
      if (!gName) return null;

      if (/cyberdeck|rigger command console/i.test(gCat)) {
        const dkDef = registry?.getByName?.("gear", "gears", gName) || null;
        let arr = [0, 0, 0, 0];
        if (Array.isArray(dkDef?.array)) {
          arr = dkDef.array.map(n => parseInt(n, 10) || 0);
        } else if (typeof dkDef?.array === "string") {
          arr = dkDef.array.split(/[^0-9]+/).filter(Boolean).map(n => parseInt(n, 10) || 0);
        }
        while (arr.length < 4) arr.push(0);
        const dr = parseInt(String(dkDef?.devicerating || dkDef?.deviceRating || gR || 3), 10) || 3;
        cyberdeck = { active: true, name: gName, model: `${gName} (DR ${dr})`, assignment: { attack: arr[0], sleaze: arr[1], dataProc: arr[2], firewall: arr[3], deviceRating: dr }, overwatchScore: 0 };
        return null;
      }
      if (/program/i.test(gCat)) {
        programs.push({ name: gName, running: true });
        return null;
      }

      const isFakeSin = /fake sin/i.test(gName);
      const gObj = {
        name: gName,
        rating: gR,
        qty,
        ...(extra ? (isFakeSin ? { identityName: extra } : { selectedTarget: extra }) : {}),
        children: [],
        ...(isFakeSin ? { licenses: [] } : {})
      };

      const chWrap = getFirstChild(gNode, "children");
      for (const chNode of getDirectChildren(chWrap, "gear")) {
        const chName = getText(chNode, "name");
        const chR = parseInt(getText(chNode, "rating", "1"), 10) || 1;
        const chExtra = getText(chNode, "extra");
        if (!chName) continue;
        if (isFakeSin && /license/i.test(chName)) {
          gObj.licenses.push({ name: chExtra || chName, rating: chR });
        } else {
          const chDef = registry.getByName("gear", "gears", chName);
          const capC = chDef?._capacity ? (chDef._capacity.per_rating ? chDef._capacity.value * chR : chDef._capacity.value) : chR;
          const xmlCostC = parseFloat(getText(chNode, "cost", "NaN"));
          let costC = Number.isFinite(xmlCostC) ? xmlCostC : 0;
          if (!Number.isFinite(xmlCostC) && chDef?.cost !== undefined) {
            if (typeof chDef.cost === "number") costC = chDef.cost;
            else if (typeof chDef.cost === "string") {
              const m = /^(\d+(?:\.\d+)?)\s*\*\s*R(?:ATING)?$/i.exec(chDef.cost.trim()) || /^R(?:ATING)?\s*\*\s*(\d+(?:\.\d+)?)$/i.exec(chDef.cost.trim());
              costC = m ? (parseFloat(m[1]) * chR) : (parseFloat(chDef.cost) || 0);
            }
          }
          gObj.children.push({ name: chName, rating: chR, capacityCost: capC, cost: costC });
        }
      }
      return gObj;
    }

    for (const topG of getDirectChildren(getFirstChild(root, "gears"), "gear")) {
      const parsedG = parseGearNode(topG);
      if (parsedG) gear.push(parsedG);
    }

    return { weapons, armors, gear, programs, cyberdeck };
  }

  // 5. Magic, Matrix, Spirits, Sprites, Foci, Martial Arts & Vehicles
  function parseMagicMatrixAndFleet(root) {
    const spells = getDirectChildren(getFirstChild(root, "spells"), "spell").map(n => ({
      name: getText(n, "name"),
      fetish: getText(n, "fetish").toLowerCase() === "true",
      castForm: getText(n, "alchemical").toLowerCase() === "true" ? "Alchemy Prep" : "Spell"
    })).filter(x => x.name);

    const powers = getDirectChildren(getFirstChild(root, "powers"), "power").map(n => {
      const extra = getText(n, "extra");
      return {
        name: getText(n, "name"),
        rating: parseInt(getText(n, "rating", "1"), 10) || 1,
        wayDiscount: getText(n, "discounted").toLowerCase() === "true",
        ...(extra ? { selectedTarget: extra } : {})
      };
    }).filter(x => x.name);

    const complexForms = getDirectChildren(getFirstChild(root, "complexforms"), "complexform").map(n => ({ name: getText(n, "name") })).filter(x => x.name);
    const metamagics = getDirectChildren(getFirstChild(root, "metamagics"), "metamagic").map(n => ({ name: getText(n, "name") })).filter(x => x.name);
    const arts = getDirectChildren(getFirstChild(root, "arts"), "art").map(n => ({ name: getText(n, "name") })).filter(x => x.name);
    const echoes = getDirectChildren(getFirstChild(root, "echoes"), "echo").map(n => ({ name: getText(n, "name") })).filter(x => x.name);

    const foci = getDirectChildren(getFirstChild(root, "foci"), "focus").map(n => ({
      name: getText(n, "name") || getText(n, "gearname") || "Focus",
      type: getText(n, "type") || "Power Focus",
      force: parseInt(getText(n, "rating", "1"), 10) || 1,
      bonded: getText(n, "bonded", "True").toLowerCase() === "true",
      active: true
    })).filter(x => x.name);

    const spirits = [], sprites = [];
    for (const spNode of getDirectChildren(getFirstChild(root, "spirits"), "spirit")) {
      const sName = getText(spNode, "name") || getText(spNode, "crittername");
      if (!sName) continue;
      const force = parseInt(getText(spNode, "force", "4"), 10) || 4;
      const services = parseInt(getText(spNode, "services", "1"), 10) || 1;
      const bound = getText(spNode, "bound", "False").toLowerCase() === "true";
      const isSprite = getText(spNode, "type").toLowerCase() === "sprite" || /sprite/i.test(sName);
      if (isSprite) sprites.push({ name: sName, level: force, tasks: services, registered: bound });
      else spirits.push({ name: sName, force, services, bound });
    }

    const martialArts = getDirectChildren(getFirstChild(root, "martialarts"), "martialart").map(n => {
      const techs = [
        ...getDirectChildren(getFirstChild(n, "martialarttechniques"), "martialarttechnique"),
        ...getDirectChildren(getFirstChild(n, "techniques"), "technique")
      ].map(t => getText(t, "name")).filter(Boolean);
      return { name: getText(n, "name"), techniques: techs };
    }).filter(x => x.name);

    const vehicles = [];
    for (const vNode of getDirectChildren(getFirstChild(root, "vehicles"), "vehicle")) {
      const vName = getText(vNode, "name");
      if (!vName) continue;
      const vMods = getDirectChildren(getFirstChild(vNode, "mods"), "mod").map(m => ({
        name: getText(m, "name"),
        category: getText(m, "category", "Body"),
        rating: parseInt(getText(m, "rating", "1"), 10) || 1,
        slots: parseInt(getText(m, "slots", "1"), 10) || 1
      })).filter(x => x.name);
      const vCat = getText(vNode, "category");
      const isDrone = /drone/i.test(vCat) || /drone/i.test(vName);
      vehicles.push({ name: vName, category: vCat || (isDrone ? "Drone" : "Vehicle"), isDrone, damage: 0, installedMods: vMods, mods: vMods, targetingAutosoft: 0, maneuverAutosoft: 0 });
    }

    return { spells, powers, complexForms, metamagics, arts, echoes, foci, spirits, sprites, martialArts, vehicles };
  }

  // 6. Lifestyles, Contacts, Life Modules & Career Expense Ledger
  function parseLifestylesContactsAndLedger(root) {
    const contacts = [];
    for (const ctNode of getDirectChildren(getFirstChild(root, "contacts"), "contact")) {
      const ctName = getText(ctNode, "name") || getText(ctNode, "role") || "Contact";
      contacts.push({
        name: ctName,
        role: getText(ctNode, "role", "Contact"),
        connection: parseInt(getText(ctNode, "connection", "1"), 10) || 1,
        loyalty: parseInt(getText(ctNode, "loyalty", "1"), 10) || 1
      });
    }

    const lifestyles = [];
    for (const lfNode of getDirectChildren(getFirstChild(root, "lifestyles"), "lifestyle")) {
      const lfName = getText(lfNode, "baselifestyle") || getText(lfNode, "name") || "Low";
      const months = Math.max(1, parseInt(getText(lfNode, "months", "1"), 10) || 1);
      const lfQuals = getDirectChildren(getFirstChild(lfNode, "lifestylequalities"), "lifestylequality").map(q => ({
        name: getText(q, "name")
      })).filter(x => x.name);
      lifestyles.push({ name: lfName, months, qualities: lfQuals });
    }
    if (lifestyles.length === 0) lifestyles.push({ name: "Low", months: 1, qualities: [] });

    const lifeModules = getDirectChildren(getFirstChild(root, "lifemodules"), "lifemodule").map(m => ({
      id: getText(m, "id"),
      name: getText(m, "name")
    })).filter(x => x.name || x.id);

    const careerLedger = [];
    for (const exNode of getDirectChildren(getFirstChild(root, "expenseentries"), "expenseentry")) {
      const amt = parseFloat(getText(exNode, "amount", "0")) || 0;
      if (amt === 0) continue;
      const exType = getText(exNode, "type", "Karma").toLowerCase();
      const reason = getText(exNode, "reason") || "Chummer5a Log Entry";
      const dateStr = (getText(exNode, "date") || "").slice(0, 10);
      careerLedger.push({
        date: dateStr,
        note: reason,
        karma: exType.includes("karma") ? amt : 0,
        nuyen: exType.includes("nuyen") ? amt : 0
      });
    }

    return { contacts, lifestyles, lifeModules, careerLedger };
  }

  function parseXml(xmlString, opts = {}) {
    const ParserCtor = opts.DOMParser || (typeof DOMParser !== "undefined" ? DOMParser : null);
    if (!ParserCtor) throw new Error("DOMParser is unavailable in this environment.");
    const parser = new ParserCtor();
    const doc = parser.parseFromString(xmlString, "text/xml");
    const root = doc.querySelector("character");
    if (!root) throw new Error("Invalid .chum5 file: missing <character> root tag.");

    const registry = window.SR5Registry;
    if (!registry.isReady) registry.init();

    const alias = getText(root, "alias") || getText(root, "name") || "Imported Runner";
    const metatypeRaw = getText(root, "metavariant") || getText(root, "metatype") || "Human";
    const metaDef = registry.getMetatype(metatypeRaw) || registry.getMetatype(getText(root, "metatype") || "Human") || registry.getMetatype("Human");
    const isCreated = getText(root, "created").toLowerCase() === "true";
    const gameplayLevel = getText(root, "gameplayoption") || "Standard";

    const rawBuild = getText(root, "buildmethod").toLowerCase();
    let buildMethod = "priority";
    if (rawBuild.includes("sum")) buildMethod = "sum10";
    else if (rawBuild.includes("karma")) buildMethod = "karma";
    else if (rawBuild.includes("life")) buildMethod = "lifemodules";

    const prio = {
      heritage: getText(root, "prioritymetatype", "D").charAt(0) || "D",
      attributes: getText(root, "priorityattributes", "B").charAt(0) || "B",
      talent: getText(root, "prioritytalent", "E").charAt(0) || "E",
      skills: getText(root, "priorityskills", "C").charAt(0) || "C",
      resources: getText(root, "priorityresources", "A").charAt(0) || "A"
    };

    const attrData = parseAttributesAndTalent(root, prio, gameplayLevel, isCreated, registry);
    const skillData = parseSkillsAndKnowledge(root);
    const qualAugData = parseQualitiesAndAugs(root, registry);
    const armoryData = parseArmoryAndGear(root, registry);
    const magicFleetData = parseMagicMatrixAndFleet(root);
    const lifeLedgerData = parseLifestylesContactsAndLedger(root);

    const hasMatrixRole = Boolean(armoryData.cyberdeck) || attrData.hasResonance || (skillData.skills["Hacking"] > 0) || (skillData.skills["Cybercombat"] > 0);
    const hasMagicRole = attrData.hasMagic || magicFleetData.spells.length > 0 || magicFleetData.powers.length > 0;
    const hasRiggerRole = qualAugData.hasControlRig || magicFleetData.vehicles.length > 0;

    const rawState = {
      uid: "chum5_" + Date.now(),
      name: alias,
      handle: alias,
      buildMethod,
      gameplayLevel,
      careerMode: isCreated,
      metatype: metaDef?.name || "Human",
      priorities: prio,
      selectedTalent: attrData.selectedTalent,
      tradition: attrData.tradition,
      mentorSpirit: getText(root, "mentorspirit") || null,
      initiateGrade: parseInt(getText(root, "initiategrade", "0"), 10) || 0,
      submersionGrade: parseInt(getText(root, "submersiongrade", "0"), 10) || 0,
      essenceHole: qualAugData.essenceHole,
      attrSpent: attrData.attrSpent,
      attrKarmaSpent: attrData.attrKarmaSpent,
      specSpent: attrData.specSpent,
      specKarmaSpent: attrData.specKarmaSpent,
      skillGroups: skillData.skillGroups,
      skillGroupKarma: skillData.skillGroupKarma,
      skills: skillData.skills,
      skillKarma: skillData.skillKarma,
      skillSpecs: skillData.skillSpecs,
      knowledgeSkills: skillData.knowledgeSkills,
      qualities: qualAugData.qualities,
      lifeModules: lifeLedgerData.lifeModules,
      martialArts: magicFleetData.martialArts,
      augmentations: qualAugData.augmentations,
      weapons: armoryData.weapons,
      armors: armoryData.armors,
      gear: armoryData.gear,
      cyberdeck: armoryData.cyberdeck || undefined,
      programs: armoryData.programs,
      spells: magicFleetData.spells,
      powers: magicFleetData.powers,
      foci: magicFleetData.foci,
      spirits: magicFleetData.spirits,
      arts: magicFleetData.arts,
      metamagics: magicFleetData.metamagics,
      complexForms: magicFleetData.complexForms,
      echoes: magicFleetData.echoes,
      sprites: magicFleetData.sprites,
      vehicles: magicFleetData.vehicles,
      contacts: lifeLedgerData.contacts,
      lifestyles: lifeLedgerData.lifestyles,
      lifestyle: lifeLedgerData.lifestyles[0],
      careerLedger: lifeLedgerData.careerLedger,
      damage: { physical: 0, stun: 0, matrix: 0 },
      activeModules: { combat: true, matrix: hasMatrixRole, magic: hasMagicRole, rigger: hasRiggerRole, social: true }
    };

    return window.SR5Schema ? window.SR5Schema.migrateCharacterState(rawState) : rawState;
  }

  return { parseXml };
})();
