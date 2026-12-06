export type AnalyticsHitType = 'home' | 'guide' | 'nfc' | 'voice' | 'blind';

export interface AnalyticsHitPayload {
  type: AnalyticsHitType;
  slug?: string;
  lang?: 'tr' | 'en' | 'ar';
}

/**
 * Sends a zero-PII anonymous event counter hit (never stores IP, cookies, or identity).
 */
export function trackAnonymousHit(payload: AnalyticsHitPayload): void {
  if (typeof window === 'undefined') return;
  try {
    const body = JSON.stringify(payload);
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' });
      if (navigator.sendBeacon('/api/analytics/hit', blob)) return;
    }
    fetch('/api/analytics/hit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Offline or blocked requests are ignored silently
  }
}
