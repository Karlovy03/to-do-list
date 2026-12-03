import { useEffect, useRef } from 'react';

const editable = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));

/** Ctrl+K (⌘K) — швидкий пошук звідусіль; N поза полями вводу — нове завдання (Figma 97) */
export function usePaletteHotkeys(onPalette: () => void, onCreate: () => void) {
  const handlers = useRef({ onPalette, onCreate });
  handlers.current = { onPalette, onCreate };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (key === 'k' || e.code === 'KeyK')) {
        e.preventDefault();
        handlers.current.onPalette();
      } else if (!e.ctrlKey && !e.metaKey && !e.altKey && e.code === 'KeyN' && !editable(e.target) && !document.querySelector('[aria-modal="true"]')) {
        e.preventDefault();
        handlers.current.onCreate();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
}
