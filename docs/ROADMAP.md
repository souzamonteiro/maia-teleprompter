# Roadmap — 14 Days

Goal: a stable version for real recordings within two weeks. Reference date: 2026-12-28; target window through 2027-01-11, adjustable.

| Days | Priority | Verifiable Deliverable | Status |
|---|---|---|---|
| 1–2 | P0 | Audit upstream projects, run baseline, camera/mic and remote; record SHAs/licenses | Done (local audit) |
| 3–4 | P0 | Fix block navigation, scrolling, learning, focus; apply Maia Reel theme & trilingual UI | Done |
| 5–6 | P0 | Real recording on desktop/Android (and iPhone if available); validate MP4/WebM, pause, export, clean preview | Pending physical test |
| 7–8 | P0 | Chunk persistence and recovery, quota/memory pressure tests; safe fallback; wake lock | Implemented (`recordings-db.js`; needs real-device quota/crash test) |
| 9–10 | P0 | Offline PWA, mobile install, HTTPS `/teleprompter/`, Nginx/Edge; regression tests | Pending |
| 11–12 | P1 | Optional RNNoise integration with fallback; safe Markdown rendering; ergonomics polish | Done (code complete; needs audio test) |
| 13–14 | P0 | Real 15–30 min pilot recordings; user sign-off and v0.2.0 release | Pending |

## P0 Gate
Do not delay release for cosmetic polish. If long-duration IndexedDB storage is not yet signed off, limit recommended video length, warn in the app, and record shorter takes with export between takes. Prioritize reliable export and delete video only upon explicit user action.

## Out of scope for this milestone
Voice-driven scroll synchronization, script generation with Maia Chat, cloud storage, collaboration, transcription, burned-in subtitle compositing, video editor integration/effects, native mobile app, telemetry.
