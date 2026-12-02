import { useEffect, useRef } from 'react';

/**
 * Після закриття шару фокус повертається на ту саму картку — людина там, де була.
 * segment — частина адреси перед id: «t» для завдань (…/t/:id), «e» для заходів (…/e/:id).
 */
export function useFocusReturn(id: string | undefined, segment: string) {
  const last = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!id && last.current) {
      const card = document.querySelector<HTMLElement>(`a[href$="/${segment}/${CSS.escape(last.current)}"]`);
      card?.focus({ preventScroll: true });
    }
    last.current = id;
  }, [id, segment]);
}
