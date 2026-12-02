import { useState, type ReactNode } from 'react';
import { errorText } from '@/shared/api/errors';
import { t } from '@/shared/lib/texts';
import { Button, Field, FormError, Input, Sheet, SheetFooter } from '@/shared/ui';
import type { Backup } from '../../api/backups.api';
import { useRestoreBackup } from '../../hooks/useBackups';
import { kindLabel, size, when } from '../../lib/format';
import css from './RestoreSheet.module.css';

/** Що станеться, слово-підтвердження і кнопки — спільне для відновлення зі списку і з файлу (Figma 64, 65) */
export function RestoreForm({ backup, onCancel, onRestored }: { backup: Backup; onCancel: () => void; onRestored: () => void }) {
  const restore = useRestoreBackup();
  const [word, setWord] = useState('');
  const expected = t('backups.restore.word');
  const ready = word.trim().toLocaleUpperCase('uk') === expected;
  const go = () => ready && restore.mutate({ name: backup.name, confirm: expected }, { onSuccess: onRestored });
  return (
    <>
      <ul className={css.points}>
        <li>{t('backups.restore.point_safety')}</li>
        <li>{t('backups.restore.point_downtime')}</li>
        <li>{t('backups.restore.point_loss')}</li>
      </ul>
      <Field label={t('backups.restore.confirm_label', { word: expected })}>
        <Input value={word} autoComplete="off" spellCheck={false} disabled={restore.isPending} onChange={(e) => setWord(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && go()} />
      </Field>
      <FormError>{restore.error ? errorText(restore.error) : null}</FormError>
      <SheetFooter>
        <div className={css.actions}>
          <Button variant="outline" disabled={restore.isPending} onClick={onCancel}>
            {t('backups.restore.cancel')}
          </Button>
          <Button variant="danger" disabled={!ready || restore.isPending} onClick={go}>
            {restore.isPending ? t('backups.restore.going') : t('backups.restore.go')}
          </Button>
        </div>
      </SheetFooter>
    </>
  );
}

/** Картка копії в діалозі: вид, коли, розмір; tone="ok" — перевірена копія з файлу */
export function CopyCard({ title, text, tone }: { title: ReactNode; text: ReactNode; tone?: 'ok' }) {
  return (
    <div className={tone ? `${css.copy} ${css.ok}` : css.copy}>
      <b>{title}</b>
      <span>{text}</span>
    </div>
  );
}

/** «Відновити» зі списку (Figma 64) */
export function RestoreSheet({ backup, onClose, onRestored }: { backup: Backup; onClose: () => void; onRestored: () => void }) {
  return (
    <Sheet title={t('backups.restore.title')} onClose={onClose}>
      <div className={css.body}>
        <CopyCard title={`${kindLabel(backup.kind)} · ${when(backup.createdAt)}`} text={size(backup.size)} />
        <RestoreForm backup={backup} onCancel={onClose} onRestored={onRestored} />
      </div>
    </Sheet>
  );
}
