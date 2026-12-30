# AGENTS.md — Maia Teleprompter

## Mission
Deliver a stable tool for recording Maia Platform videos using desktop or smartphone and a wireless presenter remote. Prioritize reliable recording and keeping the reader's gaze close to the camera lens. This repository is a reviewable working base—do not rewrite it just to change the stack.

## Session startup
1. Read `README.md`, `docs/ARCHITECTURE.md`, `docs/UPSTREAM.md`, `docs/ROADMAP.md`, `docs/TEST_PLAN.md`, `docs/ADR.md`, and the files you plan to edit.
2. Run `npm run check` and `npm test` (Node 24), and record baseline and git status.
3. Confirm the task, implement incrementally, and add tests; at the end, re-run the checks and report what was actually tested and what was not.
4. Preserve local user changes and do not push or deploy unless requested.
5. Never commit credentials, private certificates, recordings, or user data. Never disable TLS security to download dependencies.

## Phase 1
- P0: Audit the two upstream repositories (`camerarecorderwebapp` and `teleprompterwebapp`), record SHAs, inventory modules and licenses. See `docs/UPSTREAM.md`. Compare themes and libraries rather than copying all code. Do not copy PEM keys or unlicensed binaries.
- P0: Run the app in a real browser, test recording with audio, test front/rear camera orientation, export, reopen the file, and verify there is no overlay in the recorded video.
- P0: Test available Logitech presenter remotes (record `event.code`/`event.key`, OS/browser, and actions). Implement focus and shortcut fixes without capturing editors; do not log key codes to remote servers.
- P0: Review layout tension at 320–430px, portrait/landscape orientation, safe areas, and fullscreen/iOS standalone. Controls and settings must remain accessible.
- P0: Recording persistence: investigate IndexedDB chunks and behavior after reload/crash; test under quota limits and low memory. Do not promise recovery without container validation (incomplete MP4/WebM may not play).
- P1: Integrate the canonical Maia Reel theme and RNNoise pipeline from `camerarecorderwebapp` after license review, keeping native fallback and synchronized audio.
- P1: Add browser smoke tests with Playwright and fake media devices (dev-only tooling; do not add runtime dependencies).
- P1: Support safe Markdown rendering without `innerHTML`.
- Produce small commits/PRs, include device evidence, update checklists, and document limitations.

## Phase 2
- Audit diffs and `MediaRecorder` states, races (`start`/`stop`/`cancel`/`ended`), track disposal, wake locks, object URLs, event listeners, messages/errors, downloads, and quota.
- Run end-to-end tests with real recorded files verifying clean video (not just mocks), 15–30 min recordings, low memory, screen lock, OS interruptions, and suspensions.
- Audit HID keyboard handling on desktop, mobile, fullscreen, and installed PWA, focus management, `PageUp`/`PageDown`, and remapping.
- Review CSP, service worker scope/cache, HTTPS, and Nginx/Edge configuration. Do not introduce excessive permissions.
- Confirm the release gate in `docs/TEST_PLAN.md`. Report any unvalidated item. Do not label as production before real-device testing.

## Non-negotiable contracts
- Camera video is an `HTMLVideoElement`; the prompt preview uses a separate HTML/CSS layer. `MediaRecorder` receives only the camera and microphone `MediaStream` (or optional processed audio); **never** capture the DOM, screen, preview canvas, or script text in the video.
- Preview mirror alters CSS only; recorded media retains the original stream orientation without mirroring.
- No processing server: no media, scripts, or key mappings leave the device.
- Actions are centralized in `dispatch` and the configurable map in `core.js` + `remote-control.js`. Use native HID keyboard events; do not require WebUSB/WebBluetooth.
- Shortcuts act only in presentation mode when armed; block inside dialogs and editable fields. Ignore key repeat and modified shortcuts. Avoid interrupting recording via duplicate events.
- States: `idle` / camera permission / loading / `countdown` / `recording` / `paused` / `finalizing` / `review`. Do not switch devices during active recording. Cancel countdown without creating a video. Reading pause is independent from recording pause.
- Maintain compatibility with `/teleprompter/` subpath; keep all asset URLs relative; never precache user files.
- `MediaRecorder` negotiates format and extension; do not force MP4 if unavailable. Video-only capture without mic must be an explicit option if added, never a silent fallback.
- Imported scripts are plain text, never `innerHTML`. Any Markdown formatting must build DOM nodes safely via `document.createElement` and `textContent`.
- Prefer plain ES modules without bundler, build step, or frameworks. Node 24 is optional for serving and testing.
- Storage schema changes require versioning/migration; offline asset changes require bumping `CACHE` in `sw.js`.
- Never enable the service worker to serve pages from other Maia Platform apps.
- UI: touch targets >= 44px where possible, visible focus rings, do not block general zoom; maintain contrast and legibility for low-vision users.
- Documentation and code comments must be in English. UI must be trilingual (English, Portuguese, Spanish).

## Definition of done per task
- `npm run check` + `npm test` pass; add tests for regressions.
- Document commands and test cases, distinguishing simulated from physical tests.
- Validate at least 390×844, 844×390, and 1280×800 without clipping or horizontal overflow.
- Leave no dead controls, never swallow critical errors; keep UI messages localized in EN/PT/ES.
- Media files are never sent to a server. Review licenses/`NOTICE.md` before copying from upstream.
- Update documentation and roadmap status.
