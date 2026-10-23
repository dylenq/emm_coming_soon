// Unit tests for Jitsi link generation and video provider selection.
import test from 'node:test';
import assert from 'node:assert/strict';
import { jitsiLink, videoProvider } from './video.js';

test('jitsiLink has the meet.jit.si/EMM-<20 base32> shape', () => {
  assert.match(jitsiLink(), /^https:\/\/meet\.jit\.si\/EMM-[A-Z2-7]{20}$/);
});

test('jitsiLink honours a custom base and trims trailing slashes', () => {
  assert.match(jitsiLink('https://jitsi.example.test/'), /^https:\/\/jitsi\.example\.test\/EMM-[A-Z2-7]{20}$/);
});

test('200 generated links are all distinct', () => {
  assert.equal(new Set(Array.from({ length: 200 }, () => jitsiLink())).size, 200);
});

test('videoProvider defaults to jitsi, meet only when asked, unknown values fall back to jitsi', () => {
  assert.equal(videoProvider({}), 'jitsi');
  assert.equal(videoProvider({ VIDEO_PROVIDER: 'meet' }), 'meet');
  assert.equal(videoProvider({ VIDEO_PROVIDER: 'zoom' }), 'jitsi');
  assert.equal(videoProvider({ VIDEO_PROVIDER: 'jitsi' }), 'jitsi');
});
