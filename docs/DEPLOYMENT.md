# Deployment

## Local
Node.js 24: `npm start`, open `http://localhost:8080`. No `npm install` needed. Camera access requires HTTPS or `localhost`. A computer's plain HTTP LAN address accessed from a smartphone is not `localhost` on the phone.

Test with a subpath prefix:
```sh
BASE_PATH=/teleprompter/ PORT=8080 npm start
```
Open `http://localhost:8080/teleprompter/`.

## Static production (preferred)
Aligned with `apps.maiaplatform.org`:
- Public artifact: contents of `www/` at `/srv/maia/apps/teleprompter/`
- URL: `https://apps.maiaplatform.org/teleprompter/`
- Existing Nginx handles TLS (or Edge forwards the route). Do not modify other apps.
- Place `deploy/teleprompter.nginx.conf` inside the existing server block. Verify the active root matches `/srv/maia/apps`. Apply only after checking permissions and includes.
- Use `rsync -av www/ /srv/maia/apps/teleprompter/` (run `--dry-run` first; avoid `--delete` by default).
- `sudo nginx -t && sudo systemctl reload nginx`
- Verify MIME types for `.js`, `manifest.webmanifest`, service worker, HTTPS, CSP, `Permissions-Policy`, PWA install, and offline mode.

Production Nginx must map `.webmanifest` to `application/manifest+json`; add it to `mime.types` or configure locally while preserving other file types. Do not enable COOP/COEP by default: it may affect integration and is not required for the overlay or RNNoise single-threaded WASM.

## Alternative with Node + systemd
`deploy/maia-teleprompter.service` references `/opt/maia-teleprompter` and `127.0.0.1:8087`, `BASE_PATH=/teleprompter/`. Create a non-login service user/group, copy the repo read-only, adjust the Node path, install the unit, and start it. Configure Nginx: `location /teleprompter/ { proxy_pass http://127.0.0.1:8087; }` (without a trailing slash on `proxy_pass` to preserve the prefix), with TLS at the proxy. Do not mix `alias` and `proxy_pass`.

## Maia Edge
Prefer static Nginx: sync `www/` to the existing service route, expose only `/teleprompter/` over HTTPS, preserve `Host`/origin, and never forward camera/microphone streams over the network. Do not alter Edge routes or credentials without access and authorization. For on-prem deployments, the browser must still trust the TLS certificate. Camera/mic capture is always local to the device.

## PWA updates
Bump `CACHE` in `sw.js` and `version` in `package.json` whenever assets change. The service worker installs the asset set and activates when old tabs close; do not force `skipWaiting` during an active recording. Test initial install, online/offline reload, updates, and isolation from sibling apps. Never wipe user storage automatically during an update. On rollback, restore versioned files and rotate the cache name; ask users to close and reopen rather than updating mid-take.
