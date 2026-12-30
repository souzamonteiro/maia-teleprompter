import { mimeCandidates } from './core.js';
import { translate } from './i18n.js';

export const MAX_BYTES = 256 * 1024 * 1024; // preventive limit per recording session

export class Recorder {
  constructor({ onState, onLimit, onError, onStorageError, store } = {}) {
    Object.assign(this, { onState, onLimit, onError, onStorageError, store });
    this.recorder = null;
    this.chunks = [];
    this.bytes = 0;
    this.seq = 0;
    this.sessionId = null;
    this.started = 0;
    this.pausedAt = 0;
    this.pausedMs = 0;
    this.limitReached = false;
    this.storageFailed = false;
  }

  get state() {
    return this.recorder?.state || 'inactive';
  }

  get duration() {
    return this.started ? Math.max(0, (this.pausedAt || performance.now()) - this.started - this.pausedMs) : 0;
  }

  start(stream) {
    if (this.state !== 'inactive') throw new Error(translate('errAlreadyRecording'));
    if (!globalThis.MediaRecorder) throw new Error(translate('errMediaRecorderUnavailable'));
    if (!stream?.getVideoTracks().some(t => t.readyState === 'live') || !stream?.getAudioTracks().some(t => t.readyState === 'live')) {
      throw new Error(translate('errDevicesMustBeActive'));
    }
    let rec;
    for (const mimeType of [...mimeCandidates().filter(type => MediaRecorder.isTypeSupported?.(type)), '']) {
      try {
        rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
        break;
      } catch {
        // try next candidate
      }
    }
    if (!rec) throw new Error(translate('errNoRecordingFormat'));

    const sessionId =
      globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);

    this.recorder = rec;
    this.chunks = [];
    this.bytes = 0;
    this.seq = 0;
    this.sessionId = sessionId;
    this.pausedMs = 0;
    this.pausedAt = 0;
    this.limitReached = false;
    this.storageFailed = false;
    this.started = performance.now();

    if (this.store) {
      const onErr = err => {
        this.storageFailed = true;
        this.onStorageError?.(err);
      };
      void this.store.clearAll().catch(onErr);
      void this.store.startSession({ id: sessionId, mimeType: rec.mimeType || '' }).catch(onErr);
    }

    this.result = new Promise(resolve => {
      rec.ondataavailable = e => {
        if (e.data.size) {
          const seq = this.seq++;
          this.chunks.push(e.data);
          this.bytes += e.data.size;
          if (this.store && !this.storageFailed) {
            void this.store.appendChunk(sessionId, seq, e.data).catch(err => {
              this.storageFailed = true;
              this.onStorageError?.(err);
              if (err?.name === 'QuotaExceededError' && !this.limitReached && rec.state !== 'inactive') {
                this.limitReached = true;
                this.onLimit?.();
              }
            });
          }
        }
        if (this.bytes >= MAX_BYTES && !this.limitReached && rec.state !== 'inactive') {
          this.limitReached = true;
          this.onLimit?.();
        }
      };
      rec.onstop = () => {
        const type = rec.mimeType || this.chunks[0]?.type || 'application/octet-stream';
        const blob = new Blob(this.chunks, { type });
        this.chunks = [];
        this.started = 0;
        this.pausedAt = 0;
        if (this.store && !this.storageFailed) {
          void this.store.completeSession(sessionId, type).catch(() => {});
        }
        this.onState?.('inactive');
        resolve(blob);
      };
    });

    rec.onerror = e => {
      this.onError?.(e.error || new Error(translate('errRecorderGeneric')));
      if (rec.state !== 'inactive') this.stop().catch(() => {});
    };

    try {
      rec.start(1000);
    } catch (e) {
      this.recorder = null;
      this.started = 0;
      throw e;
    }

    this.onState?.('recording');
    return this.result;
  }

  pause() {
    if (this.state === 'recording') {
      this.recorder.pause();
      this.pausedAt = performance.now();
      this.onState?.('paused');
    }
  }

  resume() {
    if (this.state === 'paused') {
      this.recorder.resume();
      this.pausedMs += performance.now() - this.pausedAt;
      this.pausedAt = 0;
      this.onState?.('recording');
    }
  }

  async stop() {
    if (this.state !== 'inactive') this.recorder.stop();
    return this.result;
  }
}
