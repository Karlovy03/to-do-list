import { useEffect } from 'react';
import { t } from '@/shared/lib/texts';
import { Loading } from '@/shared/ui';
import { backupsApi } from '../../api/backups.api';
import css from './RestoringScreen.module.css';

const POLL_MS = 3000;
/** Перезапуск триває кілька секунд; раніше не питаємо, щоб не впіймати ще старий процес */
const FIRST_POLL_MS = 8000;

/** Після відновлення сервер перезапускається: чекаємо, поки він оживе, і перезавантажуємо сторінку з новою базою */
export function RestoringScreen() {
  useEffect(() => {
    let timer = 0;
    const poll = async () => {
      if (await backupsApi.health()) window.location.reload();
      else timer = window.setTimeout(poll, POLL_MS);
    };
    timer = window.setTimeout(poll, FIRST_POLL_MS);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <section className={css.screen} role="status">
      <b>{t('backups.restore.restoring_title')}</b>
      <span>{t('backups.restore.restoring_text')}</span>
      <Loading />
    </section>
  );
}
