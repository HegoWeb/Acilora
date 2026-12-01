import React, { useEffect, useId, useRef } from 'react';
import { motion, useInView, useMotionValue, useSpring } from 'motion/react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

/* 1. MagicUI Marquee */
interface MarqueeProps extends React.ComponentPropsWithoutRef<'div'> {
  reverse?: boolean;
  pauseOnHover?: boolean;
  children: React.ReactNode;
  repeat?: number;
}

export const Marquee: React.FC<MarqueeProps> = ({
  className,
  reverse = false,
  pauseOnHover = true,
  children,
  repeat = 4,
  ...props
}) => {
  return (
    <div
      {...props}
      className={cn(
        'group flex overflow-hidden py-3 [--duration:36s] [--gap:2rem] gap-[var(--gap)]',
        className
      )}
    >
      {Array.from({ length: repeat }).map((_, idx) => (
        <div
          key={idx}
          className={cn(
            'flex shrink-0 justify-around items-center gap-[var(--gap)] animate-marquee',
            pauseOnHover && 'group-hover:[animation-play-state:paused]',
            reverse && '[animation-direction:reverse]'
          )}
        >
          {children}
        </div>
      ))}
    </div>
  );
};

/* 2. MagicUI NumberTicker */
interface NumberTickerProps {
  value: number;
  suffix?: string;
  prefix?: string;
  decimalPlaces?: number;
  className?: string;
}

export const NumberTicker: React.FC<NumberTickerProps> = ({
  value,
  suffix = '',
  prefix = '',
  decimalPlaces = 0,
  className,
}) => {
  const ref = useRef<HTMLSpanElement>(null);
  const motionVal = useMotionValue(0);
  const springVal = useSpring(motionVal, { damping: 48, stiffness: 120 });
  const isInView = useInView(ref, { once: true, margin: '0px' });

  useEffect(() => {
    if (isInView) {
      motionVal.set(value);
    }
  }, [isInView, motionVal, value]);

  useEffect(() => {
    const unsub = springVal.on('change', (latest) => {
      if (ref.current) {
        const formatted = Intl.NumberFormat('tr-TR', {
          minimumFractionDigits: decimalPlaces,
          maximumFractionDigits: decimalPlaces,
        }).format(Number(latest.toFixed(decimalPlaces)));
        ref.current.textContent = `${prefix}${formatted}${suffix}`;
      }
    });
    return () => unsub();
  }, [springVal, decimalPlaces, prefix, suffix]);

  return (
    <span ref={ref} className={cn('tabular-nums inline-block', className)}>
      {prefix}
      {value}
      {suffix}
    </span>
  );
};

/* 3. ReactBits BlurText Reveal */
interface BlurTextProps {
  text: string;
  className?: string;
  delayStep?: number;
}

export const BlurText: React.FC<BlurTextProps> = ({
  text,
  className,
  delayStep = 0.055,
}) => {
  const words = text.split(' ');
  return (
    <span className={cn('inline-flex flex-wrap gap-x-[0.28em]', className)}>
      {words.map((word, idx) => (
        <motion.span
          key={`${word}-${idx}`}
          initial={{ opacity: 0, filter: 'blur(8px)', y: 14 }}
          animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
          transition={{
            duration: 0.55,
            delay: idx * delayStep,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="inline-block"
        >
          {word}
        </motion.span>
      ))}
    </span>
  );
};

/* 4. Modern Web Guidance Native Accessible Modal Dialog (light-dismiss + Safari fallback + overscroll contain) */
interface AccessibleDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export const AccessibleModalDialog: React.FC<AccessibleDialogProps> = ({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'max-w-xl',
  children,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      onClose();
    };
    dialog.addEventListener('close', handleClose);

    // Fallback for browsers without declarative <dialog closedby="any"> support (e.g. Safari)
    let handleBackdropClick: ((e: MouseEvent) => void) | null = null;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      handleBackdropClick = (event: MouseEvent) => {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        const isDialogContent =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;
        if (!isDialogContent) {
          dialog.close();
        }
      };
      dialog.addEventListener('click', handleBackdropClick);
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      if (handleBackdropClick) {
        dialog.removeEventListener('click', handleBackdropClick);
      }
    };
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      className={cn(
        'm-auto w-[calc(100%-2rem)] rounded-2xl border border-slate-200 bg-white p-0 text-[#0B192C] shadow-2xl',
        maxWidthClass
      )}
    >
      <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
        <div>
          <h2 id={titleId} className="font-display text-lg font-bold text-[#0B192C]">
            {title}
          </h2>
          {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Pencereyi kapat"
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-[#0B192C] transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="p-6">{children}</div>
    </dialog>
  );
};

/* 5. Modern Web Guidance: Sync :user-invalid with aria-invalid + dynamic aria-describedby */
export function useAccessibleFormValidation(
  formRef: React.RefObject<HTMLFormElement | null>
) {
  useEffect(() => {
    const form = formRef.current;
    if (!form) return;

    const announcer = document.createElement('div');
    announcer.setAttribute('aria-live', 'polite');
    announcer.className = 'visually-hidden';
    document.body.appendChild(announcer);

    let announceTimer: ReturnType<typeof setTimeout> | undefined;
    const flagged = new WeakSet<Element>();
    const announced = new WeakSet<Element>();

    const linkError = (el: HTMLElement, shown: boolean) => {
      const errorId = el.dataset.error;
      if (!errorId) return;
      const ids = (el.getAttribute('aria-describedby') || '')
        .split(/\s+/)
        .filter((id) => id && id !== errorId);
      if (shown) ids.push(errorId);
      if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
      else el.removeAttribute('aria-describedby');
    };

    const syncField = (target: EventTarget | null, shouldAnnounce = false) => {
      if (!(target instanceof HTMLElement)) return;
      if (!target.matches('input, select, textarea')) return;

      let invalid = false;
      try {
        invalid = target.matches(':user-invalid');
      } catch {
        invalid = !(target as HTMLInputElement).validity?.valid;
      }

      if (invalid) {
        if (shouldAnnounce && !announced.has(target)) {
          const errorEl = target.dataset.error
            ? document.getElementById(target.dataset.error)
            : null;
          if (errorEl) {
            clearTimeout(announceTimer);
            announcer.textContent = '';
            announceTimer = setTimeout(() => {
              announcer.textContent = errorEl.textContent || '';
            }, 450);
          }
          announced.add(target);
        }
        target.setAttribute('aria-invalid', 'true');
        linkError(target, true);
        flagged.add(target);
      } else if (flagged.has(target) || target.getAttribute('aria-invalid') !== 'true') {
        target.setAttribute('aria-invalid', 'false');
        linkError(target, false);
        flagged.delete(target);
        announced.delete(target);
      }
    };

    form.querySelectorAll('input, select, textarea').forEach((el) => syncField(el));

    const onBlur = (e: Event) => syncField(e.target, true);
    const onInput = (e: Event) => syncField(e.target, false);
    const onChange = (e: Event) => syncField(e.target, true);
    const onInvalid = (e: Event) => {
      if (e.target instanceof Element) announced.add(e.target);
      syncField(e.target, false);
    };

    form.addEventListener('blur', onBlur, true);
    form.addEventListener('input', onInput);
    form.addEventListener('change', onChange, true);
    form.addEventListener('invalid', onInvalid, true);

    return () => {
      clearTimeout(announceTimer);
      form.removeEventListener('blur', onBlur, true);
      form.removeEventListener('input', onInput);
      form.removeEventListener('change', onChange, true);
      form.removeEventListener('invalid', onInvalid, true);
      announcer.remove();
    };
  }, [formRef]);
}
