// Optional client-side RNNoise WebAssembly audio filtering with native fallback.
// Sourced and adapted from camerarecorderwebapp (Apache-2.0).

const FRAME_SIZE = 480;
const BUFFER_SIZE = 512;
const SCALE = 32768;

let rnnoisePromise = null;

async function loadRNNoise() {
  if (!rnnoisePromise) {
    rnnoisePromise = (async () => {
      const { default: rnnoise } = await import('../libs/rnnoise.js');
      const wasmUrl = new URL('../libs/rnnoise.wasm', import.meta.url).href;
      const mod = await rnnoise({ locateFile: () => wasmUrl });
      if (mod.ready) await mod.ready;
      return mod;
    })().catch(err => {
      rnnoisePromise = null;
      throw err;
    });
  }
  return rnnoisePromise;
}

/**
 * Wraps a camera+mic MediaStream with optional RNNoise noise suppression.
 * Always keeps the original video tracks untouched; falls back to native audio on any error.
 * @param {MediaStream} rawStream
 * @param {boolean} enabled
 * @returns {Promise<{ stream: MediaStream, rnnoiseActive: boolean, fallback: boolean, cleanup: () => void }>}
 */
export async function createAudioPipeline(rawStream, enabled) {
  const noop = () => {};
  if (!enabled || !rawStream?.getAudioTracks?.().length) {
    return { stream: rawStream, rnnoiseActive: false, fallback: false, cleanup: noop };
  }

  const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AudioCtx) {
    return { stream: rawStream, rnnoiseActive: false, fallback: true, cleanup: noop };
  }

  let audioCtx = null;
  let source = null;
  let scriptNode = null;
  let destination = null;
  let mod = null;
  let state = 0;
  let pcmIn = 0;
  let pcmOut = 0;

  const cleanup = () => {
    try { scriptNode?.disconnect(); } catch { /* ignore */ }
    if (scriptNode) scriptNode.onaudioprocess = null;
    try { source?.disconnect(); } catch { /* ignore */ }
    try { destination?.disconnect?.(); } catch { /* ignore */ }
    if (mod) {
      try { if (state && mod._rnnoise_destroy) mod._rnnoise_destroy(state); } catch { /* ignore */ }
      try { if (pcmIn && mod._free) mod._free(pcmIn); } catch { /* ignore */ }
      try { if (pcmOut && mod._free) mod._free(pcmOut); } catch { /* ignore */ }
    }
    state = 0;
    pcmIn = 0;
    pcmOut = 0;
    try { if (audioCtx && audioCtx.state !== 'closed') void audioCtx.close(); } catch { /* ignore */ }
  };

  try {
    mod = await loadRNNoise();
    if (!mod?._rnnoise_create || !mod?._rnnoise_process_frame || !mod?._malloc || !mod?._free) {
      return { stream: rawStream, rnnoiseActive: false, fallback: true, cleanup: noop };
    }

    audioCtx = new AudioCtx({ sampleRate: 48000 });
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }

    state = mod._rnnoise_create();
    const bytes = FRAME_SIZE * 4;
    pcmIn = mod._malloc(bytes);
    pcmOut = mod._malloc(bytes);
    if (!state || !pcmIn || !pcmOut) {
      cleanup();
      return { stream: rawStream, rnnoiseActive: false, fallback: true, cleanup: noop };
    }

    const inIdx = pcmIn >> 2;
    const outIdx = pcmOut >> 2;
    const accBuf = new Float32Array(FRAME_SIZE);
    let accLen = 0;
    const outQueue = [];

    source = audioCtx.createMediaStreamSource(new MediaStream(rawStream.getAudioTracks()));
    destination = audioCtx.createMediaStreamDestination();
    scriptNode = audioCtx.createScriptProcessor(BUFFER_SIZE, 1, 1);

    scriptNode.onaudioprocess = event => {
      const input = event.inputBuffer.getChannelData(0);
      const output = event.outputBuffer.getChannelData(0);
      let inPos = 0;

      while (inPos < input.length) {
        const take = Math.min(FRAME_SIZE - accLen, input.length - inPos);
        accBuf.set(input.subarray(inPos, inPos + take), accLen);
        accLen += take;
        inPos += take;

        if (accLen === FRAME_SIZE) {
          for (let i = 0; i < FRAME_SIZE; i++) {
            mod.HEAPF32[inIdx + i] = accBuf[i] * SCALE;
          }
          mod._rnnoise_process_frame(state, pcmOut, pcmIn);
          const processed = new Float32Array(FRAME_SIZE);
          for (let i = 0; i < FRAME_SIZE; i++) {
            processed[i] = mod.HEAPF32[outIdx + i] / SCALE;
          }
          outQueue.push(processed);
          accLen = 0;
        }
      }

      let outPos = 0;
      while (outPos < output.length && outQueue.length > 0) {
        const head = outQueue[0];
        const copyLen = Math.min(head.length, output.length - outPos);
        output.set(head.subarray(0, copyLen), outPos);
        outPos += copyLen;
        if (copyLen < head.length) {
          outQueue[0] = head.subarray(copyLen);
        } else {
          outQueue.shift();
        }
      }
      if (outPos < output.length) {
        output.fill(0, outPos);
      }
    };

    source.connect(scriptNode);
    scriptNode.connect(destination);

    const processedStream = new MediaStream([
      ...rawStream.getVideoTracks(),
      ...destination.stream.getAudioTracks(),
    ]);
    return { stream: processedStream, rnnoiseActive: true, fallback: false, cleanup };
  } catch {
    cleanup();
    return { stream: rawStream, rnnoiseActive: false, fallback: true, cleanup: noop };
  }
}
