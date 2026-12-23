/*
 * Pantry — bootstrap, authentication gate, navigation, and shared chrome.
 */

import * as auth from "./auth.js";
import * as drive from "./drive.js";
import * as store from "./store.js";
import * as supabase from "./supabase.js";
import * as cookingView from "./views/cooking.js";
import * as shoppingView from "./views/shopping.js";
import * as brainstormView from "./views/brainstorm.js";
import * as profileView from "./views/profile.js";
import * as settingsView from "./views/settings.js";
import { runOnboarding, showTutorial } from "./onboarding.js";
import { detectLanguage, setLanguage, t } from "./i18n.js";
import { escapeHtml, icon, openModal, confirmDialog, toast } from "./ui.js";
import { releaseWakeLock } from "./wakelock.js";

localStorage.removeItem("pantry_gemini_api_key");

const VIEWS = {
  cooking: cookingView,
  shopping: shoppingView,
  brainstorm: brainstormView
};

const SCREENS = {
  profile: profileView,
  settings: settingsView
};

const INTRO_START_DELAY = 300;
const INTRO_CHAR_DELAY = 90;
const INTRO_PAUSE = 400;
const SPLASH_SLOGAN = "From pantry\nto plate";
const SESSION_OPEN_KEY = "pantry_session_open";

const elements = {
  splash: document.getElementById("splash"),
  splashButton: document.getElementById("splash-button"),
  splashWarning: document.getElementById("splash-warning"),
  introTyped: document.querySelector('[data-ref="intro-typed"]'),
  app: document.getElementById("app"),
  view: document.getElementById("view"),
  homeButton: document.getElementById("header-home"),
  profileButton: document.getElementById("open-profile"),
  tabbar: document.querySelector(".tabbar"),
  tabButtons: [...document.querySelectorAll("[data-tab]")]
};

let currentTab = "cooking";
let currentScreen = "tab";
let activeCleanup = null;
let backHandler = null;
let busy = false;
let reauthOpen = false;
let offlineNotified = false;
let signingOut = false;

const ctx = {
  navigate(tab) {
    showTab(tab);
  },
  openScreen,
  closeScreen() {
    showTab(currentTab);
  },
  setBack(handler) {
    setBackHandler(handler);
  },
  rerender() {
    mountCurrent();
  },
  updateChrome() {
    applyChrome();
  },
  showTutorial,
  signOut: performSignOut
};

/* ------------------------------ Splash ---------------------------------- */

function setSplashWarning(message) {
  if (!elements.splashWarning) return;
  elements.splashWarning.textContent = message || "";
  elements.splashWarning.hidden = !message;
}

function setSplashDisabled(disabled) {
  if (elements.splashButton) elements.splashButton.disabled = disabled;
}

function readSessionOpen() {
  try {
    return sessionStorage.getItem(SESSION_OPEN_KEY) === "1";
  } catch {
    return false;
  }
}

function writeSessionOpen() {
  try {
    sessionStorage.setItem(SESSION_OPEN_KEY, "1");
  } catch {
    /* Storage can be blocked; the splash still works. */
  }
}

function showSplashStatic({ ready = true } = {}) {
  elements.introTyped.textContent = SPLASH_SLOGAN;
  setSplashDisabled(!ready);
}

function startIntro() {
  const text = SPLASH_SLOGAN;
  elements.introTyped.textContent = "";
  setSplashDisabled(true);

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduceMotion) {
    showSplashStatic();
    return;
  }

  let index = 0;
  const step = () => {
    index += 1;
    elements.introTyped.textContent = text.slice(0, index);
    if (index < text.length) {
      window.setTimeout(step, INTRO_CHAR_DELAY);
      return;
    }
    window.setTimeout(() => {
      setSplashDisabled(false);
    }, INTRO_PAUSE);
  };
  window.setTimeout(step, INTRO_START_DELAY);
}

/** Load Google Identity Services in the background. Guest mode never waits for it. */
async function prepareAuth() {
  try {
    await auth.init();
  } catch {
    /* Sign-in reports its own error from Profile. */
  }
}

function splashErrorMessage(error) {
  switch (error?.code) {
    case "auth_denied":
    case "popup_closed":
      return t("errors.authDenied");
    case "config_missing":
      return t("splash.configMissing");
    case "gis_unavailable":
      return t("splash.gisUnavailable");
    case "network_error":
      return t("errors.network");
    default:
      return t("errors.authFailed");
  }
}

/** Prefer an active Supabase session, then Google Drive, then local mode. */
async function resolveSession() {
  const driveSession = auth.restoreExistingSession();
  const driveProfile = driveSession?.profile || null;

  if (supabase.isConfigured()) {
    const profile = await supabase.restoreSession();
    if (profile) return { profile, mode: "supabase" };
  }

  return driveProfile
    ? { profile: driveProfile, mode: "drive" }
    : { profile: null, mode: "guest" };
}

async function handleSplashClick() {
  if (busy) return;

  busy = true;
  setSplashDisabled(true);
  setSplashWarning("");

  try {
    const session = await resolveSession();
    if (!(await openApp(session.profile, session.mode))) return;
  } catch (error) {
    console.error(error);
    setSplashWarning(splashErrorMessage(error));
  } finally {
    busy = false;
    if (elements.splash && !elements.splash.hidden) {
      setSplashDisabled(false);
    }
  }
}

/* ----------------------------- App entry -------------------------------- */

function importErrorMessage(code) {
  if (code === "account_mismatch") return t("profile.importAccountMismatch");
  if (code === "no_drive_data") return t("profile.importNoData");
  return t("profile.importFailed");
}

function announceAccountResult(result) {
  if (result?.signedIn) toast(t("profile.signedIn"), "success");

  if (result?.importSummary) {
    toast(t("profile.importDone", result.importSummary), "success");
  }

  if (result?.importError) {
    toast(importErrorMessage(result.importError), "error");
  }
}

async function openApp(profile, mode = "") {
  setSplashDisabled(true);

  const detectedLocale = profile?.locale || auth.getLocale();
  const detectedLanguage = detectLanguage(detectedLocale);

  let result = null;
  try {
    if (profile) drive.resetCache();
    result = await store.init({ profile, detectedLanguage, mode });
  } catch (error) {
    console.error(error);

    if (error?.code === "auth_expired") auth.expireSession();

    elements.app.hidden = true;
    elements.splash.hidden = false;

    const message = error?.code === "auth_expired"
      ? t("errors.sessionExpired")
      : error?.code === "invalid_json"
        ? t("errors.storageCorrupt")
        : mode === "supabase"
          ? error?.code === "network_error"
            ? t("errors.network")
            : t("errors.accountLoad")
          : profile
            ? t("errors.driveLoad")
            : t("errors.unknownError");

    setSplashWarning(message);
    return false;
  }

  elements.splash.hidden = true;
  elements.app.hidden = false;
  elements.view.innerHTML = "";
  applyChrome();
  showTab("cooking");
  announceAccountResult(result);

  try {
    await runOnboarding({
      detectedLanguage,
      detectedLocale,
      onNavigate(tab) {
        showTab(tab);
      },
      onLanguageChanged() {
        applyChrome();
        mountCurrent();
      }
    });
  } catch (error) {
    console.error(error);
  }

  return true;
}

/* ----------------------------- Navigation ------------------------------- */

function setBackHandler(handler) {
  backHandler = handler;
}

function updateActiveTab() {
  for (const button of elements.tabButtons) {
    const active = button.dataset.tab === currentTab;
    button.classList.toggle("is-active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  }
}

function showTab(tab) {
  if (!VIEWS[tab]) return;

  currentTab = tab;
  currentScreen = "tab";
  mountCurrent();
  updateActiveTab();
  applyChrome();
}

function openScreen(name) {
  if (!SCREENS[name]) return;
  if (!store.getData()) return;

  currentScreen = name;
  mountCurrent();
  updateActiveTab();
  applyChrome();
}

function mountCurrent() {
  if (!elements.view) return;

  if (activeCleanup) {
    try {
      activeCleanup();
    } catch (error) {
      console.error(error);
    }
    activeCleanup = null;
  }

  setBackHandler(null);
  elements.view.innerHTML = "";

  const content = document.createElement("div");
  content.className = "page";
  elements.view.append(content);

  const module = SCREENS[currentScreen] || VIEWS[currentTab];

  try {
    activeCleanup = module.render(content, ctx) || null;
  } catch (error) {
    console.error(error);
    content.innerHTML = `
      <div class="error-card">
        <div class="error-card__title">${escapeHtml(t("common.error"))}</div>
        <p class="error-card__text">${escapeHtml(t("errors.unknownError"))}</p>
      </div>
    `;
  }

  updateOfflineBanner();
}

function applyChrome() {
  document.querySelectorAll("[data-nav-label]").forEach((element) => {
    element.textContent = t(`nav.${element.dataset.navLabel}`);
  });

  elements.tabbar?.setAttribute("aria-label", t("nav.main"));
  elements.profileButton?.setAttribute("aria-label", t("nav.profile"));

  if (elements.app?.hidden) {
    document.title = "Pantry";
  } else {
    const label = SCREENS[currentScreen]
      ? t(`nav.${currentScreen}`)
      : t(`nav.${currentTab}`);
    document.title = `${label} · Pantry`;
  }
}

/* ------------------------------ Offline --------------------------------- */

function updateOfflineBanner() {
  if (!elements.view) return;

  const banner = elements.view.querySelector(".offline-banner");
  const offline = store.isOffline();

  if (!offline) {
    banner?.remove();
    offlineNotified = false;
    return;
  }

  if (banner) {
    const label = banner.querySelector("span");
    if (label) label.textContent = t("common.offline");
    return;
  }

  const element = document.createElement("div");
  element.className = "offline-banner";
  element.innerHTML = `${icon("refresh")}<span>${escapeHtml(t("common.offline"))}</span>`;
  elements.view.prepend(element);
}

function handleStoreEvent(event) {
  if (!event) return;

  if (event.type === "saved") {
    updateOfflineBanner();
    return;
  }

  if (event.type === "save-error") {
    updateOfflineBanner();

    if (store.getMode() === "guest") {
      if (!offlineNotified) {
        offlineNotified = true;
        toast(t("errors.localSave"), "error");
      }
      return;
    }

    if (!offlineNotified) {
      offlineNotified = true;
      toast(t("common.savedLocally"), "error");
    }

    if (event.error?.code === "auth_expired") handleSessionExpired();
    return;
  }

  if (event.type === "auth-expired") {
    handleSessionExpired();
    return;
  }

  if (event.type === "language") {
    applyChrome();
    updateOfflineBanner();
  }
}

function handleSessionExpired() {
  if (reauthOpen || signingOut) return;
  reauthOpen = true;

  openModal({
    title: t("common.sessionExpired"),
    body: `<p>${escapeHtml(t("errors.sessionExpired"))}</p>`,
    onClose() {
      reauthOpen = false;
    },
    actions: [
      {
        label: t("common.cancel"),
        variant: "secondary"
      },
      {
        label: t("common.reauthenticate"),
        onClick: async () => {
          try {
            if (store.getMode() === "supabase") {
              await supabase.signInWithGoogle("signin");
              return false;
            }
            auth.expireSession();
            await auth.signIn();
            store.retrySave();
            return true;
          } catch (error) {
            toast(splashErrorMessage(error), "error");
            return false;
          }
        }
      }
    ]
  });
}

/* ----------------------------- Sign out --------------------------------- */

async function performSignOut() {
  if (busy) return;
  busy = true;
  signingOut = true;

  try {
    const saved = await store.flush();

    if (!saved) {
      const signOutAnyway = await confirmDialog({
        title: t("settings.signOutUnsavedTitle"),
        message: t("settings.signOutUnsavedText"),
        confirmLabel: t("settings.signOutAnyway"),
        cancelLabel: t("settings.staySignedIn"),
        danger: true
      });

      if (!signOutAnyway) return;
    }

    if (activeCleanup) {
      try {
        activeCleanup();
      } catch (error) {
        console.error(error);
      }
      activeCleanup = null;
    }

    cookingView.reset?.();
    if (store.getMode() === "supabase") await supabase.signOut();
    else await auth.signOut();
    store.destroy();
    drive.resetCache();
    await releaseWakeLock();

    setBackHandler(null);
    offlineNotified = false;
    setSplashWarning("");

    const opened = await openApp(null);
    if (!opened) {
      elements.view.innerHTML = "";
      elements.app.hidden = true;
      elements.splash.hidden = false;
      showSplashStatic();
    }

    applyChrome();
    toast(t("settings.signedOut"));
  } catch (error) {
    console.error(error);
    toast(t("common.error"), "error");
  } finally {
    signingOut = false;
    busy = false;
  }
}

/* ------------------------------- Boot ----------------------------------- */

function bindEvents() {
  elements.splashButton?.addEventListener("click", handleSplashClick);

  elements.homeButton?.addEventListener("click", () => {
    showTab("cooking");
  });

  elements.profileButton?.addEventListener("click", () => openScreen("profile"));

  for (const button of elements.tabButtons) {
    button.addEventListener("click", () => showTab(button.dataset.tab));
  }

  window.addEventListener("online", () => {
    updateOfflineBanner();
    store.retrySave();
  });

  window.addEventListener("pagehide", () => {
    store.flush().catch(() => {});
  });

  store.subscribe(handleStoreEvent);
}

async function boot() {
  setLanguage(detectLanguage(navigator.language));
  applyChrome();
  setSplashWarning("");

  const wasOpen = readSessionOpen();
  writeSessionOpen();

  bindEvents();
  bindKeyboardState();
  prepareAuth();

  const session = await resolveSession();
  if (wasOpen && (session.profile || store.hasLocalData())) {
    showSplashStatic({ ready: false });
    const opened = await openApp(session.profile, session.mode);
    if (!opened) setSplashDisabled(false);
    return;
  }

  startIntro();
}

const EDITABLE = "input, textarea, select, [contenteditable='true']";
let keyboardTimer = null;

function updateKeyboardState() {
  const active = document.activeElement;
  const editing = active && active.matches?.(EDITABLE);
  document.body.classList.toggle("keyboard-open", Boolean(editing));
}

function bindKeyboardState() {
  document.addEventListener("focusin", (event) => {
    clearTimeout(keyboardTimer);
    if (event.target.matches?.(EDITABLE)) {
      document.body.classList.add("keyboard-open");
    }
  });

  document.addEventListener("focusout", () => {
    clearTimeout(keyboardTimer);
    keyboardTimer = setTimeout(updateKeyboardState, 150);
  });
  
  const observer = new MutationObserver(() => {
    if (!document.body.classList.contains("keyboard-open")) return;
    clearTimeout(keyboardTimer);
    keyboardTimer = setTimeout(updateKeyboardState, 150);
  });
  observer.observe(document.body, { childList: true, subtree: true });
}

boot();