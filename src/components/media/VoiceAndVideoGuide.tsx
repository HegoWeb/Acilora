import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Captions,
  Mic,
  Pause,
  Play,
  RotateCcw,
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
  const [activeSentenceIdx, setActiveSentenceIdx] = useState(0);

  const [listeningCommand, setListeningCommand] = useState(false);
  const [commandFeedback, setCommandFeedback] = useState('');
  const [awaitingFirstTouchForNfc, setAwaitingFirstTouchForNfc] = useState(false);

  const [slidePlaying, setSlidePlaying] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);
  const [subtitlesOn, setSubtitlesOn] = useState(true);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const sentenceTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const slideTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stopVoiceCommandRef = useRef<(() => void) | null>(null);

  const speechCmdAvailable = useMemo(() => isSpeechRecognitionSupported(), []);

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
      parts.push(blindDirection);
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
          utter.rate = rateToUse;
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
    [fullSpokenText, resolvedAudio, sentences.length, speechRate, stopAllAudio]
  );

  const toggleVoiceNarration = useCallback(() => {
    requestMotionPermissionIfNeeded().catch(() => {});
    if (isSpeaking) {
      stopAllAudio(true);
      return;
    }
    speakCustomText(fullSpokenText);
  }, [fullSpokenText, isSpeaking, speakCustomText, stopAllAudio]);

  useEffect(() => {
    return () => {
      stopAllAudio(false);
      stopVoiceCommandRef.current?.();
      if (slideTimerRef.current) clearInterval(slideTimerRef.current);
    };
  }, [fullSpokenText, stopAllAudio]);

  // Silent NFC (?oto=1 / ?nfc=1 / ?sesli=1) & Screen-Reader Auto-Voice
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

    const timer = setTimeout(() => {
      speakCustomText(fullSpokenText);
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

  useEffect(() => {
    if (!awaitingFirstTouchForNfc) return;
    const onFirstTouchAnywhere = () => {
      setAwaitingFirstTouchForNfc(false);
      speakCustomText(fullSpokenText);
    };
    window.addEventListener('pointerdown', onFirstTouchAnywhere, { once: true });
    return () => window.removeEventListener('pointerdown', onFirstTouchAnywhere);
  }, [awaitingFirstTouchForNfc, fullSpokenText, speakCustomText]);

  // Silent Background Gestures: Double-Tap Empty Area or Shake Phone to Listen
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
    setCommandFeedback('"Dinle", "Durdur", "Yavaş" veya "112" deyin...');
    stopVoiceCommandRef.current = listenSingleVoiceCommand(
      (intent) => {
        setCommandFeedback('');
        if (intent === 'play' || intent === 'repeat') {
          speakCustomText(fullSpokenText);
        } else if (intent === 'stop') {
          stopAllAudio(true);
        } else if (intent === 'slow') {
          setSpeechRate(0.85);
          speakCustomText(fullSpokenText, 0.85);
        } else if (intent === 'normal') {
          setSpeechRate(1);
          speakCustomText(fullSpokenText, 1);
        } else if (intent === 'direction') {
          speakCustomText(blindDirection || fullSpokenText);
        } else if (intent === 'call112') {
          window.location.href = 'tel:112';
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
    <div className="space-y-3">
      {/* Shown ONLY when opened via NFC tag if mobile OS blocks ungestured audio */}
      {awaitingFirstTouchForNfc && (
        <button
          type="button"
          onClick={() => speakCustomText(fullSpokenText)}
          className="w-full min-h-[60px] rounded-2xl bg-[#0B192C] px-4 py-3 text-left text-white flex items-center justify-between gap-3 cursor-pointer"
        >
          <span className="font-display text-sm sm:text-base font-bold">
            Sesli anlatımı başlatmak için ekrana dokunun
          </span>
          <Volume2 className="w-6 h-6 text-[#5EEAD4] shrink-0" aria-hidden="true" />
        </button>
      )}

      {/* 1. CLEAN MOBILE-FIRST VIDEO STAGE RIGHT AT THE TOP */}
      <div className="rounded-2xl border border-slate-200 bg-[#0B192C] overflow-hidden shadow-xs">
        {resolvedVideo ? (
          <video
            ref={videoElRef}
            controls
            playsInline
            width={960}
            height={540}
            poster={resolvedPoster}
            preload="metadata"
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
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#0B192C] via-[#0B192C]/45 to-black/15"
            />

            <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
              <span className="rounded-lg bg-black/70 px-2.5 py-1 font-mono text-[11px] font-bold text-[#5EEAD4]">
                {activeSlide.timeLabel}
              </span>
              <button
                type="button"
                onClick={() => setSubtitlesOn((v) => !v)}
                aria-pressed={subtitlesOn}
                className="min-h-[36px] inline-flex items-center gap-1 rounded-lg bg-black/70 px-2.5 py-1 text-xs font-bold text-white cursor-pointer"
              >
                <Captions className="w-3.5 h-3.5 text-[#5EEAD4]" aria-hidden="true" />
                {subtitlesOn ? 'Altyazı' : 'Altyazı Kapalı'}
              </button>
            </div>

            <div className="absolute bottom-0 inset-x-0 p-3 sm:p-4 space-y-1.5 sm:space-y-2.5 text-white">
              <div className="space-y-0.5 sm:space-y-1">
                <div className="font-display text-sm sm:text-lg font-extrabold leading-tight">
                  {activeSlide.heading}
                </div>
                {subtitlesOn && (
                  <p className="rounded-lg bg-black/70 px-2.5 py-1 text-[11px] sm:text-xs text-white leading-snug line-clamp-2">
                    {activeSlide.subtitle}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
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
                    className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#0D6E6E] hover:bg-[#0A5454] px-3.5 py-2 text-xs font-extrabold text-white cursor-pointer"
                  >
                    {slidePlaying ? (
                      <>
                        <Pause className="w-3.5 h-3.5" aria-hidden="true" /> Duraklat
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" /> Videoyu Oynat
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSlideIdx(0);
                      setSlidePlaying(true);
                    }}
                    aria-label="Baştan oynat"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                {videoSlides.length > 1 && (
                  <div className="flex items-center gap-0.5">
                    {videoSlides.map((sl, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSlideIdx(idx)}
                        aria-label={`${sl.timeLabel}: ${sl.heading}`}
                        className="min-h-[36px] min-w-[30px] flex items-center justify-center cursor-pointer"
                      >
                        <span
                          className={cn(
                            'block h-2 rounded-full transition-all',
                            idx === slideIdx ? 'w-5 bg-[#5EEAD4]' : 'w-2 bg-white/50'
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

      {/* 2. SINGLE SLEEK VOICE BAR (Short, Crisp Label — Zero Clutter!) */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={toggleVoiceNarration}
          aria-pressed={isSpeaking}
          className={cn(
            'flex-1 min-h-[52px] rounded-xl px-4 py-3 flex items-center justify-center gap-2.5 font-display font-extrabold text-base transition-colors cursor-pointer shadow-xs',
            isSpeaking
              ? 'bg-[#B91C1C] hover:bg-red-800 text-white'
              : 'bg-[#0D6E6E] hover:bg-[#0A5454] text-white'
          )}
        >
          {isSpeaking ? (
            <>
              <VolumeX className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>Sesi Durdur</span>
            </>
          ) : (
            <>
              <Volume2 className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>Sesli Dinle</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => setSpeechRate((r) => (r === 1 ? 0.85 : 1))}
          aria-pressed={speechRate === 0.85}
          className={cn(
            'min-h-[52px] rounded-xl border px-3.5 text-xs font-extrabold transition-colors cursor-pointer shrink-0',
            speechRate === 0.85
              ? 'border-[#0B192C] bg-[#0B192C] text-white'
              : 'border-slate-200 bg-white text-[#0B192C]'
          )}
        >
          {speechRate === 0.85 ? '0.85x' : '1.0x'}
        </button>

        {speechCmdAvailable && (
          <button
            type="button"
            onClick={handleStartVoiceCommand}
            aria-pressed={listeningCommand}
            aria-label={listeningCommand ? 'Sesli Komut Dinleniyor' : 'Sesli Komut'}
            className={cn(
              'min-h-[52px] min-w-[52px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer shrink-0',
              listeningCommand
                ? 'border-[#B91C1C] bg-[#B91C1C] text-white'
                : 'border-slate-200 bg-white text-[#0B192C]'
            )}
          >
            <Mic className="w-5 h-5" aria-hidden="true" />
          </button>
        )}
      </div>

      {commandFeedback && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl bg-white border border-slate-200 px-3.5 py-2 text-xs font-semibold text-[#0B192C]"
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
          onEnded={() => setIsSpeaking(false)}
          aria-label={`${title} ses kaydı`}
          className="h-10 w-full"
        />
      )}

      {/* 3. CLEAN WRITTEN EXPLANATION CARD */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-1.5">
        <h2 className="font-display text-sm font-bold text-[#0B192C]">
          Yazılı Anlatım
        </h2>
        <p className="text-sm leading-relaxed text-slate-700">
          {sentences.map((sentence, idx) => (
            <span
              key={idx}
              className={cn(
                'rounded px-0.5 mr-1 transition-colors',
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
