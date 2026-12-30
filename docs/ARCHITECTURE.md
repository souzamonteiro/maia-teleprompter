# Architecture

## Overview
```mermaid
flowchart LR
  C["Camera + Microphone"] -->|getUserMedia| S["Original MediaStream"]
  S --> V["HTML video, muted, playsinline"]
  S -->|Optional RNNoise| A["Audio pipeline (audio.js)"]
  A --> R["MediaRecorder"]
  S --> R
  R --> B["Chunks / local Blob"]
  B --> E["File preview / download"]
  T["Script editor"] --> P["Teleprompter (safe DOM Markdown)"]
  T <--> L["localStorage"]
  P --> O["DOM/CSS overlay"]
  V --> Q["On-screen preview"]
  O --> Q
  H["HID USB / Bluetooth"] --> D["Dispatcher"]
  U["Touch / keyboard controls"] --> D
  D --> P
  D --> R
  D --> K["Settings"]
  K <--> L
```
The text overlay never reaches the recorder. The overlay does not require Canvas, FFmpeg, WebGL, or frame compositing. Never capture the screen or DOM. Recording uses the original video stream with either native audio or optional RNNoise-filtered audio.

## Modules
| File | Responsibility |
|---|---|
| `app.js` | Orchestration, UI state, dialogs, wake lock, dispatcher, export |
| `core.js` | Pure functions, defaults, validation, key mapping, MIME negotiation |
| `i18n.js` | Trilingual catalog (`en`, `pt`, `es`), language detection, DOM translation |
| `teleprompter.js` | Safe DOM Markdown rendering, block navigation, monotonic rAF scroll |
| `camera.js` | `MediaDevices`, constraints, track disposal |
| `audio.js` | Optional RNNoise WebAssembly audio pipeline with native fallback |
| `recorder.js` | `MediaRecorder`, callbacks, preventive chunk limit, pause, Blob |
| `recordings-db.js` | IndexedDB `recordingSessions` and `recordingChunks` persistence and recovery |
| `remote-control.js` | `keydown` capture, key learning, persistence, debounce |
| `storage.js` | Namespaced `localStorage`, settings, scripts |
| `sw.js` | App-shell-only cache, never caches user media |
| `server.js` | Static HTTP server for dev (root or prefix), no API |

## Recording flow
```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> CameraReady: authorize camera and mic
  CameraReady --> Countdown: record
  Countdown --> CameraReady: cancel
  Countdown --> Recording: countdown completes
  Recording --> Paused: pause video
  Paused --> Recording: resume video
  Recording --> Finalizing: stop or limit
  Paused --> Finalizing: stop
  Recording --> Finalizing: error or track ended
  Finalizing --> Review: Blob available
  Finalizing --> CameraReady: failure or empty Blob
  Review --> Countdown: next recording
  CameraReady --> Idle: turn off
```
Scrolling states (auto/manual, paused/running) are independent from media recording states. Pausing video does not automatically pause the script. Stopping video pauses the script. Countdown can be canceled by triggering record again. The user is warned before overwriting an unexported last video.

## Action contract
```mermaid
sequenceDiagram
  participant H as HID Remote
  participant K as RemoteControl
  participant D as Dispatcher
  participant P as Teleprompter
  participant R as Recorder
  H->>K: keydown (code/key)
  K->>K: armed, active, focus, debounce, map
  K->>D: action ID
  alt next / previous / toggle-scroll
    D->>P: step / toggle
  else toggle-record
    D->>R: start after countdown or stop
  end
```
Maps `key code` -> `action ID` (e.g., `PageDown` -> `next`, `Period` -> `toggle-record`). Learning updates one entry at a time; a conflict rebinds the key to the new action. Reserved OS keys may be unavailable. Shortcuts are never sent over the network.

## Persistence
- `localStorage` with prefix `maia.teleprompter.v1.`: `settings`, `keys`, `scripts`, `selected`, `remoteArmed`, plus `maiaTeleprompterLanguage` for UI locale.
- `scripts`: array of `{id, title, text}`; max 500,000 characters per script. Quota depends on browser.
- IndexedDB (`maia.teleprompter.recordings.v1`): `recordingSessions` and `recordingChunks` (`[sessionId, seq]`) persist ~1-second chunks locally during recording and support best-effort recovery after reload/interruption. Interrupted recordings may still fail to play depending on browser container headers.
- Preventive 256 MiB limit per session; falls back to in-memory chunks if IndexedDB is unavailable or quota is exceeded.

## Security and privacy
Explicit user action for camera/mic, secure context required, local stream only. No upload API, telemetry, CDN, `eval`, or `innerHTML` for scripts. Relative PWA scope. Do not trust device labels or script text; use DOM `textContent`. Never record in the background intentionally. Browser/OS may suspend capture and wake lock. Exported files are the user's responsibility.
