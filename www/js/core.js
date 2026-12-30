import { ACTION_I18N_KEYS, translate } from './i18n.js';

export const DEFAULT_SETTINGS = Object.freeze({
  speed: 45, font: 30, opacity: 50, width: 85, height: 48, position: 'top',
  fontFamily: 'system-ui', lineHeight: 1.4, mirror: true, textMirror: false,
  mode: 'auto', countdown: 3, resolution: 720, facing: 'user', autoScroll: true,
  rnnoise: false, cameraId: '', micId: '',
});

export const DEFAULT_KEYS = Object.freeze({
  PageDown: 'next',
  PageUp: 'previous',
  Space: 'toggle-scroll',
  Period: 'toggle-record',
  ArrowUp: 'speed-up',
  ArrowDown: 'speed-down',
  Home: 'reset',
  KeyR: 'toggle-record',
  KeyP: 'toggle-record-pause',
});

export const ACTIONS = Object.freeze({
  next: 'Next block',
  previous: 'Previous block',
  'toggle-scroll': 'Start / pause text',
  'toggle-record': 'Start / stop recording',
  'toggle-record-pause': 'Pause / resume recording',
  'speed-up': 'Increase speed',
  'speed-down': 'Decrease speed',
  reset: 'Back to start',
});

export function actionLabel(action) {
  const key = ACTION_I18N_KEYS[action];
  return key ? translate(key) : (ACTIONS[action] || action);
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function normalizeSettings(raw = {}) {
  if (!raw || typeof raw !== 'object') raw = {};
  const s = { ...DEFAULT_SETTINGS };
  for (const [key, min, max] of [
    ['speed', 5, 160],
    ['font', 16, 80],
    ['opacity', 0, 90],
    ['width', 40, 100],
    ['height', 25, 80],
    ['lineHeight', 1.1, 2.2],
  ]) {
    if (typeof raw[key] === 'number' && Number.isFinite(raw[key])) {
      s[key] = clamp(raw[key], min, max);
    }
  }
  for (const [key, choices] of Object.entries({
    position: ['top', 'center', 'bottom'],
    fontFamily: ['system-ui', 'Arial', 'Georgia', 'monospace'],
    mode: ['auto', 'manual'],
    countdown: [0, 3, 5, 10],
    resolution: [480, 720, 1080],
    facing: ['user', 'environment'],
  })) {
    if (choices.includes(raw[key])) s[key] = raw[key];
  }
  for (const key of ['mirror', 'textMirror', 'autoScroll', 'rnnoise']) {
    if (typeof raw[key] === 'boolean') s[key] = raw[key];
  }
  for (const key of ['cameraId', 'micId']) {
    if (typeof raw[key] === 'string') s[key] = raw[key];
  }
  return s;
}

export function normalizeKeys(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ...DEFAULT_KEYS };
  return Object.fromEntries(
    Object.entries(raw).filter(([key, action]) => /^[A-Za-z0-9_-]{1,40}$/.test(key) && Object.hasOwn(ACTIONS, action)),
  );
}

export function keyIdentifier(event) {
  return event.code && event.code !== 'Unidentified'
    ? event.code
    : event.key === ' '
      ? 'Space'
      : event.key === '.'
        ? 'Period'
        : event.key;
}

export function isEditable(target) {
  return Boolean(target?.closest?.('input, textarea, select, button, [contenteditable]:not([contenteditable="false"])'));
}

export function keyAction(event, keys, { armed = true, active = true } = {}) {
  if (!armed || !active || event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || isEditable(event.target)) {
    return null;
  }
  const code = keyIdentifier(event);
  return Object.hasOwn(keys, code) ? keys[code] : null;
}

export function splitScript(text) {
  return String(text ?? '').replace(/\r\n?/g, '\n').split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
}

/**
 * Parses a single inline line into safe plain-text and formatting tokens
 * (`strong`, `em`, `code`, `text`). Never interprets raw HTML tags.
 */
export function parseInlineMarkdown(line) {
  const tokens = [];
  const pattern = /(\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`)/g;
  let lastIndex = 0;
  for (const match of String(line ?? '').matchAll(pattern)) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', value: line.slice(lastIndex, match.index) });
    }
    const raw = match[0];
    if (raw.startsWith('**') && raw.endsWith('**')) {
      tokens.push({ type: 'strong', value: raw.slice(2, -2) });
    } else if (raw.startsWith('*') && raw.endsWith('*')) {
      tokens.push({ type: 'em', value: raw.slice(1, -1) });
    } else if (raw.startsWith('`') && raw.endsWith('`')) {
      tokens.push({ type: 'code', value: raw.slice(1, -1) });
    }
    lastIndex = match.index + raw.length;
  }
  if (lastIndex < line.length) {
    tokens.push({ type: 'text', value: line.slice(lastIndex) });
  }
  return tokens;
}

/**
 * Splits script text into structured blocks (headings or paragraphs) for safe DOM rendering.
 */
export function parseMarkdownBlocks(text) {
  return splitScript(text).map(block => {
    const heading = block.match(/^(#{1,3})\s+(.+)$/);
    if (heading && !block.includes('\n')) {
      return { tag: `h${heading[1].length}`, lines: [parseInlineMarkdown(heading[2])] };
    }
    return { tag: 'p', lines: block.split('\n').map(parseInlineMarkdown) };
  });
}

// Long paragraphs receive intermediate stops so HID users never skip a screenful.
export function buildAnchors(blocks, max, viewport) {
  const step = Math.max(1, viewport * 0.7);
  const anchors = new Set([0, max]);
  for (const block of blocks) {
    const top = clamp(block.top, 0, max);
    anchors.add(top);
    const bottom = clamp(block.top + block.height, 0, max);
    for (let y = top + step; y < bottom - step * 0.2; y += step) {
      anchors.add(y);
    }
  }
  return [...anchors].sort((a, b) => a - b);
}

export function nextAnchor(anchors, position, direction) {
  if (direction > 0) return anchors.find(x => x > position + 2) ?? anchors.at(-1) ?? 0;
  return [...anchors].reverse().find(x => x < position - 2) ?? 0;
}

export function mimeCandidates() {
  return [
    'video/mp4;codecs=avc1.42001E,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9,opus',
    'video/webm',
  ];
}

export function chooseMime(supports) {
  return mimeCandidates().find(type => supports(type)) || '';
}

export function extensionFor(type) {
  return /^video\/mp4\b/i.test(type) ? 'mp4' : /^video\/webm\b/i.test(type) ? 'webm' : 'bin';
}

export function durationLabel(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .map(x => String(x).padStart(2, '0'))
    .join(':');
}
