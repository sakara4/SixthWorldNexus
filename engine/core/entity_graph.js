/**
 * Sixth World Nexus – Entity Graph, Active Modes & Test-Only Access Tracker
 * Hanterar lägeskontext (Avsnitt 11.1), länkade entiteter, parameteriserade
 * regelmallar (Avsnitt 11.2) och Proxy-spårning enbart i testläge (Avsnitt 11.6).
 */

export const ACTIVE_MODES = Object.freeze([
  "physical",
  "ar",
  "vr_cold",
  "vr_hot",
  "astral",
  "jumped_in"
]);

const ACTIVE_MODE_SET = new Set(ACTIVE_MODES);

export const SCOPE_COLLECTION_MAP = Object.freeze({
  augmentation: "augmentations",
  cyberlimb: "cyberlimbs",
  weapon: "weapons",
  vehicle: "vehicles",
  matrix_device: "matrixDevices",
  focus: "foci",
  spell: "spells"
});

function isTrackableObject(value) {
  return value !== null && typeof value === "object";
}

/**
 * Validerar activeMode mot de sex godkända projektionslägena.
 */
export function assertValidActiveMode(activeMode) {
  if (!ACTIVE_MODE_SET.has(activeMode)) {
    throw new RangeError(
      `Ogiltigt activeMode "${String(activeMode)}". Tillåtna lägen: ${ACTIVE_MODES.join(", ")}.`
    );
  }
  return activeMode;
}

/**
 * Test-only Proxy-wrapper för Vakt 4.
 * Får ALDRIG aktiveras i vanlig UI-rendering (kräver explicit options.trackAccess === true).
 */
export function wrapWithAccessTracker(target, accessLog, prefix = "") {
  if (!isTrackableObject(target)) {
    return target;
  }
  if (!Array.isArray(accessLog)) {
    throw new TypeError("accessLog måste vara en array.");
  }

  // Nyckla proxy-cachen på både objekt och prefix så att alias (self === character === owner)
  // loggar sitt eget rotprefix korrekt.
  const proxyCache = new WeakMap();

  function createProxy(obj, currentPrefix) {
    if (!isTrackableObject(obj)) {
      return obj;
    }
    let byPrefix = proxyCache.get(obj);
    if (!byPrefix) {
      byPrefix = new Map();
      proxyCache.set(obj, byPrefix);
    }
    if (byPrefix.has(currentPrefix)) {
      return byPrefix.get(currentPrefix);
    }

    const proxy = new Proxy(obj, {
      get(t, prop, receiver) {
        if (typeof prop === "symbol") {
          return Reflect.get(t, prop, receiver);
        }
        const value = Reflect.get(t, prop, receiver);
        if (typeof value === "function") {
          return value.bind(t);
        }
        const fullPath = currentPrefix ? `${currentPrefix}.${String(prop)}` : String(prop);
        accessLog.push({ kind: "read", path: fullPath });
        if (isTrackableObject(value)) {
          return createProxy(value, fullPath);
        }
        return value;
      },
      set(t, prop, value, receiver) {
        const fullPath = currentPrefix ? `${currentPrefix}.${String(prop)}` : String(prop);
        accessLog.push({ kind: "write", path: fullPath });
        return Reflect.set(t, prop, value, receiver);
      },
      deleteProperty(t, prop) {
        const fullPath = currentPrefix ? `${currentPrefix}.${String(prop)}` : String(prop);
        accessLog.push({ kind: "write", path: fullPath });
        return Reflect.deleteProperty(t, prop);
      }
    });

    byPrefix.set(currentPrefix, proxy);
    return proxy;
  }

  return createProxy(target, prefix);
}

/**
 * Validerar en bunden instans parametrar mot regelns paramsSchema.
 */
export function validateInstanceParams(params = {}, paramsSchema = null) {
  if (!paramsSchema || typeof paramsSchema !== "object") {
    return { valid: true, errors: [] };
  }

  const errors = [];
  for (const [paramName, spec] of Object.entries(paramsSchema)) {
    const hasValue =
      params !== null &&
      typeof params === "object" &&
      Object.prototype.hasOwnProperty.call(params, paramName) &&
      params[paramName] !== undefined &&
      params[paramName] !== null;

    if (spec.required && !hasValue) {
      errors.push(`Obligatorisk parameter "${paramName}" saknas på bunden instans.`);
      continue;
    }
    if (!hasValue) {
      continue;
    }

    const val = params[paramName];
    if (spec.type === "enum" && Array.isArray(spec.values) && !spec.values.includes(val)) {
      errors.push(
        `Parametern "${paramName}" har ogiltigt värde "${String(val)}" (tillåtna: ${spec.values.join(", ")}).`
      );
    } else if (spec.type === "integer" && (!Number.isSafeInteger(val))) {
      errors.push(`Parametern "${paramName}" måste vara ett heltal.`);
    } else if (spec.type === "number" && (typeof val !== "number" || !Number.isFinite(val))) {
      errors.push(`Parametern "${paramName}" måste vara ett ändligt tal.`);
    } else if (spec.type === "string" && typeof val !== "string") {
      errors.push(`Parametern "${paramName}" måste vara en sträng.`);
    } else if (spec.type === "boolean" && typeof val !== "boolean") {
      errors.push(`Parametern "${paramName}" måste vara en boolean.`);
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Hämtar alla bundna instanser på karaktären som tillhör en viss regelmall.
 */
export function getBoundInstancesForRule(character, rule) {
  const allInstances = Array.isArray(character?.boundInstances) ? character.boundInstances : [];
  const ruleId = typeof rule === "string" ? rule : rule?.ruleId;
  const paramsSchema = typeof rule === "object" ? rule?.paramsSchema : null;

  return allInstances
    .filter((inst) => inst && inst.ruleId === ruleId)
    .map((inst) => {
      const check = validateInstanceParams(inst.params, paramsSchema);
      if (!check.valid) {
        throw new Error(
          `Ogiltig bunden instans "${inst.instanceId ?? "okänd"}" för ${ruleId}: ${check.errors.join(" ")}`
        );
      }
      return inst;
    });
}

/**
 * Slår upp en länkad entitet via ID i en angiven samling på tillståndet/karaktären.
 */
function findLinkedEntity(state, collectionKey, entityId) {
  if (!entityId) {
    return null;
  }
  const fromState = Array.isArray(state?.[collectionKey]) ? state[collectionKey] : [];
  const fromChar = Array.isArray(state?.character?.[collectionKey])
    ? state.character[collectionKey]
    : [];
  const combined = [...fromState, ...fromChar];
  return combined.find((item) => item && item.id === entityId) ?? null;
}

/**
 * Returnerar listan av entiteter som äger en given scopeType.
 */
export function getScopeEntities(state, scopeType, actionContext = null) {
  if (scopeType === "character") {
    return state?.character ? [state.character] : [];
  }
  if (scopeType === "action") {
    return actionContext ? [actionContext] : [];
  }
  const collectionKey = SCOPE_COLLECTION_MAP[scopeType];
  if (!collectionKey) {
    throw new RangeError(`Okänd scopeType: "${String(scopeType)}".`);
  }
  const list = state?.character?.[collectionKey] ?? state?.[collectionKey] ?? [];
  return Array.isArray(list) ? list : [];
}

/**
 * Bygger ett oföränderligt faktakontext-objekt för AST- och predikatutvärdering.
 * Kombinerar self, character, activeMode, länkade entiteter (activeVehicle,
 * masterDevice, owner), actionContext och eventuell bunden instans.
 */
export function buildEntityContext(state, scopeOptions = {}, runtimeOptions = {}) {
  const {
    self = state?.character ?? null,
    instance = null,
    actionContext = null
  } = scopeOptions;

  const activeMode = assertValidActiveMode(
    actionContext?.activeMode ?? state?.activeMode ?? "physical"
  );

  const activeVehicle =
    state?.linkedEntities?.activeVehicle ??
    findLinkedEntity(state, "vehicles", actionContext?.vehicleId ?? state?.links?.activeVehicleId);

  const masterDevice =
    state?.linkedEntities?.masterDevice ??
    findLinkedEntity(
      state,
      "matrixDevices",
      self?.masterDeviceId ?? state?.links?.masterDeviceId
    );

  const owner = state?.linkedEntities?.owner ?? state?.character ?? null;

  const rawFacts = {
    activeMode,
    self,
    character: state?.character ?? null,
    activeVehicle,
    masterDevice,
    owner,
    actionContext,
    instance
  };

  if (runtimeOptions.trackAccess === true) {
    const accessLog = runtimeOptions.accessLog ?? [];
    return {
      facts: wrapWithAccessTracker(rawFacts, accessLog),
      accessLog,
      activeMode
    };
  }

  return {
    facts: rawFacts,
    accessLog: null,
    activeMode
  };
}