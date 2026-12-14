/**
 * Sixth World Nexus – Rule Profile Loader & Compiler
 * Filtrerar aktiva böcker, kontrollerar dependsOnBooks och missingBookPolicy,
 * mappar conflictSelections till körbara enginePolicy-objekt och lägger på husregler.
 */

export const MISSING_BOOK_POLICIES = Object.freeze([
  "strict_block",
  "allow_with_warning",
  "flag_unresolved"
]);

function normalizeList(data, key) {
  if (Array.isArray(data)) {
    return data;
  }
  if (data && Array.isArray(data[key])) {
    return data[key];
  }
  return [];
}

/**
 * Avgör om en regel ska laddas givet en uppsättning aktiva bookIds.
 * En regel som återtryckts i flera böcker (Avsnitt 10.4) har flera evidence-poster
 * och är aktiv så snart minst en av böckerna i evidence[] är påslagen.
 */
export function isRuleEnabledByBooks(rule, enabledBookIds) {
  const evidenceList = Array.isArray(rule?.evidence) ? rule.evidence : [];
  if (evidenceList.length === 0) {
    return false;
  }
  return evidenceList.some((ev) => ev && enabledBookIds.has(ev.bookId));
}

/**
 * Kompilerar en regelprofil mot rules.json, source_conflicts.json och
 * valfri source_registry.json utan att mutera indata.
 */
export function compileProfile(profile, catalogs = {}, options = {}) {
  if (!profile || typeof profile !== "object") {
    throw new TypeError("profile måste vara ett objekt.");
  }

  const missingBookPolicy = profile.missingBookPolicy ?? "strict_block";
  if (!MISSING_BOOK_POLICIES.includes(missingBookPolicy)) {
    throw new RangeError(`Ogiltig missingBookPolicy: "${String(missingBookPolicy)}".`);
  }

  const allRules = normalizeList(catalogs.rules, "rules");
  const allConflicts = normalizeList(catalogs.conflicts, "conflicts");
  const allSources = normalizeList(catalogs.sources, "sources");

  const warnings = [];
  const errors = [];

  // 1. Registrera aktiverade böcker och kontrollera status i source_registry
  const sourcesById = new Map();
  for (const src of allSources) {
    if (src?.bookId) {
      sourcesById.set(src.bookId, src);
    }
  }

  const enabledBookIds = new Set();
  for (const entry of profile.enabledBooks ?? []) {
    const bookId = typeof entry === "string" ? entry : entry?.bookId;
    if (!bookId) continue;
    enabledBookIds.add(bookId);

    const meta = sourcesById.get(bookId);
    if (meta && meta.status && meta.status !== "complete") {
      warnings.push({
        code: "BOOK_NOT_COMPLETE",
        bookId,
        status: meta.status,
        message: `Boken "${bookId}" har status "${meta.status}" och är endast delvis inläst.`
      });
    }
  }

  // Kontrollera boknivå-beroenden (dependsOnBooks) i source_registry
  const missingDependencyBooks = new Set();
  for (const bookId of enabledBookIds) {
    const meta = sourcesById.get(bookId);
    for (const depBookId of meta?.dependsOnBooks ?? []) {
      if (!enabledBookIds.has(depBookId)) {
        missingDependencyBooks.add(depBookId);
        warnings.push({
          code: "MISSING_BOOK_DEPENDENCY",
          bookId,
          missingDependency: depBookId,
          message: `Boken "${bookId}" beror på "${depBookId}" som inte är aktiverad i profilen.`
        });
      }
    }
  }

  // 2. Hantera karaktärsdata från böcker som saknas i profilen (missingBookPolicy)
  const characterBookIds = new Set(options.characterBookIds ?? []);
  const effectiveBookIds = new Set(enabledBookIds);
  const unresolvedBooks = new Set();

  for (const charBookId of characterBookIds) {
    if (enabledBookIds.has(charBookId)) {
      continue;
    }
    if (missingBookPolicy === "strict_block") {
      errors.push({
        code: "CHARACTER_USES_DISABLED_BOOK",
        bookId: charBookId,
        message: `Karaktären använder data från inaktiverad bok "${charBookId}" (missingBookPolicy: strict_block).`
      });
    } else if (missingBookPolicy === "allow_with_warning") {
      effectiveBookIds.add(charBookId);
      warnings.push({
        code: "DISABLED_BOOK_TEMPORARILY_UNLOCKED",
        bookId: charBookId,
        message: `Boken "${charBookId}" låstes upp tillfälligt med varning (missingBookPolicy: allow_with_warning).`
      });
    } else if (missingBookPolicy === "flag_unresolved") {
      unresolvedBooks.add(charBookId);
      warnings.push({
        code: "DISABLED_BOOK_FLAGGED_UNRESOLVED",
        bookId: charBookId,
        message: `Ankarpunkter som beror på "${charBookId}" markeras unresolved (missingBookPolicy: flag_unresolved).`
      });
    }
  }

  // 3. Indexera konfliktlådan och validera profilens conflictSelections
  const conflictsById = new Map();
  const conflictsByRuleId = new Map();
  for (const conflict of allConflicts) {
    if (!conflict?.conflictId) continue;
    conflictsById.set(conflict.conflictId, conflict);
    for (const rId of conflict.affectedRules ?? []) {
      if (!conflictsByRuleId.has(rId)) {
        conflictsByRuleId.set(rId, []);
      }
      conflictsByRuleId.get(rId).push(conflict);
    }
  }

  const resolvedConflicts = new Map();
  for (const [conflictId, selection] of Object.entries(profile.conflictSelections ?? {})) {
    const conflict = conflictsById.get(conflictId);
    if (!conflict) {
      errors.push({
        code: "UNKNOWN_CONFLICT_SELECTION",
        conflictId,
        message: `Profilen väljer alternativ för okänd konflikt "${conflictId}".`
      });
      continue;
    }
    const chosenOption = (conflict.positions ?? []).find((p) => p.optionId === selection?.optionId);
    if (!chosenOption) {
      errors.push({
        code: "UNKNOWN_CONFLICT_OPTION",
        conflictId,
        optionId: selection?.optionId ?? null,
        message: `Alternativet "${String(selection?.optionId)}" finns inte i konflikten "${conflictId}".`
      });
      continue;
    }
    resolvedConflicts.set(conflictId, {
      conflictId,
      optionId: chosenOption.optionId,
      label: chosenOption.label,
      enginePolicy: chosenOption.enginePolicy,
      overrideTag: "table_override",
      decidedAt: selection.decidedAt ?? null,
      note: selection.note ?? null
    });
  }

  // 4. Samla husregler och eventuella ersatta RAW-regler
  const replacedRuleIds = new Set();
  const normalizedHouseRules = [];
  for (const hr of profile.houseRules ?? []) {
    if (hr.replacesRuleId) {
      replacedRuleIds.add(hr.replacesRuleId);
    }
    normalizedHouseRules.push({
      ruleId: hr.houseRuleId,
      title: hr.title,
      domain: hr.domain ?? "house_rules",
      dependsOnBooks: [],
      paramsSchema: hr.paramsSchema ?? null,
      predicate: hr.predicate,
      effect: hr.effect,
      compatibility: hr.compatibility ?? {
        acquisition: "allowed",
        coexistence: "allowed",
        effectStacking: hr.effect?.resolutionPolicy ?? null,
        effectResolutionRef: hr.houseRuleId
      },
      _sourceType: "house_rule",
      _overrideTag: "house_rule"
    });
  }

  // 5. Filtrera RAW-regler efter effektiva böcker, kontrollera regelnivå-beroenden och lägg husregler sist
  const activeRules = [];
  const unresolvedBookRules = [];
  for (const rule of allRules) {
    if (replacedRuleIds.has(rule.ruleId)) {
      continue;
    }
    if (!isRuleEnabledByBooks(rule, effectiveBookIds)) {
      // Under flag_unresolved ska regler från inaktiverade karaktärsböcker inte falla bort tyst:
      // samla dem så att anchor_resolver flaggar målankarpunkterna som unresolved.
      if (missingBookPolicy === "flag_unresolved" && unresolvedBooks.size > 0) {
        const refBooks = [
          ...(Array.isArray(rule.evidence) ? rule.evidence.map((ev) => ev?.bookId) : []),
          ...(Array.isArray(rule.dependsOnBooks) ? rule.dependsOnBooks : [])
        ];
        const flaggedBooks = [...new Set(refBooks.filter((b) => unresolvedBooks.has(b)))];
        if (flaggedBooks.length > 0) {
          unresolvedBookRules.push({ ...rule, _unresolvedBookIds: flaggedBooks });
        }
      }
      continue;
    }

    const missingRuleDeps = (rule.dependsOnBooks ?? []).filter((b) => !effectiveBookIds.has(b));
    if (missingRuleDeps.length > 0) {
      warnings.push({
        code: "RULE_MISSING_BOOK_DEPENDENCY",
        ruleId: rule.ruleId,
        missingDependencies: missingRuleDeps,
        message: `Regeln "${rule.ruleId}" saknar beroendeböcker: ${missingRuleDeps.join(", ")}.`
      });
      if (missingBookPolicy === "strict_block") {
        continue;
      }
      if (missingBookPolicy === "flag_unresolved") {
        unresolvedBookRules.push({ ...rule, _unresolvedBookIds: missingRuleDeps });
        continue;
      }
    }

    const fromUnlockedCharBook =
      !isRuleEnabledByBooks(rule, enabledBookIds) && isRuleEnabledByBooks(rule, effectiveBookIds);

    activeRules.push({
      ...rule,
      _sourceType: "raw",
      _overrideTag: null,
      _fromTemporaryBookUnlock: fromUnlockedCharBook
    });
  }

  for (const hr of normalizedHouseRules) {
    activeRules.push(hr);
  }

  return Object.freeze({
    profileId: profile.profileId,
    name: profile.name ?? profile.profileId,
    mode: profile.mode ?? "campaign",
    missingBookPolicy,
    enabledBookIds,
    effectiveBookIds,
    unresolvedBooks,
    unresolvedBookRules,
    activeRules,
    conflictsById,
    conflictsByRuleId,
    resolvedConflicts,
    warnings,
    errors
  });
}

/**
 * Hämtar exekverbar konfliktupplösning för ett conflictId ur en kompilerad profil.
 * Returnerar null om konflikten är olöst (och därmed ska ge status: "unresolved").
 */
export function getResolvedConflictPolicy(compiledProfile, conflictId) {
  if (compiledProfile.resolvedConflicts.has(conflictId)) {
    return compiledProfile.resolvedConflicts.get(conflictId);
  }

  const conflict = compiledProfile.conflictsById.get(conflictId);
  if (conflict?.status === "resolved" && conflict?.rawResolution?.chosenOptionId) {
    const pos = (conflict.positions ?? []).find(
      (p) => p.optionId === conflict.rawResolution.chosenOptionId
    );
    if (pos) {
      return {
        conflictId,
        optionId: pos.optionId,
        label: pos.label,
        enginePolicy: pos.enginePolicy,
        overrideTag: null
      };
    }
  }

  return null;
}