import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../frontend/js/app.js', import.meta.url), 'utf8');
const mobileCss = readFileSync(new URL('../frontend/css/mobile-whatsapp.css', import.meta.url), 'utf8');
const serviceWorker = readFileSync(new URL('../frontend/service-worker.js', import.meta.url), 'utf8');
const mobileShell = readFileSync(new URL('../frontend/js/mobile-shell.js', import.meta.url), 'utf8');
const profile = readFileSync(new URL('../frontend/js/profile.js', import.meta.url), 'utf8');

test('frontend guards event listeners for optional or removed DOM elements', () => {
  assert.match(app, /function safeOn\(element,event,handler,options\)/);
  assert.doesNotMatch(app, /document\.querySelector\([^)]*\)\.addEventListener\(/);
  assert.doesNotMatch(app, /\b(?:list|contacts|search|messageList)\.addEventListener\(/);
});

test('missing chat controls do not prevent conversation list rendering', () => {
  assert.match(app, /const query=\(search\?\.value\|\|''\)/);
  assert.match(app, /if\(list\)list\.innerHTML=/);
  assert.match(app, /if\(!area\)return/);
});

test('mobile navigation keeps Chats, Moments and Calls in three equal columns', () => {
  assert.match(mobileCss, /grid-template-columns:repeat\(3,minmax\(0,1fr\)\)!important/);
  assert.match(mobileCss, /\.wa-bottom-nav>a/);
});

test('service worker cache is bumped so installed PWAs receive the corrected scripts', () => {
  assert.match(serviceWorker, /los-risas-shell-v10/);
});

test('floating plus loads family members before opening the new-chat dialog', () => {
  assert.match(mobileShell, /api\('\/users'\)/);
  assert.match(mobileShell, /api\('\/auth\/me'\)/);
  assert.match(mobileShell, /dialog\.showModal\(\)/);
});

test('profile page listeners also tolerate absent optional controls', () => {
  assert.match(profile, /function safeOn\(element,event,handler,options\)/);
  assert.doesNotMatch(profile, /(?:photoInput|form)\.addEventListener\(/);
});
