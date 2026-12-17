// DOC-DEPS: src/store/README.md -> docs/SEEDAY_B_CODE_AUDIT.md
const prefix = 'seeday:input-metrics:v1:';
export function inputMetricsAllowed(userId?: string | null) {
  try { return Boolean(userId && localStorage.getItem(prefix + userId) === 'yes'); }
  catch { return false; }
}
export function setInputMetrics(userId: string, enabled: boolean) {
  try {
    if (enabled) localStorage.setItem(prefix + userId, 'yes');
    else localStorage.removeItem(prefix + userId);
  } catch { return false; }
  return inputMetricsAllowed(userId);
}
