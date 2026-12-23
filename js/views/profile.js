/*
 * Pantry — profile hub: account, your data, Brainstorm, and Settings.
 */

import * as auth from "../auth.js";
import * as store from "../store.js";
import * as drive from "../drive.js";
import * as supabase from "../supabase.js";
import { escapeHtml, icon, confirmDialog, toast } from "../ui.js";
import { t } from "../i18n.js";
import { exportRecipes } from "../exchange.js";
import { importFile } from "../importer.js";
import { hasConnection } from "../brainstorm-api.js";
import { clearAiSession } from "../ai-auth.js";

const DELETE_DATA_ENABLED = false;

export function render(root, ctx) {
  ctx.setBack(() => ctx.closeScreen());

  const brainstormConnected = hasConnection();
  const canDeleteAccount = store.getMode() === "supabase";

  root.innerHTML = `
    <div class="page-header">
      <div class="page-header__leading">
        <button class="icon-button icon-button--small" type="button" data-action="back"
          aria-label="${escapeHtml(t("common.back"))}">
          ${icon("back")}
        </button>
        <h1 class="page-title">${escapeHtml(t("profile.title"))}</h1>
      </div>
    </div>

    <div class="settings">
      ${accountHtml()}

      <section class="settings-card" aria-label="${escapeHtml(t("settings.brainstormTitle"))}"
        ${brainstormConnected ? `data-action="disconnect-brainstorm" role="button" tabindex="0"` : ""}>
        <div class="settings-row" style="position: relative; padding-right: 6rem;">
          <span class="badge${brainstormConnected ? " badge--connected" : ""}"
            style="position: absolute; top: 12px; right: 2px;">
            ${escapeHtml(t(brainstormConnected
              ? "settings.brainstormConnected"
              : "settings.brainstormNotConnected"))}
          </span>
          <span class="settings-row__text">
            <span class="settings-row__title">${escapeHtml(t("settings.brainstormTitle"))}</span>
            <span class="settings-row__desc">
              ${escapeHtml(t(brainstormConnected
                ? "settings.brainstormConnectedHint"
                : "settings.brainstormNotConnectedHint"))}
            </span>
              ${brainstormConnected ? `
              <span class="settings-row--danger" style="display: block; margin-top: 8px;">
                <span class="settings-row__title">${escapeHtml(t("settings.disconnectBrainstorm"))}</span>
              </span>
            ` : ""}
          </span>
        </div>
      </section>

      <div class="settings-tiles">
        <button class="settings-tile" type="button" data-action="import">
          <span class="settings-tile__icon" aria-hidden="true">${icon("download")}</span>
          <span class="settings-tile__title">${escapeHtml(t("settings.importTitle"))}</span>
          <span class="settings-tile__desc">${escapeHtml(t("settings.importHint"))}</span>
        </button>
        <button class="settings-tile" type="button" data-action="export">
          <span class="settings-tile__icon" aria-hidden="true">${icon("upload")}</span>
          <span class="settings-tile__title">${escapeHtml(t("settings.exportTitle"))}</span>
          <span class="settings-tile__desc">${escapeHtml(t("settings.exportHint"))}</span>
        </button>
      </div>

      <div class="settings-pair">
        <section class="settings-card" aria-label="${escapeHtml(t("profile.dataTitle"))}">
          <button
            class="settings-row settings-row--button settings-row--danger"
            type="button"
            data-action="delete-data"
            ${canDeleteAccount || DELETE_DATA_ENABLED ? "" : 'disabled aria-disabled="true"'}>
            <span class="settings-row__text">
              <span class="settings-row__title">${escapeHtml(t(canDeleteAccount
                ? "profile.deleteAccount"
                : "profile.deleteData"))}</span>
              ${canDeleteAccount || DELETE_DATA_ENABLED ? "" : `
                <span class="settings-row__desc">${escapeHtml(t("profile.deleteDataSoon"))}</span>
              `}
            </span>
            <span class="settings-row__control" aria-hidden="true">${icon("trash")}</span>
          </button>
        </section>

        <section class="settings-card" aria-label="${escapeHtml(t("profile.settingsRow"))}">
          <button class="settings-row settings-row--button" type="button" data-action="open-settings">
            <span class="settings-row__text">
              <span class="settings-row__title">${escapeHtml(t("profile.settingsRow"))}</span>
            </span>
            <span class="settings-row__control" aria-hidden="true">${icon("gear")}</span>
          </button>
        </section>
      </div>
    </div>
  `;

  root.addEventListener("click", (event) => {
    const action = event.target.closest("[data-action]")?.dataset.action;

    if (action === "back") {
      ctx.closeScreen();
    } else if (action === "open-settings") {
      ctx.openScreen("settings");
    } else if (action === "disconnect-brainstorm") {
      handleDisconnectBrainstorm(ctx);
    } else if (action === "import-drive") {
      handleMoveToSupabase(event.target.closest("[data-action]"));
    } else if (action === "import") {
      handleImport();
    } else if (action === "export") {
      handleExport();
    } else if (action === "delete-data" && (canDeleteAccount || DELETE_DATA_ENABLED)) {
      if (canDeleteAccount) handleDeleteAccount(ctx);
      else handleDeleteData(ctx);
    }
  });

  bindAccountActions(root, ctx);
}

async function handleDisconnectBrainstorm(ctx) {
  const confirmed = await confirmDialog({
    title: t("settings.disconnectBrainstormTitle"),
    message: t("settings.disconnectBrainstormText"),
    confirmLabel: t("settings.disconnectBrainstorm"),
    cancelLabel: t("common.cancel"),
    danger: true
  });

  if (!confirmed) return;

  clearAiSession();
  toast(t("settings.brainstormDisconnected"));
  ctx.rerender();
}

function handleExport() {
  const recipes = store.getRecipes();
  if (!recipes.length) {
    toast(t("settings.exportEmpty"));
    return;
  }

  try {
    exportRecipes(recipes);
    toast(t("settings.exportDone"), "success");
  } catch (error) {
    console.error(error);
    toast(t("common.error"), "error");
  }
}

function handleImport() {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".zip,.txt,application/zip,text/plain";

  input.addEventListener("change", async () => {
    const file = input.files?.[0];
    if (!file) return;

    try {
      const result = await importFile(file);
      if (!result.imported) {
        toast(t("settings.importNone"), "error");
        return;
      }
      toast(
        t("settings.importDone", { count: result.imported, skipped: result.skipped }),
        "success"
      );
    } catch (error) {
      console.error(error);
      toast(t("settings.importError"), "error");
    }
  });

  input.click();
}

async function handleDeleteData(ctx) {
  const confirmed = await confirmDialog({
    title: t("profile.deleteDataTitle"),
    message: t("profile.deleteDataText"),
    confirmLabel: t("profile.deleteData"),
    cancelLabel: t("common.cancel"),
    danger: true
  });

  if (!confirmed) return;

  try {
    if (store.getMode() === "drive") {
      const config = auth.getConfig();
      await drive.deleteDataFile({
        folderName: config.driveFolderName,
        fileName: config.driveFileName
      });
      store.clearLocalData();
      await ctx.signOut();
    } else {
      store.clearLocalData();
      ctx.rerender();
    }

    toast(t("profile.deleteDataDone"), "success");
  } catch (error) {
    console.error(error);
    toast(t("profile.deleteDataError"), "error");
  }
}

async function handleDeleteAccount(ctx) {
  const confirmed = await confirmDialog({
    title: t("profile.deleteAccountTitle"),
    message: t("profile.deleteAccountText"),
    confirmLabel: t("profile.deleteAccount"),
    cancelLabel: t("common.cancel"),
    danger: true
  });

  if (!confirmed) return;

  try {
    await supabase.deleteAccount();
    store.clearLocalData();
    ctx.updateChrome();
    ctx.rerender();
    toast(t("profile.deleteAccountDone"), "success");
  } catch (error) {
    console.error(error);
    toast(t("profile.deleteAccountError"), "error");
  }
}

function supabaseAuthMessage(error) {
  switch (error?.code) {
    case "config_missing":
      return t("splash.configMissing");
    case "auth_denied":
      return t("errors.authDenied");
    case "network_error":
      return t("errors.network");
    default:
      return t("errors.authFailed");
  }
}

async function handleSupabaseSignIn(button) {
  if (button?.disabled) return;
  if (button) button.disabled = true;

  try {
    await supabase.signInWithGoogle("signin");
  } catch (error) {
    console.error(error);
    toast(supabaseAuthMessage(error), "error");
  } finally {
    if (button?.isConnected) button.disabled = false;
  }
}

async function handleMoveToSupabase(button) {
  if (button?.disabled) return;
  if (button) button.disabled = true;

  try {
    const saved = await store.flush();
    if (!saved) {
      toast(t("profile.moveNeedsSave"), "error");
      return;
    }
    await supabase.signInWithGoogle("import-drive");
  } catch (error) {
    console.error(error);
    toast(supabaseAuthMessage(error), "error");
  } finally {
    if (button?.isConnected) button.disabled = false;
  }
}

function accountLabel(name, badge, hint, actionTitle, { danger = false } = {}) {
  return `
    <button class="settings-row settings-row--button account-row${danger ? " settings-row--danger" : ""}"
      type="button" data-action="${actionTitle.action}">
      <span class="settings-row__text">
        <span class="account-name">
          ${icon("user")}
          <span>${escapeHtml(name)}</span>
          <span class="badge">${escapeHtml(badge)}</span>
        </span>
        <span class="settings-row__desc">${escapeHtml(hint)}</span>
        <span class="settings-row__title">${escapeHtml(actionTitle.label)}</span>
      </span>
    </button>
  `;
}

function supabaseAccountHtml(profile) {
  const name = profile?.name || profile?.email || t("profile.accountName");
  const hint = profile?.email && profile.email !== name
    ? `${profile.email} · ${t("profile.supabaseHint")}`
    : t("profile.supabaseHint");

  return `
    <section class="settings-card" aria-label="${escapeHtml(t("profile.title"))}">
      ${accountLabel(name, t("profile.supabaseBadge"), hint, {
        action: "sign-out",
        label: t("profile.signOut")
      })}
    </section>
  `;
}

function driveAccountHtml(supabaseEnabled) {
  const profile = auth.getProfile();
  const name = profile?.name || t("profile.googleAccount");

  return `
    <section class="settings-card" aria-label="${escapeHtml(t("profile.title"))}">
      ${accountLabel(name, t("profile.driveBadge"), t("profile.driveHint"), {
        action: "sign-out",
        label: t("profile.signOut")
      }, { danger: true })}
      ${supabaseEnabled ? `
        <button class="settings-row settings-row--button" type="button" data-action="import-drive">
          <span class="settings-row__text">
            <span class="settings-row__title">${escapeHtml(t("profile.moveToSupabase"))}</span>
            <span class="settings-row__desc">${escapeHtml(t("profile.moveToSupabaseHint"))}</span>
          </span>
          <span class="settings-row__control" aria-hidden="true">${icon("arrow-right")}</span>
        </button>
      ` : ""}
    </section>
  `;
}

function guestAccountHtml(supabaseEnabled) {
  if (!supabaseEnabled) {
    return `
      <section class="settings-card" aria-label="${escapeHtml(t("profile.title"))}">
        ${accountLabel(t("profile.guestName"), t("profile.guestBadge"), t("profile.guestHint"), {
          action: "sign-in",
          label: t("profile.signIn")
        })}
      </section>
    `;
  }

  return `
    <section class="settings-card" aria-label="${escapeHtml(t("profile.title"))}">
      ${accountLabel(t("profile.guestName"), t("profile.guestBadge"), t("profile.guestHint"), {
        action: "supabase-sign-in",
        label: t("profile.signIn")
      })}
      <button class="settings-row settings-row--button" type="button" data-action="drive-sign-in">
        <span class="settings-row__text">
          <span class="settings-row__title">${escapeHtml(t("profile.driveSignIn"))}</span>
          <span class="settings-row__desc">${escapeHtml(t("profile.driveSignInHint"))}</span>
        </span>
        <span class="settings-row__control" aria-hidden="true">${icon("arrow-right")}</span>
      </button>
    </section>
  `;
}

export function accountHtml() {
  const mode = store.getMode();
  const supabaseEnabled = store.isSupabaseEnabled();

  if (mode === "supabase") return supabaseAccountHtml(store.getProfile());
  if (mode === "drive") return driveAccountHtml(supabaseEnabled);
  return guestAccountHtml(supabaseEnabled);
}

/** Wires the sign-in and sign-out buttons inside a root element. */
export function bindAccountActions(root, ctx) {
  root.addEventListener("click", async (event) => {
    const action = event.target.closest("[data-action]")?.dataset.action;

    if (action === "sign-out") {
      handleSignOut(ctx);
    } else if (action === "supabase-sign-in") {
      await handleSupabaseSignIn(event.target.closest("[data-action]"));
    } else if (action === "drive-sign-in" || action === "sign-in") {
      await handleSignIn(event.target.closest("[data-action]"), ctx);
    }
  });
}

async function handleSignIn(button, ctx) {
  if (button?.disabled) return;
  if (button) button.disabled = true;

  try {
    const session = await auth.signIn();
    const result = await store.login(session.profile);

    ctx.updateChrome();
    ctx.rerender();

    if (result.saved) toast(t("profile.signedIn"), "success");
    else toast(t("profile.signedInUnsaved"), "error");
  } catch (error) {
    console.error(error);

    switch (error?.code) {
      case "auth_denied":
      case "popup_closed":
        toast(t("errors.authDenied"), "error");
        break;
      case "config_missing":
        toast(t("splash.configMissing"), "error");
        break;
      case "gis_unavailable":
        toast(t("splash.gisUnavailable"), "error");
        break;
      default:
        toast(t("errors.authFailed"), "error");
    }
  } finally {
    if (button?.isConnected) button.disabled = false;
  }
}

async function handleSignOut(ctx) {
  const isSupabase = store.getMode() === "supabase";
  const confirmed = await confirmDialog({
    title: t("profile.signOutTitle"),
    message: t(isSupabase ? "profile.signOutAccountText" : "profile.signOutText"),
    confirmLabel: t("profile.signOut"),
    cancelLabel: t("common.cancel"),
    danger: true
  });

  if (!confirmed) return;

  await ctx.signOut();
}