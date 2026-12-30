# Maia Teleprompter

**Read. Record. Create.**

A teleprompter with camera, microphone, and local recording. Part of the Maia Reel / Maia Platform family, designed for courses, product demos, and recordings on desktop or smartphone.

> v0.2.0 — trilingual (EN/PT/ES) UI with Maia Reel visual identity, optional RNNoise noise filtering, and safe Markdown rendering. Still requires real-device validation before production sign-off.

## Quick start

Requires Node.js 24; no npm runtime dependencies or build step required.

```sh
npm start
```

Open **http://localhost:8080** in your browser. To test on a smartphone, use HTTPS with a trusted certificate (a plain HTTP LAN address usually blocks camera and microphone access).

1. Open **Scripts**, create or import a TXT/MD file, and save.
2. Enable camera and microphone and check your framing.
3. In **Settings**, choose font, text area, opacity, camera, microphone, RNNoise filtering, and reading mode.
4. Connect a presenter remote and configure its buttons in **Remote control**.
5. Click **Record**. A countdown precedes capture; scrolling starts together if configured.
6. Stop recording and open **Last video** to review and download. The recorded file does not contain the UI or the script overlay.

## Physical remote and keyboard

Logitech or other presenter remotes that emulate a keyboard (HID) can be used without WebUSB, WebBluetooth, or additional drivers in the app. The operating system must recognize the device. On Android, a USB receiver may require OTG. On iOS/iPadOS, support varies by device, accessory, and OS version.

| Default key | Action |
|---|---|
| PageDown | Next block |
| PageUp | Previous block |
| Space | Start/pause auto-scroll |
| Period or R | Start, cancel countdown, or stop recording |
| P | Pause/resume recording independently of text |
| ↑ / ↓ | Adjust speed |
| Home | Back to start |

Go to **Remote control**, choose an action, and click **Learn button**. Press the physical button. The key map is persisted in the browser. Escape cancels learning. The laser pointer button may not emit a key event. Reserved keys such as F5/Escape may be intercepted by the browser/OS; map F5 only after testing. Shortcuts only act on the main presentation screen when armed; they do not capture input inside editors, fields, or dialogs. Tap/click the presentation stage if focus is on a control. The record button is sensitive: disable remote control or remap Period/R if needed.

## Features

- Modular HTML/CSS/JS, zero runtime frameworks, optional Node static server.
- Adaptive desktop and mobile layout, portrait and landscape; mirrorable preview separate from recorded media.
- Trilingual interface: English, Português, and Español with automatic browser detection and instant switcher.
- Maia Reel dark visual identity.
- Local script library, TXT/MD plain-text import, TXT export; blocks separated by blank lines, with safe DOM-only Markdown formatting (headings, bold, italic, inline code; raw HTML is rendered as literal text).
- `requestAnimationFrame`-driven scrolling, manual mode, adjustable size/position/opacity/speed/font/line-height.
- Device selection, front/rear preference, 480/720/1080p requested (not guaranteed).
- Optional RNNoise WebAssembly microphone noise filtering with automatic fallback to native browser audio.
- `MediaRecorder` with MP4/WebM negotiation and independent recording/pause.
- Wake Lock when available, PWA with offline app shell, and local export.
- Key learning and debounce for presenter remotes.
- CI/check script and unit/server tests.

## Known limits and priority work

- The interface still needs validation on real Chrome/Edge, Firefox, Safari, and Android/iOS hardware with physical cameras and presenter remotes.
- Recorded videos stay in memory with a preventive 256 MiB limit (chunk-based, not a hard heap limit). They do not survive tab close/reload, and long recordings may be interrupted by the OS. The next milestone is IndexedDB chunk persistence, memory pressure detection, and real recovery when supported by the container.
- Native audio uses browser-requested `noiseSuppression`, `echoCancellation`, and `autoGainControl`, plus optional client-side RNNoise filtering.
- MP4/WebM output depends on browser `MediaRecorder` support; if the MIME type is unknown, it exports `.bin` rather than mislabeling the container. There is no transcoding in this version.
- Fullscreen, PWA installation, Web Share, and Wake Lock depend on browser support. In the background, the OS may suspend recording.
- There is no backend, account system, telemetry, or media upload. Scripts, settings, and key mappings stay in `localStorage`.

## Development

```sh
npm run check
npm test
```

Optional environment variables: `HOST` (default `127.0.0.1`), `PORT` (default `8080`), `BASE_PATH` (`/`, must start and end with `/`).

- [AGENTS.md](AGENTS.md) — instructions for agents and contributors
- [Architecture](docs/ARCHITECTURE.md)
- [Upstream Integration](docs/UPSTREAM.md)
- [Requirements and 14-day Roadmap](docs/ROADMAP.md)
- [Test and Sign-off Plan](docs/TEST_PLAN.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Architecture Decision Records](docs/ADR.md)

## License

Proposed license: Apache-2.0, aligned with the upstream projects. See [LICENSE](LICENSE) and [NOTICE.md](NOTICE.md) before release.
