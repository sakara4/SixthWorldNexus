/**
 * SIXTH WORLD NEXUS ENGINE - MODULE 7: DEEP EQUIPMENT, CYBERLIMB, WEAPON & VEHICLE MECHANICS
 * Replaces Chummer5a's Cyberware.cs (13,317 lines), Weapon.cs (14,908 lines),
 * Armor.cs (3,899 lines) and Vehicle.cs (6,687 lines).
 */
window.SR5EquipmentMechanics = (function() {

  // Standard SR5 Special Ammunition Modifiers (SR5 Core p. 434 & Run & Gun)
  const AMMO_MODIFIERS = {
    "Regular Ammo":      { dvMod: 0,  apMod: 0,  trackOverride: null, element: null },
    "APDS":              { dvMod: 0,  apMod: -4, trackOverride: null, element: null },
    "Explosive Rounds":  { dvMod: 1,  apMod: -1, trackOverride: null, element: null },
    "EX-Explosive":      { dvMod: 2,  apMod: -1, trackOverride: null, element: null },
    "Flechette Rounds":  { dvMod: 2,  apMod: 5,  trackOverride: null, element: null },
    "Gel Rounds":        { dvMod: 0,  apMod: 1,  trackOverride: "S",  element: null },
    "Hollow Points":     { dvMod: 1,  apMod: 2,  trackOverride: null, element: null },
    "Stick-n-Shock":     { dvMod: -2, apMod: -5, trackOverride: "S",  element: "e", fixedApOverride: -5 },
    "Tracker Rounds":    { dvMod: 0,  apMod: 0,  trackOverride: null, element: null },
    "Capsule Rounds":    { dvMod: -4, apMod: 4,  trackOverride: "S",  element: "chem" }
  };

  /**
   * 1. CYBERLIMB AVERAGING & CAPACITY ENGINE (SR5 Core p. 455 & Chrome Flesh)
   * Every Cyberlimb starts at AGI 3, STR 3.
   * - Customized AGI/STR can raise base up to natural racial maximum.
   * - Enhanced AGI/STR adds +1 to +3 (or +4 with exceptional/genetic) taking [1] capacity per point.
   * - Full-body checks average all limbs (default 4 limbs, or 6 with Shiva Arms).
   * - Single-limb actions (like shooting a pistol with a Cyberarm) use THAT limb's exact AGI/STR!
   */
  // BLOCK1A_REDLINER_2PASS: Count all full limbs first; Redliner grants +1 at 2 limbs, +2 at 4 limbs
  function evaluateCyberlimbs(augmentations, naturalAttrs, meta, hasRedliner, registry) {
    const totalLimbCount = Number(meta.limbcount || 4);
    const limbEntries = [];
    let fullCyberlimbCount = 0;

    for (const aug of (augmentations || [])) {
      const item = registry.getById(aug.id) || registry.getByName("cyberware", "cyberwares", aug.name || aug.id);
      if (!item || item.category !== "Cyberlimb" || !item.limbslot) continue;
      const isFullLimb = !String(item.name).includes("Lower") && !String(item.name).includes("Hand") && !String(item.name).includes("Foot");
      if (isFullLimb) fullCyberlimbCount++;
      limbEntries.push({ aug, item, isFullLimb });
    }

    const redlinerBonusAmt = !hasRedliner ? 0 : (fullCyberlimbCount >= 4 ? 2 : (fullCyberlimbCount >= 2 ? 1 : 0));
    const limbs = [];

    for (const { aug, item, isFullLimb } of limbEntries) {
      const baseCap = item._capacity ? item._capacity.value : (parseInt(item.capacity, 10) || 15);
      const maxCustAgi = Number(naturalAttrs.AGI?.max || meta.agimax || 6);
      const maxCustStr = Number(naturalAttrs.STR?.max || meta.strmax || 6);

      const custAgi = Math.max(3, Math.min(maxCustAgi, Number(aug.customAgi || 3)));
      const custStr = Math.max(3, Math.min(maxCustStr, Number(aug.customStr || 3)));
      const enhAgi = Math.max(0, Math.min(4, Number(aug.enhancedAgi || 0)));
      const enhStr = Math.max(0, Math.min(4, Number(aug.enhancedStr || 0)));
      const limbArmor = Math.max(0, Math.min(3, Number(aug.enhancedArmor || 0)));
      const redlinerBonus = isFullLimb ? redlinerBonusAmt : 0;

      // Calculate used capacity from enhancements & child plugins
      let capacityUsed = enhAgi + enhStr + limbArmor;
      const installedPlugins = [];
      for (const child of (aug.children || [])) {
        const cItem = registry.getById(child.id) || registry.getByName("cyberware", "cyberwares", child.name || child.id);
        let capCost = Number(child.capacityCost || 0);
        if (!capCost && cItem && cItem._capacity && cItem._capacity.is_cost) {
          capCost = cItem._capacity.per_rating ? cItem._capacity.value * Number(child.rating || 1) : cItem._capacity.value;
        }
        capacityUsed += capCost;
        installedPlugins.push({ name: cItem?.name || child.name, rating: child.rating || 1, capacityCost: capCost });
      }

      limbs.push({
        name: aug.customName || item.name,
        slot: item.limbslot,
        isFullLimb,
        agi: custAgi + enhAgi + redlinerBonus,
        str: custStr + enhStr + redlinerBonus,
        armorBonus: limbArmor,
        capacity: { total: baseCap, used: capacityUsed, remaining: baseCap - capacityUsed },
        plugins: installedPlugins
      });
    }

    if (limbs.length === 0) {
      return {
        hasCyberlimbs: false,
        limbs: [],
        averagedAgi: naturalAttrs.AGI?.total || 1,
        averagedStr: naturalAttrs.STR?.total || 1,
        totalLimbArmor: 0,
        redlinerBoxesPenalty: 0
      };
    }

    // Calculate Full-Body Average across totalLimbCount
    const replacedSlots = Math.min(totalLimbCount, limbs.length);
    const organicLimbsRemaining = Math.max(0, totalLimbCount - replacedSlots);

    const sumCyberAgi = limbs.slice(0, totalLimbCount).reduce((s, l) => s + l.agi, 0);
    const sumCyberStr = limbs.slice(0, totalLimbCount).reduce((s, l) => s + l.str, 0);
    const totalLimbArmor = limbs.reduce((s, l) => s + l.armorBonus, 0);

    const orgAgi = naturalAttrs.AGI?.total || 1;
    const orgStr = naturalAttrs.STR?.total || 1;

    const averagedAgi = Math.floor(((organicLimbsRemaining * orgAgi) + sumCyberAgi) / totalLimbCount);
    const averagedStr = Math.floor(((organicLimbsRemaining * orgStr) + sumCyberStr) / totalLimbCount);

    // Redliner reduces Physical Condition Monitor by 1 box per 2 full cyberlimbs
    const redlinerBoxesPenalty = hasRedliner ? -(Math.min(2, Math.floor(fullCyberlimbCount / 2)) * 3) : 0;

    return {
      hasCyberlimbs: true,
      totalLimbCount,
      fullCyberlimbCount,
      limbs,
      averagedAgi,
      averagedStr,
      totalLimbArmor,
      redlinerBoxesPenalty
    };
  }

  /**
   * 2. WEAPON, ACCESSORY MOUNTS, RECOIL COMPENSATION & AMMO ENGINE
   */
  // NIVA2B_RANGE_RESOLVER: Look up weapon range brackets in meters from ranges.xml
  function resolveWeaponRange(wDef, strVal, registry) {
    if (!wDef) return null;
    if (wDef.type === "Melee" && !wDef.range) return null;
    const allRanges = registry.getCollection("ranges", "ranges", true);
    const targetName = String(wDef.range || wDef.category || "").toLowerCase();
    let rDef = allRanges.find(r => String(r.name || "").toLowerCase() === targetName);
    if (!rDef && targetName.includes("shotgun")) {
      rDef = allRanges.find(r => /shotguns \(slug\)/i.test(r.name || ""));
    }
    if (!rDef) {
      rDef = allRanges.find(r => String(r.name || "").toLowerCase().startsWith(targetName));
    }
    if (!rDef) return null;

    const ctx = { attrs: { STR: { total: strVal } } };
    const ev = (v) => window.SR5Formula.resolveDynamicNumber(v, ctx);
    const minR = ev(rDef.min || 0);
    const shortR = ev(rDef.short);
    const medR = ev(rDef.medium);
    const longR = ev(rDef.long);
    const extR = ev(rDef.extreme);
    return {
      name: rDef.name,
      min: minR, short: shortR, medium: medR, long: longR, extreme: extR,
      display: `S:${minR}-${shortR}m | M:${medR}m (-1) | L:${longR}m (-3) | E:${extR}m (-6)`
    };
  }

  function evaluateWeapons(equippedWeapons, attrs, skillRatings, mods, woundPenalty, encumbrancePenalty, cyberlimbData, registry) {
    const strTotal = attrs.STR?.total || 1;
    // SR5 Core p. 175: Base Recoil Compensation = 1 + ceil(STR / 3)
    const baseCharRC = 1 + Math.ceil(strTotal / 3);
    const results = [];

    for (const wEntry of (equippedWeapons || [])) {
      const wDef = registry.getById(wEntry.id) || registry.getByName("weapons", "weapons", wEntry.name || wEntry.id);
      if (!wDef) continue;

      // P1 #3: 1H weapons can use a specific Cyberarm; 2H weapons use averaged Cyberlimb AGI/STR (SR5 Core p. 455-456)
      const TWO_HANDED_WEAPON_CATS = [
        "Assault Rifles", "Carbines", "Shotguns", "Sniper Rifles", "Sporting Rifles",
        "Light Machine Guns", "Medium Machine Guns", "Heavy Machine Guns",
        "Assault Cannons", "Grenade Launchers", "Missile Launchers", "Flamethrowers",
        "Laser Weapons", "Bows", "Crossbows"
      ];
      const isTwoHanded = TWO_HANDED_WEAPON_CATS.includes(wDef.category);
      let effectiveAgi = attrs.AGI?.total || 1;
      let effectiveStr = strTotal;
      if (isTwoHanded && cyberlimbData?.hasCyberlimbs) {
        effectiveAgi = cyberlimbData.averagedAgi;
        effectiveStr = cyberlimbData.averagedStr;
      } else if (!isTwoHanded && wEntry.useCyberlimbIndex !== undefined && wEntry.useCyberlimbIndex !== "" && cyberlimbData?.limbs?.[wEntry.useCyberlimbIndex]) {
        effectiveAgi = cyberlimbData.limbs[wEntry.useCyberlimbIndex].agi;
        effectiveStr = cyberlimbData.limbs[wEntry.useCyberlimbIndex].str;
      }

      // Check installed accessories & mounts (Top, Under, Side, Barrel, Stock, Internal)
      let accBonus = 0;
      let rcBonus = 0;
      let diceBonus = 0;
      let hasSmartgunSystem = false;
      const mountsUsed = {};

      const allAccessories = [
        ...(wDef.accessories?.accessory ? registry.ensureArray(wDef.accessories.accessory) : []),
        ...(wEntry.accessories || [])
      ];

      for (const accRef of allAccessories) {
        const accName = typeof accRef === "object" ? accRef.name : accRef;
        const accDef = registry.getByName("weapons", "accessories", accName);
        const mountSlot = accRef.mount || accDef?.mount || "Internal";
        mountsUsed[mountSlot] = accName;

        if (accDef) {
          if (accDef.accuracy && !/smartgun|laser sight/i.test(accName)) accBonus += Number(accDef.accuracy) || 0;
          if (accDef.rc) rcBonus += Number(accDef.rc) || 0;
        }
        if (/smartgun/i.test(accName)) hasSmartgunSystem = true;
        if (/laser sight/i.test(accName) && !hasSmartgunSystem) {
          accBonus += 1;
          if (wEntry.wireless !== false) diceBonus += 1;
        }
      }

      if (hasSmartgunSystem && mods.smartlinkBonus > 0) {
        accBonus += 2;
        if (wEntry.wireless !== false) diceBonus += mods.smartlinkBonus;
      }

      // Ammo effects (APDS, Stick-n-Shock, Gel, Flechette, etc.)
      const ammoType = wEntry.ammoType || "Regular Ammo";
      const ammoMod = AMMO_MODIFIERS[ammoType] || AMMO_MODIFIERS["Regular Ammo"];

      const baseDmg = window.SR5Formula.evalWeaponDamage(wDef, {
        attrs: { ...attrs, STR: { total: effectiveStr } },
        dvBonus: (mods.weaponCategoryDV[wDef.category] || 0) + ammoMod.dvMod
      });

      const finalTrack = ammoMod.trackOverride || baseDmg.track;
      const finalElement = ammoMod.element || baseDmg.element;
      const finalDVDisplay = `${baseDmg.dv}${finalTrack}${finalElement ? `(${finalElement})` : ""}`;

      const rawBaseAp = parseInt(String(wDef.ap || 0), 10) || 0;
      const finalAP = ammoMod.fixedApOverride !== undefined ? ammoMod.fixedApOverride : (rawBaseAp + ammoMod.apMod);

      const baseAcc = parseInt(String(wDef.accuracy || 5), 10) || 5;
      const finalAccuracy = baseAcc + accBonus + (mods.weaponCategoryAcc[wDef.category] || 0);

      const weapBaseRC = parseInt(String(wDef.rc || 0), 10) || 0;
      const totalRC = baseCharRC + weapBaseRC + rcBonus;

      // Determine governing skill
      const govSkillName = wDef.useskill || mapCategoryToSkill(wDef.category);
      const skRating = skillRatings[String(govSkillName).toLowerCase()] || 0;
      const catDiceBonus = mods.weaponCategoryDice[wDef.category] || 0;
      const specBonus = wEntry.specialized ? 2 : 0;

      const dicePool = skRating > 0
        ? Math.max(0, effectiveAgi + skRating + diceBonus + catDiceBonus + specBonus + woundPenalty + encumbrancePenalty)
        : Math.max(0, effectiveAgi - 1 + diceBonus + catDiceBonus + woundPenalty + encumbrancePenalty);

      // NIVA2B_UNDERBARREL_AND_RANGE_PUSH: Compute Range Table & Underbarrel Weapon Profile
      const rangeInfo = resolveWeaponRange(wDef, effectiveStr, registry);
      let underbarrelInfo = null;
      if (wDef.underbarrels && wDef.underbarrels.underbarrel) {
        const ubList = registry.ensureArray(wDef.underbarrels.underbarrel);
        const ubName = typeof ubList[0] === "object" ? ubList[0].name : ubList[0];
        const ubDef = registry.getByName("weapons", "weapons", ubName);
        if (ubDef) {
          const ubSkill = ubDef.useskill || mapCategoryToSkill(ubDef.category);
          const ubRating = skillRatings[String(ubSkill).toLowerCase()] || 0;
          const ubPool = ubRating > 0
            ? Math.max(0, effectiveAgi + ubRating + diceBonus + woundPenalty + encumbrancePenalty)
            : Math.max(0, effectiveAgi - 1 + diceBonus + woundPenalty + encumbrancePenalty);
          const ubAcc = (parseInt(String(ubDef.accuracy || 5), 10) || 5) + (hasSmartgunSystem && mods.smartlinkBonus > 0 ? 2 : 0);
          const ubRange = resolveWeaponRange(ubDef, effectiveStr, registry);
          underbarrelInfo = {
            name: ubDef.name,
            skillUsed: ubSkill,
            dicePool: ubPool,
            accuracy: ubAcc,
            damage: String(ubDef.damage || "16P(f)"),
            ap: parseInt(String(ubDef.ap || -2), 10) || 0,
            ammo: String(ubDef.ammo || "6(c)"),
            rangeDisplay: ubRange?.display || ""
          };
        }
      }

      results.push({
        id: wDef.id,
        name: wEntry.customName || wDef.name,
        category: wDef.category,
        type: wDef.type,
        skillUsed: govSkillName,
        dicePool,
        accuracy: finalAccuracy,
        damage: finalDVDisplay,
        ap: finalAP,
        mode: wDef.mode || "SA",
        rc: totalRC,
        ammoLoaded: wEntry.currentAmmo ?? (parseInt(String(wDef.ammo || 0), 10) || 0),
        ammoCapacity: String(wDef.ammo || "--"),
        ammoType,
        reach: (Number(wDef.reach || 0) + mods.reach),
        rangeDisplay: rangeInfo?.display || null,
        underbarrel: underbarrelInfo,
        useCyberlimbIndex: wEntry.useCyberlimbIndex !== undefined && wEntry.useCyberlimbIndex !== "" ? Number(wEntry.useCyberlimbIndex) : "",
        mountsUsed,
        source: `${wDef.source} p.${wDef.page}`
      });
    }

    return results;
  }

  function mapCategoryToSkill(category) {
    const map = {
      "Assault Rifles": "Automatics",
      "Carbines": "Automatics",
      "Exotic Melee Weapons": "Exotic Melee Weapon",
      "Exotic Ranged Weapons": "Exotic Ranged Weapon",
      "Submachine Guns": "Automatics",
      "Machine Pistols": "Automatics",
      "Holdouts": "Pistols",
      "Light Pistols": "Pistols",
      "Heavy Pistols": "Pistols",
      "Tasers": "Pistols",
      "Shotguns": "Longarms",
      "Sniper Rifles": "Longarms",
      "Sporting Rifles": "Longarms",
      "Light Machine Guns": "Heavy Weapons",
      "Medium Machine Guns": "Heavy Weapons",
      "Heavy Machine Guns": "Heavy Weapons",
      "Assault Cannons": "Heavy Weapons",
      "Grenade Launchers": "Heavy Weapons",
      "Missile Launchers": "Heavy Weapons",
      "Blades": "Blades",
      "Clubs": "Clubs",
      "Unarmed": "Unarmed Combat",
      "Bows": "Archery",
      "Crossbows": "Archery"
    };
    return map[category] || "Automatics";
  }

  /**
   * 3. VEHICLES, DRONES & RIGGER 5.0 MOD SLOTS ENGINE
   */
  // BLOCK1B_RIGGER_FIXES: Control Rig +Handling, Hot-Sim VR +2d6, RCC Noise Reduction & Drone Mod Points
  function bumpHandlingStr(rawHnd, bonus) {
    if (!bonus) return rawHnd;
    return String(rawHnd ?? 3).split("/").map(part => {
      const n = parseInt(part.trim(), 10);
      return isNaN(n) ? part : String(n + bonus);
    }).join("/");
  }

  function evaluateVehiclesAndDrones(vehiclesList, attrs, skillRatings, controlRigRating, riggerMode, woundPenalty, registry, riggerOpts = {}) {
    const results = [];
    const isJumped = riggerMode === "jumped_in";
    const rigBonus = isJumped ? controlRigRating : 0;
    const hotSimBonus = (isJumped && riggerOpts.vrMode === "hotsim") ? 2 : 0;
    const netNoisePen = -Math.max(0, Number(riggerOpts.matrixNoise || 0) - Number(riggerOpts.rccNoiseRed || 0));

    for (const vEntry of (vehiclesList || [])) {
      const vDef = registry.getById(vEntry.id) || registry.getByName("vehicles", "vehicles", vEntry.name || vEntry.id);
      if (!vDef) continue;

      const body = Number(vDef.body || 4);
      const armor = Number(Array.isArray(vDef.armor) ? vDef.armor[0] : (vDef.armor || 0));
      const pilot = Number(vDef.pilot || 1);
      const sensor = Number(vDef.sensor || 1) + rigBonus;
      const speed = Number(vDef.speed || 3) + rigBonus;
      const handling = bumpHandlingStr(vDef.handling, rigBonus);
      const accel = Number(vDef.accel || 1);

      const isDrone = /drone/i.test(vDef.category || "");
      const maxCM = (isDrone ? 6 : 8) + Math.ceil(body / 2);
      const matrixCM = 8 + Math.ceil(pilot / 2);

      // Drones (R5 p. 122) use a single shared Mod Points pool (bodymodslots or Body), NOT 6 x Body
      const droneMaxPts = vDef.bodymodslots !== undefined ? Number(vDef.bodymodslots) : body;
      const modSlots = isDrone
        ? { "Drone Mod Points": { max: droneMaxPts, used: 0 } }
        : {
            Powertrain: { max: body, used: 0 },
            Protection: { max: body, used: 0 },
            Weapons: { max: body, used: 0 },
            Body: { max: body, used: 0 },
            Electromagnetic: { max: body, used: 0 },
            Cosmetic: { max: body, used: 0 }
          };

      const installedMods = [];
      for (const mRef of (vEntry.mods || [])) {
        const mDef = registry.getById(mRef.id) || registry.getByName("vehicles", "mods", mRef.name || mRef.id);
        const cat = mDef?.category || "Body";
        const slotsCost = Number(mDef?.slots || 1);
        if (isDrone) modSlots["Drone Mod Points"].used += slotsCost;
        else if (modSlots[cat]) modSlots[cat].used += slotsCost;
        installedMods.push({ name: mDef?.name || mRef.name, category: cat, slots: slotsCost });
      }

      // BLOCK2C2_SWARM_BONUS: Rigger 5.0 Swarm Program adds +(SwarmCount - 1) dice & limit to Swarm drones
      const swarmCnt = Number(riggerOpts.swarmCount || 0);
      const maxSwarm = Number(riggerOpts.maxSwarm || 15);
      const swarmBonus = (isDrone && vEntry.inSwarm && swarmCnt >= 2) ? (Math.min(maxSwarm, swarmCnt) - 1) : 0;

      const pilotSkillKey = /rotor|fixed|aircraft|vtol|micro/i.test(vDef.category) ? "pilot aircraft" : "pilot ground craft";
      const riggerPilotPool = Math.max(0, (attrs.REA?.total || 1) + (skillRatings[pilotSkillKey] || 0) + rigBonus + hotSimBonus + swarmBonus + woundPenalty + netNoisePen);
      const riggerGunneryPool = Math.max(0, (attrs.LOG?.total || 1) + (skillRatings["gunnery"] || 0) + rigBonus + hotSimBonus + swarmBonus + woundPenalty + netNoisePen);

      const autoPilotPool = Math.max(0, pilot + Number(vEntry.maneuverAutosoft || 0) + swarmBonus + netNoisePen);
      const autoGunneryPool = Math.max(0, pilot + Number(vEntry.targetingAutosoft || 0) + swarmBonus + netNoisePen);

      // NIVA2D_DRONE_MOUNTED_WEAPON: Resolve mounted weapon stats from weapons.xml
      let mountedWeaponInfo = null;
      if (vEntry.mountedWeapon) {
        const mwDef = registry.getByName("weapons", "weapons", vEntry.mountedWeapon);
        if (mwDef) {
          mountedWeaponInfo = {
            name: mwDef.name,
            damage: String(mwDef.damage || "10P"),
            ap: parseInt(String(mwDef.ap || 0), 10) || 0,
            mode: mwDef.mode || "BF/FA",
            ammo: String(mwDef.ammo || "250(belt)")
          };
        }
      }

      results.push({
        id: vDef.id,
        name: vEntry.customName || vDef.name,
        category: vDef.category,
        isDrone,
        inSwarm: Boolean(vEntry.inSwarm),
        swarmBonus,
        mountedWeaponInfo,
        stats: {
          handling: handling,
          speed,
          accel,
          body,
          armor,
          pilot,
          sensor
        },
        monitors: {
          physicalMax: maxCM,
          physicalCurrent: Number(vEntry.damage || 0),
          matrixMax: matrixCM
        },
        modSlots,
        installedMods,
        activePools: {
          mode: riggerMode,
          pilotPool: riggerMode === "jumped_in" ? riggerPilotPool : autoPilotPool,
          gunneryPool: riggerMode === "jumped_in" ? riggerGunneryPool : autoGunneryPool,
          sensorLimit: sensor,
          controlRigThresholdReduction: rigBonus,
          vehicleSoakPool: body + armor,
          armorThreshold: armor,
          electricVulnerable: true
        }
      });
    }

    return results;
  }

  return {
    AMMO_MODIFIERS,
    evaluateCyberlimbs,
    evaluateWeapons,
    evaluateVehiclesAndDrones
  };
})();
