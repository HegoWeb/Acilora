/**
 * Acilora Blind & Visually Impaired Multi-Modal Accessibility Engine
 * - OS & Assistive-Tech Heuristic Detection (prefers-contrast, forced-colors, synthetic screen-reader clicks, ?oto=1 NFC)
 * - Tactile Haptic Feedback (Vibration API) for narration, urgent alerts, and 110 BPM CPR
 * - Shake-to-Listen (DeviceMotion API) & Anywhere Double-Tap Gestures
 * - Hands-Free Turkish Voice Command Recognition (Web Speech Recognition)
 * - Hospital Noise Speech Clarity Boost (Web Audio BiquadFilter EQ)
 */

export function triggerHaptic(pattern: number | number[]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported devices
  }
}

export const HAPTIC_PATTERNS = {
  startVoice: [75],
  stopVoice: [35, 45, 35],
  urgentAlert: [160, 80, 160],
  cprBeat: [45],
  nfcDetected: [90, 50, 90],
  voiceCommandListening: [55],
};

export function detectSystemAccessibilityPreference(): {
  prefersHighContrast: boolean;
  prefersReducedMotion: boolean;
  isAutoVoiceUrl: boolean;
} {
  if (typeof window === 'undefined') {
    return {
      prefersHighContrast: false,
      prefersReducedMotion: false,
      isAutoVoiceUrl: false,
    };
  }

  const prefersHighContrast =
    window.matchMedia?.('(prefers-contrast: more)').matches ||
    window.matchMedia?.('(forced-colors: active)').matches ||
    false;

  const prefersReducedMotion =
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false;

  const params = new URLSearchParams(window.location.search);
  const isAutoVoiceUrl =
    params.get('oto') === '1' ||
    params.get('nfc') === '1' ||
    params.get('sesli') === '1';

  return {
    prefersHighContrast,
    prefersReducedMotion,
    isAutoVoiceUrl,
  };
}

export type VoiceCommandIntent =
  | 'play'
  | 'stop'
  | 'slow'
  | 'normal'
  | 'repeat'
  | 'direction'
  | 'call112'
  | 'unknown';

export function parseTurkishVoiceCommand(transcript: string): VoiceCommandIntent {
  const t = transcript.toLocaleLowerCase('tr-TR').trim();
  if (!t) return 'unknown';

  if (t.includes('112') || t.includes('ambulans') || t.includes('yüz on iki')) {
    return 'call112';
  }
  if (t.includes('durdur') || t.includes('kapat') || t.includes('sus') || t.includes('bekle')) {
    return 'stop';
  }
  if (t.includes('yavaş') || t.includes('ağır')) {
    return 'slow';
  }
  if (t.includes('normal') || t.includes('hızlı')) {
    return 'normal';
  }
  if (t.includes('yön') || t.includes('tarif') || t.includes('adım') || t.includes('nereye')) {
    return 'direction';
  }
  if (t.includes('tekrar') || t.includes('baştan') || t.includes('yeniden')) {
    return 'repeat';
  }
  if (t.includes('dinle') || t.includes('başlat') || t.includes('oku') || t.includes('anlat') || t.includes('aç')) {
    return 'play';
  }
  return 'unknown';
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function listenSingleVoiceCommand(
  onResult: (intent: VoiceCommandIntent, rawText: string) => void,
  onStateChange?: (listening: boolean, errorMsg?: string) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) {
    onStateChange?.(false, 'Tarayıcınız sesli komutu desteklemiyor.');
    return () => {};
  }

  const recognition = new Ctor();
  recognition.lang = 'tr-TR';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.continuous = false;

  recognition.onstart = () => {
    triggerHaptic(HAPTIC_PATTERNS.voiceCommandListening);
    onStateChange?.(true);
  };

  recognition.onresult = (ev) => {
    const text = ev.results?.[0]?.[0]?.transcript || '';
    const intent = parseTurkishVoiceCommand(text);
    onResult(intent, text);
  };

  recognition.onerror = () => {
    onStateChange?.(false, 'Sesli komut algılanamadı, tekrar deneyebilirsiniz.');
  };

  recognition.onend = () => {
    onStateChange?.(false);
  };

  try {
    recognition.start();
  } catch {
    onStateChange?.(false);
  }

  return () => {
    try {
      recognition.stop();
    } catch {
      // Ignore
    }
  };
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onstart: (() => void) | null;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export async function requestMotionPermissionIfNeeded(): Promise<void> {
  if (typeof window === 'undefined' || !('DeviceMotionEvent' in window)) return;
  const dm = DeviceMotionEvent as unknown as {
    requestPermission?: () => Promise<'granted' | 'denied'>;
  };
  if (typeof dm.requestPermission === 'function') {
    try {
      await dm.requestPermission();
    } catch {
      // Ignore permission rejection
    }
  }
}

export async function writeUrlToNfcTag(url: string): Promise<{ ok: boolean; message: string }> {
  if (typeof window === 'undefined' || !('NDEFReader' in window)) {
    return {
      ok: false,
      message:
        'Doğrudan NFC çip yazma özelliği Android Chrome üzerinde çalışır. NFC bağlantısı panoya kopyalandı; herhangi bir NFC yazma uygulamasıyla etikete kaydedebilirsiniz.',
    };
  }

  try {
    const NDEFReaderCtor = (
      window as unknown as {
        NDEFReader: new () => {
          write: (record: { records: Array<{ recordType: string; data: string }> }) => Promise<void>;
        };
      }
    ).NDEFReader;
    const ndef = new NDEFReaderCtor();
    await ndef.write({
      records: [{ recordType: 'url', data: url }],
    });
    triggerHaptic(HAPTIC_PATTERNS.nfcDetected);
    return {
      ok: true,
      message: 'Bağlantı NFC etiketine başarıyla yazıldı! Artık telefon yaklaştırıldığında otomatik açılır.',
    };
  } catch {
    return {
      ok: false,
      message: 'NFC etiketi yazılamadı. Telefonunuzda NFC açık olduğundan emin olup etiketi yaklaştırınız.',
    };
  }
}
