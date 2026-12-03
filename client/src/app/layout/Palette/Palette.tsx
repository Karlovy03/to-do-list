import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Me } from '@/shared/api/types';
import { pushLayer } from '@/shared/lib/layers';
import { t } from '@/shared/lib/texts';
import { Icon } from '@/shared/ui';
import { groupItems, step } from './palette';
import { usePaletteItems } from './usePaletteItems';
import css from './Palette.module.css';

interface Props {
  me: Me;
  onClose: () => void;
  onCreate: () => void;
  sidebar: { collapsed: boolean; toggle: () => void } | null;
}

/** Швидкий пошук і дії, Ctrl+K (Figma 97): шар над поточним екраном, усе — з клавіатури */
export function Palette({ me, onClose, onCreate, sidebar }: Props) {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const { items, searching } = usePaletteItems({ me, query, onCreate, sidebar });
  const groups = groupItems(items);
  const flat = groups.flatMap((g) => g.items);
  const current = Math.min(active, Math.max(0, flat.length - 1));
  const list = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    const layer = pushLayer();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && layer.isTop()) {
        e.stopPropagation();
        close.current();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      layer.pop();
    };
  }, []);
  useEffect(() => {
    list.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [current]);

  const run = (i: number) => {
    const item = flat[i];
    if (!item) return;
    onClose();
    item.run();
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setActive(step(current, e.key === 'ArrowDown' ? 1 : -1, flat.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      run(current);
    }
  };

  return createPortal(
    <div className={css.backdrop} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={css.panel} role="dialog" aria-modal="true" aria-label={t('app.palette.label')}>
        <div className={css.search}>
          <Icon name="search" size={20} />
          <input
            className={css.input}
            autoFocus
            value={query}
            placeholder={t('app.palette.placeholder')}
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={flat[current] ? `pal-${flat[current].id}` : undefined}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
          />
          <kbd className={css.kbd}>{t('app.palette.esc')}</kbd>
        </div>
        <div ref={list} id="palette-list" className={css.list} role="listbox" aria-label={t('app.palette.label')}>
          {groups.map((g) => (
            <div key={g.group} role="group" aria-label={t(`app.palette.group_${g.group}`)}>
              <div className={css.group}>{t(`app.palette.group_${g.group}`)}</div>
              {g.items.map((item) => {
                const i = flat.indexOf(item);
                const on = i === current;
                return (
                  <div
                    key={item.id}
                    id={`pal-${item.id}`}
                    role="option"
                    aria-selected={on}
                    className={on ? `${css.item} ${css.on}` : css.item}
                    onMouseMove={() => i !== current && setActive(i)}
                    onClick={() => run(i)}
                  >
                    <span className={css.icon}>
                      <Icon name={item.icon} size={18} />
                    </span>
                    <span className={css.text}>
                      <b>{item.title}</b>
                      {item.sub && <small>{item.sub}</small>}
                    </span>
                    {(on || item.hint) && <kbd className={css.kbd}>{on ? 'Enter' : item.hint}</kbd>}
                  </div>
                );
              })}
            </div>
          ))}
          {flat.length === 0 && <p className={css.empty}>{t(searching ? 'app.palette.searching' : 'app.palette.nothing')}</p>}
        </div>
        <div className={css.footer}>{t('app.palette.footer')}</div>
      </div>
    </div>,
    document.body,
  );
}
