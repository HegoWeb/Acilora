import React from 'react';
import { cn } from '@/lib/utils';

interface AciloraLogoProps {
  variant?: 'primary' | 'inverse' | 'icon-only';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showTagline?: boolean;
  className?: string;
}

const iconSizes = {
  sm: 32,
  md: 40,
  lg: 52,
  xl: 68,
};

const wordmarkClasses = {
  sm: 'text-lg',
  md: 'text-xl',
  lg: 'text-2xl',
  xl: 'text-4xl',
};

export const AciloraLogo: React.FC<AciloraLogoProps> = ({
  variant = 'primary',
  size = 'md',
  showTagline = false,
  className,
}) => {
  const px = iconSizes[size];
  const isInverse = variant === 'inverse';

  return (
    <div className={cn('inline-flex items-center gap-3 select-none', className)}>
      <svg
        width={px}
        height={px}
        viewBox="0 0 56 56"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="56"
          height="56"
          rx="14"
          fill={isInverse ? '#0F8A8A' : '#0D6E6E'}
        />
        {/* Wayfinding & QR Scan Frame Brackets (100% Trademark-Safe) */}
        <path
          d="M13.5 21V15.5C13.5 14.3954 14.3954 13.5 15.5 13.5H21"
          stroke="#99F6E4"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M35 13.5H40.5C41.6046 13.5 42.5 14.3954 42.5 15.5V21"
          stroke="#99F6E4"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M13.5 35V40.5C13.5 41.6046 14.3954 42.5 15.5 42.5H21"
          stroke="#99F6E4"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M42.5 35V40.5C42.5 41.6046 41.6046 42.5 40.5 42.5H35"
          stroke="#99F6E4"
          strokeWidth="3"
          strokeLinecap="round"
        />
        {/* Acoustic Voice & Vital Bars */}
        <rect x="20.2" y="23" width="3.8" height="10" rx="1.9" fill="#FFFFFF" />
        <rect x="26.1" y="17.5" width="3.8" height="21" rx="1.9" fill="#FFFFFF" />
        <rect x="32" y="21" width="3.8" height="14" rx="1.9" fill="#FFFFFF" />
        {/* Active Alert Signal Beacon */}
        <circle cx="38.2" cy="17.8" r="2.6" fill="#F87171" />
      </svg>

      {variant !== 'icon-only' && (
        <div className="flex flex-col leading-none">
          <span
            className={cn(
              'font-display font-extrabold tracking-tight',
              wordmarkClasses[size],
              isInverse ? 'text-white' : 'text-[#0B192C]'
            )}
          >
            Acil<span className={isInverse ? 'text-[#5EEAD4]' : 'text-[#0D6E6E]'}>ora</span>
          </span>
          {showTagline && (
            <span
              className={cn(
                'font-mono-label text-[10.5px] mt-1',
                isInverse ? 'text-slate-300' : 'text-slate-500'
              )}
            >
              ACİL &amp; İLK YARDIM REHBERİ
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export function getDownloadableLogoSVG(mode: 'light' | 'dark' | 'icon'): string {
  if (mode === 'icon') {
    return `<svg width="512" height="512" viewBox="0 0 56 56" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="56" height="56" rx="14" fill="#0D6E6E"/>
  <path d="M13.5 21V15.5C13.5 14.3954 14.3954 13.5 15.5 13.5H21" stroke="#99F6E4" stroke-width="3" stroke-linecap="round"/>
  <path d="M35 13.5H40.5C41.6046 13.5 42.5 14.3954 42.5 15.5V21" stroke="#99F6E4" stroke-width="3" stroke-linecap="round"/>
  <path d="M13.5 35V40.5C13.5 41.6046 14.3954 42.5 15.5 42.5H21" stroke="#99F6E4" stroke-width="3" stroke-linecap="round"/>
  <path d="M42.5 35V40.5C42.5 41.6046 41.6046 42.5 40.5 42.5H35" stroke="#99F6E4" stroke-width="3" stroke-linecap="round"/>
  <rect x="20.2" y="23" width="3.8" height="10" rx="1.9" fill="#FFFFFF"/>
  <rect x="26.1" y="17.5" width="3.8" height="21" rx="1.9" fill="#FFFFFF"/>
  <rect x="32" y="21" width="3.8" height="14" rx="1.9" fill="#FFFFFF"/>
  <circle cx="38.2" cy="17.8" r="2.6" fill="#F87171"/>
</svg>`;
  }

  const bg = mode === 'dark' ? '#0B192C' : '#FFFFFF';
  const mainText = mode === 'dark' ? '#FFFFFF' : '#0B192C';
  const accentText = mode === 'dark' ? '#5EEAD4' : '#0D6E6E';
  const subText = mode === 'dark' ? '#94A3B8' : '#64748B';

  return `<svg width="640" height="180" viewBox="0 0 640 180" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="640" height="180" rx="24" fill="${bg}"/>
  <g transform="translate(44, 38) scale(1.85)">
    <rect width="56" height="56" rx="14" fill="#0D6E6E"/>
    <path d="M13.5 21V15.5C13.5 14.3954 14.3954 13.5 15.5 13.5H21" stroke="#99F6E4" stroke-width="3" stroke-linecap="round"/>
    <path d="M35 13.5H40.5C41.6046 13.5 42.5 14.3954 42.5 15.5V21" stroke="#99F6E4" stroke-width="3" stroke-linecap="round"/>
    <path d="M13.5 35V40.5C13.5 41.6046 14.3954 42.5 15.5 42.5H21" stroke="#99F6E4" stroke-width="3" stroke-linecap="round"/>
    <path d="M42.5 35V40.5C42.5 41.6046 41.6046 42.5 40.5 42.5H35" stroke="#99F6E4" stroke-width="3" stroke-linecap="round"/>
    <rect x="20.2" y="23" width="3.8" height="10" rx="1.9" fill="#FFFFFF"/>
    <rect x="26.1" y="17.5" width="3.8" height="21" rx="1.9" fill="#FFFFFF"/>
    <rect x="32" y="21" width="3.8" height="14" rx="1.9" fill="#FFFFFF"/>
    <circle cx="38.2" cy="17.8" r="2.6" fill="#F87171"/>
  </g>
  <text x="176" y="102" font-family="'Plus Jakarta Sans', 'Inter', sans-serif" font-size="68" font-weight="800" letter-spacing="-2">
    <tspan fill="${mainText}">Acil</tspan><tspan fill="${accentText}">ora</tspan>
  </text>
  <text x="180" y="134" fill="${subText}" font-family="'JetBrains Mono', monospace" font-size="14" font-weight="600" letter-spacing="3.5">ACİL SERVİS VE İLK YARDIM DİJİTAL REHBERİ</text>
</svg>`;
}
