export function resolveStartMode({ hasProfile, wasOpen, hasLocalData }) {
  if (hasProfile) return "account";
  if (wasOpen && hasLocalData) return "guest";
  return "intro";
}
