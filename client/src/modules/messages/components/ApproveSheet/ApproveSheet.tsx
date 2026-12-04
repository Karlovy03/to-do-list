import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { errorText } from '@/shared/api/errors';
import { t } from '@/shared/lib/texts';
import { Button, FormError, Sheet, useToast } from '@/shared/ui';
import { messageKeys, messagesApi, type DeviceLink } from '../../api/messages.api';
import { approveLink, stepOldDevice } from '../../lib/account';
import type { Vault } from '../../lib/vault';
import { SafetyNumbers } from './SafetyNumbers';
import css from './ApproveSheet.module.css';

/**
 * Підключений пристрій бачить запит нового (Figma 109): показує свій ключ, а коли новий розкрив свій —
 * три числа. «Так, це я» запечатує ключ облікового запису лише для цього пристрою; «Ні» — нічого не передає.
 */
export function ApproveSheet({ vault }: { vault: Vault }) {
  const toast = useToast();
  const links = useQuery({ queryKey: messageKeys.links, queryFn: () => messagesApi.openLinks().then((r) => r.links), refetchInterval: 15_000 });
  const [ask, setAsk] = useState<{ link: DeviceLink; numbers: [number, number, number] } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    void (async () => {
      for (const link of links.data ?? []) {
        const numbers = await stepOldDevice(link, vault).catch(() => null);
        if (numbers && live) return setAsk({ link, numbers });
      }
      if (live) setAsk((cur) => (cur && links.data?.some((l) => l.id === cur.link.id && l.status === 'REVEALED') ? cur : null));
    })();
    return () => {
      live = false;
    };
  }, [links.data, vault]);

  if (!ask) return null;
  const answer = async (yes: boolean) => {
    setBusy(true);
    setError('');
    try {
      if (yes) await approveLink(ask.link, vault);
      else await messagesApi.reject(ask.link.id);
      if (yes) toast(t('messages.link.approved'));
      setAsk(null);
      await links.refetch();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet title={t('messages.link.approve_title')} onClose={() => void answer(false)}>
      <div className={css.root}>
        <p className={css.device}>
          <strong>{ask.link.label}</strong>
          <span>{t('messages.link.approve_when')}</span>
        </p>
        <p className={css.question}>{t('messages.link.approve_question')}</p>
        <SafetyNumbers numbers={ask.numbers} />
        <p className={css.hint}>{t('messages.link.approve_hint')}</p>
        <FormError>{error}</FormError>
        <div className={css.actions}>
          <Button variant="primary" size="l" block disabled={busy} onClick={() => void answer(true)}>
            {t('messages.link.approve_yes')}
          </Button>
          <Button variant="outline" size="l" block disabled={busy} onClick={() => void answer(false)}>
            {t('messages.link.approve_no')}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
