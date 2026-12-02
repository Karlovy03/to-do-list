import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { pushLayer } from '../../lib/layers';
import { t } from '../../lib/texts';
import { IconButton } from '../Button';
import css from './LayerPanel.module.css';

/** Тривалість зникнення — та сама, що --dur-exit у токенах */
const EXIT_MS = 160;
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

interface Props {
  label: string;
  /** закриття вже після анімації зникнення */
  onClose: () => void;
  children: ReactNode;
}

/**
 * Шар праворуч поверх списку (Figma 92, кадри А): список лишається видимим під легким затемненням.
 * Росте 400 мс, зникає 160 мс; Escape, клік по затемненню і хрестик закривають лише цей шар.
 */
export function LayerPanel({ label, onClose, children }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const [leaving, setLeaving] = useState(false);
  const close = useRef(onClose);
  close.current = onClose;
  const leave = useRef(() => {});
  leave.current = () => {
    if (leaving) return;
    if (reducedMotion()) return close.current();
    setLeaving(true);
    window.setTimeout(() => close.current(), EXIT_MS);
  };

  useEffect(() => {
    const layer = pushLayer();
    const onKey = (e: KeyboardEvent) => {
      if (layer.isTop() && e.key === 'Escape') leave.current();
    };
    document.addEventListener('keydown', onKey);
    panel.current?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener('keydown', onKey);
      layer.pop();
    };
  }, []);

  return createPortal(
    <div className={leaving ? `${css.backdrop} ${css.leaving}` : css.backdrop} onMouseDown={(e) => e.target === e.currentTarget && leave.current()}>
      <div ref={panel} tabIndex={-1} className={css.panel} role="dialog" aria-label={label} data-layer="">
        <IconButton icon="x" tone="sunken" className={css.close} label={t('shared.ui.close')} onClick={() => leave.current()} />
        {children}
      </div>
    </div>,
    document.body,
  );
}
