import { normalizeSettings, normalizeKeys } from './core.js';
import { translate } from './i18n.js';

const PREFIX = 'maia.teleprompter.v1.';

export function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + key)) ?? fallback;
  } catch {
    return fallback;
  }
}

export function write(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function loadSettings() {
  return normalizeSettings(read('settings', {}));
}

export function loadKeys() {
  return normalizeKeys(read('keys', null));
}

export function loadScripts() {
  const raw = read('scripts', null);
  return Array.isArray(raw)
    ? raw.filter(x => x && typeof x.id === 'string' && typeof x.title === 'string' && typeof x.text === 'string')
    : [{ id: 'welcome', title: translate('defaultScriptTitle'), text: translate('defaultScriptText') }];
}

export function newScript(title, text = '') {
  return {
    id: globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + '-' + Math.random().toString(36).slice(2),
    title,
    text,
  };
}
