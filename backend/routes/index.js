import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';
import { authenticate } from '../middleware/authenticate.js';
import { allowRoles } from '../middleware/authorize.js';
import * as auth from '../controllers/auth.controller.js';
import * as invitations from '../controllers/invitations.controller.js';
import * as users from '../controllers/users.controller.js';
import * as chats from '../controllers/chats.controller.js';
import * as memories from '../controllers/memories.controller.js';
import * as states from '../controllers/states.controller.js';
import * as family from '../controllers/family.controller.js';
import * as lola from '../controllers/lola.controller.js';
import * as uploads from '../controllers/uploads.controller.js';
import * as admin from '../controllers/admin.controller.js';
import * as calls from '../controllers/calls.controller.js';
import { upload } from '../middleware/upload.js';

const router = Router();
const recoveryLimit = rateLimit({windowMs:15*60*1000,limit:3,standardHeaders:true,legacyHeaders:false,handler:(_req,res)=>res.status(429).json({error:'Ya has enviado varias solicitudes. Espera 15 minutos antes de volver a pedir acceso.'})});
const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.loginRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  handler: (_req, res) => res.status(429).json({
    error: 'Demasiados intentos. Espera unos minutos y vuelve a probar.'
  })
});

router.get('/health', (req, res) => res.json({ ok: true, app: 'Los Risas', time: new Date().toISOString() }));
router.get('/auth/setup-status', auth.setupStatus);
router.post('/auth/bootstrap', loginLimit, auth.bootstrap);
router.post('/auth/register', loginLimit, auth.register);
router.post('/auth/login', loginLimit, auth.login);
router.post('/auth/quick-name', loginLimit, auth.quickNameLogin);
router.post('/auth/pin-access', recoveryLimit, auth.requestPinAccess);
router.get('/auth/pin-access/:id', auth.pinAccessStatus);
router.post('/auth/pin-access/:id/reset', auth.setPinAfterApproval);
router.post('/auth/logout', auth.logout);
router.get('/auth/me', authenticate, auth.me);

router.use(authenticate);
router.get('/users', users.listUsers);
router.patch('/users/me', users.updateProfile);
router.patch('/users/:id/role', allowRoles('fundador', 'administrador'), users.updateRole);
router.post('/invitations', invitations.createInvitation);
router.get('/invitations', allowRoles('fundador', 'administrador'), invitations.listInvitations);
router.get('/chats', chats.getChats);
router.patch('/chats/:id/hide', chats.hideChat);
router.post('/chats', chats.createChat);
router.get('/chats/:id/messages', chats.getMessages);
router.post('/chats/:id/messages', chats.sendMessage);
router.patch('/messages/:messageId', chats.editMessage);
router.delete('/messages/:messageId', chats.deleteMessage);
router.get('/memories', memories.listMemories);
router.post('/memories', memories.createMemory);
router.get('/memories/anniversaries', memories.anniversaryMemories);
router.get('/calls', calls.history);
router.get('/calls/ice-servers', calls.iceServers);
router.post('/calls', calls.createCall);
router.post('/calls/:id/accept', calls.acceptCall);
router.post('/calls/:id/end', calls.endCall);
router.get('/states', states.listStates);
router.post('/states', states.createState);
router.get('/family', family.getFamily);
router.get('/settings', family.getSettings);
router.put('/settings', family.saveSettings);
router.get('/lola/search', lola.searchLola);
router.get('/lola/chats/:chatId/summary', lola.summarizeChat);
router.post('/uploads', upload.single('file'), uploads.uploadFile);
router.get('/files/:id', uploads.downloadFile);
router.get('/admin/dashboard', allowRoles('fundador', 'administrador'), admin.dashboard);
router.get('/admin/users', allowRoles('fundador'), admin.listManagedUsers);
router.post('/admin/users', allowRoles('fundador'), admin.createManagedUser);
router.patch('/admin/users/:id/active', allowRoles('fundador'), admin.setAccountActive);
router.delete('/admin/users/:id', allowRoles('fundador'), admin.deleteManagedUser);
router.get('/admin/pin-requests', allowRoles('fundador'), admin.listPinRequests);
router.post('/admin/pin-requests/:id/approve', allowRoles('fundador'), admin.approvePinRequest);
router.post('/admin/pin-requests/:id/reject', allowRoles('fundador'), admin.rejectPinRequest);
router.post('/admin/users/:id/pin', allowRoles('fundador'), admin.setUserPin);

export default router;
