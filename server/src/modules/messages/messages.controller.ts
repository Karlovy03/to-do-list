import type { Request, Response } from 'express';
import { param } from '../../core/http-error';
import { currentUser } from '../../core/auth';
import { conversationsService as convs } from './conversations.service';
import { deviceLinksService as links } from './device-links.service';
import { messageKeysService as keys } from './message-keys.service';
import { messagesSendService as msgs } from './messages-send.service';
import * as s from './messages.schemas';

/** Який пристрій питає: сервер позначає, коли той востаннє відкривав повідомлення, і чи його не відключили */
const deviceOf = (req: Request) => (typeof req.query.device === 'string' ? req.query.device.slice(0, 40) : undefined);

const noStore = (res: Response) => res.set('Cache-Control', 'no-store');
const ok = (res: Response) => res.status(204).end();

export const messagesController = {
  me: async (req: Request, res: Response) => void noStore(res).json(await keys.me(currentUser(req), deviceOf(req))),
  setup: async (req: Request, res: Response) => void res.status(201).json(await keys.setup(currentUser(req), s.setupSchema.parse(req.body))),
  backup: async (req: Request, res: Response) => void noStore(res).json(await keys.backup(currentUser(req))),
  setBackup: async (req: Request, res: Response) => void ok(await keys.setBackup(currentUser(req), s.backupUpdateSchema.parse(req.body).backup).then(() => res)),
  addDevice: async (req: Request, res: Response) => void res.status(201).json(await keys.addDevice(currentUser(req), s.deviceSchema.parse(req.body).label)),
  removeDevice: async (req: Request, res: Response) => void ok(await keys.removeDevice(currentUser(req), param(req, 'id')).then(() => res)),
  setNotify: async (req: Request, res: Response) => void res.json(await keys.setNotify(currentUser(req), s.notifySchema.parse(req.body).notifyMessages)),
  publicKeys: async (req: Request, res: Response) => void res.json(await keys.publicKeys(s.keysQuery.parse(req.query).ids)),

  createLink: async (req: Request, res: Response) => {
    const b = s.linkCreateSchema.parse(req.body);
    res.status(201).json(await links.create(currentUser(req), b.label, b.commit));
  },
  openLinks: async (req: Request, res: Response) => void noStore(res).json(await links.open(currentUser(req))),
  getLink: async (req: Request, res: Response) => void noStore(res).json(await links.get(currentUser(req), param(req, 'id'))),
  offerLink: async (req: Request, res: Response) => void res.json(await links.offer(currentUser(req), param(req, 'id'), s.linkOfferSchema.parse(req.body).oldPub)),
  revealLink: async (req: Request, res: Response) => void res.json(await links.reveal(currentUser(req), param(req, 'id'), s.linkRevealSchema.parse(req.body).newPub)),
  sealLink: async (req: Request, res: Response) => void res.json(await links.seal(currentUser(req), param(req, 'id'), s.linkSealSchema.parse(req.body).sealed)),
  rejectLink: async (req: Request, res: Response) => void res.json(await links.reject(currentUser(req), param(req, 'id'))),

  list: async (req: Request, res: Response) => void noStore(res).json(await convs.list(currentUser(req))),
  get: async (req: Request, res: Response) => void noStore(res).json(await convs.get(currentUser(req), param(req, 'id'))),
  create: async (req: Request, res: Response) => {
    const r = await convs.create(currentUser(req), s.createSchema.parse(req.body));
    res.status(r.created ? 201 : 200).json(r);
  },
  rename: async (req: Request, res: Response) => void ok(await convs.rename(currentUser(req), param(req, 'id'), s.renameSchema.parse(req.body).title).then(() => res)),
  addMember: async (req: Request, res: Response) => void ok(await convs.addMember(currentUser(req), param(req, 'id'), s.addMemberSchema.parse(req.body)).then(() => res)),
  removeMember: async (req: Request, res: Response) => void ok(await convs.removeMember(currentUser(req), param(req, 'id'), param(req, 'userId')).then(() => res)),
  setState: async (req: Request, res: Response) => void ok(await convs.setState(currentUser(req), param(req, 'id'), s.memberStateSchema.parse(req.body)).then(() => res)),

  page: async (req: Request, res: Response) => void noStore(res).json(await msgs.page(currentUser(req), param(req, 'id'), s.pageQuery.parse(req.query))),
  send: async (req: Request, res: Response) => void res.status(201).json(await msgs.send(currentUser(req), param(req, 'id'), s.sendSchema.parse(req.body))),
  rotate: async (req: Request, res: Response) => void ok(await msgs.rotate(currentUser(req), param(req, 'id'), s.rotateSchema.parse(req.body)).then(() => res)),
  fill: async (req: Request, res: Response) => void ok(await msgs.fill(currentUser(req), param(req, 'id'), s.fillSchema.parse(req.body)).then(() => res)),
  peek: async (req: Request, res: Response) => void noStore(res).json(await msgs.peek(currentUser(req), param(req, 'id'))),
};
