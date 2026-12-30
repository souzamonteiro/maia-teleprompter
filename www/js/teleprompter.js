import { parseMarkdownBlocks, nextAnchor, clamp, buildAnchors } from './core.js';
import { translate } from './i18n.js';

function appendInlineTokens(parent, tokens) {
  for (const token of tokens) {
    if (token.type === 'text') {
      parent.append(document.createTextNode(token.value));
    } else {
      const el = document.createElement(token.type);
      el.textContent = token.value;
      parent.append(el);
    }
  }
}

export class Teleprompter {
  constructor(view, content, onUpdate) {
    this.view = view;
    this.content = content;
    this.onUpdate = onUpdate;
    this.running = false;
    this.speed = 45;
    this.pos = 0;
    this.frame = 0;
    this.last = 0;
    this.resize = new ResizeObserver(() => {
      this.content.style.setProperty('--prompt-tail', Math.max(0, this.view.clientHeight * 0.75) + 'px');
      this.update();
    });
    this.resize.observe(view);
    this.resize.observe(content);
    view.addEventListener('scroll', () => {
      if (!this.running) this.pos = view.scrollTop;
      this.notify();
    }, { passive: true });
  }

  setText(text) {
    this.pause();
    this.content.replaceChildren();
    // Build DOM nodes via createElement + textContent; never use innerHTML.
    for (const block of parseMarkdownBlocks(text)) {
      const el = document.createElement(block.tag);
      block.lines.forEach((tokens, idx) => {
        if (idx > 0) el.append(document.createElement('br'));
        appendInlineTokens(el, tokens);
      });
      this.content.append(el);
    }
    if (!this.content.childElementCount) {
      const p = document.createElement('p');
      p.textContent = translate('emptyScriptHint');
      this.content.append(p);
    }
    this.reset();
  }

  get max() {
    return Math.max(0, this.view.scrollHeight - this.view.clientHeight);
  }

  anchors() {
    return buildAnchors(
      Array.from(this.content.children, el => ({ top: el.offsetTop, height: el.offsetHeight })),
      this.max,
      this.view.clientHeight,
    );
  }

  update() {
    this.pos = clamp(this.pos, 0, this.max);
    this.view.scrollTop = this.pos;
    this.notify();
  }

  notify() {
    this.onUpdate?.({
      playing: this.running,
      progress: this.max ? Math.round((this.view.scrollTop / this.max) * 100) : 0,
    });
  }

  step(direction) {
    this.pos = nextAnchor(this.anchors(), this.view.scrollTop, direction);
    this.update();
  }

  reset() {
    this.pos = 0;
    this.update();
  }

  play() {
    if (this.running || this.max === 0) return;
    if (this.view.scrollTop >= this.max - 1) this.reset();
    this.pos = this.view.scrollTop;
    this.running = true;
    this.last = 0;
    this.notify();
    const tick = t => {
      if (!this.running) return;
      if (this.last) this.pos += this.speed * Math.min((t - this.last) / 1000, 0.1);
      this.last = t;
      this.update();
      if (this.pos >= this.max - 0.5) {
        this.pause();
        return;
      }
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }

  pause() {
    this.running = false;
    cancelAnimationFrame(this.frame);
    this.pos = this.view.scrollTop;
    this.notify();
  }

  toggle() {
    this.running ? this.pause() : this.play();
  }
}
