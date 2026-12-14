/**
 * Sixth World Nexus – Deterministic Event Reducer (Avsnitt 11.4 & P0 Vitality)
 * Muterar aldrig inkommande state på plats — returnerar alltid ett nytt tillstånd
 * så att stridspaneler, GM Overwatch och Ångra/Gör om är 100 % reproducerbara.
 */

export const RESET_SCOPES = Object.freeze([
  "action",
  "initiative_pass",
  "combat_turn",
  "scene_or_time"
]);

export const EVENT_RESET_SCOPES = Object.freeze({
  SPEND_AMMO: "action",
  RELOAD_WEAPON: "action",
  RECORD_RECOIL: "action",
  RESET_RECOIL: "action",
  SPEND_EDGE: "action",
  RESTORE_EDGE: "scene_or_time",
  TAKE_INTERRUPT: "initiative_pass",
  RECORD_INCOMING_ATTACK: "combat_turn",
  NEXT_INITIATIVE_PASS: "initiative_pass",
  NEXT_COMBAT_TURN: "combat_turn",
  APPLY_DAMAGE: "scene_or_time",
  HEAL_DAMAGE: "scene_or_time",
  RECORD_OVERWATCH: "scene_or_time",
  RESET_OVERWATCH: "scene_or_time",
  ADVANCE_TIME: "scene_or_time"
});

const DRUG_PHASE_ORDER = ["onset", "active", "crash", "cleared"];

function assertNonNegativeInt(value, label) {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label} måste vara ett icke-negativt heltal (fick ${String(value)}).`);
  }
}

function readNumericBound(obj, key, fallback = 0) {
  const val = obj?.[key];
  return typeof val === "number" && Number.isFinite(val) ? val : fallback;
}

function ensureCombatState(char) {
  if (!char.combat || typeof char.combat !== "object") {
    char.combat = {};
  }
  char.combat.combatTurn = readNumericBound(char.combat, "combatTurn", 1);
  char.combat.initiativePass = readNumericBound(char.combat, "initiativePass", 1);
  char.combat.initiativeScore = readNumericBound(char.combat, "initiativeScore", 0);
  char.combat.canActThisPass =
    typeof char.combat.canActThisPass === "boolean"
      ? char.combat.canActThisPass
      : char.combat.initiativeScore > 0;
  char.combat.progressiveRecoil = readNumericBound(char.combat, "progressiveRecoil", 0);
  char.combat.defenseAttacksThisTurn = readNumericBound(char.combat, "defenseAttacksThisTurn", 0);
  if (!Array.isArray(char.combat.activeInterrupts)) {
    char.combat.activeInterrupts = [];
  }
  return char.combat;
}

function ensureVitalityState(char) {
  if (!char.vitality || typeof char.vitality !== "object") {
    char.vitality = {};
  }
  const v = char.vitality;
  // Strikt nollsäkerhet (P0): aldrig || som skriver över 0 (t.ex. A.I. maxPhysical === 0)
  v.physical = readNumericBound(v, "physical", 0);
  v.maxPhysical = readNumericBound(v, "maxPhysical", 0);
  v.physicalOverflow = readNumericBound(v, "physicalOverflow", 0);
  v.maxOverflow = readNumericBound(v, "maxOverflow", 0);
  v.stun = readNumericBound(v, "stun", 0);
  v.maxStun = readNumericBound(v, "maxStun", 0);
  v.stunOverflowRemainder = readNumericBound(v, "stunOverflowRemainder", 0);
  v.matrix = readNumericBound(v, "matrix", 0);
  v.maxMatrix = readNumericBound(v, "maxMatrix", 0);
  return v;
}

/**
 * Kanonisk P0-skadefunktion (Roadmap Steg 1.2).
 * Delas mellan spelpanel, GM Overwatch och händelsereducerare.
 */
export function applyDamage(vitalityState, damagePacket) {
  const next = structuredClone(vitalityState ?? {});
  const v = ensureVitalityState({ vitality: next });
  const { track, amount } = damagePacket ?? {};

  assertNonNegativeInt(amount, "damagePacket.amount");
  if (!["physical", "stun", "matrix"].includes(track)) {
    throw new RangeError(`Okänt skadespår: "${String(track)}".`);
  }

  if (amount === 0) {
    return v;
  }

  function applyPhysicalBoxes(boxes) {
    if (boxes <= 0 || v.maxPhysical === 0) {
      return;
    }
    const totalPhys = v.physical + boxes;
    if (totalPhys <= v.maxPhysical) {
      v.physical = totalPhys;
    } else {
      const overflowAdded = totalPhys - v.maxPhysical;
      v.physical = v.maxPhysical;
      v.physicalOverflow += overflowAdded;
    }
  }

  if (track === "physical") {
    applyPhysicalBoxes(amount);
    return v;
  }

  if (track === "matrix") {
    if (v.maxMatrix === 0) {
      return v;
    }
    v.matrix = Math.min(v.maxMatrix, v.matrix + amount);
    return v;
  }

  // track === "stun": bevara udda överskott i stunOverflowRemainder mellan separata träffar
  if (v.maxStun === 0) {
    return v;
  }

  const totalStun = v.stun + amount;
  if (totalStun <= v.maxStun) {
    v.stun = totalStun;
    return v;
  }

  const excess = totalStun - v.maxStun;
  v.stun = v.maxStun;

  const overflowPool = v.stunOverflowRemainder + excess;
  const physicalFromOverflow = Math.floor(overflowPool / 2);
  v.stunOverflowRemainder = overflowPool % 2;

  applyPhysicalBoxes(physicalFromOverflow);
  return v;
}

function advanceDrugList(activeDrugs, elapsedMinutes) {
  if (!Array.isArray(activeDrugs) || elapsedMinutes <= 0) {
    return activeDrugs;
  }

  return activeDrugs.map((drug) => {
    const nextDrug = { ...drug };
    let remainingAdvance = elapsedMinutes;
    let phaseIdx = DRUG_PHASE_ORDER.indexOf(nextDrug.phase ?? "onset");
    if (phaseIdx === -1 || phaseIdx === DRUG_PHASE_ORDER.length - 1) {
      return nextDrug;
    }

    let phaseRemaining = readNumericBound(nextDrug, "remainingMinutes", 0);

    while (remainingAdvance > 0 && phaseIdx < DRUG_PHASE_ORDER.length - 1) {
      if (remainingAdvance < phaseRemaining) {
        phaseRemaining -= remainingAdvance;
        remainingAdvance = 0;
      } else {
        remainingAdvance -= phaseRemaining;
        phaseIdx += 1;
        const nextPhaseName = DRUG_PHASE_ORDER[phaseIdx];
        if (nextPhaseName === "cleared") {
          phaseRemaining = 0;
          break;
        }
        phaseRemaining = readNumericBound(nextDrug.durations, nextPhaseName, 0);
      }
    }

    nextDrug.phase = DRUG_PHASE_ORDER[phaseIdx];
    nextDrug.remainingMinutes = phaseRemaining;
    return nextDrug;
  });
}

function findWeapon(char, weaponId) {
  const weapons = Array.isArray(char.weapons) ? char.weapons : [];
  const weapon = weapons.find((w) => w && w.id === weaponId);
  if (!weapon) {
    throw new RangeError(`Vapen med id "${String(weaponId)}" hittades inte på karaktären.`);
  }
  return weapon;
}

/**
 * Exekverar en enskild tillståndsövergång rent (utan sidoeffekter på inkommande state).
 */
export function applyEvent(state, event) {
  if (!state || typeof state !== "object" || !state.character) {
    throw new TypeError("state måste innehålla ett character-objekt.");
  }
  if (!event || typeof event !== "object" || typeof event.type !== "string") {
    throw new TypeError("event måste vara ett objekt med fältet type.");
  }

  const nextState = structuredClone(state);
  const char = nextState.character;

  switch (event.type) {
    case "SPEND_AMMO": {
      assertNonNegativeInt(event.amount, "event.amount");
      const weapon = findWeapon(char, event.weaponId);
      const current = readNumericBound(weapon.ammo, "current", 0);
      if (event.amount > current) {
        throw new RangeError(
          `Otillräcklig ammunition på "${weapon.id}": har ${current}, försöker förbruka ${event.amount}.`
        );
      }
      weapon.ammo = { ...(weapon.ammo ?? {}), current: current - event.amount };
      return nextState;
    }

    case "RELOAD_WEAPON": {
      const weapon = findWeapon(char, event.weaponId);
      const max = readNumericBound(weapon.ammo, "max", 0);
      const current = readNumericBound(weapon.ammo, "current", 0);
      const added = event.amount !== undefined ? event.amount : Math.max(0, max - current);
      assertNonNegativeInt(added, "event.amount");
      const nextCurrent = current > max && added === 0 ? current : Math.min(max, current + added);
      weapon.ammo = { ...(weapon.ammo ?? {}), max, current: nextCurrent };
      return nextState;
    }

    case "RECORD_RECOIL": {
      assertNonNegativeInt(event.bulletsFired, "event.bulletsFired");
      const combat = ensureCombatState(char);
      combat.progressiveRecoil += event.bulletsFired;
      return nextState;
    }

    case "RESET_RECOIL": {
      const combat = ensureCombatState(char);
      combat.progressiveRecoil = 0;
      return nextState;
    }

    case "SPEND_EDGE": {
      const amount = event.amount ?? 1;
      assertNonNegativeInt(amount, "event.amount");
      if (!char.edge || typeof char.edge !== "object") {
        char.edge = { current: 0, max: 0 };
      }
      const current = readNumericBound(char.edge, "current", 0);
      const max = readNumericBound(char.edge, "max", 0);

      if (event.burn === true) {
        if (max < amount) {
          throw new RangeError(`Kan inte bränna ${amount} Edge när max Edge är ${max}.`);
        }
        char.edge.max = max - amount;
        char.edge.current = Math.min(current, char.edge.max);
      } else {
        if (current < amount) {
          throw new RangeError(`Otillräcklig Edge: har ${current}, försöker spendera ${amount}.`);
        }
        char.edge.current = current - amount;
      }
      return nextState;
    }

    case "RESTORE_EDGE": {
      const amount = event.amount ?? 1;
      assertNonNegativeInt(amount, "event.amount");
      if (!char.edge || typeof char.edge !== "object") {
        char.edge = { current: 0, max: 0 };
      }
      const current = readNumericBound(char.edge, "current", 0);
      const max = readNumericBound(char.edge, "max", 0);
      char.edge.current = Math.min(max, current + amount);
      return nextState;
    }

    case "TAKE_INTERRUPT": {
      const cost = event.initiativeCost;
      assertNonNegativeInt(cost, "event.initiativeCost");
      const combat = ensureCombatState(char);
      if (combat.initiativeScore < cost) {
        throw new RangeError(
          `Otillräckligt Initiativ (${combat.initiativeScore}) för Interrupt Action "${String(event.name)}" (kostnad ${cost}).`
        );
      }
      const resetScope = event.resetScope ?? "initiative_pass";
      if (!RESET_SCOPES.includes(resetScope)) {
        throw new RangeError(`Ogiltig resetScope på Interrupt Action: "${String(resetScope)}".`);
      }
      combat.initiativeScore -= cost;
      combat.canActThisPass = combat.initiativeScore > 0;
      combat.activeInterrupts.push({
        name: event.name ?? "Interrupt Action",
        initiativeCost: cost,
        resetScope,
        metadata: event.metadata ?? null
      });
      return nextState;
    }

    case "RECORD_INCOMING_ATTACK": {
      const count = event.count ?? 1;
      assertNonNegativeInt(count, "event.count");
      const combat = ensureCombatState(char);
      combat.defenseAttacksThisTurn += count;
      return nextState;
    }

    case "NEXT_INITIATIVE_PASS": {
      const combat = ensureCombatState(char);
      combat.initiativePass += 1;
      combat.initiativeScore -= 10;
      combat.canActThisPass = combat.initiativeScore > 0;
      combat.activeInterrupts = combat.activeInterrupts.filter(
        (i) => i.resetScope !== "initiative_pass" && i.resetScope !== "action"
      );
      return nextState;
    }

    case "NEXT_COMBAT_TURN": {
      const combat = ensureCombatState(char);
      combat.combatTurn += 1;
      combat.initiativePass = 1;
      combat.defenseAttacksThisTurn = 0;
      combat.activeInterrupts = combat.activeInterrupts.filter(
        (i) =>
          i.resetScope !== "combat_turn" &&
          i.resetScope !== "initiative_pass" &&
          i.resetScope !== "action"
      );
      if (typeof event.newInitiativeScore === "number" && Number.isFinite(event.newInitiativeScore)) {
        combat.initiativeScore = event.newInitiativeScore;
      } else {
        combat.initiativeScore = 0;
      }
      combat.canActThisPass = combat.initiativeScore > 0;
      return nextState;
    }

    case "APPLY_DAMAGE": {
      char.vitality = applyDamage(char.vitality, {
        track: event.track,
        amount: event.amount
      });
      return nextState;
    }

    case "HEAL_DAMAGE": {
      assertNonNegativeInt(event.amount, "event.amount");
      const v = ensureVitalityState(char);
      if (event.track === "physical") {
        // Läk överflödsskada (physicalOverflow) innan ordinarie physical-rutor läks
        const overflowHealed = Math.min(v.physicalOverflow, event.amount);
        v.physicalOverflow -= overflowHealed;
        const remainingHeal = event.amount - overflowHealed;
        v.physical = Math.max(0, v.physical - remainingHeal);
      } else if (event.track === "stun") {
        v.stun = Math.max(0, v.stun - event.amount);
        if (v.stun < v.maxStun) {
          v.stunOverflowRemainder = 0;
        }
      } else if (event.track === "matrix") {
        v.matrix = Math.max(0, v.matrix - event.amount);
      } else {
        throw new RangeError(`Okänt läkningsspår: "${String(event.track)}".`);
      }
      return nextState;
    }

    case "RECORD_OVERWATCH": {
      assertNonNegativeInt(event.amount, "event.amount");
      if (!char.matrixState || typeof char.matrixState !== "object") {
        char.matrixState = { overwatchScore: 0, converged: false };
      }
      char.matrixState.overwatchScore =
        readNumericBound(char.matrixState, "overwatchScore", 0) + event.amount;
      char.matrixState.converged = char.matrixState.overwatchScore >= 40;
      return nextState;
    }

    case "RESET_OVERWATCH": {
      char.matrixState = { ...(char.matrixState ?? {}), overwatchScore: 0, converged: false };
      return nextState;
    }

    case "ADVANCE_TIME": {
      const minutes = event.minutes ?? 0;
      assertNonNegativeInt(minutes, "event.minutes");
      if (Array.isArray(char.activeDrugs) && minutes > 0) {
        char.activeDrugs = advanceDrugList(char.activeDrugs, minutes);
      }
      if (event.sceneChange === true) {
        const combat = ensureCombatState(char);
        combat.combatTurn = 1;
        combat.initiativePass = 1;
        combat.initiativeScore = 0;
        combat.canActThisPass = false;
        combat.progressiveRecoil = 0;
        combat.defenseAttacksThisTurn = 0;
        combat.activeInterrupts = [];

        const v = ensureVitalityState(char);
        v.stunOverflowRemainder = 0;
      }
      return nextState;
    }

    default:
      throw new RangeError(`Okänd händelsetyp: "${String(event.type)}".`);
  }
}

/**
 * Kör en hel sekvens av händelser deterministiskt (används vid replay och Ångra/Gör om).
 */
export function applyEvents(initialState, events) {
  if (!Array.isArray(events)) {
    throw new TypeError("events måste vara en array.");
  }
  return events.reduce((acc, ev) => applyEvent(acc, ev), initialState);
}