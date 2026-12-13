/*
 * Pantry — shared in-memory state for the brainstorm tab.
 *
 * The object is mutable and shared across the focused brainstorm modules.
 * Nothing here is persisted; drafts and results live only while the tab is
 * mounted.
 */

export const state = {
  activeController: null,
  mountedRoot: null,
  wizardDraft: null, // { step, answers, mode } while the wizard is open
  pendingResult: null,
  pendingReauthAnswers: null,
  retryTimer: null,
  aiNoticeAccepted: false, // shown once per sign-in, memory only
  aiNoticeOpen: false,
  noticeContinue: null
};

export function stopRetryTimer() {
  if (state.retryTimer === null) return;
  window.clearInterval(state.retryTimer);
  state.retryTimer = null;
}
