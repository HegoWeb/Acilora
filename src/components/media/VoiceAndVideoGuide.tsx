import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Captions,
  Compass,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Smartphone,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAcilora, type VideoCaptionSlide } from '@/store/aciloraStore';
import { loadMediaObjectUrl } from '@/lib/mediaStorage';
import {
  HAPTIC_PATTERNS,
  isSpeechRecognitionSupported,
  listenSingleVoiceCommand,
  requestMotionPermissionIfNeeded,
  triggerHaptic,
} from '@/lib/blindAccessibility';
import { cn } from '@/lib/utils';

interface VoiceAndVideoGuideProps {
  title: string;
  imageUrl: string;
  imageAlt: string;
  videoUrl?: string;
  audioUrl?: string;
  blindDirection?: string;
  audioScript: string;
  urgentPrefixText?: string;
  videoSlides: VideoCaptionSlide[];
  aboveTheFold?: boolean;
}

export const VoiceAndVideoGuide: React.FC<VoiceAndVideoGuideProps> = ({
  title,
  imageUrl,
  imageAlt,
  videoUrl,
  audioUrl,
  blindDirection,
  audioScript,
  urgentPrefixText,
  videoSlides,
  aboveTheFold = true,
}) => {
  const location = useLocation();
  const { blindAssistMode, enableBlindAssistMode } = useAcilora();

  const [resolvedPoster, setResolvedPoster] = useState<string>(
    imageUrl.startsWith('idb://') ? '/images/acil-giris.webp' : imageUrl
  );
  const [resolvedVideo, setResolvedVideo] = useState<string>('');
  const [resolvedAudio, setResolvedAudio] = useState<string>('');

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechRate, setSpeechRate] = useState<0.85 | 1>(1);
  const [voiceClarityOn, setVoiceClarityOn] = useState(false);
  const [activeSentenceIdx, setActiveSentenceIdx] = useState(0);

  // Voice Command state
  const [listeningCommand, setListeningCommand] = useState(false);
  const [commandFeedback, setCommandFeedback] = useState('');
  const [awaitingFirstTouchForNfc, setAwaitingFirstTouchForNfc] = useState(false);

  // Built-in photo-video player state when no external/IDB MP4 is uploaded yet
  const [slidePlaying, setSlidePlaying] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);
  const [subtitlesOn, setSubtitlesOn] = useState(true);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const clarityCtxRef = useRef<AudioContext | null>(null);
  const wiredMediaNodesRef = useRef<WeakSet<HTMLMediaElement>>(new WeakSet());
  const sentenceTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const slideTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stopVoiceCommandRef = useRef<(() => void) | null>(null);

  const speechCmdAvailable = useMemo(() => isSpeechRecognitionSupported(), []);

  // Resolve IndexedDB blobs for poster, video, and audio
  useEffect(() => {
    const createdUrls: string[] = [];
    let cancelled = false;

    (async () => {
      const p = await loadMediaObjectUrl(imageUrl);
      if (!cancelled && p) {
        if (p.startsWith('blob:')) createdUrls.push(p);
        setResolvedPoster(p);
      }

      const v = await loadMediaObjectUrl(videoUrl);
      if (!cancelled) {
        if (v.startsWith('blob:')) createdUrls.push(v);
        setResolvedVideo(v);
      }

      const a = await loadMediaObjectUrl(audioUrl);
      if (!cancelled) {
        if (a.startsWith('blob:')) createdUrls.push(a);
        setResolvedAudio(a);
      }
    })();

    return () => {
      cancelled = true;
      createdUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [imageUrl, videoUrl, audioUrl]);

  const fullSpokenText = useMemo(() => {
    const parts: string[] = [];
    if (urgentPrefixText) {
      parts.push(`Önemli Uyarı: ${urgentPrefixText}.`);
    }
    parts.push(`${title}.`);
    if (blindDirection) {
      parts.push(`Yön Tarifi: ${blindDirection}`);
    }
    parts.push(audioScript);
    return parts.join(' ');
  }, [urgentPrefixText, title, blindDirection, audioScript]);

  const sentences = useMemo(() => {
    return audioScript
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }, [audioScript]);

  // Apply Hospital Noise Speech Clarity EQ (280 Hz High-Pass + 2.8 kHz Vocal Presence Boost)
  const attachSpeechClarityFilter = useCallback(
    (mediaEl: HTMLMediaElement | null) => {
      if (!voiceClarityOn || !mediaEl || wiredMediaNodesRef.current.has(mediaEl)) return;
      try {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtor) return;
        if (!clarityCtxRef.current || clarityCtxRef.current.state === 'closed') {
          clarityCtxRef.current = new AudioCtor();
        }
        const ctx = clarityCtxRef.current;
        const source = ctx.createMediaElementSource(mediaEl);
        const highpass = ctx.createBiquadFilter();
        highpass.type = 'highpass';
        highpass.frequency.value = 280;

        const presence = ctx.createBiquadFilter();
        presence.type = 'peaking';
        presence.frequency.value = 2800;
        presence.Q.value = 1.1;
        presence.gain.value = 5.5;

        source.connect(highpass);
        highpass.connect(presence);
        presence.connect(ctx.destination);
        wiredMediaNodesRef.current.add(mediaEl);
      } catch {
        // Ignore cross-origin or browser audio graph restriction
      }
    },
    [voiceClarityOn]
  );

  const stopAllAudio = useCallback((withHaptic = false) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.currentTime = 0;
    }
    if (sentenceTimerRef.current) {
      clearInterval(sentenceTimerRef.current);
      sentenceTimerRef.current = null;
    }
    if (withHaptic) {
      triggerHaptic(HAPTIC_PATTERNS.stopVoice);
    }
    setIsSpeaking(false);
  }, []);

  const speakCustomText = useCallback(
    (textToRead: string, customRate?: 0.85 | 1) => {
      const rateToUse = customRate || speechRate;
      stopAllAudio(false);
      triggerHaptic(HAPTIC_PATTERNS.startVoice);
      setIsSpeaking(true);
      setActiveSentenceIdx(0);
      setAwaitingFirstTouchForNfc(false);

      if (resolvedAudio && audioElRef.current && textToRead === fullSpokenText) {
        attachSpeechClarityFilter(audioElRef.current);
        audioElRef.current.playbackRate = rateToUse;
        audioElRef.current.play().catch(() => {
          setIsSpeaking(false);
          setAwaitingFirstTouchForNfc(true);
        });
        return;
      }

      let idx = 0;
      sentenceTimerRef.current = setInterval(() => {
        idx += 1;
        if (idx >= sentences.length) {
          stopAllAudio(false);
          setActiveSentenceIdx(0);
        } else {
          setActiveSentenceIdx(idx);
        }
      }, rateToUse === 0.85 ? 5000 : 3900);

      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(textToRead);
          utter.lang = 'tr-TR';
          utter.rate = voiceClarityOn && rateToUse === 1 ? 0.94 : rateToUse;
          utter.volume = 1;
          const voices = window.speechSynthesis.getVoices();
          const trVoice = voices.find((v) => v.lang.toLowerCase().startsWith('tr'));
          if (trVoice) utter.voice = trVoice;
          utter.onend = () => stopAllAudio(false);
          utter.onerror = (ev) => {
            if (ev.error === 'not-allowed') {
              stopAllAudio(false);
              setAwaitingFirstTouchForNfc(true);
            }
          };
          window.speechSynthesis.speak(utter);
        } catch {
          // Sentence timer continues smoothly
        }
      }
    },
    [
      attachSpeechClarityFilter,
      fullSpokenText,
      resolvedAudio,
      sentences.length,
      speechRate,
      stopAllAudio,
      voiceClarityOn,
    ]
  );

  const toggleVoiceNarration = useCallback(() => {
    requestMotionPermissionIfNeeded().catch(() => {});
    if (isSpeaking) {
      stopAllAudio(true);
      return;
    }
    speakCustomText(fullSpokenText);
  }, [fullSpokenText, isSpeaking, speakCustomText, stopAllAudio]);

  // Cleanup on unmount or guide change
  useEffect(() => {
    return () => {
      stopAllAudio(false);
      stopVoiceCommandRef.current?.();
      if (slideTimerRef.current) clearInterval(slideTimerRef.current);
    };
  }, [fullSpokenText, stopAllAudio]);

  // NFC (?oto=1 / ?nfc=1 / ?sesli=1) & Blind Assist Auto-Start + One-Touch Glass Fallback
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const isNfcTrigger =
      params.get('oto') === '1' ||
      params.get('nfc') === '1' ||
      params.get('sesli') === '1';

    if (!isNfcTrigger && !blindAssistMode) return;

    if (isNfcTrigger) {
      enableBlindAssistMode();
      triggerHaptic(HAPTIC_PATTERNS.nfcDetected);
    }

    // Attempt immediate narration; if mobile browser blocks ungestured audio, arm 1-tap anywhere
    const timer = setTimeout(() => {
      speakCustomText(fullSpokenText);
      // Verify after 250ms whether speechSynthesis actually started speaking
      setTimeout(() => {
        if (
          typeof window !== 'undefined' &&
          'speechSynthesis' in window &&
          !window.speechSynthesis.speaking &&
          (!audioElRef.current || audioElRef.current.paused)
        ) {
          setIsSpeaking(false);
          setAwaitingFirstTouchForNfc(true);
        }
      }, 280);
    }, 180);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, location.search]);

  // When awaitingFirstTouchForNfc is true, touching ANY pixel on screen starts narration immediately
  useEffect(() => {
    if (!awaitingFirstTouchForNfc) return;
    const onFirstTouchAnywhere = () => {
      setAwaitingFirstTouchForNfc(false);
      speakCustomText(fullSpokenText);
    };
    window.addEventListener('pointerdown', onFirstTouchAnywhere, { once: true });
    return () => window.removeEventListener('pointerdown', onFirstTouchAnywhere);
  }, [awaitingFirstTouchForNfc, fullSpokenText, speakCustomText]);

  // Anywhere Double-Tap & Shake-to-Listen Gestures (No need to hunt for buttons!)
  useEffect(() => {
    let lastTapTime = 0;
    let lastShakeTime = 0;
    let prevX: number | null = null;
    let prevY: number | null = null;
    let prevZ: number | null = null;

    const isInteractiveTarget = (el: EventTarget | null): boolean => {
      if (!(el instanceof HTMLElement)) return false;
      return Boolean(el.closest('button, a, input, select, textarea, video, audio'));
    };

    const onDoubleClick = (ev: MouseEvent) => {
      if (isInteractiveTarget(ev.target)) return;
      enableBlindAssistMode();
      toggleVoiceNarration();
    };

    const onTouchEnd = (ev: TouchEvent) => {
      if (isInteractiveTarget(ev.target)) return;
      const now = Date.now();
      if (now - lastTapTime > 40 && now - lastTapTime < 340) {
        ev.preventDefault();
        enableBlindAssistMode();
        toggleVoiceNarration();
        lastTapTime = 0;
      } else {
        lastTapTime = now;
      }
    };

    const onDeviceMotion = (ev: DeviceMotionEvent) => {
      const acc = ev.accelerationIncludingGravity;
      if (!acc || acc.x === null || acc.y === null || acc.z === null) return;
      if (prevX !== null && prevY !== null && prevZ !== null) {
        const delta =
          Math.abs(acc.x - prevX) + Math.abs(acc.y - prevY) + Math.abs(acc.z - prevZ);
        const now = Date.now();
        if (delta > 18 && now - lastShakeTime > 1100) {
          lastShakeTime = now;
          enableBlindAssistMode();
          toggleVoiceNarration();
        }
      }
      prevX = acc.x;
      prevY = acc.y;
      prevZ = acc.z;
    };

    window.addEventListener('dblclick', onDoubleClick);
    window.addEventListener('touchend', onTouchEnd, { passive: false });
    window.addEventListener('devicemotion', onDeviceMotion);

    return () => {
      window.removeEventListener('dblclick', onDoubleClick);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('devicemotion', onDeviceMotion);
    };
  }, [enableBlindAssistMode, toggleVoiceNarration]);

  const handleStartVoiceCommand = () => {
    if (listeningCommand) {
      stopVoiceCommandRef.current?.();
      setListeningCommand(false);
      return;
    }

    stopAllAudio(false);
    setCommandFeedback('Dinleniyor: "Dinle", "Durdur", "Yavaş", "Yön Tarifi" veya "112" deyin...');
    stopVoiceCommandRef.current = listenSingleVoiceCommand(
      (intent, rawText) => {
        if (intent === 'play' || intent === 'repeat') {
          setCommandFeedback(`Komut algılandı ("${rawText}") — Sesli anlatım başlatılıyor.`);
          speakCustomText(fullSpokenText);
        } else if (intent === 'stop') {
          setCommandFeedback(`Komut algılandı ("${rawText}") — Ses durduruldu.`);
          stopAllAudio(true);
        } else if (intent === 'slow') {
          setSpeechRate(0.85);
          setCommandFeedback(`Komut algılandı ("${rawText}") — Yavaş ve net okuma başlatıldı.`);
          speakCustomText(fullSpokenText, 0.85);
        } else if (intent === 'normal') {
          setSpeechRate(1);
          setCommandFeedback(`Komut algılandı ("${rawText}") — Normal hızda okuma başlatıldı.`);
          speakCustomText(fullSpokenText, 1);
        } else if (intent === 'direction') {
          const dirText = blindDirection
            ? `Yön Tarifi: ${blindDirection}`
            : `${title}. ${audioScript}`;
          setCommandFeedback(`Komut algılandı ("${rawText}") — Yön tarifi okunuyor.`);
          speakCustomText(dirText);
        } else if (intent === 'call112') {
          setCommandFeedback('112 Acil Çağrı ekranı açılıyor...');
          window.location.href = 'tel:112';
        } else {
          setCommandFeedback(
            `Anlaşılamadı ("${rawText}"). "Dinle", "Yavaş", "Yön Tarifi" veya "Durdur" diyebilirsiniz.`
          );
        }
      },
      (active, errMsg) => {
        setListeningCommand(active);
        if (errMsg) setCommandFeedback(errMsg);
      }
    );
  };

  useEffect(() => {
    if (!slidePlaying || videoSlides.length === 0) {
      if (slideTimerRef.current) clearInterval(slideTimerRef.current);
      return;
    }
    slideTimerRef.current = setInterval(() => {
      setSlideIdx((prev) => {
        if (prev + 1 >= videoSlides.length) {
          setSlidePlaying(false);
          return 0;
        }
        return prev + 1;
      });
    }, 4500);
    return () => {
      if (slideTimerRef.current) clearInterval(slideTimerRef.current);
    };
  }, [slidePlaying, videoSlides.length]);

  const activeSlide = videoSlides[slideIdx] || {
    timeLabel: 'Rehber',
    heading: title,
    subtitle: audioScript,
    imageUrl: resolvedPoster,
  };

  return (
    <div className="space-y-4">
      {/* NFC / AUTO-VOICE ONE-TAP GLASS BANNER (Shown only if mobile OS requires 1 touch to unlock audio) */}
      {awaitingFirstTouchForNfc && (
        <button
          type="button"
          onClick={() => speakCustomText(fullSpokenText)}
          className="w-full min-h-[76px] rounded-2xl border-2 border-[#0B192C] bg-[#0B192C] p-4 text-left text-white shadow-md flex items-center justify-between gap-3 cursor-pointer"
        >
          <span className="space-y-0.5">
            <span className="block font-mono text-xs font-extrabold text-[#5EEAD4] uppercase">
              NFC / Engelsiz Sesli Mod Hazır
            </span>
            <span className="block font-display text-base sm:text-lg font-extrabold">
              Sesli anlatımı başlatmak için ekranın herhangi bir yerine dokunun
            </span>
          </span>
          <Volume2 className="w-8 h-8 text-[#5EEAD4] shrink-0" aria-hidden="true" />
        </button>
      )}

      {/* 1. BLIND & LOW-VISION PRIMARY GIANT VOICE PANEL (64px+ height, gesture & voice command enabled) */}
      <div className="rounded-2xl border-2 border-[#0D6E6E] bg-white p-4 shadow-sm space-y-3.5">
        <button
          type="button"
          onClick={toggleVoiceNarration}
          aria-pressed={isSpeaking}
          className={cn(
            'w-full min-h-[64px] rounded-xl px-5 py-4 flex items-center justify-between gap-4 text-left font-display font-extrabold text-base sm:text-lg transition-colors cursor-pointer',
            isSpeaking
              ? 'bg-[#B91C1C] hover:bg-red-800 text-white'
              : 'bg-[#0D6E6E] hover:bg-[#0A5454] text-white'
          )}
        >
          <span className="flex items-center gap-3.5">
            {isSpeaking ? (
              <VolumeX className="w-7 h-7 shrink-0" aria-hidden="true" />
            ) : (
              <Volume2 className="w-7 h-7 shrink-0" aria-hidden="true" />
            )}
            <span>
              {isSpeaking
                ? 'Sesli Anlatımı Durdur'
                : 'Sesli Anlatımı Başlat (Görme Engelli Uyumlu)'}
            </span>
          </span>
          <span className="font-mono text-xs px-2.5 py-1 rounded bg-black/25 shrink-0">
            {isSpeaking ? 'OKUMA AÇIK' : 'DİNLE'}
          </span>
        </button>

        {/* Tactile Gesture Hint (Double-Tap Anywhere or Shake Phone) */}
        <div className="rounded-xl bg-[#F6F8FA] border border-slate-200 px-3.5 py-2.5 flex items-center gap-2.5 text-xs font-semibold text-slate-700">
          <Smartphone className="w-4 h-4 text-[#0D6E6E] shrink-0" aria-hidden="true" />
          <span>
            Buton aramadan <strong>ekrana çift dokunarak</strong> veya{' '}
            <strong>telefonu hafifçe sallayarak</strong> sesi başlatıp durdurabilirsiniz.
          </span>
        </div>

        {/* Clock-Face & Step-Count Spatial Guidance for Blind Users */}
        {blindDirection && (
          <div className="rounded-xl border border-[#0D6E6E]/35 bg-[#0D6E6E]/6 p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-display text-xs sm:text-sm font-extrabold text-[#0B192C]">
                <Compass className="w-4 h-4 text-[#0D6E6E] shrink-0" aria-hidden="true" />
                Görme Engelli Yön Tarifi (Saat Yönü &amp; Adım)
              </span>
              <button
                type="button"
                onClick={() => speakCustomText(`Yön Tarifi: ${blindDirection}`)}
                className="min-h-[36px] rounded-lg bg-[#0B192C] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
              >
                Yön Tarifini Dinle
              </button>
            </div>
            <p className="text-xs sm:text-sm font-semibold text-[#0B192C] leading-relaxed">
              {blindDirection}
            </p>
          </div>
        )}

        {/* Speed, Noise Clarity Filter & Hands-Free Voice Command Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-700">Hız:</span>
            <button
              type="button"
              onClick={() => setSpeechRate(1)}
              aria-pressed={speechRate === 1}
              className={cn(
                'min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer',
                speechRate === 1
                  ? 'bg-[#0B192C] text-white'
                  : 'bg-slate-100 text-slate-800'
              )}
            >
              Normal (1.0x)
            </button>
            <button
              type="button"
              onClick={() => setSpeechRate(0.85)}
              aria-pressed={speechRate === 0.85}
              className={cn(
                'min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer',
                speechRate === 0.85
                  ? 'bg-[#0B192C] text-white'
                  : 'bg-slate-100 text-slate-800'
              )}
            >
              Yavaş &amp; Net (0.85x)
            </button>

            <button
              type="button"
              onClick={() => setVoiceClarityOn((v) => !v)}
              aria-pressed={voiceClarityOn}
              className={cn(
                'min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer',
                voiceClarityOn
                  ? 'bg-[#0D6E6E] text-white'
                  : 'bg-slate-100 text-slate-800'
              )}
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              Gürültüde Net Ses
            </button>
          </div>

          {speechCmdAvailable && (
            <button
              type="button"
              onClick={handleStartVoiceCommand}
              aria-pressed={listeningCommand}
              className={cn(
                'min-h-[40px] inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-extrabold cursor-pointer transition-colors',
                listeningCommand
                  ? 'bg-[#B91C1C] text-white'
                  : 'border border-[#0B192C] bg-white text-[#0B192C] hover:bg-slate-50'
              )}
            >
              <Mic className="w-3.5 h-3.5" aria-hidden="true" />
              {listeningCommand ? 'Komut Dinleniyor...' : 'Sesli Komut Ver'}
            </button>
          )}
        </div>

        {commandFeedback && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-[#0B192C]"
          >
            {commandFeedback}
          </div>
        )}

        {resolvedAudio && (
          <audio
            ref={audioElRef}
            controls
            {...(!aboveTheFold ? ({ loading: 'lazy' } as Record<string, string>) : {})}
            preload="metadata"
            src={resolvedAudio}
            onPlay={() => attachSpeechClarityFilter(audioElRef.current)}
            onEnded={() => setIsSpeaking(false)}
            aria-label={`${title} ses kaydı`}
            className="h-10 w-full"
          />
        )}
      </div>

      {/* 2. VIDEO PLAYER (Real Uploaded MP4/WebM Video OR Real Royalty-Free Hospital Photo Video Guide) */}
      <div className="rounded-2xl border border-slate-200 bg-[#0B192C] overflow-hidden shadow-sm">
        {resolvedVideo ? (
          <video
            ref={videoElRef}
            controls
            playsInline
            width={960}
            height={540}
            poster={resolvedPoster}
            preload="metadata"
            onPlay={() => attachSpeechClarityFilter(videoElRef.current)}
            {...(!aboveTheFold ? ({ loading: 'lazy' } as Record<string, string>) : {})}
            className="w-full aspect-video object-cover bg-black"
          >
            <source src={resolvedVideo} />
            Tarayıcınız video oynatmayı desteklemiyor.
          </video>
        ) : (
          <div className="relative aspect-video w-full overflow-hidden bg-[#0B192C]">
            <img
              src={activeSlide.imageUrl || resolvedPoster}
              alt={imageAlt}
              width={960}
              height={540}
              loading={aboveTheFold ? 'eager' : 'lazy'}
              fetchPriority={aboveTheFold ? 'high' : 'auto'}
              decoding={aboveTheFold ? 'sync' : 'async'}
              className={cn(
                'w-full h-full object-cover object-center transition-transform duration-1000',
                slidePlaying ? 'scale-105' : 'scale-100'
              )}
            />
            {/* High-Contrast Readability Scrim */}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#0B192C] via-[#0B192C]/55 to-black/25"
            />

            {/* Top Badge */}
            <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
              <span className="rounded-lg bg-black/75 backdrop-blur-xs px-3 py-1 font-mono text-xs font-bold text-[#5EEAD4]">
                {activeSlide.timeLabel}
              </span>
              <button
                type="button"
                onClick={() => setSubtitlesOn((v) => !v)}
                aria-pressed={subtitlesOn}
                className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg bg-black/75 backdrop-blur-xs px-3 py-1 text-xs font-bold text-white cursor-pointer"
              >
                <Captions className="w-4 h-4 text-[#5EEAD4]" aria-hidden="true" />
                {subtitlesOn ? 'Altyazı Açık' : 'Altyazı Kapalı'}
              </button>
            </div>

            {/* Bottom Overlay Caption + Play Controls */}
            <div className="absolute bottom-0 inset-x-0 p-4 sm:p-5 space-y-3 text-white">
              <div className="space-y-1">
                <div className="font-display text-lg sm:text-xl font-extrabold leading-snug">
                  {activeSlide.heading}
                </div>
                {subtitlesOn && (
                  <p className="rounded-lg bg-black/75 px-3 py-2 text-xs sm:text-sm text-white leading-relaxed">
                    {activeSlide.subtitle}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !slidePlaying;
                      setSlidePlaying(next);
                      if (next && !isSpeaking) {
                        toggleVoiceNarration();
                      } else if (!next && isSpeaking) {
                        stopAllAudio(true);
                      }
                    }}
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#0D6E6E] hover:bg-[#0A5454] px-4 py-2 text-xs sm:text-sm font-extrabold text-white cursor-pointer"
                  >
                    {slidePlaying ? (
                      <>
                        <Pause className="w-4 h-4" aria-hidden="true" /> Videoyu Duraklat
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 fill-current" aria-hidden="true" /> Videolu Anlatımı Oynat
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSlideIdx(0);
                      setSlidePlaying(true);
                    }}
                    aria-label="Görsel anlatımı baştan başlat"
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                {videoSlides.length > 1 && (
                  <div className="flex items-center gap-1">
                    {videoSlides.map((sl, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSlideIdx(idx)}
                        aria-label={`${sl.timeLabel}: ${sl.heading}`}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center cursor-pointer"
                      >
                        <span
                          className={cn(
                            'block h-2.5 rounded-full transition-all',
                            idx === slideIdx ? 'w-6 bg-[#5EEAD4]' : 'w-2.5 bg-white/50'
                          )}
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 3. VERBATIM ACCESSIBLE TRANSCRIPT (Always visible for Deaf, Hard-of-Hearing & Screen Readers) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-2">
        <h2 className="font-display text-base font-bold text-[#0B192C]">
          Sesli ve Görüntülü Anlatım Metni
        </h2>
        <p className="text-sm sm:text-base leading-relaxed text-slate-700">
          {sentences.map((sentence, idx) => (
            <span
              key={idx}
              className={cn(
                'rounded px-1 py-0.5 mr-1 transition-colors',
                isSpeaking && idx === activeSentenceIdx
                  ? 'bg-[#CCFBF1] text-[#0B192C] font-bold'
                  : ''
              )}
            >
              {sentence}
            </span>
          ))}
        </p>
      </div>
    </div>
  );
};
