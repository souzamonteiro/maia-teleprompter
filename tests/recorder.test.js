import test from 'node:test';
import assert from 'node:assert/strict';
import { Recorder } from '../www/js/recorder.js';

class FakeRecorder {
  static isTypeSupported(type) {
    return type === 'video/webm';
  }
  constructor(stream, { mimeType } = {}) {
    this.stream = stream;
    this.mimeType = mimeType;
    this.state = 'inactive';
  }
  start() {
    this.state = 'recording';
  }
  pause() {
    this.state = 'paused';
  }
  resume() {
    this.state = 'recording';
  }
  stop() {
    this.state = 'inactive';
    queueMicrotask(() => {
      this.ondataavailable({ data: new Blob(['video'], { type: 'video/webm' }) });
      this.onstop();
    });
  }
}

test('MediaRecorder receives original stream, supports pause, and returns Blob', async () => {
  globalThis.MediaRecorder = FakeRecorder;
  const track = { readyState: 'live' };
  const stream = { getVideoTracks: () => [track], getAudioTracks: () => [track] };
  const states = [];
  const recorder = new Recorder({ onState: s => states.push(s) });
  const result = recorder.start(stream);
  assert.equal(recorder.recorder.stream, stream);
  recorder.pause();
  assert.equal(recorder.state, 'paused');
  recorder.resume();
  assert.equal(recorder.state, 'recording');
  const blob = await recorder.stop();
  assert.equal(blob, await result);
  assert.equal(blob.type, 'video/webm');
  assert.equal(await blob.text(), 'video');
  assert.deepEqual(states, ['recording', 'paused', 'recording', 'inactive']);
});

test('refuses recording without active camera or microphone', () => {
  globalThis.MediaRecorder = FakeRecorder;
  const r = new Recorder();
  assert.throws(() => r.start({ getVideoTracks: () => [], getAudioTracks: () => [] }), /must be active/);
});
