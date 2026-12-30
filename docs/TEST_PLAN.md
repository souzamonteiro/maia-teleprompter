# Test Plan / Release Gate

## Baseline status
- Node 24: `npm run check` (JS syntax, static HTML IDs, PWA asset paths) and `npm test` (unit and static server tests). Recorder unit tests use a `FakeRecorder` mock, not a physical camera.
- Automated browser smoke (`scripts/browser-smoke.cjs`): requires Playwright and Chromium installed in a dev environment; uses fake media devices. Physical hardware, real recording playback, installed PWA, and physical HID remotes must still be verified manually.

## Matrix — complete for each release
| Platform | Browser | Physical Device | Status |
|---|---|---|---|
| macOS | Safari/Chrome | Mac mini + webcam, Logitech remote | pending |
| Linux | Chrome/Firefox | Desktop + webcam/USB | pending |
| Windows | Edge/Chrome | Desktop + presenter remote | pending |
| Android | Chrome/PWA | Smartphone front & rear, Bluetooth/OTG | pending |
| iOS | Safari/PWA | iPhone + compatible HID accessory | pending |

## P0 Manual Checklist (repeat across platforms above)
- [ ] Open over HTTPS (or desktop `localhost`), deny permissions, verify clear error, re-authorize.
- [ ] Select camera/mic, confirm framing and audio, switch devices before recording; verify device switching is locked during capture.
- [ ] Create, import, save, delete, export script; test literal malicious HTML (`<img>`, `<script>` — must not execute); reload and verify persistence.
- [ ] Test viewports 320×568, 390×844, 844×390, 1280×800. Touch, keyboard, safe area, text near lens, no clipping or horizontal overflow.
- [ ] `PageDown`/`PageUp` step blocks without scrolling the page; Period/`R` starts and stops, debounce prevents double trigger; disarm, learn, and remove keys; test physical remote. Record `code`/`key` values and reserved keys. Editable fields/dialogs must not trigger recording.
- [ ] Auto/manual mode, pause, reset, speed, opacity, font, position (including during capture).
- [ ] Start and cancel countdown, test 0/3/5/10s; verify video + scroll start at expected time.
- [ ] Record 10s with audio (with and without RNNoise), pause text while keeping video; pause video while keeping text; resume, stop twice, export.
- [ ] Reopen exported file in external player: verify audio/video, duration, sync, extension, orientation, NO script text and NO UI buttons.
- [ ] Test 15 and 30 min recordings, memory/quota usage; track interruption, cable unplug, screen lock, app switch, incoming call; verify no silent loss.
- [ ] Last video: download, share when supported, overwrite warning, discard, close/reopen behavior.
- [ ] PWA install (when supported), open offline, reload script, verify local capture, test app update.
- [ ] Nginx subpath `/teleprompter/`, headers and cache isolation, HTTPS with valid certificate on smartphone.
- [ ] Confirm in DevTools Network tab that no media or script text is sent to any server.
- [ ] Accessibility: visible focus, contrast, labels, touch targets, legibility at reading distance, EN/PT/ES switching.

## Automated smoke
`scripts/browser-smoke.cjs` uses Playwright and Chrome/Chromium installed on the dev machine (not a runtime dependency). It simulates camera/mic and keyboard events, verifies Blob playback and offline shell. It does not replace physical tests. Run with the server running and optional `BROWSER_EXECUTABLE`.

## Sign-off log
Record date, SHA, platform/OS, browser/version, remote model, actual MIME format, actual resolution, duration/size, results, and limitations. Attach evidence without recording personal data. Gate: zero P0 regressions and real pilot recording approved.
