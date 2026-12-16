import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL(path, import.meta.url), 'utf8');

test('quick family sign-in validates the four-digit PIN and uses constant-time comparison', () => {
  const controller = read('../backend/controllers/auth.controller.js');
  const routes = read('../backend/routes/index.js');
  const env = read('../backend/config/env.js');
  assert.ok(routes.includes("router.post('/auth/quick-name', loginLimit, auth.quickNameLogin)"));
  assert.ok(controller.includes("if (!/^\\d{4}$/.test(pin))"));
  assert.ok(controller.includes('crypto.timingSafeEqual'));
  assert.ok(env.includes("familyPin: /^\\d{4}$/.test(process.env.FAMILY_PIN || '') ? process.env.FAMILY_PIN : '1234'"));
});

test('quick sign-in creates familiar accounts but never changes an existing account role', () => {
  const controller = read('../backend/controllers/auth.controller.js');
  assert.ok(controller.includes('WHERE lower(trim(display_name))=lower($1)'));
  assert.ok(controller.includes("VALUES($1,$2,$3,'familiar')"));
  assert.ok(controller.includes('crypto.randomBytes(32)'));
  assert.ok(controller.includes('publicUser(user)'));
  assert.ok(controller.includes('signAccessToken(user), sessionCookieOptions'));
});

test('first access asks for name and PIN only and PWA starts at welcome', () => {
  const html = read('../frontend/login.html');
  const auth = read('../frontend/js/auth.js');
  const manifest = JSON.parse(read('../frontend/manifest.json'));
  assert.ok(html.includes('name="name"'));
  assert.ok(html.includes('name="pin"'));
  assert.ok(!html.includes('name="password"'));
  assert.ok(!html.includes('name="email"'));
  assert.ok(auth.includes('/auth/quick-name'));
  assert.equal(manifest.start_url, '/welcome.html');
});

test('Android back uses the dispatcher and does not set FLAG_SECURE', () => {
  const main = read('../android-app/app/src/main/java/es/losrisas/app/MainActivity.kt');
  const gradle = read('../android-app/app/build.gradle.kts');
  assert.ok(main.includes('class MainActivity : ComponentActivity()'));
  assert.ok(main.includes('onBackPressedDispatcher.addCallback'));
  assert.ok(main.includes('moveTaskToBack(true)'));
  assert.ok(gradle.includes('androidx.activity:activity-ktx'));
  assert.ok(!main.includes('FLAG_SECURE'));
});
