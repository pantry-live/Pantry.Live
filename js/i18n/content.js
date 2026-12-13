/*
 * Pantry — onboarding, manual, and voice-command content.
 */

import { getLanguage, normalizeLanguage } from "./state.js";

const VOICE_COMMANDS = {
  nl: ["volgende", "verder", "ga door", "klaar"],
  en: ["next", "continue", "forward", "done"],
  de: ["weiter", "nächste", "fortfahren", "fertig",]
};

const BACK_COMMANDS = {
  nl: ["vorige", "terug", "ga terug"],
  en: ["back", "previous", "go back"],
  de: ["zurück", "vorher", "gehe zurück"]
};

const TUTORIAL_STEPS = [
  { icon: "pot", title: "tutorial.step1Title", text: "tutorial.step1Text" },
  { icon: "user", title: "tutorial.step2Title", text: "tutorial.step2Text" },
  { icon: "play", title: "tutorial.step3Title", text: "tutorial.step3Text" },
  { icon: "hat", title: "tutorial.step4Title", text: "tutorial.step4Text" }
];

const MANUAL_SECTIONS = [
  { id: "intro", title: "manual.introTitle", body: "manual.introBody" },
  { id: "start", title: "manual.startTitle", body: "manual.startBody" },
  { id: "data", title: "manual.dataTitle", body: "manual.dataBody" },
  { id: "recipes", title: "manual.recipesTitle", body: "manual.recipesBody" },
  { id: "servings", title: "manual.servingsTitle", body: "manual.servingsBody" },
  { id: "cooking", title: "manual.cookingTitle", body: "manual.cookingBody" },
  { id: "voice", title: "manual.voiceTitle", body: "manual.voiceBody" },
  { id: "language", title: "manual.languageTitle", body: "manual.languageBody" },
  { id: "shopping", title: "manual.shoppingTitle", body: "manual.shoppingBody" },
  { id: "brainstorm", title: "manual.brainstormTitle", body: "manual.brainstormBody" },
  { id: "privacy", title: "manual.privacyTitle", body: "manual.privacyBody" }
];

export function getBackCommands(language = getLanguage()) {
  return BACK_COMMANDS[normalizeLanguage(language)] || BACK_COMMANDS.en;
}

export function getTutorial() {
  return TUTORIAL_STEPS;
}

export function getManual() {
  return MANUAL_SECTIONS;
}

export function getVoiceCommands(language = getLanguage()) {
  return VOICE_COMMANDS[normalizeLanguage(language)] || VOICE_COMMANDS.en;
}
