/**
 * SIXTH WORLD NEXUS ENGINE - MODULE 4: REQUIREMENT & FORBIDDEN TREE VALIDATOR
 * Evaluates all 75 <required> and <forbidden> tags AND checks inside installed
 * Cybersuite <subsystems> so conflicts like Reaction Enhancers inside Siemens
 * Cyberspine are explicitly explained instead of silently hiding items!
 */
window.SR5Requirements = (function() {

  function getOwnedAugmentationsMap(charSheet) {
    // Maps lowercase aug name -> source description (e.g. "Direct" or "inside Siemens Cyberspine")
    const map = new Map();
    for (const a of (charSheet.rawState?.augmentations || [])) {
      const n = String(a.name || a.id || "").toLowerCase();
      if (n) map.set(n, "directly installed");
    }
    for (const sub of (charSheet.expandedSubsystems || [])) {
      const n = String(sub.name || "").toLowerCase();
      if (n && !map.has(n)) {
        map.set(n, `included inside ${sub.parentSuite}`);
      }
    }
    return map;
  }

  function checkConditionMap(condNode, charSheet, registry, parentContext = null) {
    if (!condNode || typeof condNode !== "object") return { ok: true, reasons: [] };
    const ensureArray = registry.ensureArray;
    const reasons = [];

    if ("magenabled" in condNode) {
      if ((charSheet.attrs.MAG?.total || 0) <= 0) reasons.push("Requires Magic attribute");
    }
    if ("resenabled" in condNode) {
      if ((charSheet.attrs.RES?.total || 0) <= 0) reasons.push("Requires Resonance attribute");
    }

    if (condNode.attribute) {
      for (const reqAttr of ensureArray(condNode.attribute)) {
        if (!reqAttr || !reqAttr.name) continue;
        const key = String(reqAttr.name).toUpperCase();
        const minVal = Number(reqAttr.total ?? reqAttr.natural ?? reqAttr.val ?? 1);
        const useNat = reqAttr.natural !== undefined;
        const curVal = useNat ? (charSheet.attrs[key]?.nat || 0) : (charSheet.attrs[key]?.total || 0);
        if (curVal < minVal) {
          reasons.push(`Requires ${key} >= ${minVal} (Current: ${curVal})`);
        }
      }
    }

    if (condNode.skill) {
      for (const reqSk of ensureArray(condNode.skill)) {
        if (!reqSk || !reqSk.name) continue;
        const skName = String(reqSk.name).toLowerCase();
        const minVal = Number(reqSk.val ?? 1);
        const curVal = charSheet.skillRatings?.[skName] || 0;
        if (curVal < minVal) {
          reasons.push(`Requires Skill ${reqSk.name} >= ${minVal}`);
        }
      }
    }

    if (condNode.quality) {
      const ownedQualities = new Set((charSheet.rawState?.qualities || []).map(q => String(q.name || q.id).toLowerCase()));
      for (const qReq of ensureArray(condNode.quality)) {
        const qName = typeof qReq === "object" ? (qReq.name || qReq._val || qReq.id) : qReq;
        if (qName && !ownedQualities.has(String(qName).toLowerCase())) {
          reasons.push(`Requires Quality: ${qName}`);
        }
      }
    }

    if (condNode.tradition || condNode.art || condNode.metamagic) {
      if (condNode.tradition) {
        const reqTrads = ensureArray(condNode.tradition).map(t => String(t).toLowerCase());
        const curTrad = String(charSheet.rawState?.tradition || charSheet.magic?.tradition || "").toLowerCase();
        if (!reqTrads.includes(curTrad)) reasons.push(`Requires Tradition: ${reqTrads.join(" or ")}`);
      }
      if (condNode.art) {
        const ownedArts = new Set((charSheet.rawState?.arts || []).map(a => String(a.name || a).toLowerCase()));
        for (const aReq of ensureArray(condNode.art)) {
          if (!ownedArts.has(String(aReq).toLowerCase())) reasons.push(`Requires Art: ${aReq}`);
        }
      }
      if (condNode.metamagic) {
        const ownedMM = new Set((charSheet.rawState?.metamagics || []).map(m => String(m.name || m).toLowerCase()));
        for (const mReq of ensureArray(condNode.metamagic)) {
          if (!ownedMM.has(String(mReq).toLowerCase())) reasons.push(`Requires Metamagic: ${mReq}`);
        }
      }
    }

    if (condNode.group) {
      const groups = ensureArray(condNode.group);
      let groupOk = false;
      for (const grp of groups) {
        if (checkConditionMap(grp, charSheet, registry, parentContext).ok) { groupOk = true; break; }
      }
      if (!groupOk && groups.length > 0) reasons.push("Does not meet required group prerequisites");
    }

    if (condNode.metatype) {
      const allowedMetas = ensureArray(condNode.metatype).map(m => String(typeof m === "object" ? m.name || m._val : m).toLowerCase());
      const curMeta = String(charSheet.metatypeName || "").toLowerCase();
      if (allowedMetas.length > 0 && !allowedMetas.includes(curMeta)) {
        reasons.push(`Requires Metatype: ${allowedMetas.join(" or ")}`);
      }
    }

    if (condNode.cyberware || condNode.bioware) {
      const ownedAugs = getOwnedAugmentationsMap(charSheet);
      for (const tag of ["cyberware", "bioware"]) {
        if (!condNode[tag]) continue;
        for (const cReq of ensureArray(condNode[tag])) {
          const cName = typeof cReq === "object" ? (cReq.name || cReq._val) : cReq;
          if (cName && !ownedAugs.has(String(cName).toLowerCase())) {
            reasons.push(`Requires ${tag}: ${cName}`);
          }
        }
      }
    }

    if (condNode.parentdetails && parentContext) {
      const pd = condNode.parentdetails;
      if ("NONE" in pd && parentContext.hasParent) {
        reasons.push("Cannot be installed inside a parent container");
      }
      if (pd.name && parentContext.parentName && String(pd.name).toLowerCase() !== String(parentContext.parentName).toLowerCase()) {
        reasons.push(`Requires parent: ${pd.name}`);
      }
    }

    if (condNode.allof) {
      for (const sub of ensureArray(condNode.allof)) {
        const res = checkConditionMap(sub, charSheet, registry, parentContext);
        if (!res.ok) reasons.push(...res.reasons);
      }
    }

    if (condNode.oneof) {
      const branches = ensureArray(condNode.oneof);
      let anyPassed = false;
      const branchReasons = [];

      for (const branch of branches) {
        const keys = Object.keys(branch || {});
        if (keys.length > 1) {
          for (const k of keys) {
            const singleRes = checkConditionMap({ [k]: branch[k] }, charSheet, registry, parentContext);
            if (singleRes.ok) { anyPassed = true; break; }
            branchReasons.push(...singleRes.reasons);
          }
        } else {
          const res = checkConditionMap(branch, charSheet, registry, parentContext);
          if (res.ok) { anyPassed = true; break; }
          branchReasons.push(...res.reasons);
        }
      }
      if (!anyPassed && branches.length > 0) {
        reasons.push(`Requires one of: (${branchReasons.slice(0, 3).join(" OR ")})`);
      }
    }

    return { ok: reasons.length === 0, reasons };
  }

  function validateItem(item, charSheet, registry, parentContext = null) {
    if (!item) return { allowed: false, reasons: ["Item not found"] };
    const allReasons = [];
    const ensureArray = registry.ensureArray;

    if (item.required) {
      const reqRes = checkConditionMap(item.required, charSheet, registry, parentContext);
      if (!reqRes.ok) allReasons.push(...reqRes.reasons);
    }

    if (item.forbidden) {
      const ownedAugs = getOwnedAugmentationsMap(charSheet);
      const forbNode = item.forbidden;

      if (forbNode.oneof) {
        for (const branch of ensureArray(forbNode.oneof)) {
          // Special high-clarity check for Cyberware/Bioware conflicts (including inside Cybersuites!)
          for (const augTag of ["cyberware", "bioware"]) {
            if (branch[augTag]) {
              for (const fAug of ensureArray(branch[augTag])) {
                const fName = String(typeof fAug === "object" ? (fAug.name || fAug._val) : fAug);
                const whereInstalled = ownedAugs.get(fName.toLowerCase());
                if (whereInstalled) {
                  allReasons.push(`Conflict: Forbidden by installed ${fName} (${whereInstalled})`);
                }
              }
            }
          }

          for (const [k, v] of Object.entries(branch || {})) {
            if (k === "cyberware" || k === "bioware") continue;
            const matchRes = checkConditionMap({ [k]: v }, charSheet, registry, parentContext);
            if (matchRes.ok) {
              allReasons.push(`Forbidden by current character traits (${k})`);
            }
          }
        }
      }
    }

    return {
      allowed: allReasons.length === 0,
      reasons: allReasons
    };
  }

  return {
    validateItem,
    getOwnedAugmentationsMap
  };
})();
