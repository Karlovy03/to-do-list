import type { QueryClient } from '@tanstack/react-query';
import { authKeys } from '../api/auth.api';

/**
 * Забути все про людину, що вийшла. Порядок важливий: clear() від'єднує кеш від уже змонтованих
 * спостерігачів, тож оболонка не дізналася б про вихід і лишалася в меню до ручного оновлення.
 * Тому спершу повідомляємо «нікого немає» (оболонка переводить на вхід), а потім прибираємо решту.
 */
export function endSession(qc: QueryClient) {
  qc.setQueryData(authKeys.me, null);
  qc.removeQueries({ predicate: (q) => q.queryKey[0] !== authKeys.me[0] });
  qc.getMutationCache().clear();
}
