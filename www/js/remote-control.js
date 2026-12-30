import { ACTIONS, DEFAULT_KEYS, keyAction, keyIdentifier } from './core.js';
import { translate } from './i18n.js';
import { write } from './storage.js';

export class RemoteControl {
  constructor({ keys, active, armed, dispatch, onChange, onLearn, onStatus }) {
    Object.assign(this, { keys, active, armed, dispatch, onChange, onLearn, onStatus });
    this.learning = null;
    this.last = 0;
    this.listener = e => this.handle(e);
    document.addEventListener('keydown', this.listener, true);
  }

  learn(action) {
    if (!Object.hasOwn(ACTIONS, action)) return;
    this.learning = action;
    this.onLearn?.(action);
  }

  cancel() {
    this.learning = null;
    this.onLearn?.(null);
  }

  save() {
    const ok = write('keys', this.keys);
    this.onChange?.(this.keys);
    if (!ok) this.onStatus?.(translate('keyMapSaveError'));
  }

  restore() {
    this.keys = { ...DEFAULT_KEYS };
    this.cancel();
    this.save();
  }

  remove(key) {
    delete this.keys[key];
    this.save();
  }

  handle(e) {
    if (this.learning) {
      if (e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      const code = keyIdentifier(e);
      if (code === 'Escape') {
        e.preventDefault();
        this.cancel();
        return;
      }
      if (
        !code ||
        !/^[A-Za-z0-9_-]{1,40}$/.test(code) ||
        ['ControlLeft', 'ControlRight', 'ShiftLeft', 'ShiftRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight', 'Tab'].includes(code)
      ) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      const previous = Object.hasOwn(this.keys, code) ? this.keys[code] : null;
      this.keys[code] = this.learning;
      this.cancel();
      this.save();
      this.onStatus?.(translate(previous ? 'keyRebound' : 'keyBound', { code }));
      return;
    }

    const action = keyAction(e, this.keys, { active: this.active(), armed: this.armed() });
    if (!action) return;
    e.preventDefault();
    e.stopPropagation();
    if (performance.now() - this.last < 180) return;
    this.last = performance.now();
    this.dispatch(action);
  }
}
