import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Bone,
  Brain,
  ClipboardList,
  Droplets,
  FileCheck2,
  Flame,
  HeartPulse,
  Hospital,
  Mic,
  MicOff,
  Search,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  Thermometer,
  Volume2,
  VolumeX,
  Wind,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useAcilora, type GuideItem } from '@/store/aciloraStore';
import { useVoiceAssistant } from '@/context/VoiceAssistantContext';
import {
  UI_STRINGS,
  getLocalizedCategoryTitle,
  getLocalizedGuide,
  type AppLang,
} from '@/lib/i18n';
import { trackAnonymousHit } from '@/lib/analytics';
import { cn, startAppViewTransition } from '@/lib/utils';

function getButtonVisual(item: GuideItem): {
  label: string;
  badgeBg: string;
  Icon: LucideIcon;
} {
  const s = item.slug;
  const label = item.shortLabel || item.title;

  const iconMap: Record<string, { badgeBg: string; Icon: LucideIcon }> = {
    'triyaj-renkli-alanlar': { badgeBg: 'bg-[#0D6E6E]', Icon: Hospital },
    'heimlich-manevrasi': { badgeBg: 'bg-[#B91C1C]', Icon: Wind },
    'acil-servis-kurallari': { badgeBg: 'bg-[#0369A1]', Icon: ClipboardList },
    'alerji-guvenligi': { badgeBg: 'bg-[#B45309]', Icon: AlertTriangle },
    'dusmeleri-onleme': { badgeBg: 'bg-[#B45309]', Icon: ShieldAlert },
    'aydinlatilmis-onam': { badgeBg: 'bg-[#0369A1]', Icon: FileCheck2 },
    'kalp-krizi': { badgeBg: 'bg-[#B91C1C]', Icon: HeartPulse },
    'inme-belirtileri': { badgeBg: 'bg-[#B91C1C]', Icon: Brain },
    'bayilma-ve-koma': { badgeBg: 'bg-[#B91C1C]', Icon: Activity },
    'yanik-ilk-yardim': { badgeBg: 'bg-[#C2410C]', Icon: Flame },
    'kirik-ve-cikik': { badgeBg: 'bg-[#B45309]', Icon: Bone },
    'yuksek-ates-yonetimi': { badgeBg: 'bg-[#C2410C]', Icon: Thermometer },
    'soguk-alginligi-grip': { badgeBg: 'bg-[#0284C7]', Icon: Stethoscope },
    'yuksek-dusuk-tansiyon': { badgeBg: 'bg-[#0369A1]', Icon: Stethoscope },
    'bas-agrisi-vertigo': { badgeBg: 'bg-[#0D6E6E]', Icon: Brain },
    'panik-atak': { badgeBg: 'bg-[#047857]', Icon: Wind },
    'bulanti-ve-kusma': { badgeBg: 'bg-[#0D6E6E]', Icon: Activity },
    'mide-mikrobu': { badgeBg: 'bg-[#047857]', Icon: Stethoscope },
    'sivi-kaybi': { badgeBg: 'bg-[#0284C7]', Icon: Droplets },
    'kabizlik-yonetimi': { badgeBg: 'bg-[#047857]', Icon: Sparkles },
    'adet-sancisi': { badgeBg: 'bg-[#0D6E6E]', Icon: HeartPulse },
  };

  if (iconMap[s]) {
    return { label, ...iconMap[s] };
  }

  const fallbackBg =
    item.triageTone === 'red'
      ? 'bg-[#B91C1C]'
      : item.triageTone === 'amber'
      ? 'bg-[#B45309]'
      : item.triageTone === 'green'
      ? 'bg-[#047857]'
      : 'bg-[#0D6E6E]';

  return {
    label,
    badgeBg: fallbackBg,
    Icon: item.category === 'acil-durumlar' ? HeartPulse : Hospital,
  };
}

export const HomePage: React.FC = () => {
  const { guides, alerts, categories, blindAssistMode, lang, setLang } = useAcilora();
  const t = UI_STRINGS[lang];
  const {
    isSpeaking,
    isListening,
    continuousListening,
    lastTranscript,
    voiceStatusMessage,
    needsTouchUnlock,
    requestPendingNarration,
    unlockAudioAndStart,
    toggleListening,
    announceTopicsList,
    stopSpeaking,
  } = useVoiceAssistant();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const hasAutoNarratedRef = useRef(false);
  const trackedHomeRef = useRef(false);

  useEffect(() => {
    document.title =
      lang === 'en'
        ? 'Acilora — Emergency & Patient Education Videos'
        : lang === 'ar'
        ? 'Acilora — فيديوهات الطوارئ وتثقيف المرضى'
        : 'Acilora — Acil ve Hasta Eğitim Videoları';
  }, [lang]);

  useEffect(() => {
    if (trackedHomeRef.current) return;
    trackedHomeRef.current = true;
    trackAnonymousHit({ type: 'home', lang });
    const params = new URLSearchParams(window.location.search);
    if (params.get('oto') === '1' || params.get('nfc') === '1') {
      trackAnonymousHit({ type: 'nfc', lang });
    }
  }, [lang]);

  const activeAlerts = alerts.filter((a) => a.active && a.targetSlug === 'all');

  useEffect(() => {
    if (!blindAssistMode) {
      hasAutoNarratedRef.current = false;
      return;
    }
    if (hasAutoNarratedRef.current) return;
    hasAutoNarratedRef.current = true;

    const alertLead =
      activeAlerts.length > 0 ? `Önemli Uyarı: ${activeAlerts[0].message}. ` : '';
    const welcomeText =
      lang === 'en'
        ? `${alertLead}Acilora Patient Guide Home. ${guides.length} videos ready. Press the command button and say a topic name like Heart Attack or Triage.`
        : lang === 'ar'
        ? `الصفحة الرئيسية لدليل المرضى. يوجد ${guides.length} فيديو متاح. اضغط زر الأمر الصوتي وقل اسم الموضوع.`
        : `${alertLead}Acilora Hasta Bilgilendirme Ana Sayfası. Toplam ${guides.length} görüntülü ve sesli rehber hazır. Dinlemek istediğiniz konunun adını söylemek için Komut düğmesine basın; örneğin Kalp krizi, Triyaj, Heimlich, veya tüm konuları duymak için Konuları say deyin.`;
    requestPendingNarration(welcomeText);
  }, [activeAlerts, blindAssistMode, guides.length, lang, requestPendingNarration]);

  const trimmedQuery = query.trim().toLocaleLowerCase('tr-TR');

  const filteredBySearch = useMemo(() => {
    if (!trimmedQuery) return [];
    return guides.filter((g) => {
      const loc = getLocalizedGuide(g, lang);
      return (
        g.title.toLocaleLowerCase('tr-TR').includes(trimmedQuery) ||
        (g.shortLabel || '').toLocaleLowerCase('tr-TR').includes(trimmedQuery) ||
        loc.title.toLocaleLowerCase('tr-TR').includes(trimmedQuery) ||
        (loc.shortLabel || '').toLocaleLowerCase('tr-TR').includes(trimmedQuery) ||
        loc.summary.toLocaleLowerCase('tr-TR').includes(trimmedQuery)
      );
    });
  }, [guides, lang, trimmedQuery]);

  const openVideo = (slug: string) => {
    startAppViewTransition(() => navigate(`/rehber/${slug}`), 'page-main-heading');
  };

  const renderTopicButton = (item: GuideItem) => {
    const localized = getLocalizedGuide(item, lang);
    const { badgeBg, Icon } = getButtonVisual(item);
    const label = localized.shortLabel || localized.title;
    return (
      <button
        key={item.id}
        type="button"
        data-topic-slug={item.slug}
        onClick={() => openVideo(item.slug)}
        aria-label={`${label} — ${localized.title}`}
        className="min-h-[50px] rounded-xl border border-white/14 bg-white/8 hover:bg-white/14 active:scale-98 px-3 py-2.5 flex items-center gap-2.5 text-left text-white transition-all cursor-pointer"
      >
        <span
          className={cn(
            'w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-white shadow-2xs',
            badgeBg
          )}
        >
          <Icon className="w-4 h-4 stroke-[2.2]" aria-hidden="true" />
        </span>
        <span className="font-display text-xs sm:text-sm font-bold leading-tight line-clamp-2">
          {label}
        </span>
      </button>
    );
  };

  return (
    <div className="mx-auto max-w-2xl px-4 pt-4 pb-3 space-y-5">
      {/* 1. COMPACT HEADING, LANGUAGE SWITCHER & SEARCH */}
      <section className="space-y-3">
        <div className="flex items-start justify-between gap-2.5">
          <div className="space-y-0.5 min-w-0">
            <h1
              id="page-main-heading"
              tabIndex={-1}
              className="font-display text-lg sm:text-xl font-extrabold text-white tracking-tight outline-none"
            >
              {t.homeTitle}
            </h1>
            <p className="text-xs text-slate-300">{t.homeSubtitle}</p>
          </div>

          <div
            role="group"
            aria-label="Dil Seçimi"
            className="inline-flex items-center rounded-xl border border-white/15 bg-white/8 p-0.5 shrink-0"
          >
            {(['tr', 'en', 'ar'] as AppLang[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLang(code)}
                aria-pressed={lang === code}
                className={cn(
                  'min-h-[34px] min-w-[34px] rounded-lg px-2 text-[11px] font-extrabold uppercase transition-colors cursor-pointer',
                  lang === code
                    ? 'bg-[#0D6E6E] text-white'
                    : 'text-slate-300 hover:text-white'
                )}
              >
                {code}
              </button>
            ))}
          </div>
        </div>

        <div className="relative">
          <Search
            className="w-4 h-4 text-slate-300 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            aria-label={t.searchAria}
            className="w-full h-11 rounded-xl border border-white/15 bg-white/8 ps-10 pe-10 text-xs sm:text-sm text-white placeholder:text-slate-300 outline-none focus:border-[#5EEAD4] focus:bg-white/12 transition-colors"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={t.searchClear}
              className="min-h-[38px] min-w-[38px] absolute end-1 top-1/2 -translate-y-1/2 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </section>

      {/* 2. ADAPTIVE BLIND & VOICE COMMAND STRIP (Only shown when blind/voice mode is active) */}
      {(blindAssistMode || isListening || continuousListening || isSpeaking || needsTouchUnlock) && (
        <section aria-label="Sesli Rehber ve Komut Kontrolü">
          {needsTouchUnlock ? (
            <button
              type="button"
              data-voice-control="true"
              onClick={unlockAudioAndStart}
              className="w-full min-h-[48px] rounded-xl bg-[#0D6E6E] hover:bg-[#0B5C5C] px-4 py-2.5 flex items-center justify-between gap-2 text-start text-xs sm:text-sm font-extrabold text-white cursor-pointer"
            >
              <span>{t.voiceUnlockHome}</span>
              <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          ) : (
            <div className="rounded-xl border border-[#5EEAD4]/35 bg-[#0D6E6E]/25 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-[#5EEAD4] truncate">
                  {voiceStatusMessage ||
                    (isListening || continuousListening
                      ? t.listeningHint
                      : isSpeaking
                      ? t.speakingHint
                      : t.voiceActiveHint)}
                </p>
                {lastTranscript && (
                  <p className="text-[11px] text-slate-200 truncate">
                    {t.detectedCommandPrefix} “{lastTranscript}”
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  data-voice-control="true"
                  onClick={announceTopicsList}
                  className="min-h-[38px] inline-flex items-center gap-1 rounded-lg bg-[#0D6E6E] hover:bg-[#0B5C5C] px-2.5 py-1.5 text-[11px] font-extrabold text-white cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{t.voiceListTopicsBtn}</span>
                </button>

                <button
                  type="button"
                  data-voice-control="true"
                  onClick={toggleListening}
                  aria-pressed={isListening || continuousListening}
                  className={cn(
                    'min-h-[38px] inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold text-white cursor-pointer',
                    isListening || continuousListening
                      ? 'bg-[#B91C1C] hover:bg-red-700'
                      : 'bg-white/12 hover:bg-white/20'
                  )}
                >
                  {isListening || continuousListening ? (
                    <>
                      <MicOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{t.voiceStopListenBtn}</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{t.voiceCommandBtn}</span>
                    </>
                  )}
                </button>

                {isSpeaking && (
                  <button
                    type="button"
                    data-voice-control="true"
                    onClick={stopSpeaking}
                    aria-label={t.voiceMuteBtn}
                    className="min-h-[38px] inline-flex items-center gap-1 rounded-lg bg-white/12 hover:bg-white/20 px-2.5 py-1.5 text-[11px] font-bold text-white cursor-pointer"
                  >
                    <VolumeX className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{t.voiceMuteBtn}</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 3. SLIM ALERT BAR */}
      {activeAlerts.length > 0 && !trimmedQuery && (
        <div className="space-y-2">
          {activeAlerts.map((al) => (
            <div
              key={al.id}
              role="alert"
              className={cn(
                'rounded-xl px-3.5 py-2.5 flex items-start gap-2 text-white',
                al.severity === 'critical'
                  ? 'bg-[#B91C1C]'
                  : al.severity === 'warning'
                  ? 'bg-[#92400E]'
                  : 'bg-white/10'
              )}
            >
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-xs font-semibold leading-snug">{al.message}</p>
            </div>
          ))}
        </div>
      )}

      {/* 3. ZERO-SWIPE COMPACT 2-COLUMN / 3-COLUMN TOPIC GRID */}
      {trimmedQuery ? (
        <section className="space-y-2.5">
          <h2 className="font-display text-xs font-bold uppercase tracking-wider text-slate-300">
            {t.searchResults} ({filteredBySearch.length})
          </h2>
          {filteredBySearch.length === 0 ? (
            <div className="rounded-xl border border-white/12 bg-white/5 p-5 text-center text-xs sm:text-sm text-slate-300">
              {t.noSearchResults}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {filteredBySearch.map(renderTopicButton)}
            </div>
          )}
        </section>
      ) : (
        <div className="space-y-5">
          {[
            ...categories,
            ...(guides.some((g) => !categories.some((c) => c.key === g.category))
              ? [{ key: '__diger__', title: t.otherGuides }]
              : []),
          ].map((sec) => {
            const items =
              sec.key === '__diger__'
                ? guides.filter((g) => !categories.some((c) => c.key === g.category))
                : guides.filter((g) => g.category === sec.key);
            if (items.length === 0) return null;
            return (
              <section key={sec.key} className="space-y-2">
                <h2 className="font-display text-xs sm:text-sm font-extrabold text-[#5EEAD4] tracking-wide">
                  {sec.key === '__diger__' ? t.otherGuides : getLocalizedCategoryTitle(sec, lang)}
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {items.map(renderTopicButton)}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* 4. SHORT DISCLAIMER */}
      <p className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-[11px] sm:text-xs text-slate-300 leading-relaxed">
        {t.disclaimer}
      </p>
    </div>
  );
};
