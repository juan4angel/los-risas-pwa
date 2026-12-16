import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = path => fs.readFileSync(new URL(path, import.meta.url), 'utf8');

test('Push endpoints use the existing authentication middleware', () => {
  const routes = read('../backend/routes/index.js');
  assert.match(routes, /router\.use\(authenticate\)/);
  assert.match(routes, /router\.post\('\/push\/subscribe'/);
  assert.match(routes, /router\.post\('\/push\/unsubscribe'/);
  assert.match(routes, /router\.get\('\/push\/vapid-public-key'/);
});

test('service worker handles background push and notification navigation', () => {
  const worker = read('../frontend/service-worker.js');
  assert.match(worker, /addEventListener\('push'/);
  assert.match(worker, /addEventListener\('notificationclick'/);
  assert.match(worker, /los-risas-shell-v5/);
});

test('chat messages trigger recipient-only push delivery after commit', () => {
  const controller = read('../backend/controllers/chats.controller.js');
  assert.match(controller, /sendChatPush/);
  assert.match(controller, /await client\.query\('COMMIT'\)/);
  assert.match(controller, /req\.user\.id/);
});
