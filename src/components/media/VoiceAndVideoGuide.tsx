import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Activity,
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
  hasCprMetronome?: boolean;
  hasBreathingPacer?: boolean;
}

function formatSec(sec: number): string {
  const safe = Number.isFinite(sec) && sec > 0 ? sec : 0;
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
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
  hasCprMetronome,
}) => {
  const location = useLocation();
  const { blindAssistMode, enableBlindAssistMode } = useAcilora();

  const [resolvedPoster, setResolvedPoster] = useState<string>(
    imageUrl.startsWith('idb://') ? '/images/posters/triyaj-renkli-alanlar.webp' : imageUrl
  );
  const [resolvedVideo, setResolvedVideo] = useState<string>(
    videoUrl && !videoUrl.startsWith('idb://') ? videoUrl : ''
  );
  const [resolvedAudio, setResolvedAudio] = useState<string>(
    audioUrl && !audioUrl.startsWith('idb://') ? audioUrl : ''
  );

  const [isPlaying, setIsPlaying] = useState(false);
  const [speechRate, setSpeechRate] = useState<0.85 | 1>(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(55);

  const [listeningCommand, setListeningCommand] = useState(false);
  const [awaitingFirstTouchForNfc, setAwaitingFirstTouchForNfc] = useState(false);

  const [cprActive, setCprActive] = useState(false);
  const [cprPulse, setCprPulse] = useState(false);

  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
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
    if (urgentPrefixText) parts.push(`Önemli Uyarı: ${urgentPrefixText}.`);
    parts.push(`${title}.`);
    if (blindDirection) parts.push(blindDirection);
    parts.push(audioScript);
    return parts.join(' ');
  }, [urgentPrefixText, title, blindDirection, audioScript]);

  const stopPlayback = useCallback((withHaptic = false) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (videoElRef.current) {
      videoElRef.current.pause();
    }
    if (audioElRef.current) {
      audioElRef.current.pause();
    }
    if (withHaptic) {
      triggerHaptic(HAPTIC_PATTERNS.stopVoice);
    }
    setIsPlaying(false);
  }, []);

  const startPlayback = useCallback(
    (customRate?: 0.85 | 1) => {
      const rateToUse = customRate || speechRate;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      triggerHaptic(HAPTIC_PATTERNS.startVoice);
      setAwaitingFirstTouchForNfc(false);

      if (resolvedVideo && videoElRef.current) {
        videoElRef.current.playbackRate = rateToUse;
        videoElRef.current
          .play()
          .then(() => setIsPlaying(true))
          .catch(() => {
            setIsPlaying(false);
            setAwaitingFirstTouchForNfc(true);
          });
        return;
      }

      if (resolvedAudio && audioElRef.current) {
        audioElRef.current.playbackRate = rateToUse;
        audioElRef.current
          .play()
          .then(() => setIsPlaying(true))
          .catch(() => {
            setIsPlaying(false);
            setAwaitingFirstTouchForNfc(true);
          });
        return;
      }

      // Fallback TTS only when an item has neither video nor uploaded audio
      setIsPlaying(true);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          const utter = new SpeechSynthesisUtterance(fullSpokenText);
          utter.lang = 'tr-TR';
          utter.rate = rateToUse;
          const voices = window.speechSynthesis.getVoices();
          const trVoice = voices.find((v) => v.lang.toLowerCase().startsWith('tr'));
          if (trVoice) utter.voice = trVoice;
          utter.onend = () => setIsPlaying(false);
          utter.onerror = (ev) => {
            if (ev.error === 'not-allowed') {
              setIsPlaying(false);
              setAwaitingFirstTouchForNfc(true);
            }
          };
          window.speechSynthesis.speak(utter);
        } catch {
          // Ignore
        }
      }
    },
    [fullSpokenText, resolvedAudio, resolvedVideo, speechRate]
  );

  const togglePlay = useCallback(() => {
    requestMotionPermissionIfNeeded().catch(() => {});
    if (isPlaying) {
      stopPlayback(true);
    } else {
      startPlayback();
    }
  }, [isPlaying, startPlayback, stopPlayback]);

  const restartFromBeginning = () => {
    if (videoElRef.current) {
      videoElRef.current.currentTime = 0;
    }
    if (audioElRef.current) {
      audioElRef.current.currentTime = 0;
    }
    setCurrentTime(0);
    startPlayback();
  };

  useEffect(() => {
    setCurrentTime(0);
    setIsPlaying(false);
    return () => {
      stopPlayback(false);
      stopVoiceCommandRef.current?.();
      if (cprTimerRef.current) clearInterval(cprTimerRef.current);
      cprAudioCtxRef.current?.close().catch(() => {});
    };
  }, [title, resolvedVideo, stopPlayback]);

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
        // Ignore
      }
    }, 545);

    return () => {
      if (cprTimerRef.current) clearInterval(cprTimerRef.current);
    };
  }, [cprActive]);

  // NFC (?oto=1) & Blind Assist Auto-Play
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
    }, 180);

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

  // Silent Double-Tap & Shake-to-Play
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

  const progressPct = duration > 0 ? Math.min(100, Math.round((currentTime / duration) * 100)) : 0;

  return (
    <div className="space-y-2.5">
      {awaitingFirstTouchForNfc && (
        <button
          type="button"
          onClick={() => startPlayback()}
          className="w-full min-h-[48px] rounded-xl bg-[#0D6E6E] px-4 py-2.5 text-left text-white font-display text-xs sm:text-sm font-extrabold flex items-center justify-between gap-2 cursor-pointer"
        >
          <span>Videoyu başlatmak için ekrana dokunun</span>
          <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
        </button>
      )}

      {/* CLEAN UNOBSTRUCTED 9:16 VERTICAL VIDEO FRAME (Burned-in subtitles stay 100% visible!) */}
      <div className="relative mx-auto w-full aspect-[9/16] max-h-[66dvh] rounded-2xl overflow-hidden border border-white/15 bg-black shadow-lg">
        {resolvedVideo ? (
          <video
            ref={videoElRef}
            playsInline
            preload="metadata"
            poster={resolvedPoster}
            src={resolvedVideo}
            onLoadedMetadata={(e) => {
              const d = e.currentTarget.duration;
              if (Number.isFinite(d) && d > 0) setDuration(d);
            }}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => setIsPlaying(false)}
            onClick={togglePlay}
            className="w-full h-full object-contain bg-black cursor-pointer"
          />
        ) : (
          <img
            src={resolvedPoster}
            alt={imageAlt}
            width={540}
            height={960}
            fetchPriority="high"
            onClick={togglePlay}
            className="w-full h-full object-cover cursor-pointer"
          />
        )}

        {/* Center Play Overlay ONLY when paused */}
        {!isPlaying && (
          <button
            type="button"
            onClick={togglePlay}
            aria-label="Videoyu Oynat"
            className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-[#0D6E6E]/92 hover:bg-[#0F8A8A] text-white flex items-center justify-center shadow-2xl border-2 border-white/35 cursor-pointer active:scale-95 transition-transform"
          >
            <Play className="w-7 h-7 fill-current ml-0.5" aria-hidden="true" />
          </button>
        )}

        {hasCprMetronome && (
          <button
            type="button"
            onClick={() => setCprActive((v) => !v)}
            aria-pressed={cprActive}
            className={cn(
              'absolute top-3 right-3 min-h-[36px] inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold text-white cursor-pointer transition-transform',
              cprActive ? 'bg-[#B91C1C]' : 'bg-black/65',
              cprPulse ? 'scale-108' : 'scale-100'
            )}
          >
            <Activity className="w-3.5 h-3.5" aria-hidden="true" />
            {cprActive ? '110/dk Açık' : '110/dk Ritim'}
          </button>
        )}
      </div>

      {/* SLEEK CONTROL BAR BELOW VIDEO (Zero overlap with burned-in video subtitles!) */}
      <div className="rounded-xl border border-white/12 bg-white/6 px-3 py-2.5 space-y-2">
        <div
          role="progressbar"
          aria-label="Video ilerleme çubuğu"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          onClick={(e) => {
            if (!videoElRef.current || !duration) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            videoElRef.current.currentTime = ratio * duration;
          }}
          className="w-full h-1.5 rounded-full bg-white/20 overflow-hidden cursor-pointer"
        >
          <div
            className="h-full bg-[#5EEAD4] transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={togglePlay}
              aria-pressed={isPlaying}
              className={cn(
                'min-h-[38px] inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-extrabold text-white cursor-pointer',
                isPlaying ? 'bg-[#B91C1C]' : 'bg-[#0D6E6E]'
              )}
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  Duraklat
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  Oynat
                </>
              )}
            </button>

            <button
              type="button"
              onClick={restartFromBeginning}
              aria-label="Baştan başlat"
              className="min-h-[38px] min-w-[38px] rounded-lg bg-white/10 hover:bg-white/18 text-white flex items-center justify-center cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <span className="font-mono text-[11px] text-slate-300 pl-1">
              {formatSec(currentTime)} / {formatSec(duration)}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const next = speechRate === 1 ? 0.85 : 1;
                setSpeechRate(next);
                if (videoElRef.current) videoElRef.current.playbackRate = next;
              }}
              aria-pressed={speechRate === 0.85}
              className="min-h-[38px] rounded-lg bg-white/10 hover:bg-white/18 px-2.5 text-xs font-bold text-white cursor-pointer"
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
                  'min-h-[38px] min-w-[38px] rounded-lg flex items-center justify-center text-white cursor-pointer',
                  listeningCommand ? 'bg-[#B91C1C]' : 'bg-white/10 hover:bg-white/18'
                )}
              >
                {listeningCommand ? (
                  <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>
            )}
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
