import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeSettings,
  normalizeKeys,
  DEFAULT_SETTINGS,
  DEFAULT_KEYS,
  keyAction,
  keyIdentifier,
  splitScript,
  parseInlineMarkdown,
  parseMarkdownBlocks,
  nextAnchor,
  buildAnchors,
  chooseMime,
  extensionFor,
  durationLabel,
} from '../www/js/core.js';
import { mediaConstraints, stopStream } from '../www/js/camera.js';
import { CATALOG, ACTION_I18N_KEYS, translate } from '../www/js/i18n.js';

test('settings validate types, bounds, and options without propagating extra keys', () => {
  const s = normalizeSettings({
    speed: -5,
    font: 200,
    position: 'invalid',
    mirror: 'yes',
    rnnoise: true,
    resolution: 1080,
    extra: 1,
    lineHeight: Infinity,
  });
  assert.equal(s.speed, 5);
  assert.equal(s.font, 80);
  assert.equal(s.position, 'top');
  assert.equal(s.mirror, true);
  assert.equal(s.rnnoise, true);
  assert.equal(s.resolution, 1080);
  assert.equal(s.lineHeight, DEFAULT_SETTINGS.lineHeight);
  assert.equal(s.extra, undefined);
  assert.deepEqual(normalizeSettings(null), DEFAULT_SETTINGS);
});

test('key normalization and inherited prototype property safety', () => {
  assert.deepEqual(normalizeKeys(null), DEFAULT_KEYS);
  assert.deepEqual(
    normalizeKeys({ PageDown: 'next', PageUp: 'bad', '<script>': 'next', KeyZ: 'reset' }),
    { PageDown: 'next', KeyZ: 'reset' },
  );
  assert.equal(keyAction({ code: 'toString' }, DEFAULT_KEYS), null);
});

test('PageDown, PageUp, Period, and HID code fallback', () => {
  assert.equal(keyAction({ code: 'PageDown' }, DEFAULT_KEYS), 'next');
  assert.equal(keyAction({ code: 'PageUp' }, DEFAULT_KEYS), 'previous');
  assert.equal(keyAction({ code: 'Period' }, DEFAULT_KEYS), 'toggle-record');
  assert.equal(keyIdentifier({ code: 'Unidentified', key: ' ' }), 'Space');
  assert.equal(keyIdentifier({ key: '.' }), 'Period');
});

test('shortcuts do not capture editable fields, modifier combos, repeats, or inactive/disarmed state', () => {
  const e = { code: 'PageDown' };
  for (const flag of ['repeat', 'isComposing', 'ctrlKey', 'altKey', 'shiftKey', 'metaKey']) {
    assert.equal(keyAction({ ...e, [flag]: true }, DEFAULT_KEYS), null);
  }
  assert.equal(keyAction({ ...e, target: { closest: () => true } }, DEFAULT_KEYS), null);
  assert.equal(keyAction(e, DEFAULT_KEYS, { armed: false }), null);
  assert.equal(keyAction(e, DEFAULT_KEYS, { active: false }), null);
});

test('blocks split by blank lines, CRLF, and HTML preserved as literal text', () => {
  assert.deepEqual(splitScript('  One\r\nline\r\n\r\n Two\n \n <img> '), ['One\nline', 'Two', '<img>']);
  assert.deepEqual(splitScript('  '), []);
});

test('safe Markdown parser handles headings and inline styles without interpreting HTML', () => {
  const blocks = parseMarkdownBlocks('# Title\n\nHello **bold** and *italic* and `code`\n\n<script>alert(1)</script>');
  assert.equal(blocks[0].tag, 'h1');
  assert.deepEqual(blocks[0].lines[0], [{ type: 'text', value: 'Title' }]);
  assert.equal(blocks[1].tag, 'p');
  assert.deepEqual(parseInlineMarkdown('Hello **bold** *it* `c`'), [
    { type: 'text', value: 'Hello ' },
    { type: 'strong', value: 'bold' },
    { type: 'text', value: ' ' },
    { type: 'em', value: 'it' },
    { type: 'text', value: ' ' },
    { type: 'code', value: 'c' },
  ]);
  assert.equal(blocks[2].tag, 'p');
  assert.deepEqual(blocks[2].lines[0], [{ type: 'text', value: '<script>alert(1)</script>' }]);
});

test('navigation anchors and bounds', () => {
  const a = [0, 100, 250, 400];
  assert.equal(nextAnchor(a, 0, 1), 100);
  assert.equal(nextAnchor(a, 100, 1), 250);
  assert.equal(nextAnchor(a, 200, -1), 100);
  assert.equal(nextAnchor(a, 400, 1), 400);
  assert.equal(nextAnchor(a, 0, -1), 0);
  assert.deepEqual(buildAnchors([{ top: 0, height: 350 }, { top: 350, height: 30 }], 400, 100), [0, 70, 140, 210, 280, 350, 400]);
});

test('MIME negotiation and duration formatting', () => {
  assert.equal(chooseMime(t => t === 'video/mp4'), 'video/mp4');
  assert.equal(chooseMime(t => t === 'video/webm'), 'video/webm');
  assert.equal(chooseMime(() => false), '');
  assert.equal(extensionFor('video/mp4;codecs=avc1'), 'mp4');
  assert.equal(extensionFor('video/webm;codecs=vp8'), 'webm');
  assert.equal(extensionFor('application/octet-stream'), 'bin');
  assert.equal(durationLabel(3661000), '01:01:01');
});

test('camera uses device preferences and native audio; stops all tracks', () => {
  const a = mediaConstraints({ ...DEFAULT_SETTINGS, cameraId: 'cam', micId: 'mic', resolution: 1080 });
  assert.deepEqual(a.video.deviceId, { exact: 'cam' });
  assert.equal(a.video.height.ideal, 1080);
  assert.deepEqual(a.audio.deviceId, { exact: 'mic' });
  assert.equal(a.audio.noiseSuppression, true);
  assert.deepEqual(mediaConstraints(DEFAULT_SETTINGS).video.facingMode, { ideal: 'user' });
  let n = 0;
  stopStream({ getTracks: () => [{ stop: () => n++ }, { stop: () => n++ }] });
  assert.equal(n, 2);
});

test('trilingual i18n catalog has identical keys across en, pt, and es', () => {
  const enKeys = Object.keys(CATALOG.en).sort();
  assert.deepEqual(Object.keys(CATALOG.pt).sort(), enKeys);
  assert.deepEqual(Object.keys(CATALOG.es).sort(), enKeys);
  for (const key of Object.values(ACTION_I18N_KEYS)) {
    assert.ok(CATALOG.en[key] && CATALOG.pt[key] && CATALOG.es[key], `Missing action key: ${key}`);
  }
  assert.equal(translate('keyBound', { code: 'F8' }), 'Button F8 bound.');
});
