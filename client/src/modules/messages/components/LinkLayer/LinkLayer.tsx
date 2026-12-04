import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { errorText } from '@/shared/api/errors';
import { t } from '@/shared/lib/texts';
import { Button, FormError, Input, LayerPanel } from '@/shared/ui';
import { CODE_LENGTH, isCodeComplete, normalizeCode } from '../../crypto';
import { messageKeys, messagesApi, type DeviceLink } from '../../api/messages.api';
import { useAccountChanged } from '../../hooks/useAccount';
import { applyRecoveryCode, startLink, stepNewDevice } from '../../lib/account';
import { SafetyNumbers } from '../ApproveSheet/SafetyNumbers';
import css from './LinkLayer.module.css';

type Pending = Awaited<ReturnType<typeof startLink>>;

/**
 * Новий пристрій (Figma 108): підтвердити з уже підключеного (три числа), або кодом відновлення,
 * або почати з чистого аркуша. Стан запиту оновлює живий сигнал; опитування — запасний шлях.
 */
export function LinkLayer({ onDone, onFresh, onClose }: { onDone: () => void; onFresh: () => void; onClose: () => void }) {
  const changed = useAccountChanged();
  const [pending, setPending] = useState<Pending | null>(null);
  const [numbers, setNumbers] = useState<[number, number, number] | null>(null);
  const [code, setCode] = useState('');
  const [fresh, setFresh] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const started = useRef(false);
  const finishing = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    startLink().then(setPending, (e) => setError(errorText(e)));
  }, []);

  const link = useQuery({
    queryKey: [...messageKeys.links, pending?.link.id],
    queryFn: () => messagesApi.link(pending!.link.id).then((r) => r.link),
    enabled: !!pending,
    refetchInterval: (q) => (q.state.data && ['SEALED', 'REJECTED'].includes(q.state.data.status) ? false : 3000),
    retry: false,
  });
  const status: DeviceLink['status'] | 'EXPIRED' | undefined = link.isError ? 'EXPIRED' : link.data?.status;

  useEffect(() => {
    if (!pending || !link.data || finishing.current) return;
    if (link.data.status === 'SEALED') finishing.current = true;
    stepNewDevice(link.data, pending.temp, pending.newPub).then(
      (r) => {
        if (r.numbers) setNumbers(r.numbers);
        if (r.done) void changed().then(onDone);
      },
      (e) => {
        finishing.current = false;
        setError(errorText(e));
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [link.data, pending]);

  const retry = () => {
    setNumbers(null);
    setError('');
    startLink().then(setPending, (e) => setError(errorText(e)));
  };
  const submitCode = async () => {
    setBusy(true);
    setError('');
    try {
      await applyRecoveryCode(code, null);
      await changed();
      onDone();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const normalized = normalizeCode(code);

  return (
    <LayerPanel label={t('messages.link.title')} onClose={onClose}>
      <div className={css.root}>
        <h2 className={css.title}>{t('messages.link.title')}</h2>
        <p className={css.lead}>{t('messages.link.lead')}</p>
        <section className={css.card}>
          <h3>{t('messages.link.confirm_title')}</h3>
          <p>{t('messages.link.confirm_text')}</p>
          {numbers && <SafetyNumbers numbers={numbers} />}
          {status === 'REJECTED' || status === 'EXPIRED' ? (
            <>
              <p className={css.warn}>{t(status === 'REJECTED' ? 'messages.link.rejected' : 'messages.link.expired')}</p>
              <Button size="s" onClick={retry}>
                {t('messages.link.retry')}
              </Button>
            </>
          ) : (
            <p className={css.waiting}>{t('messages.link.waiting')}</p>
          )}
        </section>
        <p className={css.or}>{t('messages.link.or')}</p>
        <form className={css.card} onSubmit={(e) => (e.preventDefault(), void submitCode())}>
          <h3>{t('messages.link.code_title')}</h3>
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder={t('messages.link.code_placeholder')}
            autoComplete="off"
            spellCheck={false}
            className={css.code}
            maxLength={CODE_LENGTH * 2}
          />
          <Button type="submit" variant="primary" disabled={!isCodeComplete(normalized) || busy}>
            {t('messages.link.code_open')}
          </Button>
        </form>
        <FormError>{error}</FormError>
        <div className={css.fresh}>
          <p>{t('messages.link.fresh_text')}</p>
          {fresh && <p className={css.warn}>{t('messages.link.fresh_confirm')}</p>}
          <Button variant={fresh ? 'danger' : 'outline'} size="s" onClick={() => (fresh ? onFresh() : setFresh(true))}>
            {t('messages.link.fresh')}
          </Button>
        </div>
      </div>
    </LayerPanel>
  );
}
