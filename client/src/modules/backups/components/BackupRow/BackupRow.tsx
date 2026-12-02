import { t } from '@/shared/lib/texts';
import { Button, Tag } from '@/shared/ui';
import { backupsApi, type Backup } from '../../api/backups.api';
import { KIND_TONE, kindLabel, size, when } from '../../lib/format';
import css from './BackupRow.module.css';

/** Рядок копії (Figma 63); на телефоні — картка (66) */
export function BackupRow({ backup, disabled, onRestore }: { backup: Backup; disabled: boolean; onRestore: () => void }) {
  const sub = backup.original ? t('backups.page.original', { when: when(backup.original.at, new Date(), true) }) : backup.by;
  return (
    <li className={css.row}>
      <span className={css.when}>
        <b>{when(backup.createdAt)}</b>
        {sub && <small className={css.wide}>{sub}</small>}
      </span>
      <span className={css.kind}>
        <Tag tone={KIND_TONE[backup.kind]}>{kindLabel(backup.kind)}</Tag>
      </span>
      <span className={css.size}>
        {size(backup.size)}
        {sub && <span className={css.narrow}> · {sub}</span>}
      </span>
      <span className={css.actions}>
        <Button variant="glass" size="s" onClick={() => window.location.assign(backupsApi.downloadUrl(backup.name))}>
          {t('backups.page.download')}
        </Button>
        <Button size="s" disabled={disabled} onClick={onRestore}>
          {t('backups.page.restore')}
        </Button>
      </span>
    </li>
  );
}
