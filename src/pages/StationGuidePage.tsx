import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Ban,
  CheckCircle2,
  MapPin,
  PhoneCall,
  ShieldAlert,
} from 'lucide-react';
import { useAcilora, type TriageTone } from '@/store/aciloraStore';
import { VoiceAndVideoGuide } from '@/components/media/VoiceAndVideoGuide';
import { HAPTIC_PATTERNS, triggerHaptic } from '@/lib/blindAccessibility';
import { cn, startAppViewTransition } from '@/lib/utils';

const TONE_BADGES: Record<TriageTone, { text: string; classes: string }> = {
  overview: {
    text: 'ANA GİRİŞ TÜM SÜREÇ REHBERİ',
    classes: 'bg-[#0D6E6E] text-white',
  },
  red: {
    text: 'KRİTİK / KIRMIZI ÖNCELİK',
    classes: 'bg-[#B91C1C] text-white',
  },
  amber: {
    text: 'SARI ALAN / DİKKAT',
    classes: 'bg-[#92400E] text-white',
  },
  green: {
    text: 'YEŞİL ALAN / MUAYENE & ÇIKIŞ',
    classes: 'bg-[#065F46] text-white',
  },
  teal: {
    text: 'KAYIT & TRİYAJ REHBERİ',
    classes: 'bg-[#0B192C] text-white',
  },
};

export const StationGuidePage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { guides, alerts } = useAcilora();

  const guide =
    guides.find((g) => g.slug === slug) ||
    guides.find((g) => g.isMainEntrance) ||
    guides[0];

  // CPR 110 BPM Metronome when guide.hasCprMetronome is true
  const [metronomeActive, setMetronomeActive] = useState(false);
  const [beatPulse, setBeatPulse] = useState(false);
  const [beatCount, setBeatCount] = useState(0);
  const metroTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    setMetronomeActive(false);
    setBeatCount(0);
    if (metroTimerRef.current) clearInterval(metroTimerRef.current);
    if (guide) {
      document.title = `${guide.title} | Acilora`;
    }
  }, [guide?.slug, guide?.title]);

  useEffect(() => {
    return () => {
      if (metroTimerRef.current) clearInterval(metroTimerRef.current);
      audioCtxRef.current?.close().catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (!metronomeActive) {
      if (metroTimerRef.current) clearInterval(metroTimerRef.current);
      return;
    }

    const playBeat = () => {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.07);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.075);
      } catch {
        // Ignore audio context restriction
      }
    };

    metroTimerRef.current = setInterval(() => {
      playBeat();
      triggerHaptic(HAPTIC_PATTERNS.cprBeat);
      setBeatPulse(true);
      setBeatCount((c) => (c >= 30 ? 1 : c + 1));
      setTimeout(() => setBeatPulse(false), 160);
    }, 545);

    return () => {
      if (metroTimerRef.current) clearInterval(metroTimerRef.current);
    };
  }, [metronomeActive]);

  if (!guide) return null;

  const activeAlerts = alerts.filter(
    (a) => a.active && (a.targetSlug === 'all' || a.targetSlug === guide.slug)
  );
  const urgentVoicePrefix = activeAlerts.map((a) => `${a.title}. ${a.message}`).join(' ');
  const badge = TONE_BADGES[guide.triageTone] || TONE_BADGES.teal;
  const otherGuides = guides.filter((g) => g.id !== guide.id);

  return (
    <div className="mx-auto max-w-2xl px-4 py-5 space-y-5">
      {/* Back to All Videos & Guides */}
      <div className="flex items-center justify-between gap-2">
        <Link
          to="/"
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-bold text-[#0B192C] hover:border-[#0D6E6E]"
        >
          <ArrowLeft className="w-4 h-4 text-[#0D6E6E]" aria-hidden="true" />
          Tüm Videolar ve Bölümler
        </Link>
        <span className="font-mono text-xs font-bold text-slate-500">
          {guide.qrCodeLabel}
        </span>
      </div>

      {/* Live Urgent Alerts (role="alert" for screen readers) */}
      {activeAlerts.length > 0 && (
        <div className="space-y-2.5">
          {activeAlerts.map((al) => (
            <div
              key={al.id}
              role="alert"
              className={cn(
                'rounded-2xl p-4 flex items-start gap-3 shadow-sm text-white',
                al.severity === 'critical'
                  ? 'bg-[#DC2626]'
                  : al.severity === 'warning'
                  ? 'bg-[#D97706]'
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

      {/* Title & Location Card */}
      <article className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={cn('rounded-lg px-3 py-1 font-mono text-xs font-bold', badge.classes)}>
            {badge.text}
          </span>
          <span className="text-xs font-mono font-semibold text-[#0D6E6E]">
            {guide.durationLabel}
          </span>
        </div>

        <h1
          id="page-main-heading"
          tabIndex={-1}
          className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B192C] leading-tight outline-none"
        >
          {guide.title}
        </h1>

        <div className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-600">
          <MapPin className="w-4 h-4 text-[#0D6E6E] shrink-0" aria-hidden="true" />
          <span>{guide.locationLabel}</span>
        </div>

        <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
          {guide.summary}
        </p>
      </article>

      {/* Optional CPR 110 BPM Metronome */}
      {guide.hasCprMetronome && (
        <div className="rounded-2xl bg-[#0B192C] p-4 sm:p-5 text-white flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              aria-hidden="true"
              className={cn(
                'w-12 h-12 rounded-full flex items-center justify-center font-mono font-extrabold text-sm transition-transform',
                beatPulse ? 'scale-115 bg-[#DC2626]' : 'bg-white/15 text-[#5EEAD4]'
              )}
            >
              {metronomeActive ? `${beatCount}/30` : '110'}
            </div>
            <div>
              <div className="font-display text-base font-bold">
                Kalp Masajı Sesli Ritim Sayacı (110 Bası/Dk)
              </div>
              <p className="text-xs text-slate-300">
                Sesli vuruş hızına uyarak göğüs ortasına bası uygulayın.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMetronomeActive((m) => !m)}
            aria-pressed={metronomeActive}
            className={cn(
              'min-h-[48px] inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold cursor-pointer',
              metronomeActive ? 'bg-[#DC2626] text-white' : 'bg-[#0D6E6E] text-white'
            )}
          >
            <Activity className="w-4 h-4" aria-hidden="true" />
            {metronomeActive ? 'Ritmi Durdur' : '110 BPM Ritmi Başlat'}
          </button>
        </div>
      )}

      {/* Voice + Video + Transcript */}
      <VoiceAndVideoGuide
        title={guide.title}
        imageUrl={guide.imageUrl}
        imageAlt={guide.imageAlt}
        videoUrl={guide.videoUrl}
        audioUrl={guide.audioUrl}
        blindDirection={guide.blindDirection}
        audioScript={guide.audioScript}
        urgentPrefixText={urgentVoicePrefix}
        videoSlides={guide.videoSlides}
        aboveTheFold
      />

      {/* Ordered Step-by-Step Instructions */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0B192C] flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-[#0D6E6E]" aria-hidden="true" />
          Adım Adım Yapılması Gerekenler
        </h2>

        <ol className="space-y-3">
          {guide.steps.map((step, idx) => (
            <li
              key={idx}
              className="rounded-xl border border-slate-200 bg-[#F6F8FA] p-4 flex items-start gap-3.5"
            >
              <span
                aria-hidden="true"
                className="w-7 h-7 rounded-full bg-[#0B192C] text-white font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5"
              >
                {idx + 1}
              </span>
              <span className="text-sm sm:text-base font-medium text-[#0B192C] leading-relaxed">
                {step}
              </span>
            </li>
          ))}
        </ol>

        {guide.importantWarning && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex items-start gap-3 text-amber-950">
            <AlertTriangle className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-sm font-semibold leading-relaxed">{guide.importantWarning}</p>
          </div>
        )}
      </section>

      {/* Never Do List for First Aid items */}
      {guide.neverDoList && guide.neverDoList.length > 0 && (
        <section className="rounded-2xl border border-red-200 bg-red-50 p-5 space-y-3">
          <h2 className="font-display text-lg font-extrabold text-[#DC2626] flex items-center gap-2">
            <Ban className="w-5 h-5" aria-hidden="true" />
            Kesinlikle Yapılmaması Gerekenler
          </h2>
          <ul className="space-y-2.5">
            {guide.neverDoList.map((item, idx) => (
              <li key={idx} className="text-sm sm:text-base font-medium text-red-950 flex items-start gap-2">
                <span aria-hidden="true" className="font-bold text-[#DC2626]">•</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Emergency 112 Call Bar */}
      <a
        href="tel:112"
        className="min-h-[56px] w-full rounded-2xl bg-[#DC2626] hover:bg-red-700 px-5 py-3.5 text-white font-display font-extrabold text-base flex items-center justify-center gap-2.5 shadow-sm"
      >
        <PhoneCall className="w-5 h-5" aria-hidden="true" />
        Hayati Acil Durumda 112’yi Ara
      </a>

      {/* Other Videos & Sections List */}
      <section className="pt-2 space-y-3">
        <h2 className="font-display text-lg font-extrabold text-[#0B192C]">
          Diğer Bölüm ve İlk Yardım Videoları
        </h2>
        <div className="space-y-2.5">
          {otherGuides.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() =>
                startAppViewTransition(() => navigate(`/rehber/${item.slug}`), 'page-main-heading')
              }
              className="w-full min-h-[60px] text-left rounded-2xl border border-slate-200 bg-white hover:border-[#0D6E6E] p-4 flex items-center justify-between gap-3 transition-colors cursor-pointer"
            >
              <div className="min-w-0">
                <div className="font-display text-sm sm:text-base font-bold text-[#0B192C] truncate">
                  {item.title}
                </div>
                <div className="text-xs text-slate-500 mt-0.5 truncate">
                  {item.locationLabel} • {item.durationLabel}
                </div>
              </div>
              <ArrowRight className="w-5 h-5 text-[#0D6E6E] shrink-0" aria-hidden="true" />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
