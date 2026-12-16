import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('existing family members authenticate only with their individual bcrypt PIN hash', async () => {
  const auth = await read('../backend/controllers/auth.controller.js');
  const env = await read('../backend/config/env.js');
  assert.match(auth, /bcrypt\.compare\(pin,user\.pin_hash\)/);
  assert.match(auth, /bcrypt\.hash\(pin,12\)/);
  assert.match(auth, /user\.pin_hash/);
  assert.match(auth, /env\.familyInviteCode/);
  assert.doesNotMatch(env, /familyPin:/);
});

test('first registration requires the configured family invite code and stores a PIN hash', async () => {
  const auth = await read('../backend/controllers/auth.controller.js');
  const schema = await read('../backend/database/schema.sql');
  assert.match(auth, /Nombre nuevo/);
  assert.match(auth, /pin_hash,role/);
  assert.match(schema, /ADD COLUMN IF NOT EXISTS pin_hash TEXT/);
  assert.match(schema, /pin_access_requests/);
});

test('PIN recovery is token-bound, expires, and requires founder approval', async () => {
  const auth = await read('../backend/controllers/auth.controller.js');
  const admin = await read('../backend/controllers/admin.controller.js');
  const routes = await read('../backend/routes/index.js');
  assert.match(auth, /requestPinAccess/);
  assert.match(auth, /pinAccessStatus/);
  assert.match(auth, /setPinAfterApproval/);
  assert.match(auth, /token_hash/);
  assert.match(admin, /allowRoles/); // routes enforce founder-only approval
  assert.match(routes, /router\.get\('\/admin\/pin-requests', allowRoles\('fundador'\)/);
  assert.match(routes, /router\.post\('\/admin\/pin-requests\/:id\/approve', allowRoles\('fundador'\)/);
  assert.match(routes, /router\.post\('\/admin\/users\/:id\/pin', allowRoles\('fundador'\)/);
});

test('socket alerts privileged devices and admin screen exposes approve, reject and reset controls', async () => {
  const socket = await read('../backend/socket/index.js');
  const app = await read('../frontend/js/app.js');
  const adminHtml = await read('../frontend/admin.html');
  assert.match(socket, /socket\.join\('admins'\)/);
  assert.match(app, /pin:access-request/);
  assert.match(app, /AndroidBridge\?\.showNotification/);
  assert.match(app, /data-approve-pin-request/);
  assert.match(app, /data-reject-pin-request/);
  assert.match(app, /data-reset-pin-user/);
  assert.match(adminHtml, /pin-requests-section/);
});

test('login screen provides first-registration invite code and PIN recovery workflow', async () => {
  const html = await read('../frontend/login.html');
  const auth = await read('../frontend/js/auth.js');
  assert.match(html, /name="inviteCode"/);
  assert.match(html, /PIN secreto \(4 cifras\)/);
  assert.match(html, /He olvidado mi PIN · Pedir acceso al administrador/);
  assert.match(auth, /auth\/pin-access/);
  assert.match(auth, /setInterval\(checkRecovery,2500\)/);
  assert.match(auth, /pin-access\/'\+encodeURIComponent\(recovery\.requestId\)\+'\/reset/);
});

test('frontend element listeners are null-safe and installed PWA receives v10 assets', async () => {
  const app = await read('../frontend/js/app.js');
  const auth = await read('../frontend/js/auth.js');
  const profile = await read('../frontend/js/profile.js');
  const sw = await read('../frontend/service-worker.js');
  assert.match(app, /function safeOn\(element,event,handler,options\)/);
  assert.doesNotMatch(app, /document\.querySelector\([^)]*\)\.addEventListener\(/);
  assert.doesNotMatch(app, /document\.getElementById\([^)]*\)\.addEventListener\(/);
  assert.match(auth, /form\?\.addEventListener/);
  assert.match(profile, /function safeOn\(element,event,handler,options\)/);
  assert.match(sw, /los-risas-shell-v10/);
});
