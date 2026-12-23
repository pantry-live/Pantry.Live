/*
 * Pantry — application state and persistence.
 *
 * Guest mode is stored in localStorage. In Drive mode, Drive is the source of
 * truth and localStorage keeps a cache so the app can show recipes instantly
 * and keep working for a while when the network is unavailable. Drive saves
 * are debounced and retried on the next change or when the browser comes back
 * online.
 */

import * as drive from "./drive.js";
import * as supabase from "./supabase.js";
import { getConfig, getProfile as getDriveProfile } from "./auth.js";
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

/* ------------------------------ Loading -------------------------------- */

function cancelPendingSave() {
  if (saveTimer) {
    window.clearTimeout(saveTimer);
    saveTimer = null;
  }
}

function initGuest(detectedLanguage = "en") {
  const stored = readGuest();
  const data = normalizeData(stored, detectedLanguage);
  let needsWrite = !stored;

  if (!data.settings.languageConfirmed) {
    data.settings.language = normalizeLanguage(detectedLanguage || data.settings.language);
  }

  state = {
    data,
    fileId: null,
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

/**
 * Load Drive data and reconcile it with the local cache. Returns the result
 * without installing it, so a failed sign-in can leave guest mode untouched.
 */
async function loadDriveData(profile, detectedLanguage = "en") {
  const sub = profile?.sub || "";
  const cached = readCache(sub);
  const config = getConfig();

  let driveResult = null;
  let loadError = null;

  try {
    driveResult = await drive.loadData({
      folderName: config.driveFolderName,
      fileName: config.driveFileName
    });
  } catch (error) {
    if (error?.code === "auth_expired") throw error;
    loadError = error;
  }

  let data;
  let fileId = driveResult?.fileId || null;
  let offline = false;
  let needsPush = false;

  if (driveResult) {
    const driveData = driveResult.data;

    if (driveData && typeof driveData === "object") {
      const normalizedDrive = normalizeData(driveData, detectedLanguage);

      if (cached?.data) {
        const normalizedCache = normalizeData(cached.data, detectedLanguage);
        if (timestamp(normalizedCache.updatedAt) > timestamp(normalizedDrive.updatedAt)) {
          data = normalizedCache;
          needsPush = true;
        } else {
          data = normalizedDrive;
        }
      } else {
        data = normalizedDrive;
      }
    } else if (cached?.data) {
      // The Drive file is empty but a local copy exists.
      data = normalizeData(cached.data, detectedLanguage);
      needsPush = true;
    } else {
      data = normalizeData(null, detectedLanguage);
      needsPush = true;
    }
  } else if (cached?.data) {
    data = normalizeData(cached.data, detectedLanguage);
    offline = true;
    needsPush = true;
  } else {
    throw loadError || new Error("No data available.");
  }

  if (!data.settings.languageConfirmed) {
    data.settings.language = normalizeLanguage(detectedLanguage || data.settings.language);
  }

  return { data, fileId, offline, needsPush, loadError, sub };
}

async function initDrive(profile, detectedLanguage = "en") {
  const result = await loadDriveData(profile, detectedLanguage);

  state = {
    data: result.data,
    fileId: result.fileId,
    profileSub: result.sub,
    mode: "drive",
    offline: result.offline,
    dirty: false,
    lastError: result.loadError
  };

  applyLanguage(result.data.settings.language);
  writeCache(result.sub, result.data);
  writeGuest(result.data);
  writeOwner(result.sub);
  emit({ type: "loaded", offline: result.offline, error: result.loadError, mode: "drive" });

  if (result.needsPush) scheduleSave(true);

  return { data: result.data, offline: result.offline, error: result.loadError };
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

function driveImportError(error) {
  if (error?.code === "account_mismatch" || error?.code === "no_drive_data") return error.code;
  return "import_failed";
}

async function importFromDrive(data, profile, detectedLanguage) {
  const driveProfile = getDriveProfile();
  if (!profile.googleSub || driveProfile?.sub !== profile.googleSub) {
    return { data, added: 0, skipped: 0, error: "account_mismatch" };
  }

  const config = getConfig();
  const existing = await drive.readExistingData({
    folderName: config.driveFolderName,
    fileName: config.driveFileName
  });

  if (!existing?.data) {
    return { data, added: 0, skipped: 0, error: "no_drive_data" };
  }

  const incoming = normalizeData(existing.data, detectedLanguage);
  const before = data.recipes.length;
  const merged = mergeData(data, incoming);
  const added = merged.recipes.length - before;

  return {
    data: merged,
    added,
    skipped: Math.max(0, incoming.recipes.length - added),
    error: ""
  };
}

async function initSupabase(profile, detectedLanguage = "en") {
  if (!profile) throw new Error("Profile is required.");

  const intent = supabase.consumeIntent();
  const localOwner = readOwner();
  const guestSource = readGuest();
  const sameAccount = !localOwner
    || localOwner === profile.sub
    || (Boolean(profile.googleSub) && localOwner === profile.googleSub);
  const shouldMergeGuest = intent === "signin" && sameAccount && guestSource;

  const result = await loadSupabaseData(profile, detectedLanguage);
  let data = result.data;
  let needsPush = result.needsPush;

  if (shouldMergeGuest) {
    const merged = mergeData(data, normalizeData(guestSource, detectedLanguage));
    if (merged.recipes.length !== data.recipes.length) needsPush = true;
    data = merged;
  }

  let importSummary = null;
  let importError = "";

  if (intent === "import-drive") {
    try {
      const imported = await importFromDrive(data, profile, detectedLanguage);
      data = imported.data;
      importError = imported.error;
      if (!importError) {
        importSummary = { added: imported.added, skipped: imported.skipped };
        if (imported.added > 0) needsPush = true;
      }
    } catch (error) {
      importError = driveImportError(error);
    }
  }

  state = {
    data,
    fileId: null,
    profile,
    profileSub: result.sub,
    mode: "supabase",
    offline: result.offline,
    dirty: false,
    lastError: result.loadError
  };

  applyLanguage(data.settings.language);
  writeCache(result.sub, data);
  writeGuest(data);
  writeOwner(result.sub);
  emit({ type: "loaded", offline: result.offline, error: result.loadError, mode: "supabase" });

  if (needsPush) {
    state.dirty = true;
    await runSave();
  }

  return {
    data,
    offline: state.offline,
    error: state.lastError,
    signedIn: intent === "signin",
    importSummary,
    importError
  };
}

/** Merge guest data into Drive data without replacing any Drive recipes. */
function mergeData(driveData, guestData) {
  const merged = {
    version: DATA_VERSION,
    recipes: driveData.recipes.map((recipe) => ({ ...recipe })),
    categories: [...CATEGORY_KEYS],
    subcategories: {},
    settings: { ...driveData.settings },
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
 * Sign in to Drive. Guest recipes are merged into the Drive data first. The
 * guest copy is cleared only after the merged data has been saved successfully.
 */
export async function login(profile) {
  if (!profile) throw new Error("Profile is required.");

  if (state?.mode === "drive") {
    return { data: state.data, saved: true, merged: false };
  }

  cancelPendingSave();

  const guestSource = state?.mode === "guest"
    ? JSON.parse(JSON.stringify(state.data))
    : readGuest();

  if (state?.mode === "guest") writeGuest(state.data);

  const detectedLanguage = guestSource?.settings?.language || "en";
  const localOwner = readOwner();
  // Local recipes are merged only when the same account signs back in.
  const sameAccount = !localOwner || localOwner === profile.sub;
  const guestData = normalizeData(sameAccount ? guestSource : null, detectedLanguage);
  const result = await loadDriveData(profile, detectedLanguage);
  const merged = mergeData(result.data, guestData);

  state = {
    data: merged,
    fileId: result.fileId,
    profileSub: result.sub,
    mode: "drive",
    offline: result.offline,
    dirty: true,
    lastError: result.loadError
  };

  applyLanguage(merged.settings.language);
  writeCache(result.sub, merged);
  writeGuest(merged);
  writeOwner(result.sub);
  emit({ type: "loaded", offline: result.offline, error: result.loadError, mode: "drive" });

  const saved = await runSave();

  return { data: merged, saved, merged: true, offline: state?.offline };
}

/**
 * Load local guest data, or Drive data when a profile is supplied.
 * Throws only when Drive has neither data nor a usable cache.
 */
export async function init({ profile, detectedLanguage = "en", mode = "" } = {}) {
  if (mode === "supabase") return initSupabase(profile, detectedLanguage);
  return profile ? initDrive(profile, detectedLanguage) : initGuest(detectedLanguage);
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
  return state?.mode === "drive" || state?.mode === "supabase";
}

export function isSupabaseEnabled() {
  return supabase.isConfigured();
}

/* ----------------------------- Mutations ------------------------------- */

function touch() {
  if (!state) return;
  state.data.updatedAt = new Date().toISOString();
  state.dirty = true;
  writeGuest(state.data); // local copy is always kept
  if (isRemoteMode()) writeCache(state.profileSub, state.data);
  scheduleSave(false);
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

  state.data.recipes.unshift(recipe);
  touch();
  return recipe;
}

export function updateRecipe(id, changes) {
  if (!state) return null;

  const recipe = state.data.recipes.find((item) => item.id === id);
  if (!recipe) return null;

  if (changes.title !== undefined) {
    const title = String(changes.title || "").trim();
    if (!title) return null;
    recipe.title = title;
  }
  if (changes.category !== undefined) recipe.category = migrateCategory(changes.category);
  if (changes.subcategory !== undefined) {
    recipe.subcategory = migrateSubcategory(recipe.category, changes.subcategory);
  } else if (changes.category !== undefined) {
    recipe.subcategory = migrateSubcategory(recipe.category, recipe.subcategory);
  }
  if (changes.ingredients !== undefined) recipe.ingredients = String(changes.ingredients || "");
  if (changes.steps !== undefined) recipe.steps = String(changes.steps || "");
  if (changes.baseServings !== undefined) recipe.baseServings = cleanServings(changes.baseServings);

  recipe.updatedAt = new Date().toISOString();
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

  const snapshot = JSON.parse(JSON.stringify(state.data));
  state.dirty = false;

  if (state.mode === "guest") {
    const saved = writeGuest(snapshot);
    if (!saved) {
      state.dirty = true;
      state.lastError = new Error("Could not save local data.");
      emit({ type: "save-error", error: state.lastError });
      return false;
    }
    state.lastError = null;
    emit({ type: "saved" });
    return true;
  }

  const config = getConfig();

  currentSave = (async () => {
    if (!state) return true;

    let success = false;

    try {
      if (state.mode === "supabase") {
        await supabase.saveData(snapshot);
      } else {
        const nextFileId = await drive.saveData(state.fileId, snapshot, {
          folderName: config.driveFolderName,
          fileName: config.driveFileName
        });

        if (!state) return true;
        state.fileId = nextFileId;
      }

      if (!state) return true;
      state.offline = false;
      state.lastError = null;
      writeCache(state.profileSub, snapshot);
      emit({ type: "saved" });
      success = true;
      return true;
    } catch (error) {
      if (!state) return false;

      state.dirty = true;
      state.offline = true;
      state.lastError = error;
      writeCache(state.profileSub, state.data);
      emit({ type: "save-error", error });
      if (error?.code === "auth_expired") emit({ type: "auth-expired" });
      return false;
    } finally {
      currentSave = null;
      if (success && state?.dirty) scheduleSave(false);
    }
  })();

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
  if (state?.dirty) scheduleSave(true);
}

/** Remove all local Pantry data and reset to a fresh guest state. */
export function clearLocalData() {
  cancelPendingSave();

  const language = state?.data?.settings?.language || "en";
  if (state?.profileSub) clearCache(state.profileSub);
  clearGuest();
  try {
    localStorage.removeItem(GUEST_OWNER_KEY);
  } catch {
    /* Ignore. */
  }

  state = null;
  initGuest(language);
}

/** Clear in-memory state and the current account's Drive cache. Guest data is kept. */
export function destroy() {
  cancelPendingSave();
  if (isRemoteMode() && state.profileSub) clearCache(state.profileSub);
  state = null;
}
