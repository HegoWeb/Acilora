import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Eye, PhoneCall } from 'lucide-react';
import { AciloraLogo } from '@/components/brand/AciloraLogo';
import { useAcilora } from '@/store/aciloraStore';
import { cn } from '@/lib/utils';

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { highLegibility, toggleHighLegibility } = useAcilora();
  const location = useLocation();

  const isVideoPlayerRoute = location.pathname.startsWith('/rehber/');
  const isLegalRoute =
    location.pathname === '/kvkk' ||
    location.pathname === '/gizlilik-politikasi' ||
    location.pathname === '/cerez-politikasi';

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [location.pathname]);

  // Full-screen vertical video player (/rehber/:slug) renders its own clean top bar & close button
  if (isVideoPlayerRoute) {
    return (
      <div className="min-h-dvh w-full overflow-x-clip bg-[#081220] text-white">
        <a
          href="#page-main-heading"
          className="visually-hidden focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-xl focus:bg-white focus:px-4 focus:py-3 focus:text-sm focus:font-bold focus:text-[#0B192C]"
        >
          Videoya ve sesli anlatıma geç
        </a>
        <main>{children}</main>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'min-h-dvh w-full overflow-x-clip flex flex-col',
        isLegalRoute ? 'bg-[#F6F8FA] text-[#0B192C]' : 'bg-[#0B192C] text-white'
      )}
    >
      <a
        href="#page-main-heading"
        className="visually-hidden focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-xl focus:bg-white focus:px-4 focus:py-3 focus:text-sm focus:font-bold focus:text-[#0B192C]"
      >
        Ana içeriğe geç
      </a>

      {/* Spacious Minimal App Header */}
      <header
        className={cn(
          'sticky top-0 z-40 backdrop-blur-md',
          isLegalRoute
            ? 'border-b border-slate-200 bg-white/95'
            : 'border-b border-white/8 bg-[#0B192C]/92'
        )}
      >
        <div className="mx-auto max-w-2xl px-5 h-16 flex items-center justify-between gap-3">
          <Link to="/" aria-label="Acilora Ana Sayfa" className="shrink-0">
            <AciloraLogo variant={isLegalRoute ? 'primary' : 'inverse'} size="sm" />
          </Link>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleHighLegibility}
              aria-pressed={highLegibility}
              aria-label={highLegibility ? 'AA+ Büyük Yazı Açık' : 'AA+ Büyük Yazı'}
              className={cn(
                'min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer',
                highLegibility
                  ? 'border-[#0D6E6E] bg-[#0D6E6E] text-white'
                  : isLegalRoute
                  ? 'border-slate-200 bg-slate-50 text-[#0B192C]'
                  : 'border-white/15 bg-white/8 text-white hover:bg-white/14'
              )}
            >
              <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>AA+</span>
            </button>

            <a
              href="tel:112"
              aria-label="112 Acil Ara"
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#B91C1C] hover:bg-red-700 px-3.5 py-1.5 text-xs font-extrabold text-white"
            >
              <PhoneCall className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>112</span>
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      {/* Clean Discrete Footer */}
      <footer
        className={cn(
          'mx-auto w-full max-w-2xl px-5 py-6 text-center space-y-3',
          isLegalRoute ? 'border-t border-slate-200 text-slate-600' : 'text-slate-300'
        )}
      >
        <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-semibold">
          <Link to="/kvkk" className="min-h-[36px] px-2 inline-flex items-center hover:underline">
            KVKK Aydınlatma
          </Link>
          <Link
            to="/gizlilik-politikasi"
            className="min-h-[36px] px-2 inline-flex items-center hover:underline"
          >
            Gizlilik
          </Link>
          <Link
            to="/cerez-politikasi"
            className="min-h-[36px] px-2 inline-flex items-center hover:underline"
          >
            Çerez Politikası
          </Link>
        </div>
      </footer>
    </div>
  );
};
