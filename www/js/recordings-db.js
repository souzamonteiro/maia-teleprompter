// IndexedDB chunk persistence for local recording recovery.
// Stores recording sessions and ordered chunks locally; never leaves the device.

const DB_NAME = 'maia.teleprompter.recordings.v1';
const DB_VERSION = 1;
const SESSIONS_STORE = 'recordingSessions';
const CHUNKS_STORE = 'recordingChunks';

function requestPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB request failed'));
  });
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
    tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed'));
  });
}

export class RecordingsDB {
  constructor(idbFactory = globalThis.indexedDB) {
    this.idbFactory = idbFactory || null;
    this.db = null;
    this.queue = Promise.resolve();
  }

  async open() {
    if (this.db) return true;
    if (!this.idbFactory?.open) return false;
    try {
      const req = this.idbFactory.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(SESSIONS_STORE)) {
          db.createObjectStore(SESSIONS_STORE, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(CHUNKS_STORE)) {
          const chunks = db.createObjectStore(CHUNKS_STORE, { keyPath: ['sessionId', 'seq'] });
          chunks.createIndex('bySession', 'sessionId', { unique: false });
        }
      };
      this.db = await requestPromise(req);
      this.db.onversionchange = () => {
        this.db?.close();
        this.db = null;
      };
      return true;
    } catch {
      this.db = null;
      return false;
    }
  }

  enqueue(task) {
    const next = this.queue.then(task, task);
    this.queue = next.catch(() => {});
    return next;
  }

  async startSession({ id, mimeType = '' }) {
    return this.enqueue(async () => {
      if (!(await this.open())) return false;
      const now = Date.now();
      const tx = this.db.transaction(SESSIONS_STORE, 'readwrite');
      tx.objectStore(SESSIONS_STORE).put({
        id,
        mimeType,
        startedAt: now,
        updatedAt: now,
        state: 'recording',
        bytes: 0,
        chunkCount: 0,
      });
      await txDone(tx);
      return true;
    });
  }

  async appendChunk(sessionId, seq, blob) {
    return this.enqueue(async () => {
      if (!(await this.open())) return false;
      const tx = this.db.transaction([SESSIONS_STORE, CHUNKS_STORE], 'readwrite');
      const sessions = tx.objectStore(SESSIONS_STORE);
      const chunks = tx.objectStore(CHUNKS_STORE);
      const session = await requestPromise(sessions.get(sessionId));
      if (!session) return false;
      chunks.put({ sessionId, seq, blob });
      session.bytes += blob.size || 0;
      session.chunkCount = Math.max(session.chunkCount || 0, seq + 1);
      session.updatedAt = Date.now();
      sessions.put(session);
      await txDone(tx);
      return true;
    });
  }

  async completeSession(sessionId, mimeType) {
    return this.enqueue(async () => {
      if (!(await this.open())) return false;
      const tx = this.db.transaction(SESSIONS_STORE, 'readwrite');
      const sessions = tx.objectStore(SESSIONS_STORE);
      const session = await requestPromise(sessions.get(sessionId));
      if (!session) return false;
      session.state = 'completed';
      if (mimeType) session.mimeType = mimeType;
      session.updatedAt = Date.now();
      sessions.put(session);
      await txDone(tx);
      return true;
    });
  }

  async getLatestSession() {
    if (!(await this.open())) return null;
    const tx = this.db.transaction(SESSIONS_STORE, 'readonly');
    const all = await requestPromise(tx.objectStore(SESSIONS_STORE).getAll());
    await txDone(tx);
    const nonEmpty = all.filter(s => s && s.chunkCount > 0);
    if (!nonEmpty.length) return null;
    nonEmpty.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    return nonEmpty[0];
  }

  async assembleBlob(sessionId) {
    if (!(await this.open())) return null;
    const tx = this.db.transaction([SESSIONS_STORE, CHUNKS_STORE], 'readonly');
    const session = await requestPromise(tx.objectStore(SESSIONS_STORE).get(sessionId));
    if (!session) return null;
    const index = tx.objectStore(CHUNKS_STORE).index('bySession');
    const records = await requestPromise(index.getAll(sessionId));
    await txDone(tx);
    records.sort((a, b) => a.seq - b.seq);
    const blobs = records.map(r => r.blob).filter(Boolean);
    if (!blobs.length) return null;
    const type = session.mimeType || blobs[0]?.type || 'application/octet-stream';
    return new Blob(blobs, { type });
  }

  async clearAll() {
    return this.enqueue(async () => {
      if (!(await this.open())) return false;
      const tx = this.db.transaction([SESSIONS_STORE, CHUNKS_STORE], 'readwrite');
      tx.objectStore(SESSIONS_STORE).clear();
      tx.objectStore(CHUNKS_STORE).clear();
      await txDone(tx);
      return true;
    });
  }
}
