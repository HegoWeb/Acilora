import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Activity,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAcilora, type VideoCaptionSlide } from '@/store/aciloraStore';
import { useVoiceAssistant, type VoiceActionDetail } from '@/context/VoiceAssistantContext';
import { UI_STRINGS } from '@/lib/i18n';
import { loadMediaObjectUrl } from '@/lib/mediaStorage';
import {
  HAPTIC_PATTERNS,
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
  const { blindAssistMode, enableBlindAssistMode, lang } = useAcilora();
  const t = UI_STRINGS[lang];
  const {
    speak,
    stopSpeaking,
    isListening,
    continuousListening,
    toggleListening,
    needsTouchUnlock,
    voiceStatusMessage,
  } = useVoiceAssistant();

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
  const [isMuted, setIsMuted] = useState(false);
  const [silentAudioRescueActive, setSilentAudioRescueActive] = useState(false);
  const [speechRate, setSpeechRate] = useState<0.85 | 1>(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(55);

  const [awaitingFirstTouchForNfc, setAwaitingFirstTouchForNfc] = useState(false);

  const [cprActive, setCprActive] = useState(false);
  const [cprPulse, setCprPulse] = useState(false);

  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const startPlaybackRef = useRef<(customRate?: 0.85 | 1) => void>(() => {});
  const autoPlayedRouteRef = useRef<string>('');
  const checkedAudioProbeUrlRef = useRef<string>('');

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

  const stopPlayback = useCallback(
    (withHaptic = false) => {
      stopSpeaking();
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
    },
    [stopSpeaking]
  );

  const startPlayback = useCallback(
    (customRate?: 0.85 | 1) => {
      const rateToUse = customRate || speechRate;
      stopSpeaking();
      triggerHaptic(HAPTIC_PATTERNS.startVoice);
      setAwaitingFirstTouchForNfc(false);

      if (resolvedVideo && videoElRef.current) {
        videoElRef.current.muted = isMuted;
        videoElRef.current.volume = 1;
        videoElRef.current.playbackRate = rateToUse;
        videoElRef.current
          .play()
          .then(() => {
            setIsPlaying(true);
            // Rescue legacy silent .webm files encoded at -80dB cleanly via Turkish TTS audioScript
            if (
              !isMuted &&
              audioScript &&
              resolvedVideo.toLowerCase().includes('.webm') &&
              resolvedVideo.startsWith('/cdn/') &&
              checkedAudioProbeUrlRef.current !== resolvedVideo
            ) {
              checkedAudioProbeUrlRef.current = resolvedVideo;
              fetch(resolvedVideo)
                .then((r) => (r.ok ? r.arrayBuffer() : null))
                .then(async (ab) => {
                  if (!ab) return;
                  const AudioCtor =
                    window.AudioContext ||
                    (window as unknown as { webkitAudioContext: typeof AudioContext })
                      .webkitAudioContext;
                  if (!AudioCtor) return;
                  const probeCtx = new AudioCtor();
                  try {
                    const decoded = await probeCtx.decodeAudioData(ab);
                    const ch = decoded.getChannelData(0);
                    let maxAbs = 0;
                    for (let i = 0; i < ch.length; i += 8) {
                      const v = Math.abs(ch[i]);
                      if (v > maxAbs) maxAbs = v;
                      if (maxAbs >= 0.002) break;
                    }
                    if (maxAbs < 0.002 && videoElRef.current && !videoElRef.current.paused) {
                      setSilentAudioRescueActive(true);
                      speak(audioScript, { rate: rateToUse });
                    }
                  } finally {
                    probeCtx.close().catch(() => {});
                  }
                })
                .catch(() => {});
            } else if (!isMuted && silentAudioRescueActive && audioScript) {
              speak(audioScript, { rate: rateToUse });
            }
          })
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
      speak(fullSpokenText, {
        rate: rateToUse,
        onDone: () => setIsPlaying(false),
      });
    },
    [
      audioScript,
      fullSpokenText,
      isMuted,
      resolvedAudio,
      resolvedVideo,
      silentAudioRescueActive,
      speak,
      speechRate,
      stopSpeaking,
    ]
  );

  useEffect(() => {
    startPlaybackRef.current = startPlayback;
  }, [startPlayback]);

  const togglePlay = useCallback(() => {
    requestMotionPermissionIfNeeded().catch(() => {});
    if (isPlaying) {
      stopPlayback(true);
    } else {
      startPlayback();
    }
  }, [isPlaying, startPlayback, stopPlayback]);

  const restartFromBeginning = useCallback(() => {
    if (videoElRef.current) {
      videoElRef.current.currentTime = 0;
    }
    if (audioElRef.current) {
      audioElRef.current.currentTime = 0;
    }
    setCurrentTime(0);
    startPlayback();
  }, [startPlayback]);

  useEffect(() => {
    const videoEl = videoElRef.current;
    const audioEl = audioElRef.current;
    return () => {
      stopSpeaking();
      if (videoEl) videoEl.pause();
      if (audioEl) audioEl.pause();
    };
  }, [stopSpeaking]);

  // 110 BPM CPR Metronome
  useEffect(() => {
    if (!cprActive) return;
    let beatResetTimer: ReturnType<typeof setTimeout> | null = null;
    let audioCtx: AudioContext | null = null;

    const timer = setInterval(() => {
      triggerHaptic(HAPTIC_PATTERNS.cprBeat);
      setCprPulse(true);
      if (beatResetTimer) clearTimeout(beatResetTimer);
      beatResetTimer = setTimeout(() => setCprPulse(false), 150);
      try {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtor) {
          if (!audioCtx || audioCtx.state === 'closed') {
            audioCtx = new AudioCtor();
          }
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(880, audioCtx.currentTime);
          gain.gain.setValueAtTime(0.14, audioCtx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.07);
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start();
          osc.stop(audioCtx.currentTime + 0.075);
        }
      } catch {
        // Ignore
      }
    }, 545);

    return () => {
      clearInterval(timer);
      if (beatResetTimer) clearTimeout(beatResetTimer);
      audioCtx?.close().catch(() => {});
    };
  }, [cprActive]);

  // NFC (?oto=1 / ?sesli=1 / ?komut=1) & Blind Assist Auto-Play with Critical Alert / Clock-Face Intro
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const isNfcTrigger =
      params.get('oto') === '1' ||
      params.get('nfc') === '1' ||
      params.get('sesli') === '1' ||
      params.get('engelsiz') === '1' ||
      params.get('komut') === '1';

    if (!isNfcTrigger && !blindAssistMode) return;
    if (isNfcTrigger) {
      enableBlindAssistMode();
      triggerHaptic(HAPTIC_PATTERNS.nfcDetected);
    }

    const routeKey = `${location.pathname}|${title}`;
    if (autoPlayedRouteRef.current === routeKey) return;
    autoPlayedRouteRef.current = routeKey;

    const prefaceParts: string[] = [];
    if (urgentPrefixText) prefaceParts.push(`Önemli Uyarı: ${urgentPrefixText}.`);
    if (blindDirection) prefaceParts.push(blindDirection);

    let executed = false;
    const t = setTimeout(() => {
      executed = true;
      if (prefaceParts.length > 0 && (resolvedVideo || resolvedAudio)) {
        speak(`${title}. ${prefaceParts.join(' ')}`, {
          rate: speechRate,
          onDone: () => startPlaybackRef.current(),
        });
      } else {
        startPlaybackRef.current();
      }
    }, 180);

    return () => {
      clearTimeout(t);
      if (!executed && autoPlayedRouteRef.current === routeKey) {
        autoPlayedRouteRef.current = '';
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, location.search, blindAssistMode, title]);

  useEffect(() => {
    if (!awaitingFirstTouchForNfc) return;
    const onTouch = (ev: Event) => {
      const target = ev.target instanceof HTMLElement ? ev.target : null;
      if (target?.closest('[data-voice-control="true"], a[href^="tel:"]')) return;
      setAwaitingFirstTouchForNfc(false);
      startPlaybackRef.current();
    };
    window.addEventListener('pointerdown', onTouch, { once: true });
    return () => window.removeEventListener('pointerdown', onTouch);
  }, [awaitingFirstTouchForNfc]);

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

  // Unified Voice Command Action Bridge from VoiceAssistantProvider
  useEffect(() => {
    const onPauseForMic = () => {
      if (videoElRef.current) videoElRef.current.pause();
      if (audioElRef.current) audioElRef.current.pause();
      setIsPlaying(false);
    };

    const onVoiceAction = (ev: Event) => {
      const detail = (ev as CustomEvent<VoiceActionDetail>).detail;
      if (!detail) return;
      if (detail.intent === 'play') startPlayback();
      else if (detail.intent === 'repeat') restartFromBeginning();
      else if (detail.intent === 'stop') stopPlayback(true);
      else if (detail.intent === 'slow') {
        setSpeechRate(0.85);
        startPlayback(0.85);
      } else if (detail.intent === 'normal') {
        setSpeechRate(1);
        startPlayback(1);
      } else if (detail.intent === 'direction') {
        stopPlayback(false);
        speak(
          blindDirection
            ? `${title} yön tarifi: ${blindDirection}`
            : `${title} için hastane içi yön tarifi bulunmuyor.`
        );
      } else if (detail.intent === 'steps') {
        if (videoElRef.current) videoElRef.current.pause();
        if (audioElRef.current) audioElRef.current.pause();
        setIsPlaying(false);
      }
    };

    window.addEventListener('acilora:voice-pause-for-mic', onPauseForMic);
    window.addEventListener('acilora:voice-action', onVoiceAction);
    return () => {
      window.removeEventListener('acilora:voice-pause-for-mic', onPauseForMic);
      window.removeEventListener('acilora:voice-action', onVoiceAction);
    };
  }, [blindDirection, restartFromBeginning, speak, startPlayback, stopPlayback, title]);

  const toggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (videoElRef.current) {
      videoElRef.current.muted = nextMuted;
    }
    if (audioElRef.current) {
      audioElRef.current.muted = nextMuted;
    }
    if (nextMuted) {
      stopSpeaking();
    } else if (silentAudioRescueActive && isPlaying && audioScript) {
      speak(audioScript, { rate: speechRate });
    }
  };

  const handleVoiceCommand = () => {
    if (!isListening && !continuousListening) {
      if (videoElRef.current) videoElRef.current.pause();
      if (audioElRef.current) audioElRef.current.pause();
      setIsPlaying(false);
    }
    toggleListening();
  };

  const micActive = isListening || continuousListening;
  const progressPct = duration > 0 ? Math.min(100, Math.round((currentTime / duration) * 100)) : 0;

  return (
    <div className="space-y-2.5">
      {(awaitingFirstTouchForNfc || needsTouchUnlock) ? (
        <button
          type="button"
          data-voice-control="true"
          onClick={() => startPlayback()}
          className="w-full min-h-[48px] rounded-xl bg-[#0D6E6E] hover:bg-[#0B5C5C] px-4 py-2.5 text-left text-white font-display text-xs sm:text-sm font-extrabold flex items-center justify-between gap-2 cursor-pointer"
        >
          <span>{t.voiceUnlockGuide}</span>
          <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
        </button>
      ) : (
        micActive &&
        voiceStatusMessage && (
          <div
            role="status"
            className="rounded-xl border border-[#5EEAD4]/35 bg-[#0D6E6E]/25 px-3.5 py-2 text-xs font-bold text-[#5EEAD4]"
          >
            {voiceStatusMessage}
          </div>
        )
      )}

      {silentAudioRescueActive && (
        <div
          role="status"
          className="rounded-xl border border-amber-400/35 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-200"
        >
          {t.silentRescueNotice}
        </div>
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
            onError={() => {
              setIsPlaying(false);
              setResolvedVideo('');
            }}
            onClick={togglePlay}
            className="w-full h-full object-contain bg-black cursor-pointer"
          />
        ) : (
          <img
            src={resolvedPoster}
            alt="Acilora hasta bilgilendirme rehber görseli"
            aria-label={imageAlt || title}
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
            aria-label={t.playVideo}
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
            {cprActive ? t.cprOn : t.cprOff}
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

        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={togglePlay}
              aria-pressed={isPlaying}
              className={cn(
                'min-h-[38px] inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold text-white cursor-pointer',
                isPlaying ? 'bg-[#B91C1C]' : 'bg-[#0D6E6E]'
              )}
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  {t.pauseBtn}
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  {t.playBtn}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={restartFromBeginning}
              aria-label={t.restartBtn}
              className="min-h-[38px] min-w-[36px] rounded-lg bg-white/10 hover:bg-white/18 text-white flex items-center justify-center cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <span className="font-mono text-[10px] sm:text-[11px] text-slate-300 whitespace-nowrap">
              {formatSec(currentTime)}/{formatSec(duration)}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={toggleMute}
              aria-pressed={isMuted}
              aria-label={isMuted ? t.unmuteBtn : t.muteBtn}
              title={isMuted ? t.unmuteBtn : t.muteBtn}
              className={cn(
                'min-h-[38px] min-w-[36px] rounded-lg flex items-center justify-center text-white cursor-pointer',
                isMuted ? 'bg-[#B91C1C]' : 'bg-white/10 hover:bg-white/18'
              )}
            >
              {isMuted ? (
                <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                const next = speechRate === 1 ? 0.85 : 1;
                setSpeechRate(next);
                if (videoElRef.current) videoElRef.current.playbackRate = next;
              }}
              aria-pressed={speechRate === 0.85}
              className="min-h-[38px] rounded-lg bg-white/10 hover:bg-white/18 px-2 text-xs font-bold text-white cursor-pointer"
            >
              {speechRate === 0.85 ? '0.85x' : '1.0x'}
            </button>

            <button
              type="button"
              data-voice-control="true"
              onClick={handleVoiceCommand}
              aria-pressed={micActive}
              aria-label={micActive ? t.cmdStopLabel : t.cmdStartLabel}
              className={cn(
                'min-h-[38px] min-w-[36px] rounded-lg flex items-center justify-center text-white cursor-pointer',
                micActive ? 'bg-[#B91C1C]' : 'bg-white/10 hover:bg-white/18'
              )}
            >
              {micActive ? (
                <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Mic className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </button>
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
