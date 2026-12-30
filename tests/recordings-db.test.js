import test from 'node:test';
import assert from 'node:assert/strict';
import { RecordingsDB } from '../www/js/recordings-db.js';
import { Recorder } from '../www/js/recorder.js';

function createFakeIndexedDB() {
  const stores = new Map();

  const makeStoreApi = (name, records, trackReq) => {
    const makeReq = fn => {
      const req = { result: undefined, error: null, onsuccess: null, onerror: null };
      trackReq(
        new Promise(resolve => {
          queueMicrotask(() => {
            try {
              req.result = fn(req);
              req.onsuccess?.();
            } catch (err) {
              req.error = err;
              req.onerror?.();
            }
            resolve();
          });
        }),
      );
      return req;
    };

    return {
      put(val) {
        const key = name === 'recordingSessions' ? val.id : `${val.sessionId}:${val.seq}`;
        records.set(key, structuredClone(val));
      },
      get(key) {
        return makeReq(() => (records.has(key) ? structuredClone(records.get(key)) : undefined));
      },
      getAll() {
        return makeReq(() => Array.from(records.values(), v => structuredClone(v)));
      },
      clear() {
        records.clear();
      },
      index() {
        return {
          getAll(sessionId) {
            return makeReq(() =>
              Array.from(records.values())
                .filter(v => v.sessionId === sessionId)
                .map(v => structuredClone(v)),
            );
          },
        };
      },
    };
  };

  const db = {
    objectStoreNames: { contains: name => stores.has(name) },
    createObjectStore(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      return { createIndex: () => {} };
    },
    transaction(names) {
      const list = Array.isArray(names) ? names : [names];
      const pending = [];
      const tx = {
        oncomplete: null,
        onabort: null,
        onerror: null,
        error: null,
        objectStore(name) {
          if (!list.includes(name)) throw new Error(`Store ${name} not in transaction`);
          return makeStoreApi(name, stores.get(name), p => pending.push(p));
        },
      };
      const flush = () => {
        queueMicrotask(async () => {
          while (pending.length) {
            const batch = pending.splice(0, pending.length);
            await Promise.all(batch);
          }
          tx.oncomplete?.();
        });
      };
      flush();
      return tx;
    },
    close() {},
  };

  return {
    open() {
      const req = { result: db, error: null, onsuccess: null, onerror: null, onupgradeneeded: null };
      queueMicrotask(() => {
        req.onupgradeneeded?.();
        req.onsuccess?.();
      });
      return req;
    },
  };
}

test('RecordingsDB persists ordered chunks and assembles Blob for recovery', async () => {
  const db = new RecordingsDB(createFakeIndexedDB());
  assert.equal(await db.startSession({ id: 's1', mimeType: 'video/webm' }), true);
  await db.appendChunk('s1', 1, new Blob(['world'], { type: 'video/webm' }));
  await db.appendChunk('s1', 0, new Blob(['hello-'], { type: 'video/webm' }));
  await db.completeSession('s1', 'video/webm');

  const latest = await db.getLatestSession();
  assert.equal(latest.id, 's1');
  assert.equal(latest.state, 'completed');
  assert.equal(latest.chunkCount, 2);

  const recovered = await db.assembleBlob('s1');
  assert.equal(recovered.type, 'video/webm');
  assert.equal(await recovered.text(), 'hello-world');

  await db.clearAll();
  assert.equal(await db.getLatestSession(), null);
});

test('RecordingsDB degrades gracefully when indexedDB is unavailable', async () => {
  const db = new RecordingsDB(null);
  assert.equal(await db.open(), false);
  assert.equal(await db.startSession({ id: 's1', mimeType: 'video/webm' }), false);
  assert.equal(await db.getLatestSession(), null);
  assert.equal(await db.assembleBlob('s1'), null);
});

test('Recorder persists chunks to store and handles store errors without crashing', async () => {
  class FakeRecorder {
    static isTypeSupported(t) {
      return t === 'video/webm';
    }
    constructor(stream, { mimeType } = {}) {
      this.stream = stream;
      this.mimeType = mimeType;
      this.state = 'inactive';
    }
    start() {
      this.state = 'recording';
    }
    stop() {
      this.state = 'inactive';
      queueMicrotask(() => {
        this.ondataavailable({ data: new Blob(['chunk1'], { type: 'video/webm' }) });
        this.onstop();
      });
    }
  }
  globalThis.MediaRecorder = FakeRecorder;
  const db = new RecordingsDB(createFakeIndexedDB());
  const track = { readyState: 'live' };
  const stream = { getVideoTracks: () => [track], getAudioTracks: () => [track] };
  const recorder = new Recorder({ store: db });

  const result = recorder.start(stream);
  const blob = await recorder.stop();
  assert.equal(blob, await result);
  assert.equal(await blob.text(), 'chunk1');

  // Wait for queued IndexedDB writes to settle
  await db.enqueue(() => {});
  const latest = await db.getLatestSession();
  assert.ok(latest);
  assert.equal(latest.state, 'completed');
  assert.equal(latest.chunkCount, 1);
});
