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
    supabaseAnonKey: "sb_publishable_test_key",
    driveFolderName: "Pantry App",
    driveFileName: "pantry-data.json"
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
  identities: [{ provider: "google", id: PROFILE.googleSub }]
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

function createFakeClient({ row = null, failSaves = 0 } = {}) {
  const calls = [];
  let storedRow = row;
  let remainingFailures = failSaves;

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
          return { data: storedRow ? { data: storedRow.data } : null, error: null };
        },
        async upsert(values) {
          calls.push({ type: "upsert", values });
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
const drive = await import("../js/drive.js");
const auth = await import("../js/auth.js");
const store = await import("../js/store.js");

function fresh() {
  store.destroy();
  memory.clear();
  sessionStore.clear();
  auth.expireSession();
  drive.resetCache();
  supabase.setClientForTesting(null);
}

test("loads a Supabase account and saves changes to its row", async () => {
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
});

test("first sign-in merges guest recipes without duplicates", async () => {
  fresh();
  localStorage.setItem("pantry.guest.v1", JSON.stringify(
    dataWith([recipe("g1", "Soup"), recipe("g2", "Guest Recipe")])
  ));
  const fake = createFakeClient({
    row: { user_id: PROFILE.sub, data: dataWith([recipe("r1", "Soup")]) }
  });
  supabase.setClientForTesting(fake);
  await supabase.signInWithGoogle("signin");

  const result = await store.init({ mode: "supabase", profile: PROFILE, detectedLanguage: "en" });
  assert.equal(result.signedIn, true);
  assert.deepEqual(
    store.getRecipes().map((item) => item.title).sort(),
    ["Guest Recipe", "Soup"]
  );
  assert.equal(fake.calls.filter((call) => call.type === "upsert").length, 1);
});

test("guest recipes are not merged when another account owned them", async () => {
  fresh();
  localStorage.setItem("pantry.guest.v1", JSON.stringify(dataWith([recipe("g1", "Old Account Soup")])));
  localStorage.setItem("pantry.guest.owner.v1", "other-account");
  const fake = createFakeClient({
    row: { user_id: PROFILE.sub, data: dataWith([recipe("r1", "Remote Soup")]) }
  });
  supabase.setClientForTesting(fake);
  await supabase.signInWithGoogle("signin");

  await store.init({ mode: "supabase", profile: PROFILE, detectedLanguage: "en" });
  assert.deepEqual(store.getRecipes().map((item) => item.title), ["Remote Soup"]);
  assert.equal(fake.calls.filter((call) => call.type === "upsert").length, 0);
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

test("Drive import merges once and never mutates the Drive file", async () => {
  fresh();
  const driveProfile = { sub: PROFILE.googleSub, name: "Test Cook", locale: "en" };
  sessionStore.set("pantry.session.v1", JSON.stringify({
    accessToken: "drive-token",
    expiresAt: Date.now() + 60 * 60 * 1000,
    profile: driveProfile
  }));
  auth.restoreExistingSession();

  const driveData = dataWith([recipe("d1", "Duplicate Soup"), recipe("d2", "Drive Stew")]);
  const fetchCalls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    const target = String(url);
    fetchCalls.push({ url: target, method: init.method || "GET" });
    if (target.includes("alt=media")) {
      return new Response(JSON.stringify(driveData), { status: 200 });
    }
    if (target.includes("mimeType")) {
      return new Response(JSON.stringify({ files: [{ id: "folder-1" }] }), { status: 200 });
    }
    return new Response(JSON.stringify({ files: [{ id: "file-1" }] }), { status: 200 });
  };

  try {
    const fake = createFakeClient({
      row: { user_id: PROFILE.sub, data: dataWith([recipe("r1", "Duplicate Soup")]) }
    });
    supabase.setClientForTesting(fake);
    await supabase.signInWithGoogle("import-drive");

    const result = await store.init({ mode: "supabase", profile: PROFILE, detectedLanguage: "en" });
    assert.deepEqual(result.importSummary, { added: 1, skipped: 1 });
    assert.equal(result.importError, "");
    assert.deepEqual(
      store.getRecipes().map((item) => item.title).sort(),
      ["Drive Stew", "Duplicate Soup"]
    );
    assert.equal(fake.calls.filter((call) => call.type === "upsert").length, 1);
    assert.ok(fetchCalls.every((call) => call.method === "GET"));
    assert.ok(fetchCalls.every((call) => !call.url.includes("upload")));
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("Drive import refuses a different Google account", async () => {
  fresh();
  sessionStore.set("pantry.session.v1", JSON.stringify({
    accessToken: "drive-token",
    expiresAt: Date.now() + 60 * 60 * 1000,
    profile: { sub: "different-google-sub", name: "Other", locale: "en" }
  }));
  auth.restoreExistingSession();

  const fake = createFakeClient({
    row: { user_id: PROFILE.sub, data: dataWith([recipe("r1", "Remote Soup")]) }
  });
  supabase.setClientForTesting(fake);
  await supabase.signInWithGoogle("import-drive");

  const result = await store.init({ mode: "supabase", profile: PROFILE, detectedLanguage: "en" });
  assert.equal(result.importError, "account_mismatch");
  assert.deepEqual(store.getRecipes().map((item) => item.title), ["Remote Soup"]);
  assert.equal(fake.calls.filter((call) => call.type === "upsert").length, 0);
});
