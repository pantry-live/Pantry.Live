/*
 * Pantry — built-in AI generation runner.
 */

import { generateRecipe } from "../brainstorm-api.js";
import { hasAiSession } from "../ai-auth.js";
import * as store from "../store.js";
import { state, stopRetryTimer } from "./brainstorm-state.js";
import { renderGenerationError, renderLoading, renderResult } from "./brainstorm-result.js";

export async function runGeneration(root, answers, ctx) {
  stopRetryTimer();
  if (state.activeController) return;

  if (!hasAiSession()) {
    renderGenerationError(root, answers, { code: "invalidKey" }, ctx);
    return;
  }

  const controller = new AbortController();
  state.activeController = controller;
  renderLoading(root, controller, ctx);

  try {
    const recipe = await generateRecipe(answers, store.getCategories(), {
      signal: controller.signal
    });
    if (controller.signal.aborted) return;
    state.pendingResult = { answers, recipe };
    if (state.mountedRoot?.isConnected) renderResult(state.mountedRoot, answers, recipe, ctx);
  } catch (error) {
    if (controller.signal.aborted || error?.code === "aborted") return;
    if (state.activeController === controller) state.activeController = null;
    if (state.mountedRoot?.isConnected) {
      renderGenerationError(state.mountedRoot, answers, error, ctx);
    }
  } finally {
    if (state.activeController === controller) state.activeController = null;
  }
}
