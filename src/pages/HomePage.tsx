import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Play,
  ShieldAlert,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAcilora, type GuideItem } from '@/store/aciloraStore';
import { VoiceAndVideoGuide } from '@/components/media/VoiceAndVideoGuide';
import { loadMediaObjectUrl } from '@/lib/mediaStorage';
import { HAPTIC_PATTERNS, triggerHaptic } from '@/lib/blindAccessibility';
import { cn, startAppViewTransition } from '@/lib/utils';

const GuideCardThumb: React.FC<{ imageUrl: string; alt: string }> = ({
  imageUrl,
  alt,
}) => {
  const [src, setSrc] = useState(
    imageUrl.startsWith('idb://') ? '/images/acil-giris.webp' : imageUrl
  );

  useEffect(() => {
    let revoke = '';
    if (imageUrl.startsWith('idb://')) {
      loadMediaObjectUrl(imageUrl).then((u) => {
        if (u) {
          revoke = u;
          setSrc(u);
        }
      });
    } else {
      setSrc(imageUrl);
    }
    return () => {
      if (revoke.startsWith('blob:')) URL.revokeObjectURL(revoke);
    };
  }, [imageUrl]);

  return (
    <img
      src={src}
      alt={alt}
      width={640}
      height={360}
      loading="lazy"
      decoding="async"
      className="w-full aspect-video object-cover object-center bg-slate-200"
    />
  );
};

export const HomePage: React.FC = () => {
  const { guides, alerts } = useAcilora();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialCat = searchParams.get('kategori') || 'tumu';
  const [filter, setFilter] = useState<'tumu' | 'acil-bolum' | 'ilk-yardim'>(
    initialCat === 'ilk-yardim'
      ? 'ilk-yardim'
      : initialCat === 'acil-bolum'
      ? 'acil-bolum'
      : 'tumu'
  );
  const [quickSpeakingId, setQuickSpeakingId] = useState<string | null>(null);

  useEffect(() => {
    const k = searchParams.get('kategori');
    if (k === 'ilk-yardim' || k === 'acil-bolum') {
      setFilter(k);
    } else if (!k) {
      setFilter('tumu');
    }
  }, [searchParams]);

  useEffect(() => {
    document.title = 'Acilora — Acil Servis ve İlk Yardım Sesli & Videolu Rehber';
    return () => {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, []);

  const mainEntranceGuide =
    guides.find((g) => g.isMainEntrance) || guides[0];

  const activeAlerts = alerts.filter(
    (a) => a.active && (a.targetSlug === 'all' || a.targetSlug === mainEntranceGuide?.slug)
  );
  const urgentPrefix = activeAlerts.map((a) => `${a.title}. ${a.message}`).join(' ');

  const filteredGuides = guides.filter((g) => {
    if (filter === 'tumu') return !g.isMainEntrance;
    if (filter === 'acil-bolum') return g.category === 'acil-bolum' || g.category === 'ana-giris';
    return g.category === 'ilk-yardim';
  });

  const handleQuickSpeak = (item: GuideItem) => {
    if (!('speechSynthesis' in window)) {
      navigate(`/rehber/${item.slug}`);
      return;
    }

    if (quickSpeakingId === item.id) {
      window.speechSynthesis.cancel();
      triggerHaptic(HAPTIC_PATTERNS.stopVoice);
      setQuickSpeakingId(null);
      return;
    }

    window.speechSynthesis.cancel();
    triggerHaptic(HAPTIC_PATTERNS.startVoice);
    setQuickSpeakingId(item.id);
    const spokenParts = [
      item.title,
      item.blindDirection ? `Yön Tarifi: ${item.blindDirection}` : '',
      item.audioScript,
    ].filter(Boolean);
    const utter = new SpeechSynthesisUtterance(spokenParts.join('. '));
    utter.lang = 'tr-TR';
    const voices = window.speechSynthesis.getVoices();
    const trVoice = voices.find((v) => v.lang.toLowerCase().startsWith('tr'));
    if (trVoice) utter.voice = trVoice;
    utter.onend = () => setQuickSpeakingId(null);
    utter.onerror = () => setQuickSpeakingId(null);
    window.speechSynthesis.speak(utter);
  };

  const changeFilter = (next: 'tumu' | 'acil-bolum' | 'ilk-yardim') => {
    setFilter(next);
    if (next === 'tumu') {
      setSearchParams({});
    } else {
      setSearchParams({ kategori: next });
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-4 space-y-5">
      {/* 1. COMPACT URGENT ALERT STRIP */}
      {activeAlerts.length > 0 && (
        <div className="space-y-2">
          {activeAlerts.map((al) => (
            <div
              key={al.id}
              role="alert"
              className={cn(
                'rounded-xl px-3.5 py-2.5 flex items-start gap-2.5 text-white shadow-2xs',
                al.severity === 'critical'
                  ? 'bg-[#B91C1C]'
                  : al.severity === 'warning'
                  ? 'bg-[#92400E]'
                  : 'bg-[#0B192C]'
              )}
            >
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-xs sm:text-sm font-semibold leading-snug">
                {al.message}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* 2. CLEAN TITLE + IMMEDIATE VIDEO & VOICE PLAYER ABOVE THE FOLD */}
      {mainEntranceGuide && filter !== 'ilk-yardim' && (
        <section className="space-y-3">
          <h1
            id="page-main-heading"
            tabIndex={-1}
            className="font-display text-xl sm:text-2xl font-extrabold text-[#0B192C] leading-tight outline-none"
          >
            {mainEntranceGuide.title}
          </h1>

          <VoiceAndVideoGuide
            title={mainEntranceGuide.title}
            imageUrl={mainEntranceGuide.imageUrl}
            imageAlt={mainEntranceGuide.imageAlt}
            videoUrl={mainEntranceGuide.videoUrl}
            audioUrl={mainEntranceGuide.audioUrl}
            blindDirection={mainEntranceGuide.blindDirection}
            audioScript={mainEntranceGuide.audioScript}
            urgentPrefixText={urgentPrefix}
            videoSlides={mainEntranceGuide.videoSlides}
            aboveTheFold
          />
        </section>
      )}

      {filter === 'ilk-yardim' && (
        <h1
          id="page-main-heading"
          tabIndex={-1}
          className="font-display text-xl sm:text-2xl font-extrabold text-[#0B192C] outline-none"
        >
          İlk ve Acil Yardım
        </h1>
      )}

      {/* 3. SEGMENTED FILTER BAR */}
      <div
        role="group"
        aria-label="Rehber Kategorileri"
        className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200 bg-white p-1"
      >
        {[
          { key: 'tumu', label: 'Tümü' },
          { key: 'acil-bolum', label: 'Bölümler' },
          { key: 'ilk-yardim', label: 'İlk Yardım' },
        ].map((tab) => {
          const active = filter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              aria-pressed={active}
              onClick={() =>
                changeFilter(tab.key as 'tumu' | 'acil-bolum' | 'ilk-yardim')
              }
              className={cn(
                'min-h-[42px] rounded-lg px-2 py-2 text-xs font-extrabold transition-colors cursor-pointer',
                active
                  ? 'bg-[#0B192C] text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 4. CLEAN COMPACT GUIDE CARDS */}
      <section className="space-y-3.5">
        <div className="space-y-3.5">
          {filteredGuides.map((item) => {
            const speakingThis = quickSpeakingId === item.id;
            return (
              <article
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-2xs"
              >
                <div className="relative">
                  <GuideCardThumb imageUrl={item.imageUrl} alt={item.imageAlt} />
                  <span
                    className={cn(
                      'absolute top-2.5 left-2.5 rounded-lg px-2.5 py-0.5 text-[11px] font-bold text-white',
                      item.triageTone === 'red'
                        ? 'bg-[#B91C1C]'
                        : item.triageTone === 'amber'
                        ? 'bg-[#92400E]'
                        : item.triageTone === 'green'
                        ? 'bg-[#065F46]'
                        : 'bg-[#0B192C]'
                    )}
                  >
                    {item.category === 'ilk-yardim' ? 'İlk Yardım' : item.locationLabel}
                  </span>
                </div>

                <div className="p-4 space-y-3">
                  <div className="space-y-1">
                    <h2 className="font-display text-base sm:text-lg font-extrabold text-[#0B192C] leading-snug">
                      {item.title}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed line-clamp-2">
                      {item.summary}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleQuickSpeak(item)}
                      aria-pressed={speakingThis}
                      aria-label={
                        speakingThis
                          ? `Sesi Durdur (${item.title})`
                          : `Sesli Dinle (${item.title})`
                      }
                      className={cn(
                        'min-h-[46px] rounded-xl px-3 py-2.5 text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer',
                        speakingThis
                          ? 'bg-[#B91C1C] text-white'
                          : 'border border-[#0D6E6E] bg-[#0D6E6E]/8 text-[#0A5454] hover:bg-[#0D6E6E] hover:text-white'
                      )}
                    >
                      {speakingThis ? (
                        <>
                          <VolumeX className="w-4 h-4 shrink-0" aria-hidden="true" />
                          Sesi Durdur
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                          Sesli Dinle
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if ('speechSynthesis' in window) window.speechSynthesis.cancel();
                        startAppViewTransition(
                          () => navigate(`/rehber/${item.slug}`),
                          'page-main-heading'
                        );
                      }}
                      aria-label={`Videoyu Aç (${item.title})`}
                      className="min-h-[46px] rounded-xl bg-[#0D6E6E] hover:bg-[#0A5454] px-3 py-2.5 text-xs sm:text-sm font-extrabold text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
                      Videoyu Aç
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
