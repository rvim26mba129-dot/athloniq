# ATHLONIQ prototype

Investor-facing PoC. Phase 1: single-user powerlifting squat demo (side-on camera).
Pose runs in the browser with MediaPipe Pose. No video is uploaded or stored.

## Run
```bash
nvm use 20
npm install
./scripts/fetch-model.sh   # needs access to storage.googleapis.com; otherwise the browser fetches it at runtime
npm run dev                # http://localhost:3000/squat
```
Camera access needs `localhost` or HTTPS. For other devices use a tunnel (Cloudflare Tunnel, ngrok) or mkcert.

## Live coach + athlete (LAN)
```bash
npm install && npm run build && npm run serve:lan
```
- Coach (laptop): open `https://<laptop-ip>:3443/live`, tap **Create room**. Note the 4-letter code.
- Athlete (phone, same Wi-Fi): open the same address, enter the code, tap **Start camera**.
- The athlete's phone does the pose analysis and streams video plus metrics to the coach (WebRTC). The coach sends notes back.
- WebRTC signalling is served by `server.mjs` itself (PeerJS), so no internet is needed apart from the first model download.
- Accept the self-signed certificate warning on each device once. Windows: allow Node.js through the firewall (private networks).
- `npm run dev` (plain HTTP) works for layout work on `localhost` only. Live view needs `serve:lan`.

## Tests
```bash
npm run test:unit   # squat analyzer + live helpers (synthetic poses)
npm run build && npm run test:e2e   # headless Firefox with fake camera; needs Firefox installed
```
The e2e suite starts its own HTTPS server on port 3555 and drives the real pages, using a scripted athlete peer for the live view.
It cannot run real pose detection (no real body in a fake camera), so rep counting on a person still needs a manual test.

## Notes
- Analysis logic: `src/lib/pose/squat.ts`. UI: `src/components/SquatRoom.tsx`.
- Outputs are coach-support estimates, not certified measurement or medical advice.
- Fictional data only. Payments (later phases) are mocked.

## Roadmap
1. Squat demo (done, untested on a real camera)
2. Coach/athlete live view (WebRTC): built, needs a real two-device test
3. Role switcher, dashboards, unit-economics page, demo reset
4. Tunnel/HTTPS guide and 5-minute demo script
