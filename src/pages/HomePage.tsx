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
    <div className="mx-auto max-w-2xl px-4 py-5 space-y-6">
      {/* 1. LIVE HOSPITAL URGENT ALERTS (Immediate top visibility + screen reader announcement) */}
      {activeAlerts.length > 0 && (
        <div className="space-y-2.5">
          {activeAlerts.map((al) => (
            <div
              key={al.id}
              role="alert"
              className={cn(
                'rounded-2xl p-4 flex items-start gap-3 text-white shadow-sm',
                al.severity === 'critical'
                  ? 'bg-[#B91C1C]'
                  : al.severity === 'warning'
                  ? 'bg-[#92400E]'
                  : 'bg-[#0B192C]'
              )}
            >
              <ShieldAlert className="w-6 h-6 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-0.5">
                <div className="font-mono text-xs font-extrabold uppercase tracking-wider">
                  {al.title}
                </div>
                <p className="text-sm sm:text-base font-semibold leading-snug">
                  {al.message}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 2. FEATURED MAIN ENTRANCE GUIDE (Immediate Video + Voice + Steps when scanning Main Entrance QR) */}
      {mainEntranceGuide && filter !== 'ilk-yardim' && (
        <section className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-lg bg-[#0D6E6E] px-3 py-1 font-mono text-xs font-bold text-white">
                ANA GİRİŞ GENEL REHBERİ
              </span>
              <span className="font-mono text-xs font-semibold text-slate-500">
                {mainEntranceGuide.qrCodeLabel}
              </span>
            </div>
            <h1
              id="page-main-heading"
              tabIndex={-1}
              className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B192C] leading-tight outline-none"
            >
              {mainEntranceGuide.title}
            </h1>
            <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
              {mainEntranceGuide.summary}
            </p>
          </div>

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
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-1">
          <span className="font-mono text-xs font-bold text-[#DC2626]">
            SESLİ VE VİDEOLU İLK YARDIM REHBERLERİ
          </span>
          <h1
            id="page-main-heading"
            tabIndex={-1}
            className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B192C] outline-none"
          >
            İlk ve Acil Yardım Anlatımları
          </h1>
        </div>
      )}

      {/* 3. MOBILE APP SEGMENTED FILTER BAR (Large 48px+ touch targets) */}
      <div
        role="group"
        aria-label="Rehber Kategorileri"
        className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-white p-1.5"
      >
        {[
          { key: 'tumu', label: 'Tüm Rehberler' },
          { key: 'acil-bolum', label: 'Acil Bölümleri' },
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
                'min-h-[48px] rounded-xl px-2 py-2.5 text-xs sm:text-sm font-extrabold transition-colors cursor-pointer',
                active
                  ? 'bg-[#0B192C] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 4. ACCESSIBLE MOBILE CARDS FOR EVERY VIDEO & VOICE GUIDE */}
      <section className="space-y-4">
        <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0B192C]">
          {filter === 'ilk-yardim'
            ? 'İlk ve Acil Yardım Videoları & Sesli Anlatımlar'
            : filter === 'acil-bolum'
            ? 'Acil Servis Bölümleri Videoları & Sesli Anlatımlar'
            : 'Bölüm ve İlk Yardım Rehberleri'}
        </h2>

        <div className="space-y-4">
          {filteredGuides.map((item) => {
            const speakingThis = quickSpeakingId === item.id;
            return (
              <article
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs"
              >
                <div className="relative">
                  <GuideCardThumb imageUrl={item.imageUrl} alt={item.imageAlt} />
                  <span
                    className={cn(
                      'absolute top-3 left-3 rounded-lg px-2.5 py-1 font-mono text-xs font-bold text-white shadow-xs',
                      item.triageTone === 'red'
                        ? 'bg-[#B91C1C]'
                        : item.triageTone === 'amber'
                        ? 'bg-[#92400E]'
                        : item.triageTone === 'green'
                        ? 'bg-[#065F46]'
                        : 'bg-[#0B192C]'
                    )}
                  >
                    {item.category === 'ilk-yardim' ? 'İLK YARDIM' : item.locationLabel}
                  </span>
                </div>

                <div className="p-4 sm:p-5 space-y-3.5">
                  <div className="space-y-1">
                    <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#0B192C] leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {item.summary}
                    </p>
                  </div>

                  {/* Two Big Accessible Action Buttons: Listen Immediately OR Open Video + Full Text */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handleQuickSpeak(item)}
                      aria-pressed={speakingThis}
                      aria-label={
                        speakingThis
                          ? `Sesi Durdur (${item.title})`
                          : `Hemen Sesli Dinle (${item.title})`
                      }
                      className={cn(
                        'min-h-[52px] rounded-xl px-4 py-3 text-sm font-extrabold flex items-center justify-center gap-2 transition-colors cursor-pointer',
                        speakingThis
                          ? 'bg-[#B91C1C] text-white'
                          : 'border-2 border-[#0D6E6E] bg-[#0D6E6E]/10 text-[#0A5454] hover:bg-[#0D6E6E] hover:text-white'
                      )}
                    >
                      {speakingThis ? (
                        <>
                          <VolumeX className="w-5 h-5 shrink-0" aria-hidden="true" />
                          Sesi Durdur
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                          Hemen Sesli Dinle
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
                      aria-label={`Video ve Açıklamayı Aç (${item.title})`}
                      className="min-h-[52px] rounded-xl bg-[#0D6E6E] hover:bg-[#0A5454] px-4 py-3 text-sm font-extrabold text-white flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
                      Video ve Açıklamayı Aç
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
