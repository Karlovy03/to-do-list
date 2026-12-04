import { useState } from 'react';
import { Navigate, Outlet, ScrollRestoration, useLocation, type Location } from 'react-router-dom';
import { CheckInDock } from '@/modules/absences';
import { useLogout, useSession } from '@/modules/auth';
import { MessagesButton, MessagesHost } from '@/modules/messages';
import { Bell, PushBanner, usePushSync } from '@/modules/notifications';
import { LizardCheer } from '@/modules/tasks';
import { useWindowClass } from '@/shared/hooks/useWindowClass';
import { Loading } from '@/shared/ui';
import { NewTaskNotice } from '../../live/NewTaskNotice';
import { UpdateBanner } from '../../update/UpdateBanner/UpdateBanner';
import { BottomNav } from '../BottomNav/BottomNav';
import { CreateSheet } from '../CreateSheet/CreateSheet';
import { Palette } from '../Palette/Palette';
import { usePaletteHotkeys } from '../Palette/usePaletteHotkeys';
import { Rail } from '../Rail/Rail';
import { Sidebar } from '../Sidebar/Sidebar';
import { useCollapsed } from '../Sidebar/useCollapsed';
import css from './Shell.module.css';

/**
 * Місце в списку — за адресою, а не за кроком історії (ADR-0022): «Назад» у картці веде на адресу списку
 * новим кроком, і саме за адресою людина повертається туди, де була. Зберігається в пам'яті вкладки.
 */
const placeKey = (l: Location) => l.pathname + l.search;

/** Оболонка: навігація залежить від класу вікна, вміст — від маршруту */
export function Shell() {
  const { me, isLoading } = useSession();
  const logout = useLogout();
  const wc = useWindowClass();
  const [creating, setCreating] = useState(false);
  const sidebar = useCollapsed();
  const [palette, setPalette] = useState(false);
  const { pathname } = useLocation();
  usePushSync(me?.id);
  usePaletteHotkeys(() => setPalette((v) => !v), () => setCreating(true));

  if (isLoading) return <Loading />;
  if (!me) return <Navigate to="/login" replace />;

  const open = () => setCreating(true);
  const phone = wc === 'sm' || wc === 'xs';
  // на телефоні картка завдання чи заходу — окремий екран: замість навігації панель дій
  const focused = phone && /\/[te]\/[^/]+$/.test(pathname);
  return (
    <div className={[css.shell, css[wc], focused && css.focused].filter(Boolean).join(' ')}>
      {wc === 'lg' && (
        <Sidebar me={me} onCreate={open} onLogout={() => logout.mutate()} collapsed={sidebar.collapsed} onToggle={sidebar.toggle} />
      )}
      {wc === 'md' && <Rail onCreate={open} />}
      <CheckInDock me={me} float={!focused} tools={
          <>
            <MessagesButton meId={me.id} />
            <Bell />
          </>
        }
      >
        <main className={css.main}>
          <Outlet />
          <ScrollRestoration getKey={placeKey} />
        </main>
      </CheckInDock>
      <UpdateBanner />
      <LizardCheer />
      <NewTaskNotice />
      <MessagesHost meId={me.id} />
      {!focused && <PushBanner />}
      {phone && !focused && <BottomNav onCreate={open} />}
      {palette && <Palette me={me} onClose={() => setPalette(false)} onCreate={open} sidebar={wc === 'lg' ? sidebar : null} />}
      {creating && <CreateSheet me={me} initial={pathname.startsWith('/events') ? 'event' : 'task'} onClose={() => setCreating(false)} />}
    </div>
  );
}
