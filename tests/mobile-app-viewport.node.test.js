import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL(path, import.meta.url), 'utf8');
const pages = [
  '../frontend/admin.html','../frontend/ajustes.html','../frontend/chats.html',
  '../frontend/estados.html','../frontend/familia.html','../frontend/index.html',
  '../frontend/llamadas.html','../frontend/login.html','../frontend/perfil.html',
  '../frontend/recuerdos.html','../frontend/welcome.html'
];

test('every app screen loads the shared mobile-first viewport stylesheet', () => {
  for (const page of pages) assert.match(read(page), /\/css\/mobile-app\.css/);
});

test('mobile layout accounts for dynamic viewport, safe areas and narrow devices', () => {
  const css = read('../frontend/css/mobile-app.css');
  assert.match(css, /100dvh/);
  assert.match(css, /safe-area-inset-bottom/);
  assert.match(css, /max-width:380px/);
  assert.match(css, /overflow-x:hidden/);
});

test('native Android WebView marks the document as native and suppresses PWA install controls', () => {
  const activity = read('../android-app/app/src/main/java/es/losrisas/app/MainActivity.kt');
  const css = read('../frontend/css/mobile-app.css');
  assert.match(activity, /classList\.add\('native-app'\)/);
  assert.match(activity, /OVER_SCROLL_NEVER/);
  assert.match(css, /html\.native-app #install-app/);
});
