/**
 * Acilora Blind & Visually Impaired Multi-Modal Accessibility Engine
 * - OS & Mobile Assistive-Tech Detection (prefers-contrast, forced-colors, inverted-colors,
 *   reduced-transparency, enlarged mobile OS font scale, synthetic VoiceOver/TalkBack taps, ?oto=1/?nfc=1/?sesli=1/?komut=1)
 * - Tactile Haptic Feedback (Vibration API) for narration, urgent alerts, and 110 BPM CPR
 * - Shared Turkish TTS Engine (pauses voice recognition to prevent acoustic echo)
 * - Hands-Free Turkish Voice Command Parser & Continuous Mobile Listener across all 21+ topics
 */

export function triggerHaptic(pattern: number | number[]): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      const ua = (navigator as unknown as { userActivation?: { hasBeenActive?: boolean } })
        .userActivation;
      if (ua && !ua.hasBeenActive) return;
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

export interface SystemAccessibilityPreference {
  prefersHighContrast: boolean;
  prefersReducedMotion: boolean;
  prefersReducedTransparency: boolean;
  prefersInvertedColors: boolean;
  largeOsFontScale: boolean;
  isCoarsePointer: boolean;
  isAutoVoiceUrl: boolean;
  isAutoCommandUrl: boolean;
  shouldAutoEnableBlindAssist: boolean;
}

export function detectSystemAccessibilityPreference(): SystemAccessibilityPreference {
  if (typeof window === 'undefined') {
    return {
      prefersHighContrast: false,
      prefersReducedMotion: false,
      prefersReducedTransparency: false,
      prefersInvertedColors: false,
      largeOsFontScale: false,
      isCoarsePointer: false,
      isAutoVoiceUrl: false,
      isAutoCommandUrl: false,
      shouldAutoEnableBlindAssist: false,
    };
  }

  const prefersInvertedColors =
    window.matchMedia?.('(inverted-colors: inverted)').matches || false;

  const prefersHighContrast =
    window.matchMedia?.('(prefers-contrast: more)').matches ||
    window.matchMedia?.('(forced-colors: active)').matches ||
    prefersInvertedColors ||
    false;

  const prefersReducedMotion =
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false;

  const prefersReducedTransparency =
    window.matchMedia?.('(prefers-reduced-transparency: reduce)').matches || false;

  const isCoarsePointer =
    window.matchMedia?.('(pointer: coarse)').matches || false;

  let largeOsFontScale = false;
  try {
    const rootFontPx = parseFloat(
      window.getComputedStyle(document.documentElement).fontSize || '16'
    );
    // Mobile OS Accessibility "Enlarged Font / Display Size" lifts base root font above standard 16px
    largeOsFontScale = Number.isFinite(rootFontPx) && rootFontPx >= 18;
  } catch {
    largeOsFontScale = false;
  }

  const params = new URLSearchParams(window.location.search);
  const isAutoCommandUrl = params.get('komut') === '1';
  const isAutoVoiceUrl =
    params.get('oto') === '1' ||
    params.get('nfc') === '1' ||
    params.get('sesli') === '1' ||
    params.get('engelsiz') === '1' ||
    isAutoCommandUrl;

  const shouldAutoEnableBlindAssist =
    prefersHighContrast ||
    prefersReducedTransparency ||
    largeOsFontScale ||
    isAutoVoiceUrl;

  return {
    prefersHighContrast,
    prefersReducedMotion,
    prefersReducedTransparency,
    prefersInvertedColors,
    largeOsFontScale,
    isCoarsePointer,
    isAutoVoiceUrl,
    isAutoCommandUrl,
    shouldAutoEnableBlindAssist,
  };
}

export function detectAssistiveTouchActivation(
  ev: MouseEvent | PointerEvent,
  recentKeyboard: boolean
): boolean {
  if (recentKeyboard) return false;
  const pointerType = 'pointerType' in ev ? ev.pointerType : undefined;
  // iOS VoiceOver / Android TalkBack synthesize clicks with detail===0 and empty pointerType
  if (ev.detail === 0) return true;
  if (pointerType === '' && ev.clientX === 0 && ev.clientY === 0) return true;
  return false;
}

export function normalizeTurkishText(input: string): string {
  return input
    .toLocaleLowerCase('tr-TR')
    .replace(/[ıİîîïíì]/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/[üûúù]/g, 'u')
    .replace(/ş/g, 's')
    .replace(/[öôóò]/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[âáàä]/g, 'a')
    .replace(/[êéèë]/g, 'e')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[^a-z0-9\u0600-\u06FF\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface VoiceGuideCandidate {
  slug: string;
  title: string;
  shortLabel?: string;
  summary?: string;
}

export type VoiceCommandIntent =
  | 'play'
  | 'stop'
  | 'slow'
  | 'normal'
  | 'repeat'
  | 'direction'
  | 'steps'
  | 'home'
  | 'list_topics'
  | 'big_text'
  | 'open_guide'
  | 'call112'
  | 'help'
  | 'unknown';

export interface ParsedVoiceCommand<T extends VoiceGuideCandidate = VoiceGuideCandidate> {
  intent: VoiceCommandIntent;
  matchedGuide?: T;
  confidence: number;
  rawText: string;
}

const VOICE_TOPIC_SYNONYMS: Record<string, string[]> = {
  'triyaj-renkli-alanlar': ['triyaj', 'renkli alan', 'kirmizi alan', 'sari alan', 'yesil alan', 'triage', 'color zones', 'الفرز'],
  'heimlich-manevrasi': [
    'heimlich',
    'haymlik',
    'hemlik',
    'heymlik',
    'haymli',
    'bogulma',
    'nefes borusu',
    'yabanci cisim',
    'tikanma',
    'choking',
    'الاختناق',
    'هيمليك',
  ],
  'acil-servis-kurallari': ['acil servis kural', 'kurallar', 'refakatci', 'surec', 'bekleme', 'er rules', 'rules', 'قواعد الطوارئ'],
  'alerji-guvenligi': ['alerji', 'anafilaksi', 'ilac alerji', 'allergy', 'الحساسية'],
  'dusmeleri-onleme': ['dusme', 'dusmek', 'kayma', 'tekerlekli sandalye', 'fall prevention', 'السقوط'],
  'aydinlatilmis-onam': ['onam', 'aydinlatilmis onam', 'riza', 'izin belgesi', 'consent', 'informed consent', 'الموافقة'],
  'kalp-krizi': ['kalp krizi', 'kalp', 'gogus agrisi', 'heart attack', 'chest pain', 'قلبيه', 'نوبه قلبيه'],
  'inme-belirtileri': ['inme', 'felc', 'yuz kaymasi', 'kol gucsuzlugu', 'stroke', 'السكته', 'جلطه'],
  'bayilma-ve-koma': ['bayilma', 'koma', 'bilinc kaybi', 'bayildi', 'fainting', 'coma', 'الاغماء'],
  'yanik-ilk-yardim': ['yanik', 'yanma', 'sicak su', 'burn', 'burns', 'الحروق'],
  'kirik-ve-cikik': ['kirik', 'cikik', 'burkulma', 'atel', 'fracture', 'dislocation', 'sprain', 'الكسور'],
  'yuksek-ates-yonetimi': ['yuksek ates', 'ates', 'ates dusur', 'high fever', 'fever', 'الحمي', 'حراره'],
  'soguk-alginligi-grip': ['soguk alginligi', 'grip', 'nezle', 'oksuruk', 'cold', 'flu', 'الزكام', 'انفلونزا'],
  'yuksek-dusuk-tansiyon': ['tansiyon', 'hipertansiyon', 'hipotansiyon', 'kan basinci', 'blood pressure', 'ضغط الدم'],
  'bas-agrisi-vertigo': ['bas agrisi', 'vertigo', 'bas donmesi', 'migren', 'headache', 'dizziness', 'الصداع', 'دوار'],
  'panik-atak': ['panik atak', 'panik', 'nefes darligi', 'kaygi', 'panic', 'panic attack', 'الهلع'],
  'bulanti-ve-kusma': ['bulanti', 'kusma', 'mide bulantisi', 'nausea', 'vomiting', 'الغثيان', 'القيء'],
  'mide-mikrobu': ['mide mikrobu', 'ishal', 'karin agrisi', 'gastroenterit', 'stomach bug', 'نزله معويه'],
  'sivi-kaybi': ['sivi kaybi', 'susuzluk', 'dehidratasyon', 'dehydration', 'الجفاف', 'السوائل'],
  'kabizlik-yonetimi': ['kabizlik', 'tuvalet', 'constipation', 'الامساك'],
  'adet-sancisi': ['adet sancisi', 'adet', 'regl', 'dismenore', 'menstrual', 'cramps', 'الدوره'],
};

const TOPIC_FILLER_WORDS = new Set([
  'ac',
  'oynat',
  'izle',
  'dinle',
  'oku',
  'anlat',
  'goster',
  'git',
  'video',
  'videosu',
  'videosunu',
  'rehber',
  'rehberi',
  'rehberini',
  'konusu',
  'konusunu',
  'hakkinda',
  'nasil',
  'nedir',
  'lutfen',
  'bana',
]);

export function matchGuideByVoice<T extends VoiceGuideCandidate>(
  transcript: string,
  guides: T[]
): T | null {
  if (!guides || guides.length === 0) return null;
  const normRaw = normalizeTurkishText(transcript);
  if (!normRaw) return null;

  const cleanedTokens = normRaw
    .split(' ')
    .filter((w) => w.length >= 2 && !TOPIC_FILLER_WORDS.has(w));
  const cleanedPhrase = cleanedTokens.join(' ');
  const searchTarget = cleanedPhrase || normRaw;
  if (!searchTarget || searchTarget.length < 3) return null;

  let bestGuide: T | null = null;
  let bestScore = 0;

  for (const guide of guides) {
    let score = 0;
    const normSlug = normalizeTurkishText(guide.slug.replace(/-/g, ' '));
    const normTitle = normalizeTurkishText(guide.title);
    const normShort = normalizeTurkishText(guide.shortLabel || '');
    const synonyms = VOICE_TOPIC_SYNONYMS[guide.slug] || [];

    if (searchTarget === normShort || searchTarget === normTitle || searchTarget === normSlug) {
      score += 20;
    }

    if (normShort && searchTarget.includes(normShort)) score += 12;
    if (normTitle && searchTarget.includes(normTitle)) score += 10;
    if (normShort && normShort.includes(searchTarget) && searchTarget.length >= 4) score += 7;
    if (normTitle.includes(searchTarget) && searchTarget.length >= 4) score += 6;

    for (const syn of synonyms) {
      if (searchTarget === syn) {
        score += 18;
      } else if (searchTarget.includes(syn) || normRaw.includes(syn)) {
        score += syn.includes(' ') ? 12 : 8;
      }
    }

    const candidateWords = new Set(
      `${normTitle} ${normShort} ${normSlug}`.split(' ').filter((w) => w.length >= 3)
    );
    let tokenHits = 0;
    for (const tok of cleanedTokens) {
      if (candidateWords.has(tok)) {
        tokenHits += 1;
      }
    }
    if (tokenHits > 0) {
      score += tokenHits * 4;
    }

    if (score > bestScore) {
      bestScore = score;
      bestGuide = guide;
    }
  }

  return bestScore >= 4 ? bestGuide : null;
}

export function parseTurkishVoiceCommandDetail<
  T extends VoiceGuideCandidate = VoiceGuideCandidate,
>(transcript: string, guides: T[] = []): ParsedVoiceCommand<T> {
  const norm = normalizeTurkishText(transcript);
  if (!norm) {
    return { intent: 'unknown', confidence: 0, rawText: transcript };
  }
  const tokens = new Set(norm.split(' '));
  const hasWord = (w: string) => tokens.has(w);

  // 1. Highest priority: 112 Emergency (TR / EN / AR)
  if (
    norm.includes('112') ||
    norm.includes('yuz on iki') ||
    norm.includes('ambulans') ||
    norm.includes('acil ara') ||
    norm.includes('acil cagir') ||
    hasWord('ambulance') ||
    hasWord('emergency') ||
    norm.includes('اسعاف') ||
    norm.includes('طوارئ')
  ) {
    return { intent: 'call112', confidence: 1, rawText: transcript };
  }

  // 2. Global Home / Back navigation (TR / EN / AR)
  if (
    norm.includes('ana sayfa') ||
    norm.includes('anasayfa') ||
    norm.includes('ana menu') ||
    norm.includes('geri don') ||
    norm.includes('listeye don') ||
    norm.includes('tum konular') ||
    norm.includes('tum sorular') ||
    norm === 'geri' ||
    norm === 'cikis' ||
    norm === 'cik' ||
    hasWord('home') ||
    norm.includes('main page') ||
    norm.includes('go back') ||
    norm.includes('الرئيسيه') ||
    norm.includes('رجوع')
  ) {
    return { intent: 'home', confidence: 0.95, rawText: transcript };
  }

  // 3. List all available topics (TR / EN / AR)
  if (
    norm.includes('konulari say') ||
    norm.includes('konulari oku') ||
    norm.includes('konular neler') ||
    norm.includes('basliklari say') ||
    norm.includes('basliklari oku') ||
    norm.includes('videolari say') ||
    norm.includes('videolari listele') ||
    norm.includes('ne var') ||
    norm === 'listele' ||
    norm === 'konular' ||
    norm.includes('list topics') ||
    hasWord('topics') ||
    norm.includes('المواضيع')
  ) {
    return { intent: 'list_topics', confidence: 0.95, rawText: transcript };
  }

  // 4. Voice command help (avoid triggering on "ilk yardım" topic names!)
  if (
    norm === 'yardim' ||
    norm === 'sesli yardim' ||
    norm.includes('komutlar') ||
    norm.includes('ne soyleyebilirim') ||
    norm.includes('neler soyleyebilirim') ||
    norm === 'help' ||
    norm === 'مساعده'
  ) {
    return { intent: 'help', confidence: 0.9, rawText: transcript };
  }

  // 5. Large text toggle
  if (
    norm.includes('buyuk yazi') ||
    norm.includes('yaziyi buyut') ||
    norm.includes('aa arti') ||
    norm.includes('yazi boyutu') ||
    norm.includes('large text') ||
    norm.includes('bigger text') ||
    norm.includes('تكبير الخط')
  ) {
    return { intent: 'big_text', confidence: 0.9, rawText: transcript };
  }

  // 6. Written steps vs Blind clock-face directions (use whole-word checks to avoid 'tansiyon' -> 'yon')
  if (
    norm.includes('adimlari oku') ||
    norm.includes('yazili adim') ||
    hasWord('adimlar') ||
    norm.includes('maddeleri oku') ||
    norm.includes('read steps') ||
    hasWord('steps') ||
    norm.includes('الخطوات')
  ) {
    return { intent: 'steps', confidence: 0.9, rawText: transcript };
  }

  if (
    hasWord('yon') ||
    norm.includes('yon tarifi') ||
    norm.includes('yonu') ||
    norm.includes('tarif') ||
    norm.includes('nereye') ||
    norm.includes('nerede') ||
    hasWord('directions') ||
    norm.includes('الاتجاه')
  ) {
    return { intent: 'direction', confidence: 0.9, rawText: transcript };
  }

  // 7. Stop / Pause / Mute (avoid 'susuzluk' -> 'sus' or 'herkes' -> 'kes')
  if (
    norm.includes('durdur') ||
    norm.includes('duraklat') ||
    norm.includes('kapat') ||
    hasWord('sus') ||
    norm.includes('bekle') ||
    hasWord('kes') ||
    norm.includes('sesi kes') ||
    norm.includes('sustur') ||
    hasWord('stop') ||
    hasWord('pause') ||
    norm.includes('توقف') ||
    norm.includes('ايقاف')
  ) {
    return { intent: 'stop', confidence: 0.9, rawText: transcript };
  }

  // 8. Playback speed & repeat
  if (norm.includes('yavas') || hasWord('agir') || hasWord('slow') || norm.includes('بطيء')) {
    return { intent: 'slow', confidence: 0.9, rawText: transcript };
  }
  if (norm.includes('normal hiz') || norm === 'normal' || norm.includes('hizli')) {
    return { intent: 'normal', confidence: 0.85, rawText: transcript };
  }
  if (
    norm.includes('tekrar') ||
    norm.includes('bastan') ||
    norm.includes('yeniden') ||
    hasWord('repeat') ||
    hasWord('restart') ||
    norm.includes('اعاده')
  ) {
    return { intent: 'repeat', confidence: 0.9, rawText: transcript };
  }

  // 9. Match any topic by spoken name or synonym BEFORE generic "oynat/aç/dinle" verbs
  const matchedGuide = matchGuideByVoice(transcript, guides);
  if (matchedGuide) {
    return {
      intent: 'open_guide',
      matchedGuide,
      confidence: 0.92,
      rawText: transcript,
    };
  }

  // 10. Generic playback controls
  if (
    hasWord('dinle') ||
    hasWord('baslat') ||
    hasWord('oku') ||
    hasWord('anlat') ||
    hasWord('oynat') ||
    hasWord('devam') ||
    hasWord('ac') ||
    hasWord('play') ||
    hasWord('start') ||
    hasWord('listen') ||
    norm.includes('تشغيل')
  ) {
    return { intent: 'play', confidence: 0.85, rawText: transcript };
  }

  return { intent: 'unknown', confidence: 0, rawText: transcript };
}

export function parseTurkishVoiceCommand(
  transcript: string,
  guides: VoiceGuideCandidate[] = []
): VoiceCommandIntent {
  return parseTurkishVoiceCommandDetail(transcript, guides).intent;
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

let activeTtsCancel: (() => void) | null = null;

export function stopTurkishSpeech(): void {
  const wasActive = activeTtsCancel !== null;
  activeTtsCancel?.();
  activeTtsCancel = null;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      // Avoid poking speechSynthesis.cancel() when idle (can disturb iOS AVAudioSession on video play)
      if (wasActive || window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // Ignore
    }
  }
}

function splitSpeechChunks(text: string, maxLen = 190): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];

  const sentences = clean.split(/(?<=[.!?])\s+/);
  const chunks: string[] = [];
  let buf = '';

  for (const s of sentences) {
    if ((buf ? `${buf} ${s}` : s).length <= maxLen) {
      buf = buf ? `${buf} ${s}` : s;
    } else {
      if (buf) chunks.push(buf);
      if (s.length <= maxLen) {
        buf = s;
      } else {
        // Hard wrap long clauses on commas/spaces for Android Chrome SpeechSynthesis stability
        let rem = s;
        while (rem.length > maxLen) {
          let splitAt = rem.lastIndexOf(' ', maxLen);
          if (splitAt < 40) splitAt = maxLen;
          chunks.push(rem.slice(0, splitAt).trim());
          rem = rem.slice(splitAt).trim();
        }
        buf = rem;
      }
    }
  }
  if (buf) chunks.push(buf);
  return chunks;
}

export function speakTurkishText(
  text: string,
  options: {
    lang?: 'tr-TR' | 'en-US' | 'ar-SA';
    rate?: number;
    onStart?: () => void;
    onEnd?: () => void;
    onBlocked?: () => void;
  } = {}
): () => void {
  stopTurkishSpeech();
  if (!isSpeechSynthesisSupported()) {
    options.onBlocked?.();
    return () => {};
  }

  const speechLocale = options.lang || 'tr-TR';
  const langPrefix = speechLocale.slice(0, 2).toLowerCase();

  const chunks = splitSpeechChunks(text);
  if (chunks.length === 0) {
    options.onEnd?.();
    return () => {};
  }

  let cancelled = false;
  let startedAny = false;
  let startWatchdog: ReturnType<typeof setTimeout> | null = null;

  const cancel = () => {
    cancelled = true;
    if (startWatchdog) {
      clearTimeout(startWatchdog);
      startWatchdog = null;
    }
  };
  activeTtsCancel = cancel;

  const pickPreferredVoice = (): SpeechSynthesisVoice | undefined => {
    const voices = window.speechSynthesis.getVoices();
    return (
      voices.find((v) => v.lang.toLowerCase() === speechLocale.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix))
    );
  };

  // Detect silent autoplay blocks on mobile Safari / Android Chrome when no user gesture occurred
  startWatchdog = setTimeout(() => {
    if (cancelled || startedAny) return;
    if (!window.speechSynthesis.speaking) {
      cancel();
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
      options.onBlocked?.();
    }
  }, 900);

  const speakIndex = (idx: number) => {
    if (cancelled) return;
    if (idx >= chunks.length) {
      if (startWatchdog) clearTimeout(startWatchdog);
      if (activeTtsCancel === cancel) activeTtsCancel = null;
      options.onEnd?.();
      return;
    }

    try {
      const utter = new SpeechSynthesisUtterance(chunks[idx]);
      utter.lang = speechLocale;
      utter.rate = options.rate ?? 1;
      const matchedVoice = pickPreferredVoice();
      try {
        if (matchedVoice) utter.voice = matchedVoice;
      } catch {
        // Fallback cleanly to utter.lang on exotic Android WebViews
      }

      utter.onstart = () => {
        if (!startedAny) {
          startedAny = true;
          if (startWatchdog) clearTimeout(startWatchdog);
          options.onStart?.();
        }
      };

      utter.onend = () => {
        if (!cancelled) speakIndex(idx + 1);
      };

      utter.onerror = (ev) => {
        if (cancelled) return;
        if (startWatchdog) clearTimeout(startWatchdog);
        if (activeTtsCancel === cancel) activeTtsCancel = null;
        if (ev.error === 'not-allowed') {
          options.onBlocked?.();
        } else {
          options.onEnd?.();
        }
      };

      window.speechSynthesis.speak(utter);
    } catch {
      if (startWatchdog) clearTimeout(startWatchdog);
      options.onBlocked?.();
    }
  };

  speakIndex(0);

  return () => {
    cancel();
    stopTurkishSpeech();
  };
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onstart: (() => void) | null;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev?: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

export function startContinuousVoiceListener<
  T extends VoiceGuideCandidate = VoiceGuideCandidate,
>(options: {
  guides?: T[];
  lang?: 'tr-TR' | 'en-US' | 'ar-SA';
  continuousRestart?: boolean;
  onCommand: (parsed: ParsedVoiceCommand<T>) => void;
  onStateChange?: (listening: boolean, statusMsg?: string) => void;
  isTtsSpeaking?: () => boolean;
}): () => void {
  if (typeof window === 'undefined') return () => {};
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) {
    options.onStateChange?.(false, 'Tarayıcınız sesli komutu desteklemiyor.');
    return () => {};
  }

  let stoppedByCaller = false;
  let activeRec: SpeechRecognitionInstance | null = null;
  let restartTimer: ReturnType<typeof setTimeout> | null = null;
  let silentRetries = 0;

  const scheduleRestart = (delayMs: number) => {
    if (stoppedByCaller || !options.continuousRestart) {
      options.onStateChange?.(false);
      return;
    }
    if (restartTimer) clearTimeout(restartTimer);
    restartTimer = setTimeout(() => {
      if (stoppedByCaller) return;
      if (options.isTtsSpeaking?.()) {
        // Wait cleanly while TTS speaks so microphone never picks up Acilora's own voice
        scheduleRestart(300);
        return;
      }
      bootSession();
    }, delayMs);
  };

  const bootSession = () => {
    if (stoppedByCaller) return;
    const recognition = new Ctor();
    activeRec = recognition;
    recognition.lang = options.lang || 'tr-TR';
    recognition.interimResults = false;
    recognition.maxAlternatives = 3;
    // Android Chrome behaves most reliably with single-utterance sessions restarted manually
    recognition.continuous = false;

    let handledResult = false;
    let fatalError = false;

    recognition.onstart = () => {
      if (stoppedByCaller) return;
      triggerHaptic(HAPTIC_PATTERNS.voiceCommandListening);
      options.onStateChange?.(true, 'Dinleniyor... Konuşabilirsiniz.');
    };

    recognition.onresult = (ev) => {
      if (stoppedByCaller) return;
      handledResult = true;
      silentRetries = 0;
      const resultList = ev.results?.[0];
      if (!resultList) return;

      // Pick the highest-confidence alternative that parses to a known command/guide
      let bestParsed: ParsedVoiceCommand<T> | null = null;
      for (let i = 0; i < resultList.length; i += 1) {
        const candidateText = resultList[i]?.transcript || '';
        const parsed = parseTurkishVoiceCommandDetail(candidateText, options.guides || []);
        if (!bestParsed || (bestParsed.intent === 'unknown' && parsed.intent !== 'unknown')) {
          bestParsed = parsed;
        }
        if (parsed.intent !== 'unknown') break;
      }
      if (bestParsed) {
        options.onCommand(bestParsed);
      }
    };

    recognition.onerror = (ev) => {
      if (stoppedByCaller) return;
      const err = ev?.error || '';
      if (err === 'not-allowed' || err === 'service-not-allowed') {
        fatalError = true;
        stoppedByCaller = true;
        options.onStateChange?.(
          false,
          'Mikrofon izni verilmedi. Tarayıcı ayarlarından mikrofon iznini açın.'
        );
      } else if (err === 'audio-capture') {
        fatalError = true;
        stoppedByCaller = true;
        options.onStateChange?.(false, 'Cihazda kullanılabilir mikrofon bulunamadı.');
      } else if (err === 'no-speech') {
        silentRetries += 1;
        if (!options.continuousRestart || silentRetries > 4) {
          fatalError = true;
          options.onStateChange?.(false, 'Ses algılanamadı. Tekrar dinlemek için dokunun.');
        }
      } else {
        fatalError = !options.continuousRestart;
        options.onStateChange?.(false, 'Sesli komut algılanamadı, tekrar deneyebilirsiniz.');
      }
    };

    recognition.onend = () => {
      activeRec = null;
      if (stoppedByCaller || fatalError) {
        if (!fatalError) options.onStateChange?.(false);
        return;
      }
      if (options.continuousRestart) {
        scheduleRestart(handledResult ? 350 : 250);
      } else {
        options.onStateChange?.(false);
      }
    };

    try {
      recognition.start();
    } catch {
      options.onStateChange?.(false, 'Ses tanıma başlatılamadı.');
    }
  };

  bootSession();

  return () => {
    stoppedByCaller = true;
    if (restartTimer) clearTimeout(restartTimer);
    try {
      activeRec?.stop();
    } catch {
      // Ignore
    }
    options.onStateChange?.(false);
  };
}

export function listenSingleVoiceCommand(
  onResult: (intent: VoiceCommandIntent, rawText: string) => void,
  onStateChange?: (listening: boolean, errorMsg?: string) => void
): () => void {
  return startContinuousVoiceListener({
    continuousRestart: false,
    onCommand: (parsed) => onResult(parsed.intent, parsed.rawText),
    onStateChange,
  });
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
