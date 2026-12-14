let cooldownUntil = 0;

export function isQuotaError(error) {
  const errMsg = error instanceof Error ? error.message : String(error || "");
  return /quota|RESOURCE_EXHAUSTED|429/i.test(errMsg);
}

export function isFirestoreCoolingDown() {
  return Date.now() < cooldownUntil;
}

export function markFirestoreCooldown(ms = 2 * 60 * 60 * 1000) {
  cooldownUntil = Date.now() + ms;
}

export function firestoreCooldownRemainingMs() {
  return Math.max(0, cooldownUntil - Date.now());
}
