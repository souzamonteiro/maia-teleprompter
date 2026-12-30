# Architecture Decision Records

## ADR-001 — CSS overlay and original MediaRecorder stream — accepted
Context: Script text must appear over the live preview during recording, but never in the recorded video file.
Decision: Use `HTMLVideoElement` + CSS overlay; `MediaRecorder` receives the capture stream (with optional processed audio track), without Canvas compositing.
Consequence: Lower CPU and battery usage; does not produce burned-in subtitles or composited video. Visually verify exported files.

## ADR-002 — Learning HID remote control — accepted
Context: Presenter remotes emulate keyboards.
Decision: Use keyboard events, a local key map, and a single action dispatcher. No WebUSB/WebBluetooth.
Consequence: Broad compatibility, though not universal; reserved OS/browser keys, laser buttons, and focus loss can block delivery. Validate with physical remotes.

## ADR-003 — Zero runtime dependencies — accepted
Plain HTML/CSS/ES modules, optional Node HTTP server, static Nginx in production. No bundler or API backend. Keeps the Maia Platform workflow simple and aids PWA caching.

## ADR-004 — Negotiated MIME type — accepted
Probe MP4 and WebM with `MediaRecorder.isTypeSupported`, constructor fallback, and derive file extension from actual MIME type. MP4 is desirable when supported, never guaranteed. No transcoding.

## ADR-005 — Bounded in-memory retention in MVP — provisional
Local retention of the last recorded video in memory. Preventive stop at 256 MiB, unload warning, download before closing. Not a durability guarantee. IndexedDB chunk persistence and tested recovery remain a priority before production.

## ADR-006 — Native audio with optional RNNoise — accepted
Browser `noiseSuppression`/`echoCancellation`/`autoGainControl` are requested by default, with optional client-side RNNoise WebAssembly filtering (`www/js/audio.js`) and automatic fallback to native audio on failure.

## ADR-007 — Maia Reel theme and upstream integration — accepted
Uses the Maia Reel dark visual tokens (`#10131c` background, `#171c28` panels, `#8470ed` accent) and audited upstream components recorded in `docs/UPSTREAM.md` and `NOTICE.md`.

## ADR-008 — Autonomy and privacy — accepted
Scripts, settings, and key mappings stay local; no uploads or backend. The PWA caches only the app shell, never user data. Host under HTTPS on its own subpath.
