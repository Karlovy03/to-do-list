import { useState } from 'react';
import { errorText } from '@/shared/api/errors';
import { t } from '@/shared/lib/texts';
import { Button, FormError, Icon, LayerPanel } from '@/shared/ui';
import { useAccountChanged } from '../../hooks/useAccount';
import { createAccount } from '../../lib/account';
import { RecoveryCode } from '../RecoveryCode/RecoveryCode';
import css from './SetupLayer.module.css';

/**
 * Перше відкриття (Figma 107) і «почати з чистого аркуша» (108): ключ створюється тут, на пристрої;
 * код показуємо один раз — закрити шар можна лише після позначки «зберіг».
 */
export function SetupLayer({ reset = false, onDone, onClose }: { reset?: boolean; onDone: () => void; onClose: () => void }) {
  const changed = useAccountChanged();
  const [code, setCode] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const create = async () => {
    setBusy(true);
    setError('');
    try {
      setCode(await createAccount(reset));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const finish = () => void changed().then(onDone);

  return (
    <LayerPanel label={t('messages.setup.title')} onClose={code ? finish : onClose}>
      <div className={css.root}>
        <span className={css.icon}>
          <Icon name="lock" size={28} />
        </span>
        <h2 className={css.title}>{t('messages.setup.title')}</h2>
        <p className={css.step}>{t('messages.setup.step')}</p>
        <p>{t('messages.setup.p1')}</p>
        <p>{t('messages.setup.p2')}</p>
        <p className={css.muted}>{t('messages.setup.p3')}</p>
        {!code ? (
          <>
            <FormError>{error}</FormError>
            <Button variant="primary" size="l" disabled={busy} onClick={() => void create()}>
              {t(busy ? 'messages.setup.creating' : 'messages.setup.create')}
            </Button>
          </>
        ) : (
          <>
            <RecoveryCode code={code} />
            <div className={css.note}>
              <strong>{t('messages.setup.save_title')}</strong>
              <p>{t('messages.setup.save_text')}</p>
            </div>
            <label className={css.check}>
              <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
              {t('messages.setup.saved')}
            </label>
            <Button variant="primary" size="l" disabled={!saved} onClick={finish}>
              {t('messages.setup.done')}
            </Button>
          </>
        )}
      </div>
    </LayerPanel>
  );
}
