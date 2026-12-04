import { Router } from 'express';
import { messagesController as c } from './messages.controller';

/** Особисті повідомлення й групи (ADR-0036). Адмінських маршрутів тут немає навмисно */
export const messagesRouter = Router();

messagesRouter.get('/me', c.me);
messagesRouter.post('/key', c.setup);
messagesRouter.get('/key/backup', c.backup);
messagesRouter.put('/key/backup', c.setBackup);
messagesRouter.get('/keys', c.publicKeys);
messagesRouter.post('/devices', c.addDevice);
messagesRouter.delete('/devices/:id', c.removeDevice);
messagesRouter.put('/notify', c.setNotify);

messagesRouter.get('/links', c.openLinks);
messagesRouter.post('/links', c.createLink);
messagesRouter.get('/links/:id', c.getLink);
messagesRouter.post('/links/:id/offer', c.offerLink);
messagesRouter.post('/links/:id/reveal', c.revealLink);
messagesRouter.post('/links/:id/seal', c.sealLink);
messagesRouter.post('/links/:id/reject', c.rejectLink);

messagesRouter.get('/conversations', c.list);
messagesRouter.post('/conversations', c.create);
messagesRouter.get('/conversations/:id', c.get);
messagesRouter.patch('/conversations/:id', c.rename);
messagesRouter.put('/conversations/:id/me', c.setState);
messagesRouter.post('/conversations/:id/members', c.addMember);
messagesRouter.delete('/conversations/:id/members/:userId', c.removeMember);
messagesRouter.get('/conversations/:id/messages', c.page);
messagesRouter.post('/conversations/:id/messages', c.send);
messagesRouter.post('/conversations/:id/rotate', c.rotate);
messagesRouter.post('/conversations/:id/fill', c.fill);
messagesRouter.get('/conversations/:id/peek', c.peek);
