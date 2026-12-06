import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAcilora, type GuideItem } from '@/store/aciloraStore';
import { LANG_SPEECH_LOCALE, getLocalizedCategoryTitle, getLocalizedGuide } from '@/lib/i18n';
import { trackAnonymousHit } from '@/lib/analytics';
import {
  HAPTIC_PATTERNS,
  detectSystemAccessibilityPreference,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  requestMotionPermissionIfNeeded,
  speakTurkishText,
  startContinuousVoiceListener,
  stopTurkishSpeech,
  triggerHaptic,
  type ParsedVoiceCommand,
} from '@/lib/blindAccessibility';
import { startAppViewTransition } from '@/lib/utils';

export type VoiceActionDetail = ParsedVoiceCommand<GuideItem>;

export interface VoiceAssistantContextValue {
  blindAssistMode: boolean;
  speechRecognitionSupported: boolean;
  speechSynthesisSupported: boolean;
  isSpeaking: boolean;
  isListening: boolean;
  continuousListening: boolean;
  lastTranscript: string;
  voiceStatusMessage: string;
  needsTouchUnlock: boolean;
  speak: (text: string, opts?: { rate?: number; onDone?: () => void }) => void;
  stopSpeaking: () => void;
  startListening: (continuous?: boolean) => void;
  stopListening: () => void;
  toggleListening: () => void;
  unlockAudioAndStart: () => void;
  toggleAutoVoiceMode: () => void;
  requestPendingNarration: (text: string) => void;
  announceTopicsList: () => void;
  reportStatus: (msg: string) => void;
}

const VoiceAssistantContext = createContext<VoiceAssistantContextValue | null>(null);

export const VoiceAssistantProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const {
    guides,
    categories,
    highLegibility,
    blindAssistMode,
    lang,
    toggleHighLegibility,
    toggleBlindAssistMode,
    enableBlindAssistMode,
  } = useAcilora();
  const navigate = useNavigate();
  const location = useLocation();

  const speechRecognitionSupported = useMemo(() => isSpeechRecognitionSupported(), []);
  const speechSynthesisSupported = useMemo(() => isSpeechSynthesisSupported(), []);

  const autoCmdInit = useMemo(
    () =>
      detectSystemAccessibilityPreference().isAutoCommandUrl &&
      speechRecognitionSupported,
    [speechRecognitionSupported]
  );

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [continuousListening, setContinuousListening] = useState(false);
  const [lastTranscript, setLastTranscript] = useState('');
  const [voiceStatusMessage, setVoiceStatusMessage] = useState(() =>
    autoCmdInit ? 'Sesli komut için ekrana dokunun.' : ''
  );
  const [needsTouchUnlock, setNeedsTouchUnlock] = useState(autoCmdInit);

  const isSpeakingRef = useRef(false);
  const continuousRef = useRef(false);
  const stopTtsRef = useRef<(() => void) | null>(null);
  const stopSttRef = useRef<(() => void) | null>(null);
  const pendingNarrationRef = useRef<string>('');
  const resumeListeningAfterTtsRef = useRef(false);
  const suppressHomeAutoNarrateRef = useRef(false);

  const guidesRef = useRef(guides);
  const categoriesRef = useRef(categories);
  const locationPathRef = useRef(location.pathname);
  const langRef = useRef(lang);

  useEffect(() => {
    guidesRef.current = guides;
    categoriesRef.current = categories;
    locationPathRef.current = location.pathname;
    langRef.current = lang;
    if (location.pathname.startsWith('/rehber/')) {
      pendingNarrationRef.current = '';
    }
  }, [guides, categories, location.pathname, lang]);

  const stopListeningInternal = useCallback((clearContinuousFlag: boolean) => {
    stopSttRef.current?.();
    stopSttRef.current = null;
    setIsListening(false);
    if (clearContinuousFlag) {
      continuousRef.current = false;
      resumeListeningAfterTtsRef.current = false;
      setContinuousListening(false);
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    stopTtsRef.current?.();
    stopTtsRef.current = null;
    stopTurkishSpeech();
    isSpeakingRef.current = false;
    setIsSpeaking(false);
    setNeedsTouchUnlock(false);
  }, []);

  const startListeningRef = useRef<(continuous?: boolean) => void>(() => {});

  const speak = useCallback(
    (text: string, opts: { rate?: number; onDone?: () => void } = {}) => {
      const clean = text.trim();
      if (!clean) {
        opts.onDone?.();
        return;
      }

      // Pause STT briefly so the device microphone never captures Acilora's own spoken output
      if (stopSttRef.current) {
        resumeListeningAfterTtsRef.current = continuousRef.current;
        stopSttRef.current();
        stopSttRef.current = null;
        setIsListening(false);
      }

      stopTtsRef.current?.();
      isSpeakingRef.current = true;
      setIsSpeaking(true);

      stopTtsRef.current = speakTurkishText(clean, {
        lang: LANG_SPEECH_LOCALE[langRef.current],
        rate: opts.rate ?? 1,
        onStart: () => {
          isSpeakingRef.current = true;
          setIsSpeaking(true);
          setNeedsTouchUnlock(false);
          setVoiceStatusMessage((prev) =>
            prev.includes('ekrana dokunun') ? '' : prev
          );
        },
        onEnd: () => {
          isSpeakingRef.current = false;
          setIsSpeaking(false);
          opts.onDone?.();
          if (resumeListeningAfterTtsRef.current && continuousRef.current) {
            resumeListeningAfterTtsRef.current = false;
            setTimeout(() => {
              if (continuousRef.current && !isSpeakingRef.current) {
                startListeningRef.current(true);
              }
            }, 220);
          }
        },
        onBlocked: () => {
          isSpeakingRef.current = false;
          setIsSpeaking(false);
          pendingNarrationRef.current = clean;
          setNeedsTouchUnlock(true);
          setVoiceStatusMessage('Sesli anlatımı başlatmak için ekrana dokunun.');
          if (resumeListeningAfterTtsRef.current && continuousRef.current) {
            resumeListeningAfterTtsRef.current = false;
            setTimeout(() => {
              if (continuousRef.current && !isSpeakingRef.current) {
                startListeningRef.current(true);
              }
            }, 250);
          }
        },
      });
    },
    []
  );

  const buildTopicsSummarySpeech = useCallback(() => {
    const activeGuides = guidesRef.current;
    const activeCategories = categoriesRef.current;
    const activeLang = langRef.current;
    const sections = activeCategories
      .map((cat) => {
        const items = activeGuides.filter((g) => g.category === cat.key);
        if (items.length === 0) return '';
        const names = items
          .map((i) => {
            const loc = getLocalizedGuide(i, activeLang);
            return loc.shortLabel || loc.title;
          })
          .join(', ');
        return `${getLocalizedCategoryTitle(cat, activeLang)}: ${names}.`;
      })
      .filter(Boolean);

    if (sections.length === 0) {
      return `${activeGuides.length} ${activeGuides
        .map((g) => {
          const loc = getLocalizedGuide(g, activeLang);
          return loc.shortLabel || loc.title;
        })
        .join(', ')}.`;
    }

    if (activeLang === 'en') {
      return `${activeGuides.length} topics available. Say the topic name to open it. ${sections.join(' ')}`;
    }
    if (activeLang === 'ar') {
      return `يوجد ${activeGuides.length} موضوعاً. قل اسم الموضوع لفتحه. ${sections.join(' ')}`;
    }
    return `Toplam ${activeGuides.length} konu var. Dinlemek için konu adını söyleyin. ${sections.join(' ')}`;
  }, []);

  const announceTopicsList = useCallback(() => {
    enableBlindAssistMode();
    const summary = buildTopicsSummarySpeech();
    setVoiceStatusMessage('Tüm konu başlıkları seslendiriliyor...');
    speak(summary);
  }, [buildTopicsSummarySpeech, enableBlindAssistMode, speak]);

  const handleParsedCommand = useCallback(
    (parsed: ParsedVoiceCommand<GuideItem>) => {
      setLastTranscript(parsed.rawText);
      if (parsed.intent !== 'unknown') {
        trackAnonymousHit({ type: 'voice', lang: langRef.current });
      }

      if (parsed.intent === 'call112') {
        stopSpeaking();
        stopListeningInternal(true);
        triggerHaptic(HAPTIC_PATTERNS.urgentAlert);
        setVoiceStatusMessage('112 Acil aranıyor...');
        speak('112 Acil aranıyor.', {
          onDone: () => {
            window.location.href = 'tel:112';
          },
        });
        setTimeout(() => {
          window.location.href = 'tel:112';
        }, 900);
        return;
      }

      if (parsed.intent === 'home') {
        stopSpeaking();
        setVoiceStatusMessage('Ana sayfaya dönülüyor...');
        if (locationPathRef.current !== '/') {
          startAppViewTransition(() => navigate('/'), 'page-main-heading');
        }
        speak('Ana sayfaya dönüldü. Açmak istediğiniz konuyu söyleyin.');
        return;
      }

      if (parsed.intent === 'list_topics') {
        announceTopicsList();
        return;
      }

      if (parsed.intent === 'help') {
        setVoiceStatusMessage('Sesli komut yardımı okunuyor...');
        speak(
          'Açmak istediğiniz konunun adını söyleyin; örneğin Kalp krizi, Triyaj veya Heimlich. Diğer komutlar: Konuları say, Adımları oku, Yön tarifi, Yavaş, Normal, Ana sayfa, Büyük yazı veya 112.'
        );
        return;
      }

      if (parsed.intent === 'big_text') {
        toggleHighLegibility();
        const msg = highLegibility ? 'Normal yazı boyutuna dönüldü.' : 'Büyük yazı modu açıldı.';
        setVoiceStatusMessage(msg);
        speak(msg);
        return;
      }

      if (parsed.intent === 'open_guide' && parsed.matchedGuide) {
        const g = parsed.matchedGuide;
        enableBlindAssistMode();
        stopSpeaking();
        // Stop mic cleanly while video audio plays so phone speakers never trigger echo commands
        stopListeningInternal(true);
        triggerHaptic(HAPTIC_PATTERNS.startVoice);
        const label = g.shortLabel || g.title;
        setVoiceStatusMessage(`${label} açılıyor...`);
        startAppViewTransition(() => navigate(`/rehber/${g.slug}`), 'page-main-heading');
        return;
      }

      // Video / Guide page controls
      if (
        parsed.intent === 'play' ||
        parsed.intent === 'stop' ||
        parsed.intent === 'slow' ||
        parsed.intent === 'normal' ||
        parsed.intent === 'repeat' ||
        parsed.intent === 'direction' ||
        parsed.intent === 'steps'
      ) {
        if (locationPathRef.current.startsWith('/rehber/')) {
          if (parsed.intent === 'stop') {
            stopSpeaking();
            stopListeningInternal(true);
            setVoiceStatusMessage('Anlatım durduruldu.');
          }
          window.dispatchEvent(new CustomEvent('acilora:voice-action', { detail: parsed }));
          return;
        }

        // Homepage fallback interpretations
        if (parsed.intent === 'stop') {
          stopSpeaking();
          stopListeningInternal(true);
          setVoiceStatusMessage('Sesli anlatım durduruldu.');
        } else if (parsed.intent === 'play' || parsed.intent === 'repeat') {
          announceTopicsList();
        } else if (parsed.intent === 'steps') {
          announceTopicsList();
        } else if (parsed.intent === 'direction') {
          speak(
            'Şu an ana sayfadasınız. Hastane içi yön tarifi için Triyaj veya Acil Servis Kuralları deyin.'
          );
        }
        return;
      }

      // Unknown utterance
      const hint = `Anlaşılamadı: "${parsed.rawText}". Konu adını veya "Yardım" deyin.`;
      setVoiceStatusMessage(hint);
      if (!locationPathRef.current.startsWith('/rehber/')) {
        speak('Anlaşılamadı. Konu adını söyleyin veya Konuları say deyin.');
      }
    },
    [
      announceTopicsList,
      enableBlindAssistMode,
      highLegibility,
      navigate,
      speak,
      stopListeningInternal,
      stopSpeaking,
      toggleHighLegibility,
    ]
  );

  const startListening = useCallback(
    (continuous = true) => {
      if (!speechRecognitionSupported) {
        setVoiceStatusMessage(
          'Bu tarayıcıda mikrofonla sesli komut desteklenmiyor; Sesli Rehber butonunu kullanabilirsiniz.'
        );
        speak('Bu tarayıcıda sesli komut desteklenmiyor.');
        return;
      }

      suppressHomeAutoNarrateRef.current = true;
      enableBlindAssistMode();
      stopSpeaking();
      stopSttRef.current?.();

      continuousRef.current = continuous;
      setContinuousListening(continuous);
      setNeedsTouchUnlock(false);

      stopSttRef.current = startContinuousVoiceListener<GuideItem>({
        guides: guidesRef.current,
        lang: LANG_SPEECH_LOCALE[langRef.current],
        continuousRestart: continuous,
        isTtsSpeaking: () => isSpeakingRef.current,
        onCommand: handleParsedCommand,
        onStateChange: (active, msg) => {
          setIsListening(active);
          if (msg) setVoiceStatusMessage(msg);
          if (!active && !isSpeakingRef.current && !resumeListeningAfterTtsRef.current) {
            if (msg && msg.includes('izni')) {
              continuousRef.current = false;
              setContinuousListening(false);
            }
          }
        },
      });
    },
    [
      enableBlindAssistMode,
      handleParsedCommand,
      speak,
      speechRecognitionSupported,
      stopSpeaking,
    ]
  );

  useEffect(() => {
    startListeningRef.current = startListening;
  }, [startListening]);

  const stopListening = useCallback(() => {
    stopListeningInternal(true);
    setVoiceStatusMessage('Sesli komut kapatıldı.');
  }, [stopListeningInternal]);

  const toggleListening = useCallback(() => {
    requestMotionPermissionIfNeeded().catch(() => {});
    if (isListening || continuousRef.current) {
      stopListening();
    } else {
      startListening(true);
    }
  }, [isListening, startListening, stopListening]);

  const requestPendingNarration = useCallback(
    (text: string) => {
      if (suppressHomeAutoNarrateRef.current) {
        suppressHomeAutoNarrateRef.current = false;
        return;
      }
      if (continuousRef.current || isSpeakingRef.current) return;

      pendingNarrationRef.current = text;
      const ua = (
        navigator as unknown as { userActivation?: { hasBeenActive: boolean } }
      ).userActivation;

      // Mobile Safari / Chrome silently ignores ungestured TTS before first interaction
      if (ua && !ua.hasBeenActive) {
        setNeedsTouchUnlock(true);
        setVoiceStatusMessage('Sesli anlatımı ve komutları başlatmak için ekrana dokunun.');
        return;
      }

      speak(text);
    },
    [speak]
  );

  const unlockAudioAndStart = useCallback(() => {
    enableBlindAssistMode();
    setNeedsTouchUnlock(false);
    triggerHaptic(HAPTIC_PATTERNS.startVoice);
    requestMotionPermissionIfNeeded().catch(() => {});

    const pending = pendingNarrationRef.current;
    if (pending) {
      speak(pending);
    } else {
      speak('Acilora sesli rehber etkinleştirildi. Dinlemek istediğiniz konuyu söyleyin veya seçin.');
    }
  }, [enableBlindAssistMode, speak]);

  const toggleAutoVoiceMode = useCallback(() => {
    requestMotionPermissionIfNeeded().catch(() => {});
    if (blindAssistMode) {
      stopSpeaking();
      stopListeningInternal(true);
      setNeedsTouchUnlock(false);
      toggleBlindAssistMode();
      setVoiceStatusMessage('Sesli rehber modu kapatıldı.');
    } else {
      suppressHomeAutoNarrateRef.current = true;
      enableBlindAssistMode();
      trackAnonymousHit({ type: 'blind', lang: langRef.current });
      triggerHaptic(HAPTIC_PATTERNS.startVoice);
      if (locationPathRef.current === '/') {
        const msg =
          'Sesli rehber açıldı. Açmak istediğiniz konuya dokunun veya sağ üstteki Komut düğmesine basıp Kalp krizi, Triyaj gibi konuları söyleyin.';
        pendingNarrationRef.current = msg;
        setVoiceStatusMessage('Sesli rehber etkin.');
        speak(msg);
      } else {
        setVoiceStatusMessage('Sesli rehber etkin.');
      }
    }
  }, [
    blindAssistMode,
    enableBlindAssistMode,
    speak,
    stopListeningInternal,
    stopSpeaking,
    toggleBlindAssistMode,
  ]);

  useEffect(() => {
    if (!needsTouchUnlock) return;
    const onFirstPointer = (ev: Event) => {
      const target = ev.target instanceof HTMLElement ? ev.target : null;
      // Direct click on a guide button or 112 naturally starts its own flow without overriding speech
      if (target?.closest('button[data-topic-slug], a[href^="tel:"], button[data-voice-control]')) {
        setNeedsTouchUnlock(false);
        return;
      }
      // On /rehber/:slug, VoiceAndVideoGuide handles playback/touch unlock when no pending TTS exists
      if (locationPathRef.current.startsWith('/rehber/') && !pendingNarrationRef.current) {
        setNeedsTouchUnlock(false);
        return;
      }
      unlockAudioAndStart();
    };

    window.addEventListener('pointerdown', onFirstPointer, { once: true });
    return () => window.removeEventListener('pointerdown', onFirstPointer);
  }, [needsTouchUnlock, unlockAudioAndStart]);

  useEffect(() => {
    return () => {
      stopSpeaking();
      stopListeningInternal(true);
    };
  }, [stopListeningInternal, stopSpeaking]);

  const value: VoiceAssistantContextValue = {
    blindAssistMode,
    speechRecognitionSupported,
    speechSynthesisSupported,
    isSpeaking,
    isListening,
    continuousListening,
    lastTranscript,
    voiceStatusMessage,
    needsTouchUnlock,
    speak,
    stopSpeaking,
    startListening,
    stopListening,
    toggleListening,
    unlockAudioAndStart,
    toggleAutoVoiceMode,
    requestPendingNarration,
    announceTopicsList,
    reportStatus: setVoiceStatusMessage,
  };

  return (
    <VoiceAssistantContext.Provider value={value}>{children}</VoiceAssistantContext.Provider>
  );
};

export function useVoiceAssistant(): VoiceAssistantContextValue {
  const ctx = useContext(VoiceAssistantContext);
  if (!ctx) {
    throw new Error('useVoiceAssistant must be used inside VoiceAssistantProvider');
  }
  return ctx;
}
