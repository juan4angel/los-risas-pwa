import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL(path, import.meta.url), 'utf8');

test('individual family sign-in validates four digits and uses bcrypt PIN hashes', () => {
  const controller = read('../backend/controllers/auth.controller.js');
  const routes = read('../backend/routes/index.js');
  const env = read('../backend/config/env.js');
  assert.ok(routes.includes("router.post('/auth/quick-name', loginLimit, auth.quickNameLogin)"));
  assert.ok(controller.includes('validPin(pin)'));
  assert.ok(controller.includes('bcrypt.compare(pin,user.pin_hash)'));
  assert.ok(controller.includes('crypto.timingSafeEqual'));
  assert.ok(env.includes('familyInviteCode: String(process.env.FAMILY_INVITE_CODE ||'));
});

test('quick sign-in: first account is founder, others familiar or invited role, never changes an existing account role', () => {
  const controller = read('../backend/controllers/auth.controller.js');
  assert.ok(controller.includes('WHERE lower(trim(display_name))=lower($1)'));
  assert.ok(controller.includes("total===0?'fundador':invitation?.role||'familiar'"));
  assert.ok(controller.includes('crypto.randomBytes(32)'));
  assert.ok(controller.includes('publicUser(user)'));
  assert.ok(controller.includes('signAccessToken(user),sessionCookieOptions'));
});

test('first access asks for name, personal PIN and family invitation code; PWA starts at welcome', () => {
  const html = read('../frontend/login.html');
  const auth = read('../frontend/js/auth.js');
  const manifest = JSON.parse(read('../frontend/manifest.json'));
  assert.ok(html.includes('name="name"'));
  assert.ok(html.includes('name="pin"'));
  assert.ok(html.includes('name="inviteCode"'));
  assert.ok(!html.includes('name="password"'));
  assert.ok(!html.includes('name="email"'));
  assert.ok(auth.includes('/auth/quick-name'));
  assert.equal(manifest.start_url, '/welcome.html');
});

test('Android back returns to app navigation and does not set FLAG_SECURE', () => {
  const main = read('../android-app/app/src/main/java/es/losrisas/app/MainActivity.kt');
  assert.ok(main.includes('class MainActivity : Activity()'));
  assert.ok(main.includes('override fun onBackPressed()'));
  assert.ok(main.includes('moveTaskToBack(true)'));
  assert.ok(!main.includes('FLAG_SECURE'));
});
