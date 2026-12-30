/*
 * Pantry — application state and persistence.
 *
 * Guest mode is stored in localStorage. In Supabase mode, the Pantry account
 * row is the source of truth and a per-account localStorage cache keeps the
 * app instant and usable offline. Saves are debounced and retried on the next
 * change or when the browser comes back online.
 */

import * as supabase from "./supabase.js";
import {
  CATEGORY_KEYS,
  migrateCategory,
  migrateSubcategory,
  normalizeLanguage,
  setLanguage as applyLanguage,
  subcategoryKeys
} from "./i18n.js";

const DATA_VERSION = 1;
const SAVE_DELAY = 600;
const CACHE_PREFIX = "pantry.cache.v1.";
const GUEST_KEY = "pantry.guest.v1";
const GUEST_OWNER_KEY = "pantry.guest.owner.v1";

let state = null;
let saveTimer = null;
let currentSave = null;
const listeners = new Set();

/* ------------------------------ Events --------------------------------- */

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emit(event) {
  for (const listener of listeners) {
    try {
      listener(event);
    } catch (error) {
      console.error(error);
    }
  }
}

/* ----------------------------- Helpers --------------------------------- */

function makeId() {
  try {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  } catch {
    /* Fall through. */
  }
  return `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function timestamp(value) {
  const time = Date.parse(value || "");
  return Number.isFinite(time) ? time : 0;
}

const SERVINGS_MIN = 1;
const SERVINGS_MAX = 99;
const SERVINGS_DEFAULT = 2;

function cleanServings(value) {
  if (value === undefined || value === null || value === "") return SERVINGS_DEFAULT;
  const number = Math.round(Number(value));
  if (!Number.isFinite(number)) return SERVINGS_DEFAULT;
  return Math.min(SERVINGS_MAX, Math.max(SERVINGS_MIN, number));
}

function normalizeRecipe(raw) {
  if (!raw || typeof raw !== "object") return null;

  const title = String(raw.title || "").trim();
  if (!title) return null;

  const now = new Date().toISOString();
  const category = migrateCategory(raw.category);
  return {
    id: String(raw.id || "") || makeId(),
    title,
    category,
    subcategory: migrateSubcategory(category, raw.subcategory),
    ingredients: String(raw.ingredients || ""),
    steps: String(raw.steps || ""),
    baseServings: cleanServings(raw.baseServings),
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : now
  };
}

function normalizeData(raw, detectedLanguage = "en") {
  const source = raw && typeof raw === "object" ? raw : {};
  const settingsSource = source.settings && typeof source.settings === "object"
    ? source.settings
    : {};

  const recipes = Array.isArray(source.recipes)
    ? source.recipes.map(normalizeRecipe).filter(Boolean)
    : [];

  return {
    version: DATA_VERSION,
    recipes,
    categories: [...CATEGORY_KEYS],
    subcategories: {},
    settings: {
      language: normalizeLanguage(settingsSource.language || detectedLanguage || "en"),
      languageConfirmed: Boolean(settingsSource.languageConfirmed),
      welcomeSeen: Boolean(settingsSource.welcomeSeen),
      tutorialSeen: Boolean(settingsSource.tutorialSeen),
      units: settingsSource.units === "us" ? "us" : "metric"
    },
    updatedAt: typeof source.updatedAt === "string"
      ? source.updatedAt
      : new Date().toISOString()
  };
}

function cacheKey(sub) {
  return `${CACHE_PREFIX}${sub || "default"}`;
}

function readCache(sub) {
  try {
    const raw = localStorage.getItem(cacheKey(sub));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || !parsed.data) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(sub, data) {
  try {
    localStorage.setItem(cacheKey(sub), JSON.stringify({ data, savedAt: Date.now() }));
  } catch {
    /* Storage can be unavailable in private mode. */
  }
}

function clearCache(sub) {
  try {
    localStorage.removeItem(cacheKey(sub));
  } catch {
    /* Ignore. */
  }
}

function readGuest() {
  try {
    const raw = localStorage.getItem(GUEST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeGuest(data) {
  try {
    localStorage.setItem(GUEST_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

function clearGuest() {
  try {
    localStorage.removeItem(GUEST_KEY);
  } catch {
    /* Ignore. */
  }
}

function readOwner() {
  try {
    return localStorage.getItem(GUEST_OWNER_KEY) || "";
  } catch {
    return "";
  }
}

function writeOwner(sub) {
  try {
    if (sub) localStorage.setItem(GUEST_OWNER_KEY, sub);
  } catch {
    /* Ignore. */
  }
}

function clearOwner() {
  try {
    localStorage.removeItem(GUEST_OWNER_KEY);
  } catch {
    /* Ignore. */
  }
}

/* ------------------------------ Loading -------------------------------- */

function cancelPendingSave() {
  if (saveTimer) {
    window.clearTimeout(saveTimer);
    saveTimer = null;
  }
}

function initGuest(detectedLanguage = "en", seedSettings = null) {
  const stored = readGuest();
  const seed = Boolean(seedSettings && !stored);
  const source = stored || (seed ? { settings: seedSettings } : null);
  const data = normalizeData(source, detectedLanguage);
  let needsWrite = !stored;

  if (seed) {
    data.settings.language = normalizeLanguage(
      seedSettings.language || detectedLanguage || data.settings.language
    );
    data.settings.units = seedSettings.units === "us" ? "us" : "metric";
    data.settings.languageConfirmed = true;
    data.settings.welcomeSeen = true;
    data.settings.tutorialSeen = true;
    needsWrite = true;
  } else if (!data.settings.languageConfirmed) {
    data.settings.language = normalizeLanguage(detectedLanguage || data.settings.language);
  }

  if (!stored) clearOwner();

  state = {
    data,
    profileSub: "",
    mode: "guest",
    offline: false,
    dirty: false,
    lastError: null
  };

  applyLanguage(data.settings.language);
  if (needsWrite) writeGuest(data);
  emit({ type: "loaded", offline: false, error: null, mode: "guest" });

  return { data, offline: false, error: null };
}

/* ------------------------------ Supabase -------------------------------- */

async function loadSupabaseData(profile, detectedLanguage = "en") {
  const sub = profile?.sub || "";
  const cached = readCache(sub);

  let remote = null;
  let loadError = null;

  try {
    remote = await supabase.loadData();
  } catch (error) {
    if (error?.code === "config_missing") throw error;
    loadError = error;
  }

  let data;
  let offline = false;
  let needsPush = false;

  if (remote?.data && typeof remote.data === "object") {
    const normalizedRemote = normalizeData(remote.data, detectedLanguage);

    if (cached?.data) {
      const normalizedCache = normalizeData(cached.data, detectedLanguage);
      if (timestamp(normalizedCache.updatedAt) > timestamp(normalizedRemote.updatedAt)) {
        data = normalizedCache;
        needsPush = true;
      } else {
        data = normalizedRemote;
      }
    } else {
      data = normalizedRemote;
    }
  } else if (cached?.data) {
    data = normalizeData(cached.data, detectedLanguage);
    offline = Boolean(loadError);
    needsPush = true;
  } else if (!loadError) {
    data = normalizeData(null, detectedLanguage);
    needsPush = true;
  } else {
    throw loadError;
  }

  if (!data.settings.languageConfirmed) {
    data.settings.language = normalizeLanguage(detectedLanguage || data.settings.language);
  }

  return { data, offline, needsPush, loadError, sub };
}

async function initSupabase(profile, detectedLanguage = "en") {
  if (!profile) throw new Error("Profile is required.");

  const localOwner = readOwner();
  const guestSource = readGuest();
  const sameAccount = !localOwner
    || localOwner === profile.sub
    || (Boolean(profile.googleSub) && localOwner === profile.googleSub);
  const mergeGuest = sameAccount && guestSource;

  const result = await loadSupabaseData(profile, detectedLanguage);
  let data = result.data;
  let needsPush = result.needsPush;
  let pendingGuestClear = false;

  if (mergeGuest) {
    const incoming = normalizeData(guestSource, detectedLanguage);
    const merged = mergeData(data, incoming);
    const added = merged.recipes.length > data.recipes.length;
    const settingsChanged = settingsDiffer(data.settings, merged.settings);
    data = merged;
    if (added || settingsChanged) {
      needsPush = true;
      pendingGuestClear = true;
    } else if (!result.offline) {
      clearGuest();
    } else {
      pendingGuestClear = true;
      needsPush = true;
    }
  }

  state = {
    data,
    profile,
    profileSub: result.sub,
    mode: "supabase",
    offline: result.offline,
    dirty: false,
    lastError: result.loadError,
    pendingGuestClear
  };

  applyLanguage(data.settings.language);
  writeCache(result.sub, data);
  if (sameAccount || !guestSource) writeOwner(result.sub);
  emit({ type: "loaded", offline: result.offline, error: result.loadError, mode: "supabase" });

  if (needsPush) {
    state.dirty = true;
    await runSave();
  }

  return {
    data,
    offline: state.offline,
    error: state.lastError
  };
}

function settingsDiffer(before, after) {
  return ["language", "units", "languageConfirmed", "welcomeSeen", "tutorialSeen"]
    .some((key) => before?.[key] !== after?.[key]);
}

/** Merge guest data into Supabase data without replacing any account recipes. */
function mergeData(accountData, guestData) {
  const accountStarted = Boolean(
    accountData.settings.languageConfirmed
    || accountData.settings.welcomeSeen
    || accountData.settings.tutorialSeen
  );
  const merged = {
    version: DATA_VERSION,
    recipes: accountData.recipes.map((recipe) => ({ ...recipe })),
    categories: [...CATEGORY_KEYS],
    subcategories: {},
    settings: accountStarted
      ? { ...accountData.settings }
      : { ...accountData.settings, ...guestData.settings },
    updatedAt: new Date().toISOString()
  };

  const ids = new Set(merged.recipes.map((recipe) => recipe.id));
  const titles = new Set(merged.recipes.map((recipe) => recipe.title.toLowerCase()));

  for (const recipe of guestData.recipes) {
    const title = recipe.title.toLowerCase();
    if (ids.has(recipe.id) || titles.has(title)) continue;
    merged.recipes.push({ ...recipe });
    ids.add(recipe.id);
    titles.add(title);
  }

  return merged;
}

/**
 * Load local guest data, or Supabase account data when a profile is supplied.
 * Throws only when the account has neither remote data nor a usable cache.
 */
export async function init({ profile, detectedLanguage = "en", mode = "", guestSettings = null } = {}) {
  if (mode === "supabase") return initSupabase(profile, detectedLanguage);
  return profile ? initSupabase(profile, detectedLanguage) : initGuest(detectedLanguage, guestSettings);
}

/* ------------------------------ Getters -------------------------------- */

export function getData() {
  return state?.data || null;
}

export function getRecipes() {
  return state?.data?.recipes || [];
}

export function getRecipe(id) {
  return getRecipes().find((recipe) => recipe.id === id) || null;
}

export function getCategories() {
  return [...CATEGORY_KEYS];
}

export function getSettings() {
  return state?.data?.settings || {};
}

export function isOffline() {
  return Boolean(state?.offline);
}

export function getMode() {
  return state?.mode || "guest";
}

export function getProfile() {
  return state?.profile || null;
}

export function hasLocalData() {
  return Boolean(readGuest());
}

export function isRemoteMode() {
  return state?.mode === "supabase";
}

export function isSupabaseEnabled() {
  return supabase.isConfigured();
}

/* ----------------------------- Mutations ------------------------------- */

function touch() {
  if (!state) return;
  state.data.updatedAt = new Date().toISOString();
  state.dirty = true;
  state.lastError = null;
  if (state.mode === "guest") writeGuest(state.data);
  else writeCache(state.profileSub, state.data);
  scheduleSave(false);
}

function assertDataSize(data) {
  if (supabase.dataByteSize(data) > supabase.MAX_DATA_BYTES) {
    const error = new Error("Data is too large.");
    error.code = "data_too_large";
    throw error;
  }
}

export function addRecipe({ title, category, subcategory, ingredients, steps, baseServings }) {
  if (!state) return null;

  const cleanTitle = String(title || "").trim();
  if (!cleanTitle) return null;

  const now = new Date().toISOString();
  const categoryKey = migrateCategory(category);
  const recipe = {
    id: makeId(),
    title: cleanTitle,
    category: categoryKey,
    subcategory: migrateSubcategory(categoryKey, subcategory),
    ingredients: String(ingredients || ""),
    steps: String(steps || ""),
    baseServings: cleanServings(baseServings),
    createdAt: now,
    updatedAt: now
  };

  assertDataSize({
    ...state.data,
    recipes: [recipe, ...state.data.recipes],
    updatedAt: now
  });
  state.data.recipes.unshift(recipe);
  touch();
  return recipe;
}

/** Add several recipes atomically, rejecting data that would exceed the account limit. */
export function addRecipes(recipes = []) {
  if (!state || !Array.isArray(recipes) || !recipes.length) return [];

  const now = new Date().toISOString();
  const prepared = recipes.map((raw) => {
    const title = String(raw?.title || "").trim();
    if (!title) return null;
    const category = migrateCategory(raw.category);
    return {
      id: String(raw.id || "") || makeId(),
      title,
      category,
      subcategory: migrateSubcategory(category, raw.subcategory),
      ingredients: String(raw.ingredients || ""),
      steps: String(raw.steps || ""),
      baseServings: cleanServings(raw.baseServings),
      createdAt: typeof raw.createdAt === "string" ? raw.createdAt : now,
      updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : now
    };
  }).filter(Boolean);

  if (!prepared.length) return [];

  assertDataSize({
    ...state.data,
    recipes: [...prepared, ...state.data.recipes],
    updatedAt: now
  });

  state.data.recipes.unshift(...prepared);
  touch();
  return prepared;
}

export function updateRecipe(id, changes) {
  if (!state) return null;

  const recipe = state.data.recipes.find((item) => item.id === id);
  if (!recipe) return null;

  const next = { ...recipe };

  if (changes.title !== undefined) {
    const title = String(changes.title || "").trim();
    if (!title) return null;
    next.title = title;
  }
  if (changes.category !== undefined) next.category = migrateCategory(changes.category);
  if (changes.subcategory !== undefined) {
    next.subcategory = migrateSubcategory(next.category, changes.subcategory);
  } else if (changes.category !== undefined) {
    next.subcategory = migrateSubcategory(next.category, next.subcategory);
  }
  if (changes.ingredients !== undefined) next.ingredients = String(changes.ingredients || "");
  if (changes.steps !== undefined) next.steps = String(changes.steps || "");
  if (changes.baseServings !== undefined) next.baseServings = cleanServings(changes.baseServings);

  next.updatedAt = new Date().toISOString();
  assertDataSize({
    ...state.data,
    recipes: state.data.recipes.map((item) => (item.id === id ? next : item)),
    updatedAt: next.updatedAt
  });
  Object.assign(recipe, next);
  touch();
  return recipe;
}

export function deleteRecipe(id) {
  if (!state) return false;

  const next = state.data.recipes.filter((recipe) => recipe.id !== id);
  if (next.length === state.data.recipes.length) return false;

  state.data.recipes = next;
  touch();
  return true;
}

export function updateRecipes(ids, changes = {}) {
  if (!state) return 0;

  const targets = new Set(ids || []);
  if (!targets.size) return 0;

  const hasCategory = changes.category !== undefined;
  const hasSubcategory = changes.subcategory !== undefined;
  if (!hasCategory && !hasSubcategory) return 0;

  const category = hasCategory ? migrateCategory(changes.category) : "";
  const subcategory = hasSubcategory ? changes.subcategory : "";
  const now = new Date().toISOString();
  let updated = 0;

  for (const recipe of state.data.recipes) {
    if (!targets.has(recipe.id)) continue;

    const categoryChanged = hasCategory && recipe.category !== category;
    const subcategoryChanged = hasSubcategory && recipe.subcategory !== subcategory;

    if (!categoryChanged && !subcategoryChanged) continue;

    if (categoryChanged) recipe.category = category;
    if (hasSubcategory) {
      recipe.subcategory = migrateSubcategory(recipe.category, subcategory);
    } else if (categoryChanged) {
      recipe.subcategory = migrateSubcategory(recipe.category, recipe.subcategory);
    }

    recipe.updatedAt = now;
    updated += 1;
  }

  if (updated) touch();
  return updated;
}

export function deleteRecipes(ids) {
  if (!state) return 0;

  const targets = new Set(ids || []);
  if (!targets.size) return 0;

  const next = state.data.recipes.filter((recipe) => !targets.has(recipe.id));
  const removed = state.data.recipes.length - next.length;
  if (!removed) return 0;

  state.data.recipes = next;
  touch();
  return removed;
}

export function setLanguage(language) {
  if (!state) return;

  const next = normalizeLanguage(language);
  const previous = state.data.settings.language;

  if (previous === next) {
    applyLanguage(next);
    return;
  }

  state.data.settings.language = next;
  applyLanguage(next);
  touch();
  emit({ type: "language", language: next });
}

export function setUnits(units) {
  if (!state) return;
  const next = units === "us" ? "us" : "metric";
  if (state.data.settings.units === next) return;
  state.data.settings.units = next;
  touch();
}

export function confirmLanguage(language) {
  if (!state) return null;

  const next = normalizeLanguage(language);
  const wasConfirmed = state.data.settings.languageConfirmed;

  state.data.settings.language = next;
  state.data.settings.languageConfirmed = true;

  applyLanguage(next);
  touch();
  emit({ type: "language", language: next });

  return { wasConfirmed };
}

export function markWelcomeSeen() {
  if (!state || state.data.settings.welcomeSeen) return;
  state.data.settings.welcomeSeen = true;
  touch();
}

export function markTutorialSeen() {
  if (!state || state.data.settings.tutorialSeen) return;
  state.data.settings.tutorialSeen = true;
  touch();
}

export function getSubcategories(category) {
  return subcategoryKeys(category);
}

/* ------------------------------ Saving --------------------------------- */

function scheduleSave(immediate = false) {
  if (!state) return;

  if (saveTimer) {
    window.clearTimeout(saveTimer);
    saveTimer = null;
  }

  if (immediate) {
    runSave();
    return;
  }

  saveTimer = window.setTimeout(() => {
    saveTimer = null;
    runSave();
  }, SAVE_DELAY);
}

async function runSave() {
  if (!state) return true;
  if (currentSave) return currentSave;
  if (!state.dirty) return true;

  const activeState = state;
  const snapshot = JSON.parse(JSON.stringify(activeState.data));
  activeState.dirty = false;

  if (activeState.mode === "guest") {
    const saved = writeGuest(snapshot);
    if (!saved) {
      activeState.dirty = true;
      activeState.lastError = new Error("Could not save local data.");
      emit({ type: "save-error", error: activeState.lastError });
      return false;
    }
    activeState.lastError = null;
    emit({ type: "saved" });
    return true;
  }

  const savePromise = (async () => {
    let success = false;

    try {
      await supabase.saveData(snapshot);

      if (state !== activeState) return true;
      activeState.offline = false;
      activeState.lastError = null;
      writeCache(activeState.profileSub, snapshot);
      if (activeState.pendingGuestClear) {
        clearGuest();
        activeState.pendingGuestClear = false;
      }
      emit({ type: "saved" });
      success = true;
      return true;
    } catch (error) {
      if (state !== activeState) return false;

      activeState.dirty = true;
      activeState.offline = error?.code !== "data_too_large";
      activeState.lastError = error;
      writeCache(activeState.profileSub, activeState.data);
      emit({ type: "save-error", error });
      if (error?.code === "auth_expired") emit({ type: "auth-expired" });
      return false;
    } finally {
      if (currentSave === savePromise) currentSave = null;
      if (success && state === activeState && activeState.dirty) scheduleSave(false);
    }
  })();

  currentSave = savePromise;
  return currentSave;
}

/** Flush pending changes. Returns true when everything was written. */
export async function flush() {
  if (!state) return true;

  if (saveTimer) {
    window.clearTimeout(saveTimer);
    saveTimer = null;
  }

  if (currentSave) await currentSave;
  if (!state?.dirty) return true;

  return runSave();
}

/** Retry a previously failed save, e.g. after the browser comes online. */
export function retrySave() {
  if (state?.dirty && state.lastError?.code !== "data_too_large") scheduleSave(true);
}

/** Remove all local Pantry data and reset to a fresh guest state. */
export function clearLocalData() {
  cancelPendingSave();
  currentSave = null;

  const language = state?.data?.settings?.language || "en";
  if (state?.profileSub) clearCache(state.profileSub);
  clearGuest();
  clearOwner();

  state = null;
  initGuest(language);
}

/** Clear in-memory state and the current account cache. Guest data is kept. */
export function destroy() {
  cancelPendingSave();
  currentSave = null;
  if (isRemoteMode() && state.profileSub) clearCache(state.profileSub);
  state = null;
}
