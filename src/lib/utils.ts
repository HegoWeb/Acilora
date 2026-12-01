import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function sanitizeText(raw: string): string {
  return raw.replace(/[<>]/g, '').trim();
}

export function sanitizeSafeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed, window.location.origin);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimmed;
    }
    return '';
  } catch {
    return '';
  }
}

export function startAppViewTransition(
  callback: () => void,
  focusTargetId?: string
) {
  const finishFocus = () => {
    if (focusTargetId) {
      requestAnimationFrame(() => {
        const el = document.getElementById(focusTargetId);
        if (el) el.focus({ preventScroll: true });
      });
    }
  };

  if (
    typeof document === 'undefined' ||
    !('startViewTransition' in document) ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    callback();
    finishFocus();
    return;
  }

  const transition = (
    document as Document & {
      startViewTransition: (cb: () => void) => { finished: Promise<void> };
    }
  ).startViewTransition(() => {
    callback();
  });

  transition.finished.finally(finishFocus);
}
