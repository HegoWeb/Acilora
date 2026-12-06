import React from 'react';
import { PhoneCall, RotateCcw, ShieldAlert } from 'lucide-react';
import { UI_STRINGS, type AppLang } from '@/lib/i18n';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  private getActiveStrings() {
    const raw =
      typeof document !== 'undefined' ? document.documentElement.lang : 'tr';
    const lang: AppLang = raw === 'en' || raw === 'ar' ? raw : 'tr';
    return UI_STRINGS[lang];
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const t = this.getActiveStrings();

    return (
      <div className="min-h-dvh bg-[#0B192C] text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-white/15 bg-white/8 p-6 space-y-5 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#B91C1C] mx-auto flex items-center justify-center">
            <ShieldAlert className="w-6 h-6 text-white" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-xl font-extrabold">{t.errorTitle}</h1>
            <p className="text-sm text-slate-300 leading-relaxed">{t.errorBody}</p>
          </div>
          <div className="flex flex-col gap-2.5">
            <a
              href="tel:112"
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#B91C1C] hover:bg-red-700 px-5 text-sm font-extrabold text-white"
            >
              <PhoneCall className="w-4 h-4" aria-hidden="true" />
              {t.emergency112Short}
            </a>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#0D6E6E] hover:bg-[#0B5C5C] px-5 text-sm font-bold text-white cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              {t.errorReload}
            </button>
            <a
              href="/"
              className="min-h-[40px] inline-flex items-center justify-center rounded-xl border border-white/20 px-4 text-xs font-bold text-slate-200 hover:bg-white/10"
            >
              {t.errorHome}
            </a>
          </div>
        </div>
      </div>
    );
  }
}
