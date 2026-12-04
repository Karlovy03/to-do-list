import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { errorText } from '@/shared/api/errors';
import { t } from '@/shared/lib/texts';
import { formatDate, formatDay, formatTime } from '@/shared/lib/time';
import { Button, FormError, Input, LayerPanel, useToast } from '@/shared/ui';
import { isCodeComplete, normalizeCode } from '../../crypto';
import { messageKeys, messagesApi, type MessagesMe } from '../../api/messages.api';
import { useAccountChanged } from '../../hooks/useAccount';
import { applyRecoveryCode, replaceCode } from '../../lib/account';
import type { Vault } from '../../lib/vault';
import { RecoveryCode } from '../RecoveryCode/RecoveryCode';
import { NotifySettings } from './NotifySettings';
import css from './SecurityLayer.module.css';

/** «Захищені повідомлення» (Figma 110, 116): пристрої, код відновлення, сповіщення */
export function SecurityLayer({ me, meId, vault, onClose }: { me: MessagesMe; meId: string; vault: Vault; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const changed = useAccountChanged();
  const [code, setCode] = useState<string | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const [old, setOld] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const disconnect = (id: string) =>
    run(async () => {
      await messagesApi.removeDevice(id);
      setAsking(null);
      await qc.invalidateQueries({ queryKey: messageKeys.me });
    });

  return (
    <LayerPanel label={t('messages.devices.title')} onClose={onClose}>
      <div className={css.root}>
        <h2 className={css.title}>{t('messages.devices.title')}</h2>
        <section className={css.section}>
          <h3>{t('messages.devices.list')}</h3>
          <ul className={css.devices}>
            {me.devices.map((d) => {
              const self = d.id === vault.account.deviceId;
              return (
                <li key={d.id} className={css.device}>
                  <span className={css.deviceBody}>
                    <strong>{self ? `${t('messages.devices.this')} · ${d.label}` : d.label}</strong>
                    <span>
                      {self
                        ? t('messages.devices.active_now')
                        : t('messages.devices.seen', { created: formatDate(d.createdAt), seen: `${formatDay(d.lastSeenAt)} ${formatTime(d.lastSeenAt)}` })}
                    </span>
                    {asking === d.id && <span className={css.warn}>{t('messages.devices.disconnect_confirm', { name: d.label })}</span>}
                  </span>
                  {!self && (
                    <Button size="s" variant={asking === d.id ? 'danger' : 'outline'} disabled={busy} onClick={() => (asking === d.id ? void disconnect(d.id) : setAsking(d.id))}>
                      {t('messages.devices.disconnect')}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
          <p className={css.hint}>{t('messages.devices.lost')}</p>
        </section>
        <section className={css.section}>
          <h3>{t('messages.devices.code')}</h3>
          {me.key?.backupAt && <p className={css.hint}>{t('messages.devices.code_saved', { date: formatDate(me.key.backupAt) })}</p>}
          <p className={css.hint}>{t('messages.devices.code_hint')}</p>
          {code ? (
            <>
              <p className={css.warn}>{t('messages.setup.new_code_text')}</p>
              <RecoveryCode code={code} />
            </>
          ) : (
            <Button size="s" disabled={busy} onClick={() => void run(async () => setCode(await replaceCode(vault)))}>
              {t('messages.devices.new_code')}
            </Button>
          )}
          <form
            className={css.old}
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                await applyRecoveryCode(old, vault);
                setOld('');
                await changed();
                toast(t('messages.link.history_opened'));
              });
            }}
          >
            <p className={css.hint}>{t('messages.devices.old_code')}</p>
            <Input value={old} onChange={(e) => setOld(e.target.value)} placeholder={t('messages.link.code_placeholder')} autoComplete="off" spellCheck={false} />
            <Button type="submit" size="s" disabled={!isCodeComplete(normalizeCode(old)) || busy}>
              {t('messages.devices.old_code_open')}
            </Button>
          </form>
          <p className={css.hint}>{t('messages.devices.password')}</p>
        </section>
        <FormError>{error}</FormError>
        <NotifySettings me={me} meId={meId} />
      </div>
    </LayerPanel>
  );
}
