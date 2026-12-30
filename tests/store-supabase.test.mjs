import assert from "node:assert/strict";
import test from "node:test";

const memory = new Map();
const sessionStore = new Map();

globalThis.localStorage = {
  getItem(key) {
    return memory.has(key) ? memory.get(key) : null;
  },
  setItem(key, value) {
    memory.set(key, String(value));
  },
  removeItem(key) {
    memory.delete(key);
  }
};

globalThis.sessionStorage = {
  getItem(key) {
    return sessionStore.has(key) ? sessionStore.get(key) : null;
  },
  setItem(key, value) {
    sessionStore.set(key, String(value));
  },
  removeItem(key) {
    sessionStore.delete(key);
  }
};

globalThis.window = {
  setTimeout: (...args) => setTimeout(...args),
  clearTimeout: (...args) => clearTimeout(...args),
  location: { origin: "http://localhost", pathname: "/index.html" },
  PANTRY_CONFIG: {
    supabaseUrl: "https://demo.supabase.co",
    supabaseAnonKey: "sb_publishable_test_key"
  }
};

const PROFILE = {
  sub: "sb-user-1",
  name: "Test Cook",
  email: "cook@example.com",
  locale: "en",
  googleSub: "google-sub-123"
};

const USER = {
  id: PROFILE.sub,
  email: PROFILE.email,
  user_metadata: { full_name: PROFILE.name },
  identities: [{
    provider: "google",
    id: "supabase-identity-uuid",
    identity_data: { sub: PROFILE.googleSub }
  }]
};

function recipe(id, title) {
  const now = new Date().toISOString();
  return {
    id,
    title,
    category: "dinner",
    subcategory: "",
    ingredients: "",
    steps: "",
    baseServings: 2,
    createdAt: now,
    updatedAt: now
  };
}

function dataWith(recipes) {
  return {
    version: 1,
    recipes,
    categories: ["breakfast", "lunch", "dinner", "dessert", "snack"],
    subcategories: {},
    settings: {
      language: "en",
      languageConfirmed: true,
      welcomeSeen: true,
      tutorialSeen: true,
      units: "metric"
    },
    updatedAt: new Date().toISOString()
  };
}

function createFakeClient({ row = null, failSaves = 0, failLoads = 0, saveError = null } = {}) {
  const calls = [];
  let storedRow = row;
  let remainingFailures = failSaves;
  let remainingLoadFailures = failLoads;

  return {
    calls,
    getRow: () => storedRow,
    auth: {
      async getSession() {
        return { data: { session: { user: USER } }, error: null };
      },
      async signInWithOAuth() {
        return { data: { url: "https://accounts.google.com" }, error: null };
      },
      async signOut() {
        return { error: null };
      }
    },
    from(table) {
      calls.push({ type: "from", table });
      const query = {
        select() {
          return query;
        },
        eq() {
          return query;
        },
        async maybeSingle() {
          if (remainingLoadFailures > 0) {
            remainingLoadFailures -= 1;
            return { data: null, error: new TypeError("Failed to fetch") };
          }
          return { data: storedRow ? { data: storedRow.data } : null, error: null };
        },
        async upsert(values) {
          calls.push({ type: "upsert", values });
          if (saveError) return { data: null, error: saveError };
          if (remainingFailures > 0) {
            remainingFailures -= 1;
            return { data: null, error: new TypeError("Failed to fetch") };
          }
          storedRow = values;
          return { data: null, error: null };
        }
      };
      return query;
    },
    async rpc(name) {
      calls.push({ type: "rpc", name });
      return { data: null, error: null };
    }
  };
}

const supabase = await import("../js/supabase.js");
const store = await import("../js/store.js");

function fresh() {
  store.destroy();
  memory.clear();
  sessionStore.clear();
  supabase.setClientForTesting(null);
}

test("loads a Supabase account, saves changes to its row and does not mirror into guest data", async () => {
  fresh();
  const fake = createFakeClient({
    row: { user_id: PROFILE.sub, data: dataWith([recipe("r1", "Soup")]) }
  });
  supabase.setClientForTesting(fake);

  await store.init({ mode: "supabase", profile: PROFILE, detectedLanguage: "en" });
  assert.equal(store.getMode(), "supabase");
  assert.equal(store.getRecipes().length, 1);

  store.addRecipe({ title: "Stew", category: "dinner", ingredients: "", steps: "" });
  assert.equal(await store.flush(), true);

  assert.equal(fake.getRow().user_id, PROFILE.sub);
  assert.deepEqual(fake.getRow().data.recipes.map((item) => item.title).sort(), ["Soup", "Stew"]);
  assert.equal(localStorage.getItem("pantry.guest.owner.v1"), PROFILE.sub);
  assert.equal(localStorage.getItem("pantry.guest.v1"), null);
});

test("first sign-in merges guest recipes, saves, then clears the guest copy", async () => {
  fresh();
  localStorage.setItem("pantry.guest.v1", JSON.stringify(
    dataWith([recipe("g1", "Soup"), recipe("g2", "Guest Recipe")])
  ));
  const fake = createFakeClient({
    row: { user_id: PROFILE.sub, data: dataWith([recipe("r1", "Soup")]) }
  });
  supabase.setClientForTesting(fake);

  await store.init({ mode: "supabase", profile: PROFILE, detectedLanguage: "en" });
  assert.deepEqual(
    store.getRecipes().map((item) => item.title).sort(),
    ["Guest Recipe", "Soup"]
  );
  assert.equal(fake.calls.filter((call) => call.type === "upsert").length, 1);
  assert.equal(localStorage.getItem("pantry.guest.v1"), null);
});

test("first sign-in keeps completed guest onboarding and saves it to a new account", async () => {
  fresh();
  const guest = dataWith([]);
  guest.settings.language = "nl";
  guest.settings.units = "us";
  localStorage.setItem("pantry.guest.v1", JSON.stringify(guest));
  const fake = createFakeClient({ row: null });
  supabase.setClientForTesting(fake);

  await store.init({ mode: "supabase", profile: PROFILE, detectedLanguage: "en" });
  assert.equal(store.getSettings().language, "nl");
  assert.equal(store.getSettings().units, "us");
  assert.equal(store.getSettings().welcomeSeen, true);
  assert.equal(store.getSettings().tutorialSeen, true);
  assert.equal(fake.calls.filter((call) => call.type === "upsert").length, 1);
  assert.equal(fake.getRow().data.settings.language, "nl");
  assert.equal(localStorage.getItem("pantry.guest.v1"), null);
});

test("existing account settings are not replaced by guest preferences", async () => {
  fresh();
  const guest = dataWith([]);
  guest.settings.language = "nl";
  guest.settings.units = "us";
  localStorage.setItem("pantry.guest.v1", JSON.stringify(guest));
  const fake = createFakeClient({ row: { user_id: PROFILE.sub, data: dataWith([]) } });
  supabase.setClientForTesting(fake);

  await store.init({ mode: "supabase", profile: PROFILE, detectedLanguage: "en" });
  assert.equal(store.getSettings().language, "en");
  assert.equal(store.getSettings().units, "metric");
  assert.equal(fake.calls.filter((call) => call.type === "upsert").length, 0);
  assert.equal(localStorage.getItem("pantry.guest.v1"), null);
});

test("a legacy Google-subject owner still matches the same account", async () => {
  fresh();
  localStorage.setItem("pantry.guest.v1", JSON.stringify(dataWith([recipe("g1", "Legacy Guest Soup")])));
  localStorage.setItem("pantry.guest.owner.v1", PROFILE.googleSub);
  const fake = createFakeClient({ row: { user_id: PROFILE.sub, data: dataWith([]) } });
  supabase.setClientForTesting(fake);

  await store.init({ mode: "supabase", profile: PROFILE, detectedLanguage: "en" });
  assert.deepEqual(store.getRecipes().map((item) => item.title), ["Legacy Guest Soup"]);
  assert.equal(localStorage.getItem("pantry.guest.v1"), null);
});

test("guest recipes are not merged when another account owned them", async () => {
  fresh();
  localStorage.setItem("pantry.guest.v1", JSON.stringify(dataWith([recipe("g1", "Old Account Soup")])));
  localStorage.setItem("pantry.guest.owner.v1", "other-account");
  const fake = createFakeClient({
    row: { user_id: PROFILE.sub, data: dataWith([recipe("r1", "Remote Soup")]) }
  });
  supabase.setClientForTesting(fake);

  await store.init({ mode: "supabase", profile: PROFILE, detectedLanguage: "en" });
  assert.deepEqual(store.getRecipes().map((item) => item.title), ["Remote Soup"]);
  assert.equal(fake.calls.filter((call) => call.type === "upsert").length, 0);
  assert.equal(localStorage.getItem("pantry.guest.owner.v1"), "other-account");
  assert.ok(localStorage.getItem("pantry.guest.v1"));

  store.destroy();
  await store.init({ mode: "supabase", profile: PROFILE, detectedLanguage: "en" });
  assert.deepEqual(store.getRecipes().map((item) => item.title), ["Remote Soup"]);
  assert.equal(localStorage.getItem("pantry.guest.owner.v1"), "other-account");
  assert.ok(localStorage.getItem("pantry.guest.v1"));
});

test("signing in without guest data claims ownership for the current account", async () => {
  fresh();
  localStorage.setItem("pantry.guest.owner.v1", "other-account");
  const fake = createFakeClient({
    row: { user_id: PROFILE.sub, data: dataWith([recipe("r1", "Remote Soup")]) }
  });
  supabase.setClientForTesting(fake);

  await store.init({ mode: "supabase", profile: PROFILE, detectedLanguage: "en" });
  assert.equal(localStorage.getItem("pantry.guest.owner.v1"), PROFILE.sub);
});

test("a failed guest merge save keeps the guest copy until a retry succeeds", async () => {
  fresh();
  localStorage.setItem("pantry.guest.v1", JSON.stringify(dataWith([recipe("g1", "Guest Stew")])));
  const fake = createFakeClient({
    row: { user_id: PROFILE.sub, data: dataWith([]) },
    failSaves: 1
  });
  supabase.setClientForTesting(fake);

  await store.init({ mode: "supabase", profile: PROFILE, detectedLanguage: "en" });
  assert.equal(store.isOffline(), true);
  assert.ok(localStorage.getItem("pantry.guest.v1"));

  assert.equal(await store.flush(), true);
  assert.equal(store.isOffline(), false);
  assert.equal(localStorage.getItem("pantry.guest.v1"), null);
});

test("an offline init with only duplicate guest recipes still clears guest after retry", async () => {
  fresh();
  localStorage.setItem("pantry.guest.v1", JSON.stringify(dataWith([recipe("r1", "Soup")])));
  localStorage.setItem(`pantry.cache.v1.${PROFILE.sub}`, JSON.stringify({
    data: dataWith([recipe("r1", "Soup")]),
    savedAt: Date.now()
  }));
  const fake = createFakeClient({
    row: { user_id: PROFILE.sub, data: dataWith([recipe("r1", "Soup")]) },
    failLoads: 1,
    failSaves: 1
  });
  supabase.setClientForTesting(fake);

  await store.init({ mode: "supabase", profile: PROFILE, detectedLanguage: "en" });
  assert.equal(store.isOffline(), true);
  assert.ok(localStorage.getItem("pantry.guest.v1"));

  assert.equal(await store.flush(), true);
  assert.equal(localStorage.getItem("pantry.guest.v1"), null);
});

test("a failed save marks offline and flush retries", async () => {
  fresh();
  const fake = createFakeClient({
    row: { user_id: PROFILE.sub, data: dataWith([]) },
    failSaves: 1
  });
  supabase.setClientForTesting(fake);
  await store.init({ mode: "supabase", profile: PROFILE, detectedLanguage: "en" });

  store.addRecipe({ title: "Retry Stew", category: "dinner", ingredients: "", steps: "" });
  assert.equal(await store.flush(), false);
  assert.equal(store.isOffline(), true);
  assert.equal(store.getRecipes().length, 1);

  assert.equal(await store.flush(), true);
  assert.equal(store.isOffline(), false);
  assert.equal(fake.calls.filter((call) => call.type === "upsert").length, 2);
});

test("a permanent size error is not treated as offline or retried on reconnect", async () => {
  fresh();
  const fake = createFakeClient({
    row: { user_id: PROFILE.sub, data: dataWith([]) },
    saveError: { code: "23514", message: "new row violates check constraint pantry_data_size", status: 400 }
  });
  supabase.setClientForTesting(fake);
  await store.init({ mode: "supabase", profile: PROFILE, detectedLanguage: "en" });
  fake.calls.length = 0;

  store.addRecipe({ title: "Too Big", category: "dinner", ingredients: "", steps: "" });
  assert.equal(await store.flush(), false);
  assert.equal(store.isOffline(), false);
  assert.equal(fake.calls.filter((call) => call.type === "upsert").length, 1);

  store.retrySave();
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(fake.calls.filter((call) => call.type === "upsert").length, 1);
});

test("guest init can preserve UI settings after sign-out without copying recipes", async () => {
  fresh();
  await store.init({
    mode: "guest",
    detectedLanguage: "de",
    guestSettings: {
      language: "nl",
      units: "us",
      languageConfirmed: false,
      welcomeSeen: false,
      tutorialSeen: false
    }
  });

  assert.equal(store.getMode(), "guest");
  assert.equal(store.getRecipes().length, 0);
  assert.equal(store.getSettings().language, "nl");
  assert.equal(store.getSettings().units, "us");
  assert.equal(store.getSettings().languageConfirmed, true);
  assert.equal(store.getSettings().welcomeSeen, true);
  assert.equal(store.getSettings().tutorialSeen, true);
  const persisted = JSON.parse(localStorage.getItem("pantry.guest.v1"));
  assert.equal(persisted.recipes.length, 0);
  assert.equal(persisted.settings.language, "nl");
});

test("adding recipes atomically rejects data over the account size limit", async () => {
  fresh();
  const fake = createFakeClient({ row: { user_id: PROFILE.sub, data: dataWith([]) } });
  supabase.setClientForTesting(fake);
  await store.init({ mode: "supabase", profile: PROFILE, detectedLanguage: "en" });

  assert.throws(
    () => store.addRecipes([{ title: "Huge", ingredients: "x".repeat(2 * 1024 * 1024) }]),
    (error) => error.code === "data_too_large"
  );
  assert.equal(store.getRecipes().length, 0);
});

test("guest init keeps stored guest data and clears stale ownership for a fresh guest", async () => {
  fresh();
  localStorage.setItem("pantry.guest.v1", JSON.stringify(dataWith([recipe("g1", "Existing Guest")])));
  localStorage.setItem("pantry.guest.owner.v1", "other-account");

  await store.init({
    mode: "guest",
    detectedLanguage: "de",
    guestSettings: { language: "nl", units: "us", languageConfirmed: true, welcomeSeen: true, tutorialSeen: true }
  });
  assert.equal(store.getSettings().language, "en");
  assert.equal(store.getRecipes()[0].title, "Existing Guest");
  assert.equal(localStorage.getItem("pantry.guest.owner.v1"), "other-account");

  fresh();
  localStorage.setItem("pantry.guest.owner.v1", "other-account");
  await store.init({
    mode: "guest",
    detectedLanguage: "de",
    guestSettings: { language: "nl", units: "us", languageConfirmed: true, welcomeSeen: true, tutorialSeen: true }
  });
  assert.equal(store.getSettings().language, "nl");
  assert.equal(localStorage.getItem("pantry.guest.owner.v1"), null);
});

test("adding or editing a single recipe rejects data over the account size limit", async () => {
  fresh();
  const fake = createFakeClient({ row: { user_id: PROFILE.sub, data: dataWith([]) } });
  supabase.setClientForTesting(fake);
  await store.init({ mode: "supabase", profile: PROFILE, detectedLanguage: "en" });

  assert.throws(
    () => store.addRecipe({ title: "Huge", ingredients: "x".repeat(2 * 1024 * 1024) }),
    (error) => error.code === "data_too_large"
  );
  assert.equal(store.getRecipes().length, 0);

  const saved = store.addRecipe({ title: "Small", category: "dinner", ingredients: "", steps: "" });
  assert.throws(
    () => store.updateRecipe(saved.id, { ingredients: "x".repeat(2 * 1024 * 1024) }),
    (error) => error.code === "data_too_large"
  );
  assert.equal(store.getRecipes()[0].ingredients, "");
});
