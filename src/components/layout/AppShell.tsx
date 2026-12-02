import React, { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Eye,
  HeartPulse,
  Hospital,
  PhoneCall,
  QrCode,
} from 'lucide-react';
import { AciloraLogo } from '@/components/brand/AciloraLogo';
import { useAcilora } from '@/store/aciloraStore';
import { cn } from '@/lib/utils';

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { highLegibility, toggleHighLegibility } = useAcilora();
  const location = useLocation();
  const navigate = useNavigate();

  const isAdminRoute =
    location.pathname.startsWith('/yonetim-paneli') ||
    location.pathname.startsWith('/admin');

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [location.pathname]);

  const searchCat = new URLSearchParams(location.search).get('kategori');

  return (
    <div className="min-h-screen w-full overflow-x-clip flex flex-col bg-[#F6F8FA] text-[#0B192C] pb-20">
      {/* Screen-Reader & Keyboard Skip Link (Modern Web Guidance Accessibility) */}
      <a
        href="#page-main-heading"
        className="visually-hidden focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-xl focus:bg-[#0B192C] focus:px-4 focus:py-3 focus:text-sm focus:font-bold focus:text-white"
      >
        Ana içeriğe ve sesli anlatıma geç
      </a>

      {/* Compact Mobile-First App Top Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div
          className={cn(
            'mx-auto px-4 h-14 flex items-center justify-between gap-3',
            isAdminRoute ? 'max-w-5xl' : 'max-w-2xl'
          )}
        >
          <Link to="/" aria-label="Acilora Ana Sayfa" className="shrink-0">
            <AciloraLogo variant="primary" size="sm" />
          </Link>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleHighLegibility}
              aria-pressed={highLegibility}
              aria-label={highLegibility ? 'AA+ Büyük Yazı Açık' : 'AA+ Büyük Yazı'}
              className={cn(
                'min-h-[38px] inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer',
                highLegibility
                  ? 'border-[#0D6E6E] bg-[#0D6E6E] text-white'
                  : 'border-slate-200 bg-slate-50 text-[#0B192C]'
              )}
            >
              <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>AA+</span>
            </button>

            <a
              href="tel:112"
              aria-label="112 Acil Ara"
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-[#B91C1C] hover:bg-red-800 px-3 py-1.5 text-xs font-extrabold text-white"
            >
              <PhoneCall className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>112</span>
            </a>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Clean Minimal Legal Footer (NO Admin Panel links!) */}
      {!isAdminRoute && (
        <footer className="mx-auto w-full max-w-2xl px-4 pt-8 pb-6 text-center space-y-2 border-t border-slate-200/80 mt-6">
          <p className="text-xs text-slate-600">
            Hayati acil durumlarda doğrudan sağlık personeline başvurunuz veya 112’yi arayınız.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-semibold text-slate-700">
            <Link to="/kvkk" className="min-h-[36px] px-2 inline-flex items-center hover:text-[#0D6E6E]">
              KVKK Aydınlatma
            </Link>
            <Link to="/gizlilik-politikasi" className="min-h-[36px] px-2 inline-flex items-center hover:text-[#0D6E6E]">
              Gizlilik
            </Link>
            <Link to="/cerez-politikasi" className="min-h-[36px] px-2 inline-flex items-center hover:text-[#0D6E6E]">
              Çerez Politikası
            </Link>
          </div>
        </footer>
      )}

      {/* Mobile-First Bottom App Navigation Bar (Zero Admin Link!) */}
      {!isAdminRoute && (
        <nav
          aria-label="Hızlı Bölüm Seçimi"
          className="fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 bg-white/98 backdrop-blur-xs"
        >
          <div className="mx-auto max-w-2xl px-3 py-1.5 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => navigate('/')}
              className={cn(
                'min-h-[50px] rounded-xl flex flex-col items-center justify-center text-xs font-extrabold cursor-pointer',
                location.pathname === '/' && !searchCat
                  ? 'bg-[#0D6E6E]/12 text-[#0D6E6E]'
                  : 'text-slate-600'
              )}
            >
              <QrCode className="w-4 h-4 mb-0.5" aria-hidden="true" />
              Ana Giriş
            </button>

            <button
              type="button"
              onClick={() => navigate('/?kategori=acil-bolum')}
              className={cn(
                'min-h-[50px] rounded-xl flex flex-col items-center justify-center text-xs font-extrabold cursor-pointer',
                searchCat === 'acil-bolum'
                  ? 'bg-[#0D6E6E]/12 text-[#0D6E6E]'
                  : 'text-slate-600'
              )}
            >
              <Hospital className="w-4 h-4 mb-0.5" aria-hidden="true" />
              Acil Bölümleri
            </button>

            <button
              type="button"
              onClick={() => navigate('/?kategori=ilk-yardim')}
              className={cn(
                'min-h-[50px] rounded-xl flex flex-col items-center justify-center text-xs font-extrabold cursor-pointer',
                searchCat === 'ilk-yardim'
                  ? 'bg-[#DC2626]/10 text-[#DC2626]'
                  : 'text-slate-600'
              )}
            >
              <HeartPulse className="w-4 h-4 mb-0.5" aria-hidden="true" />
              İlk Yardım
            </button>
          </div>
        </nav>
      )}
    </div>
  );
};
