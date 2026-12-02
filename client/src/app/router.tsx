import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom';
import { StrengthPage } from '@/modules/absences';
import { AdminPage } from '@/modules/admin';
import { LoginPage } from '@/modules/auth';
import { CalendarPage } from '@/modules/calendar';
import { ContactsPage } from '@/modules/contacts';
import { EventsPage } from '@/modules/events';
import { NotificationsPage } from '@/modules/notifications';
import { ReportPage } from '@/modules/report';
import { SettingsPage } from '@/modules/settings';
import { TasksPage } from '@/modules/tasks';
import { TemplatesPage } from '@/modules/templates';
import type { Scope } from '@/modules/tasks';
import { Shell } from './layout/Shell/Shell';

/** Кожен розділ завдань має свою адресу і вкладену адресу вибраного завдання …/t/:taskId */
const scopeRoutes = (path: string, scope: Scope, archive = false): RouteObject[] => [
  { path, element: <TasksPage key={archive ? 'archive' : 'work'} scope={scope} archive={archive} /> },
  { path: `${path === '/' ? '' : path}/t/:taskId`, element: <TasksPage key={archive ? 'archive' : 'work'} scope={scope} archive={archive} /> },
];

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <Shell />,
    children: [
      ...scopeRoutes('/', 'mine'),
      ...scopeRoutes('/control', 'controlled'),
      ...scopeRoutes('/authored', 'authored'),
      ...scopeRoutes('/all', 'all'),
      // «Архів» виконаних і скасованих (рішення 02.12, Figma 94, 99)
      ...scopeRoutes('/archive', 'mine', true),
      ...scopeRoutes('/archive/control', 'controlled', true),
      ...scopeRoutes('/archive/authored', 'authored', true),
      ...scopeRoutes('/archive/all', 'all', true),
      { path: '/events', element: <EventsPage key="work" /> },
      { path: '/events/e/:eventId', element: <EventsPage key="work" /> },
      // «Архів» минулих заходів замість вкладки «Минулі» (рішення 02.12, Figma 95)
      { path: '/events/archive', element: <EventsPage key="archive" archive /> },
      { path: '/events/archive/e/:eventId', element: <EventsPage key="archive" archive /> },
      { path: '/calendar', element: <CalendarPage /> },
      { path: '/calendar/t/:taskId', element: <CalendarPage /> },
      { path: '/calendar/e/:eventId', element: <CalendarPage /> },
      { path: '/strength', element: <StrengthPage /> },
      { path: '/contacts', element: <ContactsPage /> },
      { path: '/contacts/p/:userId', element: <ContactsPage /> },
      { path: '/notifications', element: <NotificationsPage /> },
      { path: '/settings', element: <SettingsPage /> },
      { path: '/report', element: <ReportPage /> },
      { path: '/templates', element: <TemplatesPage /> },
      { path: '/admin/:tab?/:sub?', element: <AdminPage /> },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);
