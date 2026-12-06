import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronDown, ChevronUp, Mic, MicOff, PhoneCall, ShieldAlert, X } from 'lucide-react';
import { useAcilora } from '@/store/aciloraStore';
import { useVoiceAssistant, type VoiceActionDetail } from '@/context/VoiceAssistantContext';
import { VoiceAndVideoGuide } from '@/components/media/VoiceAndVideoGuide';
import { UI_STRINGS, getLocalizedGuide } from '@/lib/i18n';
import { trackAnonymousHit } from '@/lib/analytics';
import { cn } from '@/lib/utils';

export const StationGuidePage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { guides, alerts, lang } = useAcilora();
  const t = UI_STRINGS[lang];
  const { speak, isListening, continuousListening, toggleListening } = useVoiceAssistant();
  const [expandedStepsSlug, setExpandedStepsSlug] = useState<string | null>(null);
  const trackedGuideSlugRef = useRef<string>('');

  const rawGuide =
    guides.find((g) => g.slug === slug) ||
    guides.find((g) => g.isMainEntrance) ||
    guides[0];
  const guide = rawGuide ? getLocalizedGuide(rawGuide, lang) : undefined;

  const showSteps = Boolean(guide && expandedStepsSlug === guide.slug);

  useEffect(() => {
    if (guide) {
      document.title = `${guide.title} | Acilora`;
      if (trackedGuideSlugRef.current !== guide.slug) {
        trackedGuideSlugRef.current = guide.slug;
        trackAnonymousHit({ type: 'guide', slug: guide.slug, lang });
        const params = new URLSearchParams(window.location.search);
        if (params.get('oto') === '1' || params.get('nfc') === '1') {
          trackAnonymousHit({ type: 'nfc', slug: guide.slug, lang });
        }
      }
    }
  }, [guide, lang]);

  useEffect(() => {
    if (!guide) return;
    const onVoiceAction = (ev: Event) => {
      const detail = (ev as CustomEvent<VoiceActionDetail>).detail;
      if (!detail) return;
      if (detail.intent === 'steps') {
        setExpandedStepsSlug(guide.slug);
        if (guide.steps.length > 0) {
          speak(
            `${guide.title} adımları. ${guide.steps
              .map((step, idx) => `${idx + 1}. adım: ${step}`)
              .join(' ')}`
          );
        } else {
          speak(`${guide.title} için yazılı adım bulunmuyor.`);
        }
      }
    };
    window.addEventListener('acilora:voice-action', onVoiceAction);
    return () => window.removeEventListener('acilora:voice-action', onVoiceAction);
  }, [guide, speak]);

  if (!guide) return null;

  const activeAlerts = alerts.filter(
    (a) => a.active && (a.targetSlug === 'all' || a.targetSlug === guide.slug)
  );
  const urgentVoicePrefix = activeAlerts.map((a) => `${a.title}. ${a.message}`).join(' ');

  return (
    <div className="mx-auto max-w-md px-4 pt-3 pb-6 min-h-dvh flex flex-col justify-between gap-3">
      {/* 1. TOP BAR: TITLE + CLOSE (X) BUTTON (Matches 00:17 in Reference Video) */}
      <header className="flex items-center justify-between gap-3 pt-1">
        <h1
          id="page-main-heading"
          tabIndex={-1}
          className="font-display text-base sm:text-lg font-extrabold text-white leading-snug truncate outline-none"
        >
          {guide.title}
        </h1>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-voice-control="true"
            onClick={() => {
              if (!isListening && !continuousListening) {
                window.dispatchEvent(new CustomEvent('acilora:voice-pause-for-mic'));
              }
              toggleListening();
            }}
            aria-pressed={isListening || continuousListening}
            aria-label={isListening || continuousListening ? t.cmdStopLabel : t.cmdStartLabel}
            className={cn(
              'w-10 h-10 rounded-full flex items-center justify-center text-white shrink-0 transition-colors cursor-pointer',
              isListening || continuousListening
                ? 'bg-[#B91C1C] hover:bg-red-700'
                : 'bg-white/12 hover:bg-white/20'
            )}
          >
            {isListening || continuousListening ? (
              <MicOff className="w-4.5 h-4.5" aria-hidden="true" />
            ) : (
              <Mic className="w-4.5 h-4.5" aria-hidden="true" />
            )}
          </button>

          <Link
            to="/"
            aria-label={t.closeToHomeAria}
            className="w-10 h-10 rounded-full bg-white/12 hover:bg-white/20 text-white flex items-center justify-center shrink-0 transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </Link>
        </div>
      </header>

      {/* Optional Slim Critical Alert */}
      {activeAlerts.length > 0 && (
        <div
          role="alert"
          className="rounded-xl bg-[#B91C1C] px-3.5 py-2 flex items-center gap-2 text-xs font-semibold text-white"
        >
          <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="line-clamp-2">{activeAlerts[0].message}</span>
        </div>
      )}

      {/* 2. VERTICAL 9:16 REELS VIDEO & VOICE STAGE */}
      <VoiceAndVideoGuide
        key={guide.slug}
        title={guide.title}
        imageUrl={guide.imageUrl}
        imageAlt={guide.imageAlt}
        videoUrl={guide.videoUrl}
        audioUrl={guide.audioUrl}
        blindDirection={guide.blindDirection}
        audioScript={guide.audioScript}
        urgentPrefixText={urgentVoicePrefix}
        videoSlides={guide.videoSlides}
        hasCprMetronome={guide.hasCprMetronome}
        hasBreathingPacer={guide.hasBreathingPacer}
      />

      {/* 3. BOTTOM COMPACT SUMMARY + OPTIONAL EXPANDABLE STEPS */}
      <footer className="space-y-2.5">
        <p className="text-xs sm:text-sm text-slate-200 leading-relaxed px-1">
          {guide.summary}
        </p>

        <div className="flex items-center justify-between gap-2">
          {guide.steps.length > 0 && (
            <button
              type="button"
              onClick={() =>
                setExpandedStepsSlug((prev) => (prev === guide.slug ? null : guide.slug))
              }
              aria-expanded={showSteps}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/8 hover:bg-white/14 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
            >
              {showSteps ? (
                <>
                  <ChevronUp className="w-4 h-4" aria-hidden="true" />
                  {t.hideSteps}
                </>
              ) : (
                <>
                  <ChevronDown className="w-4 h-4" aria-hidden="true" />
                  {t.showSteps} ({guide.steps.length})
                </>
              )}
            </button>
          )}

          <a
            href="tel:112"
            className={cn(
              'min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#B91C1C] hover:bg-red-700 px-4 py-2 text-xs font-extrabold text-white',
              guide.steps.length === 0 ? 'w-full' : ''
            )}
          >
            <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
            {t.emergency112Short}
          </a>
        </div>

        {showSteps && (
          <ol className="rounded-2xl border border-white/12 bg-white/6 p-4 space-y-2.5 text-xs sm:text-sm text-slate-100">
            {guide.steps.map((step, idx) => (
              <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
                <span className="w-5 h-5 rounded-full bg-[#0D6E6E] text-white font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        )}
      </footer>
    </div>
  );
};
