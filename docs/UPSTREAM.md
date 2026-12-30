# Upstream Project Integration

## Audited repositories
Local clones inspected:
- `/home/roberto/projects/teleprompterwebapp` (`https://github.com/souzamonteiro/teleprompterwebapp`)
  - Commit SHA: `ba5ef664cdbcbbb03da06c6c3d706e6d27b57933`
  - License: Apache-2.0 (`LICENSE`)
  - Contents: `www/index.html`, `www/manifest.json`, `www/sw.js`, `server.js`, `README.md`. Features localStorage scripts, TXT/MD import, basic Markdown formatting, configurable scrolling, keyboard shortcuts, responsive layout.
- `/home/roberto/projects/camerarecorderwebapp` (`https://github.com/souzamonteiro/camerarecorderwebapp`)
  - Commit SHA: `7aeba71e783c2668d109090a97aeb81c39d0888a`
  - License: Apache-2.0 (`LICENSE`)
  - Contents: `www/index.html`, `www/maia-reel.css`, `www/libs/rnnoise.js`, `www/libs/rnnoise.wasm`, `www/manifest.json`, `www/sw.js`, `server.js`, `README.md`. Features camera/mic selection, WebM recording, optional RNNoise WebAssembly noise filtering, and the shared Maia Reel CSS theme.
- Sibling references for i18n and visual identity:
  - `/home/roberto/projects/maia-remote` (`client/js/i18n.js`): trilingual `en` / `pt` / `es` ES module pattern.
  - `/home/roberto/projects/maia-reel` (`apps/editor/style.css`): Maia Reel dark palette and typography.

## Integration decisions

| Feature | Source | Target in `maia-teleprompter` | Decision |
|---|---|---|---|
| Script library | Independent base | `storage.js`, `app.js` | Retained modular implementation; added localized default script |
| Scroll engine | Independent base | `teleprompter.js` | Retained tested rAF engine; added safe DOM-only Markdown rendering (`#`, `**`, `*`, `` ` ``) without `innerHTML` |
| Visual theme | `camerarecorderwebapp/www/maia-reel.css`, `maia-reel` | `www/css/app.css` | Integrated Maia Reel dark palette (`#10131c`, `#171c28`, `#202636`, `#8470ed` accent) while preserving responsive stage & >=44px touch targets |
| Trilingual UI | `maia-remote/client/js/i18n.js` | `www/js/i18n.js`, `index.html`, `app.js` | Implemented `en` / `pt` / `es` catalog, auto-detection, and live language switcher |
| RNNoise filtering | `camerarecorderwebapp/www/libs/rnnoise.{js,wasm}` | `www/libs/`, `www/js/audio.js` | Integrated optional RNNoise pipeline with native audio fallback and clean `AudioContext` disposal |
| Camera & Recorder | Independent base | `camera.js`, `recorder.js` | Retained modular `MediaDevices` and `MediaRecorder` MIME negotiation |
| PWA | Independent base | `sw.js`, `manifest.webmanifest` | Retained relative `/teleprompter/` scope; bumped `CACHE` to `maia-teleprompter-v0.2.0` |

## Provenance notes
- PEM certificates (`localhost.pem`, `localhost-key.pem`), `.DS_Store`, and `fontawesome.min.css` from upstream were **not** copied.
- All third-party attributions are recorded in `NOTICE.md`.
