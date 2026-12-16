import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('mobile chats use native full-screen viewport and three-tab navigation', async () => {
  const html = await read('../frontend/chats.html');
  const css = await read('../frontend/css/mobile-whatsapp.css');
  assert.match(html, /interactive-widget=resizes-content/);
  assert.match(html, /mobile-whatsapp\.css/);
  assert.match(html, /mobile-shell\.js/);
  assert.match(css, /position:fixed;inset:0/);
  assert.match(css, /grid-template-columns:repeat\(3,1fr\)/);
  assert.doesNotMatch(html, /Comunidades/);
});

test('PWA shell is versioned v11 and includes the settings screen', async () => {
  const sw = await read('../frontend/service-worker.js');
  const manifest = JSON.parse(await read('../frontend/manifest.json'));
  assert.match(sw, /los-risas-shell-v11/);
  assert.match(sw, /\/ajustes\.html/);
  assert.equal(manifest.start_url, '/welcome.html');
});

test('home page shares the mobile shell and Android capture/keyboard fixes are present', async () => {
  const [home, shell, activity, fixes] = await Promise.all([read('../frontend/index.html'), read('../frontend/js/mobile-shell.js'), read('../android-app/app/src/main/java/es/losrisas/app/MainActivity.kt'), read('../frontend/css/los-risas-fixes.css')]);
  assert.ok(home.includes('/js/mobile-shell.js'));
  assert.match(shell, /'inicio','chats','estados','llamadas'/);
  assert.doesNotMatch(activity, /FLAG_SECURE/);
  assert.ok(activity.includes('https://los-risas-familia-2xzf.onrender.com/'));
  assert.match(fixes, /flex-direction:column/);
  assert.match(fixes, /z-index:9999/);
});

test('settings include theme, generated tones, vibration and notification permission controls', async () => {
  const shell = await read('../frontend/js/mobile-shell.js');
  const html = await read('../frontend/ajustes.html');
  for (const token of ['Modo oscuro','Modo claro / blanco','Clásico Pop','Nota Suave','Campana','Doble Toque','Silencio','navigator.vibrate','Notification.requestPermission']) assert.ok(shell.includes(token), token);
  assert.match(html, /settings-root/);
});

test('v11 dark palette improves tabs, search, filters, menus and empty cards', async () => {
  const css = await read('../frontend/css/mobile-whatsapp.css');
  const sw = await read('../frontend/service-worker.js');
  const chats = await read('../frontend/chats.html');
  assert.match(css, /#111b21/);
  assert.match(css, /#222d34/);
  assert.match(css, /#103529/);
  assert.match(css, /#25d366/);
  assert.match(css, /#202c33/);
  assert.match(css, /flex-direction:column/);
  assert.match(css, /file-selector-button/);
  assert.match(css, /video:not\(\.video-active\)/);
  assert.match(sw, /los-risas-shell-v11/);
  assert.match(css, /wa-floating-new/);
});

test('call video panels stay hidden until media streams are attached', async () => {
  const app = await read('../frontend/js/app.js');
  assert.match(app, /classList.add\('video-active'\)/);
  assert.match(app, /classList.remove\('video-active'\)/);
});

test('chat viewport does not use manual visualViewport height calculations', async () => {
  const app = await read('../frontend/js/app.js');
  assert.doesNotMatch(app, /visualViewport/);
  assert.doesNotMatch(app, /--wa-vh/);
});

test('Moments and Calls share the native shell, theme and three tabs', async () => {
  const [moments, calls, css, shell] = await Promise.all([
    read('../frontend/estados.html'), read('../frontend/llamadas.html'),
    read('../frontend/css/mobile-whatsapp.css'), read('../frontend/js/mobile-shell.js')
  ]);
  for (const html of [moments, calls]) {
    assert.match(html, /interactive-widget=resizes-content/);
    assert.match(html, /mobile-whatsapp\.css/);
    assert.match(html, /mobile-shell\.js/);
    assert.doesNotMatch(html, /<nav class="mobile-nav"/);
  }
  assert.match(css, /body\[data-page="estados"\]/);
  assert.match(css, /body\[data-page="llamadas"\]/);
  assert.match(css, /body\.wa-light\[data-page="estados"\]/);
  assert.match(css, /body\.wa-light\[data-page="llamadas"\]/);
  assert.match(shell, /paths\.forEach/);
  assert.match(shell, /key===page/);
});
