import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Captions,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { VideoCaptionSlide } from '@/store/aciloraStore';
import { loadMediaObjectUrl } from '@/lib/mediaStorage';
import { cn } from '@/lib/utils';

interface VoiceAndVideoGuideProps {
  title: string;
  imageUrl: string;
  imageAlt: string;
  videoUrl?: string;
  audioUrl?: string;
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
  audioScript,
  urgentPrefixText,
  videoSlides,
  aboveTheFold = true,
}) => {
  const [resolvedPoster, setResolvedPoster] = useState<string>(
    imageUrl.startsWith('idb://') ? '/images/acil-giris.webp' : imageUrl
  );
  const [resolvedVideo, setResolvedVideo] = useState<string>('');
  const [resolvedAudio, setResolvedAudio] = useState<string>('');

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechRate, setSpeechRate] = useState<0.85 | 1>(1);
  const [activeSentenceIdx, setActiveSentenceIdx] = useState(0);

  // Built-in photo-video player state when no external/IDB MP4 is uploaded yet
  const [slidePlaying, setSlidePlaying] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);
  const [subtitlesOn, setSubtitlesOn] = useState(true);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const sentenceTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const slideTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Resolve IndexedDB blobs for poster, video, and audio
  useEffect(() => {
    let createdUrls: string[] = [];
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
    return urgentPrefixText
      ? `Önemli Uyarı: ${urgentPrefixText}. ${title}. ${audioScript}`
      : `${title}. ${audioScript}`;
  }, [urgentPrefixText, title, audioScript]);

  const sentences = useMemo(() => {
    return audioScript
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }, [audioScript]);

  const stopAllAudio = () => {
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
    setIsSpeaking(false);
  };

  useEffect(() => {
    return () => {
      stopAllAudio();
      if (slideTimerRef.current) clearInterval(slideTimerRef.current);
    };
  }, [fullSpokenText]);

  const toggleVoiceNarration = () => {
    if (isSpeaking) {
      stopAllAudio();
      return;
    }

    setIsSpeaking(true);
    setActiveSentenceIdx(0);

    // If admin uploaded a real MP3/WAV audio file, play that directly
    if (resolvedAudio && audioElRef.current) {
      audioElRef.current.playbackRate = speechRate;
      audioElRef.current.play().catch(() => {});
      return;
    }

    // Visual transcript highlight progression
    let idx = 0;
    sentenceTimerRef.current = setInterval(() => {
      idx += 1;
      if (idx >= sentences.length) {
        stopAllAudio();
        setActiveSentenceIdx(0);
      } else {
        setActiveSentenceIdx(idx);
      }
    }, speechRate === 0.85 ? 5000 : 3900);

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(fullSpokenText);
        utter.lang = 'tr-TR';
        utter.rate = speechRate;
        const voices = window.speechSynthesis.getVoices();
        const trVoice = voices.find((v) => v.lang.toLowerCase().startsWith('tr'));
        if (trVoice) utter.voice = trVoice;
        utter.onend = () => stopAllAudio();
        window.speechSynthesis.speak(utter);
      } catch {
        // Sentence timer continues smoothly
      }
    }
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
      {/* 1. BLIND & LOW-VISION PRIMARY GIANT VOICE BUTTON (64px+ height, screen-reader friendly) */}
      <div className="rounded-2xl border-2 border-[#0D6E6E] bg-white p-4 shadow-sm space-y-3">
        <button
          type="button"
          onClick={toggleVoiceNarration}
          aria-pressed={isSpeaking}
          className={cn(
            'w-full min-h-[64px] rounded-xl px-5 py-4 flex items-center justify-between gap-4 text-left font-display font-extrabold text-base sm:text-lg transition-colors cursor-pointer',
            isSpeaking
              ? 'bg-[#DC2626] hover:bg-red-700 text-white'
              : 'bg-[#0D6E6E] hover:bg-[#0F8A8A] text-white'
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
          <span className="font-mono text-xs px-2.5 py-1 rounded bg-black/20 shrink-0">
            {isSpeaking ? 'OKUMA AÇIK' : 'DİNLE'}
          </span>
        </button>

        {/* Speed & Uploaded Audio Element */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-600">Ses Hızı:</span>
            <button
              type="button"
              onClick={() => setSpeechRate(1)}
              aria-pressed={speechRate === 1}
              className={cn(
                'min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer',
                speechRate === 1
                  ? 'bg-[#0B192C] text-white'
                  : 'bg-slate-100 text-slate-700'
              )}
            >
              Normal (1.0x)
            </button>
            <button
              type="button"
              onClick={() => setSpeechRate(0.85)}
              aria-pressed={speechRate === 0.85}
              className={cn(
                'min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer',
                speechRate === 0.85
                  ? 'bg-[#0B192C] text-white'
                  : 'bg-slate-100 text-slate-700'
              )}
            >
              Yavaş &amp; Net (0.85x)
            </button>
          </div>

          {resolvedAudio && (
            <audio
              ref={audioElRef}
              controls
              {...(!aboveTheFold ? ({ loading: 'lazy' } as Record<string, string>) : {})}
              preload="metadata"
              src={resolvedAudio}
              onEnded={() => setIsSpeaking(false)}
              aria-label={`${title} ses kaydı`}
              className="h-9 max-w-full"
            />
          )}
        </div>
      </div>

      {/* 2. VIDEO PLAYER (Real Uploaded MP4/WebM Video OR Real Royalty-Free Hospital Photo Video Guide) */}
      <div className="rounded-2xl border border-slate-200 bg-[#0B192C] overflow-hidden shadow-sm">
        {resolvedVideo ? (
          <video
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
            {/* High-Contrast Readability Scrim */}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#0B192C] via-[#0B192C]/55 to-black/25"
            />

            {/* Top Badge */}
            <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
              <span className="rounded-lg bg-black/70 backdrop-blur-xs px-3 py-1 font-mono text-xs font-bold text-[#5EEAD4]">
                {activeSlide.timeLabel}
              </span>
              <button
                type="button"
                onClick={() => setSubtitlesOn((v) => !v)}
                aria-pressed={subtitlesOn}
                className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg bg-black/70 backdrop-blur-xs px-3 py-1 text-xs font-bold text-white cursor-pointer"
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
                        stopAllAudio();
                      }
                    }}
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#0D6E6E] hover:bg-[#0F8A8A] px-4 py-2 text-xs sm:text-sm font-extrabold text-white cursor-pointer"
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
