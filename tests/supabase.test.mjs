import assert from "node:assert/strict";
import test from "node:test";

const sessionStore = new Map();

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

const USER = {
  id: "user-uuid-1",
  email: "cook@example.com",
  user_metadata: { full_name: "Test Cook", locale: "nl" },
  identities: [{
    provider: "google",
    id: "supabase-identity-uuid",
    identity_data: { sub: "google-sub-123" }
  }]
};

function createFake({ session = { user: USER }, row = null, fail } = {}) {
  const calls = [];
  let storedRow = row;
  let activeSession = session;

  const client = {
    calls,
    getRow: () => storedRow,
    auth: {
      async getSession() {
        calls.push({ type: "getSession" });
        if (fail?.session) return { data: null, error: fail.session };
        return { data: { session: activeSession }, error: null };
      },
      async signInWithOAuth(options) {
        calls.push({ type: "signInWithOAuth", options });
        if (fail?.signIn) return { data: null, error: fail.signIn };
        return { data: { url: "https://accounts.google.com" }, error: null };
      },
      async signOut(options) {
        calls.push({ type: "signOut", options });
        if (fail?.signOut) return { error: fail.signOut };
        activeSession = null;
        return { error: null };
      }
    },
    from(table) {
      calls.push({ type: "from", table });
      const query = {
        select(columns) {
          calls.push({ type: "select", columns });
          return query;
        },
        eq(column, value) {
          calls.push({ type: "eq", column, value });
          return query;
        },
        async maybeSingle() {
          if (fail?.load) return { data: null, error: fail.load };
          if (!storedRow) return { data: null, error: null };
          if (fail?.rowUserId && fail.rowUserId !== storedRow.user_id) return { data: null, error: null };
          return { data: { data: storedRow.data }, error: null };
        },
        async upsert(values, options) {
          calls.push({ type: "upsert", values, options });
          if (fail?.save) return { data: null, error: fail.save };
          storedRow = { user_id: values.user_id, data: values.data };
          return { data: null, error: null };
        }
      };
      return query;
    },
    async rpc(name) {
      calls.push({ type: "rpc", name });
      if (fail?.rpc) return { data: null, error: fail.rpc };
      return { data: null, error: null };
    }
  };

  return client;
}

async function withConfig(fn, config = {
  supabaseUrl: "https://demo.supabase.co",
  supabaseAnonKey: "sb_publishable_test_key"
}) {
  globalThis.window = {
    PANTRY_CONFIG: config,
    location: { origin: "http://localhost", pathname: "/index.html" }
  };
  try {
    return await fn();
  } finally {
    sessionStore.clear();
  }
}

const supabase = await import("../js/supabase.js");

test("dataByteSize matches the Postgres jsonb text size", () => {
  const data = { a: 1, b: [1, 2], c: { d: "x,y" } };
  assert.equal(supabase.dataByteSize(data), 40);
});

test("without config, session restore is null and storage fails config_missing", async () => {
  await withConfig(async () => {
    supabase.setClientForTesting(null);
    assert.equal(supabase.isConfigured(), false);
    assert.equal(await supabase.restoreSession(), null);
    await assert.rejects(() => supabase.saveData({}), (error) => error.code === "config_missing");
  }, {});
});

test("restoreSession maps the Supabase user and Google identity", async () => {
  await withConfig(async () => {
    supabase.setClientForTesting(createFake());
    const profile = await supabase.restoreSession();
    assert.deepEqual(profile, {
      sub: "user-uuid-1",
      name: "Test Cook",
      email: "cook@example.com",
      locale: "nl",
      googleSub: "google-sub-123"
    });
  });
});

test("Google sign-in redirects to the current page", async () => {
  await withConfig(async () => {
    const fake = createFake();
    supabase.setClientForTesting(fake);

    await supabase.signInWithGoogle();
    const call = fake.calls.find((item) => item.type === "signInWithOAuth");
    assert.equal(call.options.provider, "google");
    assert.equal(call.options.options.redirectTo, "http://localhost/index.html");
  });
});

test("a failed sign-in maps to auth_error", async () => {
  await withConfig(async () => {
    supabase.setClientForTesting(createFake({
      fail: { signIn: { message: "Provider not enabled", status: 400 } }
    }));

    await assert.rejects(() => supabase.signInWithGoogle(), (error) => error.code === "auth_error");
  });
});

test("a denied Google sign-in maps to auth_denied", async () => {
  await withConfig(async () => {
    supabase.setClientForTesting(createFake({
      fail: { signIn: { code: "access_denied", message: "User denied", status: 400 } }
    }));

    await assert.rejects(() => supabase.signInWithGoogle(), (error) => error.code === "auth_denied");
  });
});

test("redirect errors map a tester allowlist rejection and clean the URL", async () => {
  await withConfig(async () => {
    const replaced = [];
    window.location = {
      origin: "http://localhost",
      pathname: "/index.html",
      search: "?error=access_denied&error_code=unexpected_failure&error_description=This+Google+account+is+not+on+the+Pantry+tester+allowlist.&sb=callback",
      hash: ""
    };
    window.history = {
      state: { keep: true },
      replaceState(state, title, url) {
        replaced.push({ state, title, url });
      }
    };

    assert.deepEqual(supabase.consumeAuthRedirectError(), { code: "not_tester" });
    assert.deepEqual(replaced, [{ state: { keep: true }, title: "", url: "/index.html" }]);
  });
});

test("Supabase signup_disabled callback errors map to the tester rejection", async () => {
  await withConfig(async () => {
    window.location = {
      origin: "http://localhost",
      pathname: "/index.html",
      search: "?error=access_denied&error_code=signup_disabled&error_description=Signups+not+allowed+for+this+instance",
      hash: ""
    };
    window.history = { replaceState() {} };

    assert.deepEqual(supabase.consumeAuthRedirectError(), { code: "not_tester" });
  });
});

test("a genuine Google denial still maps to auth_denied", async () => {
  await withConfig(async () => {
    window.location = {
      origin: "http://localhost",
      pathname: "/index.html",
      search: "?error=access_denied&error_code=access_denied&error_description=User+denied+the+request",
      hash: ""
    };
    window.history = { replaceState() {} };

    assert.deepEqual(supabase.consumeAuthRedirectError(), { code: "auth_denied" });
  });
});

test("redirect errors in the hash map denial and ignore unrelated URLs", async () => {
  await withConfig(async () => {
    window.location = {
      origin: "http://localhost",
      pathname: "/index.html",
      search: "",
      hash: "#error=access_denied&error_description=User+denied"
    };
    window.history = { replaceState() {} };
    assert.deepEqual(supabase.consumeAuthRedirectError(), { code: "auth_denied" });

    let cleaned = false;
    window.location = { origin: "http://localhost", pathname: "/index.html", search: "?tab=profile", hash: "" };
    window.history = {
      replaceState() {
        cleaned = true;
      }
    };
    assert.equal(supabase.consumeAuthRedirectError(), null);
    assert.equal(cleaned, false);
  });
});

test("loadData and saveData use the signed-in user's row", async () => {
  await withConfig(async () => {
    const fake = createFake({ row: { user_id: USER.id, data: { version: 1, recipes: [] } } });
    supabase.setClientForTesting(fake);

    assert.deepEqual(await supabase.loadData(), { data: { version: 1, recipes: [] } });
    await supabase.saveData({ version: 1, recipes: [{ title: "Soup" }] });
    assert.deepEqual(fake.getRow(), {
      user_id: USER.id,
      data: { version: 1, recipes: [{ title: "Soup" }] }
    });
    const upsert = fake.calls.find((item) => item.type === "upsert");
    assert.deepEqual(upsert.options, { onConflict: "user_id" });
  });
});

test("storage errors are mapped to stable codes", async () => {
  await withConfig(async () => {
    supabase.setClientForTesting(createFake({ fail: { load: new TypeError("Failed to fetch") } }));
    await assert.rejects(() => supabase.loadData(), (error) => error.code === "network_error");

    supabase.setClientForTesting(createFake({
      fail: { load: { message: "JWT expired", status: 401 } }
    }));
    await assert.rejects(() => supabase.loadData(), (error) => error.code === "auth_expired");

    supabase.setClientForTesting(createFake({
      fail: { save: { message: "new row violates row-level security policy", code: "42501", status: 403 } }
    }));
    await assert.rejects(() => supabase.saveData({}), (error) => error.code === "permission_denied");
  });
});

test("signOut is device-local and deleteAccount calls the RPC then signs out", async () => {
  await withConfig(async () => {
    const fake = createFake();
    supabase.setClientForTesting(fake);

    await supabase.signOut();
    assert.deepEqual(fake.calls.filter((item) => item.type === "signOut"), [
      { type: "signOut", options: { scope: "local" } }
    ]);

    fake.calls.length = 0;
    await supabase.deleteAccount();
    assert.deepEqual(fake.calls.filter((item) => ["rpc", "signOut"].includes(item.type)), [
      { type: "rpc", name: "delete_my_account" },
      { type: "signOut", options: { scope: "local" } }
    ]);
  });
});

test("signOut still resolves when the local SDK call fails", async () => {
  await withConfig(async () => {
    const fake = createFake({ fail: { signOut: { message: "Failed to fetch" } } });
    supabase.setClientForTesting(fake);
    await supabase.signOut();
    assert.equal(fake.calls.filter((item) => item.type === "signOut").length, 1);
  });
});

test("an expired session is cleared locally during restore", async () => {
  await withConfig(async () => {
    const fake = createFake({
      fail: { session: { message: "JWT expired", status: 401 } }
    });
    supabase.setClientForTesting(fake);
    assert.equal(await supabase.restoreSession(), null);
    assert.ok(fake.calls.some((item) => item.type === "signOut"
      && item.options?.scope === "local"));
  });
});

test("saveData rejects documents above the 2 MiB limit before upload", async () => {
  await withConfig(async () => {
    const fake = createFake();
    supabase.setClientForTesting(fake);
    const huge = { version: 1, recipes: [], blob: "x".repeat(2 * 1024 * 1024 + 1) };
    await assert.rejects(() => supabase.saveData(huge), (error) => error.code === "data_too_large");
    assert.equal(fake.calls.some((item) => item.type === "upsert"), false);
  });
});
