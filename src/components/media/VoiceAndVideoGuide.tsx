import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Activity,
  Mic,
  Pause,
  Play,
  Volume2,
  VolumeX,
  Wind,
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
  hasCprMetronome?: boolean;
  hasBreathingPacer?: boolean;
}

function formatSec(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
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
  hasCprMetronome,
  hasBreathingPacer,
}) => {
  const location = useLocation();
  const { blindAssistMode, enableBlindAssistMode } = useAcilora();

  const [resolvedPoster, setResolvedPoster] = useState<string>(
    imageUrl.startsWith('idb://') ? '/images/acil-giris.webp' : imageUrl
  );
  const [resolvedVideo, setResolvedVideo] = useState<string>('');
  const [resolvedAudio, setResolvedAudio] = useState<string>('');

  const [isPlaying, setIsPlaying] = useState(false);
  const [speechRate, setSpeechRate] = useState<0.85 | 1>(1);
  const [activeSentenceIdx, setActiveSentenceIdx] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);

  const [listeningCommand, setListeningCommand] = useState(false);
  const [awaitingFirstTouchForNfc, setAwaitingFirstTouchForNfc] = useState(false);

  // Interactive visual pacer state (Breathing 4s/8s countdown or 110 BPM CPR)
  const [breathCountdown, setBreathCountdown] = useState<{ count: number; phase: 'in' | 'out' } | null>(
    hasBreathingPacer ? { count: 4, phase: 'in' } : null
  );
  const [cprActive, setCprActive] = useState(false);
  const [cprPulse, setCprPulse] = useState(false);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const sentenceTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const clockTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const cprTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const cprAudioCtxRef = useRef<AudioContext | null>(null);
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
    const split = audioScript
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    return split.length > 0 ? split : [title];
  }, [audioScript, title]);

  const totalSec = Math.max(20, sentences.length * 5);

  const stopPlayback = useCallback((withHaptic = false) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (audioElRef.current) {
      audioElRef.current.pause();
    }
    if (videoElRef.current) {
      videoElRef.current.pause();
    }
    if (sentenceTimerRef.current) {
      clearInterval(sentenceTimerRef.current);
      sentenceTimerRef.current = null;
    }
    if (clockTimerRef.current) {
      clearInterval(clockTimerRef.current);
      clockTimerRef.current = null;
    }
    if (withHaptic) {
      triggerHaptic(HAPTIC_PATTERNS.stopVoice);
    }
    setIsPlaying(false);
  }, []);

  const startPlayback = useCallback(
    (customRate?: 0.85 | 1) => {
      const rateToUse = customRate || speechRate;
      stopPlayback(false);
      triggerHaptic(HAPTIC_PATTERNS.startVoice);
      setIsPlaying(true);
      setActiveSentenceIdx(0);
      setElapsedSec(0);
      setAwaitingFirstTouchForNfc(false);

      clockTimerRef.current = setInterval(() => {
        setElapsedSec((s) => (s + 1 <= totalSec ? s + 1 : totalSec));
      }, 1000);

      // If hospital uploaded a real MP4/WebM video with its own sound, play video directly
      if (resolvedVideo && videoElRef.current) {
        videoElRef.current.playbackRate = rateToUse;
        videoElRef.current.play().catch(() => {
          setIsPlaying(false);
          setAwaitingFirstTouchForNfc(true);
        });
        return;
      }

      if (resolvedAudio && audioElRef.current) {
        audioElRef.current.playbackRate = rateToUse;
        audioElRef.current.play().catch(() => {
          setIsPlaying(false);
          setAwaitingFirstTouchForNfc(true);
        });
        return;
      }

      let idx = 0;
      sentenceTimerRef.current = setInterval(() => {
        idx += 1;
        if (idx >= sentences.length) {
          stopPlayback(false);
          setActiveSentenceIdx(0);
          setElapsedSec(0);
        } else {
          setActiveSentenceIdx(idx);
        }
      }, rateToUse === 0.85 ? 5200 : 4100);

      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(fullSpokenText);
          utter.lang = 'tr-TR';
          utter.rate = rateToUse;
          utter.volume = 1;
          const voices = window.speechSynthesis.getVoices();
          const trVoice = voices.find((v) => v.lang.toLowerCase().startsWith('tr'));
          if (trVoice) utter.voice = trVoice;
          utter.onend = () => {
            stopPlayback(false);
            setActiveSentenceIdx(0);
          };
          utter.onerror = (ev) => {
            if (ev.error === 'not-allowed') {
              stopPlayback(false);
              setAwaitingFirstTouchForNfc(true);
            }
          };
          window.speechSynthesis.speak(utter);
        } catch {
          // Sentence subtitle progression continues smoothly
        }
      }
    },
    [fullSpokenText, resolvedAudio, resolvedVideo, sentences.length, speechRate, stopPlayback, totalSec]
  );

  const togglePlay = useCallback(() => {
    requestMotionPermissionIfNeeded().catch(() => {});
    if (isPlaying) {
      stopPlayback(true);
    } else {
      startPlayback();
    }
  }, [isPlaying, startPlayback, stopPlayback]);

  useEffect(() => {
    return () => {
      stopPlayback(false);
      stopVoiceCommandRef.current?.();
      if (cprTimerRef.current) clearInterval(cprTimerRef.current);
      cprAudioCtxRef.current?.close().catch(() => {});
    };
  }, [fullSpokenText, stopPlayback]);

  // Breathing 4s inhale / 8s exhale pacer (like 00:26 in reference video)
  useEffect(() => {
    if (!hasBreathingPacer) {
      setBreathCountdown(null);
      return;
    }
    setBreathCountdown({ count: 4, phase: 'in' });
    if (!isPlaying) return;

    const timer = setInterval(() => {
      setBreathCountdown((prev) => {
        if (!prev) return { count: 4, phase: 'in' };
        if (prev.count > 1) return { ...prev, count: prev.count - 1 };
        return prev.phase === 'in'
          ? { count: 8, phase: 'out' }
          : { count: 4, phase: 'in' };
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [hasBreathingPacer, isPlaying]);

  // 110 BPM CPR Metronome
  useEffect(() => {
    if (!cprActive) {
      if (cprTimerRef.current) clearInterval(cprTimerRef.current);
      return;
    }
    cprTimerRef.current = setInterval(() => {
      triggerHaptic(HAPTIC_PATTERNS.cprBeat);
      setCprPulse(true);
      setTimeout(() => setCprPulse(false), 150);
      try {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtor) {
          if (!cprAudioCtxRef.current || cprAudioCtxRef.current.state === 'closed') {
            cprAudioCtxRef.current = new AudioCtor();
          }
          const ctx = cprAudioCtxRef.current;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(880, ctx.currentTime);
          gain.gain.setValueAtTime(0.14, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.07);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 0.075);
        }
      } catch {
        // Ignore audio context restriction
      }
    }, 545);

    return () => {
      if (cprTimerRef.current) clearInterval(cprTimerRef.current);
    };
  }, [cprActive]);

  // Auto-start when opened via NFC (?oto=1) or when blindAssistMode is enabled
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

    const t = setTimeout(() => {
      startPlayback();
      setTimeout(() => {
        if (
          typeof window !== 'undefined' &&
          'speechSynthesis' in window &&
          !window.speechSynthesis.speaking &&
          (!audioElRef.current || audioElRef.current.paused) &&
          (!videoElRef.current || videoElRef.current.paused)
        ) {
          setIsPlaying(false);
          setAwaitingFirstTouchForNfc(true);
        }
      }, 280);
    }, 150);

    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!awaitingFirstTouchForNfc) return;
    const onTouch = () => {
      setAwaitingFirstTouchForNfc(false);
      startPlayback();
    };
    window.addEventListener('pointerdown', onTouch, { once: true });
    return () => window.removeEventListener('pointerdown', onTouch);
  }, [awaitingFirstTouchForNfc, startPlayback]);

  // Silent Double-Tap & Shake-to-Listen
  useEffect(() => {
    let lastTap = 0;
    let lastShake = 0;
    let px: number | null = null;
    let py: number | null = null;
    let pz: number | null = null;

    const isCtrl = (el: EventTarget | null) =>
      el instanceof HTMLElement && Boolean(el.closest('button, a, input, video, audio'));

    const onDbl = (ev: MouseEvent) => {
      if (isCtrl(ev.target)) return;
      enableBlindAssistMode();
      togglePlay();
    };
    const onTouchEnd = (ev: TouchEvent) => {
      if (isCtrl(ev.target)) return;
      const now = Date.now();
      if (now - lastTap > 40 && now - lastTap < 340) {
        ev.preventDefault();
        enableBlindAssistMode();
        togglePlay();
        lastTap = 0;
      } else {
        lastTap = now;
      }
    };
    const onMotion = (ev: DeviceMotionEvent) => {
      const a = ev.accelerationIncludingGravity;
      if (!a || a.x === null || a.y === null || a.z === null) return;
      if (px !== null && py !== null && pz !== null) {
        const d = Math.abs(a.x - px) + Math.abs(a.y - py) + Math.abs(a.z - pz);
        const now = Date.now();
        if (d > 18 && now - lastShake > 1100) {
          lastShake = now;
          enableBlindAssistMode();
          togglePlay();
        }
      }
      px = a.x;
      py = a.y;
      pz = a.z;
    };

    window.addEventListener('dblclick', onDbl);
    window.addEventListener('touchend', onTouchEnd, { passive: false });
    window.addEventListener('devicemotion', onMotion);
    return () => {
      window.removeEventListener('dblclick', onDbl);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('devicemotion', onMotion);
    };
  }, [enableBlindAssistMode, togglePlay]);

  const handleVoiceCommand = () => {
    if (listeningCommand) {
      stopVoiceCommandRef.current?.();
      setListeningCommand(false);
      return;
    }
    stopPlayback(false);
    stopVoiceCommandRef.current = listenSingleVoiceCommand(
      (intent) => {
        if (intent === 'play' || intent === 'repeat') startPlayback();
        else if (intent === 'stop') stopPlayback(true);
        else if (intent === 'slow') {
          setSpeechRate(0.85);
          startPlayback(0.85);
        } else if (intent === 'normal') {
          setSpeechRate(1);
          startPlayback(1);
        } else if (intent === 'call112') {
          window.location.href = 'tel:112';
        }
      },
      (active) => setListeningCommand(active)
    );
  };

  const slideIndex =
    videoSlides.length > 0
      ? Math.min(
          videoSlides.length - 1,
          Math.floor((activeSentenceIdx / Math.max(1, sentences.length)) * videoSlides.length)
        )
      : 0;
  const currentSlide = videoSlides[slideIndex];
  const currentSubtitle = sentences[activeSentenceIdx] || currentSlide?.subtitle || title;

  return (
    <div className="space-y-3">
      {awaitingFirstTouchForNfc && (
        <button
          type="button"
          onClick={() => startPlayback()}
          className="w-full min-h-[54px] rounded-2xl bg-[#0D6E6E] px-4 py-3 text-left text-white font-display text-sm font-extrabold flex items-center justify-between gap-2 cursor-pointer"
        >
          <span>Sesli videoyu başlatmak için ekrana dokunun</span>
          <Volume2 className="w-5 h-5 shrink-0" aria-hidden="true" />
        </button>
      )}

      {/* VERTICAL 9:16 REELS-STYLE MOBILE STAGE (Like 00:17–00:29 in Reference Video) */}
      <div className="relative mx-auto w-full aspect-[9/13] max-h-[68dvh] rounded-3xl overflow-hidden border border-white/15 bg-[#0B192C] shadow-xl">
        {resolvedVideo ? (
          <video
            ref={videoElRef}
            playsInline
            poster={resolvedPoster}
            src={resolvedVideo}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => setIsPlaying(false)}
            onClick={togglePlay}
            className="w-full h-full object-cover cursor-pointer"
          />
        ) : (
          <img
            src={currentSlide?.imageUrl || resolvedPoster}
            alt={imageAlt}
            width={720}
            height={1040}
            fetchPriority="high"
            decoding="sync"
            onClick={togglePlay}
            className={cn(
              'w-full h-full object-cover object-center transition-transform duration-1000 cursor-pointer',
              isPlaying ? 'scale-105' : 'scale-100'
            )}
          />
        )}

        {/* Subtle Top & Bottom Readability Gradient */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060E1A]/95 via-[#060E1A]/20 to-black/35"
        />

        {/* Top-Left Minimal Speaker Status Pill */}
        <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-black/55 backdrop-blur-xs px-3 py-1 text-xs font-bold text-white">
            <span
              className={cn(
                'w-2 h-2 rounded-full',
                isPlaying ? 'bg-[#34D399] animate-pulse' : 'bg-slate-400'
              )}
            />
            {isPlaying ? 'Sesli Anlatılıyor' : 'Hazır'}
          </span>

          {hasCprMetronome && (
            <button
              type="button"
              onClick={() => setCprActive((v) => !v)}
              aria-pressed={cprActive}
              className={cn(
                'min-h-[36px] inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-extrabold text-white cursor-pointer transition-transform',
                cprActive ? 'bg-[#B91C1C]' : 'bg-black/65',
                cprPulse ? 'scale-108' : 'scale-100'
              )}
            >
              <Activity className="w-3.5 h-3.5" aria-hidden="true" />
              {cprActive ? '110/dk Açık' : '110/dk Ritim'}
            </button>
          )}
        </div>

        {/* Interactive Breathing Countdown Badge (Positioned cleanly above subtitle so faces stay clear) */}
        {breathCountdown && (
          <div className="pointer-events-none absolute right-3.5 top-14 flex items-center gap-2 rounded-2xl bg-[#0B192C]/85 backdrop-blur-xs border border-white/25 px-3 py-2 shadow-lg">
            <div
              className={cn(
                'w-10 h-10 rounded-full flex items-center justify-center font-display text-lg font-extrabold text-white transition-transform duration-700',
                breathCountdown.phase === 'in'
                  ? 'bg-[#0D6E6E] scale-105'
                  : 'bg-[#047857] scale-95'
              )}
            >
              {breathCountdown.count}
            </div>
            <div className="pr-1">
              <div className="text-[11px] font-extrabold text-[#5EEAD4] flex items-center gap-1">
                <Wind className="w-3 h-3" aria-hidden="true" />
                Nefes Ritmi
              </div>
              <div className="text-xs font-bold text-white">
                {breathCountdown.phase === 'in' ? 'Burnunuzdan alın' : 'Yavaşça verin'}
              </div>
            </div>
          </div>
        )}

        {/* Center Big Play Button Overlay when Paused */}
        {!isPlaying && (
          <button
            type="button"
            onClick={togglePlay}
            aria-label="Sesli Videoyu Başlat"
            className="absolute inset-0 m-auto w-18 h-18 rounded-full bg-[#0D6E6E]/95 hover:bg-[#0F8A8A] text-white flex items-center justify-center shadow-2xl border-2 border-white/30 cursor-pointer active:scale-95 transition-transform"
          >
            <Play className="w-8 h-8 fill-current ml-0.5" aria-hidden="true" />
          </button>
        )}

        {/* Bottom Synced Subtitle + Scrubber & Audio Controls */}
        <div className="absolute bottom-0 inset-x-0 p-4 space-y-3">
          {/* Live Subtitle Box (Matches 00:20 of reference video) */}
          <div className="rounded-2xl bg-black/75 backdrop-blur-xs px-4 py-2.5 text-center">
            <p className="text-sm sm:text-base font-bold text-white leading-snug">
              {currentSubtitle}
            </p>
          </div>

          {/* Progress Bar */}
          <div className="w-full h-1 rounded-full bg-white/25 overflow-hidden">
            <div
              className="h-full bg-[#5EEAD4] transition-all duration-500"
              style={{ width: `${Math.min(100, Math.round((elapsedSec / totalSec) * 100))}%` }}
            />
          </div>

          {/* Clean Bottom Control Row */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={togglePlay}
                aria-pressed={isPlaying}
                className={cn(
                  'min-h-[42px] inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-extrabold text-white cursor-pointer',
                  isPlaying ? 'bg-[#B91C1C]' : 'bg-[#0D6E6E]'
                )}
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-4 h-4" aria-hidden="true" />
                    Durdur
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                    Sesli İzle
                  </>
                )}
              </button>

              <span className="font-mono text-xs text-slate-200">
                {formatSec(elapsedSec)} / {formatSec(totalSec)}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSpeechRate((r) => (r === 1 ? 0.85 : 1))}
                aria-pressed={speechRate === 0.85}
                className="min-h-[38px] rounded-xl bg-white/15 hover:bg-white/25 px-2.5 text-xs font-bold text-white cursor-pointer"
              >
                {speechRate === 0.85 ? '0.85x' : '1.0x'}
              </button>

              {speechCmdAvailable && (
                <button
                  type="button"
                  onClick={handleVoiceCommand}
                  aria-pressed={listeningCommand}
                  aria-label="Sesli Komut"
                  className={cn(
                    'min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-white cursor-pointer',
                    listeningCommand ? 'bg-[#B91C1C]' : 'bg-white/15 hover:bg-white/25'
                  )}
                >
                  {listeningCommand ? (
                    <VolumeX className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Mic className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {resolvedAudio && (
        <audio
          ref={audioElRef}
          src={resolvedAudio}
          preload="metadata"
          onEnded={() => setIsPlaying(false)}
          className="hidden"
        />
      )}
    </div>
  );
};
