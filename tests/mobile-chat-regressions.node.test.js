import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL(path, import.meta.url), 'utf8');

test('chat page opts into content resizing for the virtual keyboard', () => {
  const html = read('../frontend/chats.html');
  assert.match(html, /interactive-widget=resizes-content/);
});

test('mobile conversation uses a single viewport layout without visualViewport offset math', () => {
  const app = read('../frontend/js/app.js');
  const css = read('../frontend/css/risas-modern.css');
  assert.doesNotMatch(app, /visualViewport/);
  assert.match(app, /layout\?\.classList\.add\('chat-open'\)/);
  assert.match(css, /\.wa-chat-app\.chat-open\{position:fixed;inset:0/);
  assert.match(css, /:has\(\.wa-chat-app\.chat-open\)\s+\.topbar/);
  assert.match(css, /\.wa-message-list\{flex:1 1 0;min-height:0/);
});

test('own messages expose touch/context menu actions backed by edit and delete APIs', () => {
  const app = read('../frontend/js/app.js');
  const routes = read('../backend/routes/index.js');
  const controller = read('../backend/controllers/chats.controller.js');
  assert.match(app, /pointerdown/);
  assert.match(app, /contextmenu/);
  assert.match(app, /wa-message-menu-btn/);
  assert.match(app, /api\('\/messages\/'\+edit\.dataset\.id,json\('PATCH'/);
  assert.match(app, /api\('\/messages\/'\+del\.dataset\.id,\{method:'DELETE'\}\)/);
  assert.match(routes, /router\.patch\('\/messages\/:messageId'/);
  assert.match(routes, /router\.delete\('\/messages\/:messageId'/);
  assert.match(controller, /message:updated/);
  assert.match(controller, /message:deleted/);
});

test('conversations can be hidden only for the authenticated member', () => {
  const routes = read('../backend/routes/index.js');
  const controller = read('../backend/controllers/chats.controller.js');
  const service = read('../backend/services/chat.service.js');
  const server = read('../backend/server.js');
  assert.match(routes, /router\.use\(authenticate\)/);
  assert.match(routes, /router\.patch\('\/chats\/:id\/hide', chats\.hideChat\)/);
  assert.match(controller, /UPDATE chat_members SET hidden_at=NOW\(\) WHERE chat_id=\$1 AND user_id=\$2/);
  assert.match(service, /cm\.hidden_at IS NULL/);
  assert.match(server, /ADD COLUMN IF NOT EXISTS hidden_at/);
  assert.match(read('../frontend/js/app.js'), /¿Ocultar esta conversación/);
});

test('chat view has an explicit hide action in its overflow menu', () => {
  const html = read('../frontend/chats.html');
  const app = read('../frontend/js/app.js');
  assert.match(html, /id="chat-menu-btn"/);
  assert.match(html, /id="hide-chat-btn"/);
  assert.match(app, /hide-chat-btn/);
  assert.match(app, /650/);
});
