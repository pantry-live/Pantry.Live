/*
 * Pantry: Brainstorm tab view.
 *
 * Built-in AI: the user signs in with Google and the Worker generates the
 * recipe. Without AI, the wizard builds a prompt to copy into an AI chat and
 * parses the reply that is pasted back.
 */

import { getLanguage, t } from "../i18n.js";
import { escapeHtml, openModal } from "../ui.js";
import { openPrivacyModal } from "../legal-loader.js";
import { clearAiSession, hasAiSession, onAiSessionChange } from "../ai-auth.js";
import { state, stopRetryTimer } from "./brainstorm-state.js";
import { renderModeChoice, renderReady } from "./brainstorm-home.js";
import { openWizard } from "./brainstorm-wizard.js";
import { renderPrompt } from "./brainstorm-prompt-view.js";
import { renderLoading, renderResult } from "./brainstorm-result.js";
import { runGeneration } from "./brainstorm-run.js";

function showAiNotice(onContinue) {
  if (onContinue) state.noticeContinue = onContinue;
  if (state.aiNoticeOpen) return;

  state.aiNoticeOpen = true;
  const modal = openModal({
    title: t("brainstorm.aiNoticeTitle"),
    body: `
      <p>${escapeHtml(t("brainstorm.aiNoticeBody"))}</p>
      <p><strong>${escapeHtml(t("brainstorm.aiNoticeDisclaimer"))}</strong></p>
      <p>
        <button class="privacy-inline-link" type="button" data-ai-privacy>
          ${escapeHtml(t("privacy.openFullPolicy"))}
        </button>
      </p>
    `,
    closable: false,
    onClose: () => {
      state.aiNoticeOpen = false;
      state.noticeContinue = null;
    },
    actions: [
      {
        label: t("brainstorm.aiNoticeCancel"),
        variant: "secondary",
        onClick: () => {
          state.noticeContinue = null;
          state.pendingReauthAnswers = null;
          clearAiSession(); // Signs out of built-in AI; the listener above redraws the tab.
        }
      },
      {
        label: t("brainstorm.aiNoticeContinue"),
        onClick: () => {
          state.aiNoticeAccepted = true;
          const next = state.noticeContinue;
          state.noticeContinue = null;
          next?.();
        }
      }
    ]
  });

  modal.body?.querySelector("[data-ai-privacy]")?.addEventListener("click", () => {
    const resume = state.noticeContinue;

    // Close the notice before opening the policy so only one modal traps focus.
    modal.close();
    openPrivacyModal(getLanguage(), {
      onClose: () => {
        state.aiNoticeOpen = false;
        showAiNotice(resume || undefined);
      }
    });
  });
}

onAiSessionChange((signedIn) => {
  if (!signedIn) {
    state.aiNoticeAccepted = false;
    state.pendingReauthAnswers = null;
  }

  // A sign-in from the expired-session error resumes the same generation.
  if (signedIn && state.pendingReauthAnswers) {
    const answers = state.pendingReauthAnswers;

    const resume = () => {
      state.pendingReauthAnswers = null;
      if (state.mountedRoot?.isConnected) {
        runGeneration(state.mountedRoot, answers, resultCtx);
      }
    };

    if (!state.aiNoticeAccepted) {
      if (state.mountedRoot?.isConnected) showAiNotice(resume);
      return;
    }

    resume();
    return;
  }

  // Re-draw when the user signs in or out for AI.
  if (state.mountedRoot && !state.activeController) render(state.mountedRoot);

  if (signedIn && !state.aiNoticeAccepted && !state.aiNoticeOpen && state.mountedRoot?.isConnected) {
    showAiNotice();
  }
});

export function render(root) {
  state.mountedRoot = root;
  stopRetryTimer();
  state.pendingReauthAnswers = null;

  if (!hasAiSession()) {
    renderModeChoice(root, homeCtx);
    return;
  }

  if (state.activeController) {
    renderLoading(root, state.activeController, resultCtx);
  } else if (state.pendingResult) {
    renderResult(root, state.pendingResult.answers, state.pendingResult.recipe, resultCtx);
  } else if (state.wizardDraft) {
    openWizard(
      root,
      state.wizardDraft.answers,
      state.wizardDraft.mode,
      state.wizardDraft.step,
      wizardCtx
    );
  } else {
    renderReady(root, homeCtx);
  }
}

function renderHome(root) {
  stopRetryTimer();
  state.pendingReauthAnswers = null;

  if (!hasAiSession()) renderModeChoice(root, homeCtx);
  else renderReady(root, homeCtx);
}

const resultCtx = {
  renderHome,
  openWizard: (root, answers, mode, step) => openWizard(root, answers, mode, step, wizardCtx),
  renderPrompt: (root, answers) => renderPrompt(root, answers, promptCtx),
  runGeneration: (root, answers) => runGeneration(root, answers, resultCtx)
};

const wizardCtx = {
  renderHome,
  renderPrompt: (root, answers) => renderPrompt(root, answers, promptCtx),
  runGeneration: (root, answers) => runGeneration(root, answers, resultCtx)
};

const promptCtx = {
  renderHome,
  openWizard: (root, answers, mode, step) => openWizard(root, answers, mode, step, wizardCtx)
};

const homeCtx = {
  openWizard: (root, answers, mode, step) => openWizard(root, answers, mode, step, wizardCtx)
};
