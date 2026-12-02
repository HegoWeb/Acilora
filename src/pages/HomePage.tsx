import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Bandage,
  ClipboardCheck,
  DoorOpen,
  HeartPulse,
  Hospital,
  Search,
  ShieldAlert,
  Siren,
  Stethoscope,
  Syringe,
  Wind,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useAcilora, type GuideItem } from '@/store/aciloraStore';
import { cn, startAppViewTransition } from '@/lib/utils';

function getTileVisual(item: GuideItem): {
  shortTitle: string;
  bgClass: string;
  Icon: LucideIcon;
} {
  const s = item.slug;

  if (s === 'acil-giris' || item.isMainEntrance) {
    return { shortTitle: 'Acil Giriş', bgClass: 'bg-[#0D6E6E]', Icon: Hospital };
  }
  if (s === 'triyaj-kayit') {
    return { shortTitle: 'Triyaj & Kayıt', bgClass: 'bg-[#0369A1]', Icon: ClipboardCheck };
  }
  if (s === 'kirmizi-alan') {
    return { shortTitle: 'Kırmızı Alan', bgClass: 'bg-[#B91C1C]', Icon: Siren };
  }
  if (s === 'sari-alan-musahede') {
    return { shortTitle: 'Sarı Alan', bgClass: 'bg-[#B45309]', Icon: Syringe };
  }
  if (s === 'yesil-alan') {
    return { shortTitle: 'Yeşil Alan', bgClass: 'bg-[#047857]', Icon: Stethoscope };
  }
  if (s === 'taburcu-eczane') {
    return { shortTitle: 'Çıkış & Reçete', bgClass: 'bg-[#0F766E]', Icon: DoorOpen };
  }
  if (s === 'kalp-masaji-cpr') {
    return { shortTitle: 'Kalp Masajı', bgClass: 'bg-[#B91C1C]', Icon: HeartPulse };
  }
  if (s === 'kaygi-ve-panik') {
    return { shortTitle: 'Kaygı & Panik', bgClass: 'bg-[#047857]', Icon: Wind };
  }
  if (s === 'heimlich-manevrasi') {
    return { shortTitle: 'Boğulma', bgClass: 'bg-[#C2410C]', Icon: Activity };
  }
  if (s === 'kanama-ve-yanik') {
    return { shortTitle: 'Kanama & Yanık', bgClass: 'bg-[#B45309]', Icon: Bandage };
  }

  // Fallback for new guides added via Admin Panel
  const toneBg =
    item.triageTone === 'red'
      ? 'bg-[#B91C1C]'
      : item.triageTone === 'amber'
      ? 'bg-[#B45309]'
      : item.triageTone === 'green'
      ? 'bg-[#047857]'
      : 'bg-[#0D6E6E]';

  const words = item.title.trim().split(/\s+/);
  const shortTitle = words.length > 3 ? words.slice(0, 3).join(' ') : item.title;

  return {
    shortTitle,
    bgClass: toneBg,
    Icon: item.category === 'ilk-yardim' ? HeartPulse : Hospital,
  };
}

export const HomePage: React.FC = () => {
  const { guides, alerts } = useAcilora();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  useEffect(() => {
    document.title = 'Acilora — Acil Servis ve İlk Yardım Videoları';
  }, []);

  const activeAlerts = alerts.filter((a) => a.active && a.targetSlug === 'all');

  const trimmedQuery = query.trim().toLocaleLowerCase('tr-TR');

  const searchResults = useMemo(() => {
    if (!trimmedQuery) return [];
    return guides.filter(
      (g) =>
        g.title.toLocaleLowerCase('tr-TR').includes(trimmedQuery) ||
        g.locationLabel.toLocaleLowerCase('tr-TR').includes(trimmedQuery) ||
        g.summary.toLocaleLowerCase('tr-TR').includes(trimmedQuery)
    );
  }, [guides, trimmedQuery]);

  // Group cleanly into 3 spacious non-crowded horizontal rows
  const rows = useMemo(() => {
    const firstSlugs = new Set(['acil-giris', 'triyaj-kayit', 'kirmizi-alan']);
    const entryAndPriority = guides.filter(
      (g) =>
        g.category === 'ana-giris' ||
        firstSlugs.has(g.slug) ||
        (g.category === 'acil-bolum' && g.triageTone === 'red')
    );

    const entryIds = new Set(entryAndPriority.map((g) => g.id));
    const examAndExit = guides.filter(
      (g) => g.category === 'acil-bolum' && !entryIds.has(g.id)
    );

    const firstAid = guides.filter((g) => g.category === 'ilk-yardim');

    return [
      { title: 'Acil Giriş ve Öncelik', items: entryAndPriority },
      { title: 'Muayene ve Çıkış', items: examAndExit },
      { title: 'İlk ve Acil Yardım', items: firstAid },
    ].filter((r) => r.items.length > 0);
  }, [guides]);

  const openVideoDirectly = (slug: string) => {
    startAppViewTransition(() => navigate(`/rehber/${slug}`), 'page-main-heading');
  };

  return (
    <div className="mx-auto max-w-2xl px-5 pt-5 pb-4 space-y-7">
      {/* 1. CLEAN HEADER + SEARCH BAR */}
      <section className="space-y-4">
        <div className="space-y-1">
          <h1
            id="page-main-heading"
            tabIndex={-1}
            className="font-display text-xl sm:text-2xl font-extrabold text-white tracking-tight outline-none"
          >
            Acil ve İlk Yardım Videoları
          </h1>
          <p className="text-xs sm:text-sm text-slate-300">
            Bir kutuya dokunun, sesli anlatımı ve videoyu doğrudan açın
          </p>
        </div>

        <div className="relative">
          <Search
            className="w-4 h-4 text-slate-300 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Bölüm ya da konu ara..."
            aria-label="Bölüm ya da konu ara"
            className="w-full h-12 rounded-2xl border border-white/15 bg-white/8 pl-11 pr-10 text-sm text-white placeholder:text-slate-300 outline-none focus:border-[#5EEAD4] focus:bg-white/12 transition-colors"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Aramayı temizle"
              className="min-h-[40px] min-w-[40px] absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </section>

      {/* 2. OPTIONAL LIVE HOSPITAL ALERT (Slim & Breathable) */}
      {activeAlerts.length > 0 && !trimmedQuery && (
        <div className="space-y-2">
          {activeAlerts.map((al) => (
            <div
              key={al.id}
              role="alert"
              className={cn(
                'rounded-2xl px-4 py-3 flex items-start gap-2.5 text-white border border-white/15',
                al.severity === 'critical'
                  ? 'bg-[#B91C1C]'
                  : al.severity === 'warning'
                  ? 'bg-[#92400E]'
                  : 'bg-white/10'
              )}
            >
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-xs sm:text-sm font-semibold leading-relaxed">
                {al.message}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* 3. SEARCH RESULTS OR SPACIOUS HORIZONTAL SWIPEABLE TILE ROWS */}
      {trimmedQuery ? (
        <section className="space-y-4">
          <h2 className="font-display text-base font-bold text-slate-200">
            Arama Sonuçları ({searchResults.length})
          </h2>
          {searchResults.length === 0 ? (
            <div className="rounded-2xl border border-white/12 bg-white/5 p-6 text-center text-sm text-slate-300">
              Aradığınız başlığa uygun video bulunamadı.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {searchResults.map((item) => {
                const { shortTitle, bgClass, Icon } = getTileVisual(item);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openVideoDirectly(item.slug)}
                    className={cn(
                      'h-[132px] rounded-3xl p-4 flex flex-col items-center justify-between text-center text-white border border-white/20 shadow-md active:scale-97 transition-transform cursor-pointer',
                      bgClass
                    )}
                  >
                    <span className="font-display text-sm font-extrabold leading-snug">
                      {shortTitle}
                    </span>
                    <Icon className="w-10 h-10 opacity-95" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        <div className="space-y-8">
          {rows.map((row) => (
            <section key={row.title} className="space-y-3.5">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-white tracking-tight">
                {row.title}
              </h2>

              <div className="-mx-5 px-5 flex items-stretch gap-4 overflow-x-auto pb-2 snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {row.items.map((item) => {
                  const { shortTitle, bgClass, Icon } = getTileVisual(item);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openVideoDirectly(item.slug)}
                      aria-label={`${shortTitle} — ${item.title}`}
                      className={cn(
                        'snap-start shrink-0 w-[134px] h-[134px] sm:w-[148px] sm:h-[144px] rounded-3xl p-4 flex flex-col items-center justify-between text-center text-white border border-white/20 shadow-md hover:brightness-110 active:scale-97 transition-all cursor-pointer',
                        bgClass
                      )}
                    >
                      <span className="font-display text-sm font-extrabold leading-snug">
                        {shortTitle}
                      </span>
                      <Icon className="w-10 h-10 stroke-[2.1] opacity-95" aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* 4. CALM MEDICAL DISCLAIMER BOX (Just like the bottom card in the reference video) */}
      <div className="rounded-2xl border border-white/12 bg-white/6 px-4 py-3.5 text-xs sm:text-sm text-slate-200 leading-relaxed">
        Bu içerikler bilgilendirme amaçlıdır. Tanı ve müdahale için sağlık personeline danışın;
        hayati acil durumlarda <strong>112</strong>’yi arayın.
      </div>
    </div>
  );
};
