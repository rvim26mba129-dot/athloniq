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

## Notes
- Analysis logic: `src/lib/pose/squat.ts`. UI: `src/components/SquatRoom.tsx`.
- Outputs are coach-support estimates, not certified measurement or medical advice.
- Fictional data only. Payments (later phases) are mocked.

## Roadmap
1. Squat demo (done, untested on a real camera)
2. Coach/athlete two-tab live view (WebRTC)
3. Role switcher, dashboards, unit-economics page, demo reset
4. Tunnel/HTTPS guide and 5-minute demo script
