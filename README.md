# ATHLONIQ

**Train Smart. Perform Beyond.**

ATHLONIQ is an AI-assisted sports coaching platform. Athletes book live online sessions with coaches, and computer vision supports the coach during the session. The coach stays in charge. The AI is a support tool.

This repository is an **investor-facing prototype**. It runs on one laptop, and anyone on the same Wi-Fi can use it from their phone.

> **Prototype notice.** All metrics are coach-support estimates from a single camera. They are not certified measurements, and they are not medical or injury advice. No video is uploaded or stored: pose analysis runs on the athlete's own device.

## What works today

For the full breakdown, with diagrams, specifications and evidence for each item, see **[docs/STATUS.md](docs/STATUS.md)**.
The plan for the 4 January demo is in **[docs/DEMO_SPEC.md](docs/DEMO_SPEC.md)**.

| Feature | Page | Status |
|---|---|---|
| Landing page (dark theme, lime accent) | `/` | Built |
| Solo squat session: live skeleton, rep count, knee/hip angle, torso lean, depth check, approximate bar path, per-rep report | `/squat` | Built, needs tuning on real lifters |
| Live session: coach on a laptop, athlete on a phone. The coach sees the athlete's video, skeleton and metrics, and sends notes back | `/live` | Built, tested with a scripted athlete |
| Camera-angle warnings (body not visible, front-on camera) | `/squat`, `/live` | Built |

Demo sport: **powerlifting squat, filmed side-on.**

## Quick start (Windows laptop)

### 1. Install the tools (once)

- **Node.js 20 LTS** from <https://nodejs.org>, or run `winget install OpenJS.NodeJS.LTS` in cmd.
- **Git** from <https://git-scm.com>.

Close and reopen cmd, then check:

```
node -v
npm -v
```

If you see `'npm' is not recognized as an internal or external command`, Node.js is not installed or cmd was opened before the install finished. Reopen cmd, or restart the laptop.

### 2. Get the code and start the server

```
git clone https://github.com/rvim26mba129-dot/athloniq.git
cd athloniq
npm install
npm run build
npm run serve:lan
```

The server prints the addresses to open, for example:

```
ATHLONIQ (production) running over HTTPS. Open on your phone:
  https://192.168.1.23:3443/live
```

When Windows asks about Node.js network access, tick **Private networks** and click **Allow**.

### 3. Open it on a phone

1. Connect the phone to the **same Wi-Fi** as the laptop.
2. Open the `https://…:3443` address the server printed.
3. The browser warns that the connection is not private, because the certificate is self-signed. Tap **Advanced**, then **Proceed**. You need to do this once per device.
4. Allow camera access when asked.

Phones only allow camera access over HTTPS, so this is why `serve:lan` uses HTTPS. A plain `http://` address will show the page but block the camera.

## Running a live session

1. **Coach** (laptop): open `https://<laptop-ip>:3443/live` and tap **Create room**. A 4-letter room code appears.
2. **Athlete** (phone): open the same address, enter the code, tap **Join room**, then **Start camera**.
3. Prop the phone up 2 to 3 m away at hip height, so the athlete's whole body is in frame, **side-on**.
4. The coach sees the athlete's video with the skeleton overlay, live angles, rep count and depth, and a card for each rep.
5. The coach taps a quick cue ("Chest up", "Go deeper") or types a note. It appears on the athlete's phone.

If the athlete's phone locks or drops off Wi-Fi, the coach screen shows "Connection lost" within about 7 seconds. The athlete can rejoin with the same code.

For a solo demo without a coach, open `/squat` on the phone.

## How it works

```
Athlete phone                                   Coach laptop
-------------                                   ------------
camera -> MediaPipe Pose (in browser)
       -> squat analyzer (angles, reps, depth)
       -> WebRTC video + metrics  ───────────>  video + skeleton + metrics
                                  <───────────  coach notes
                    ▲                                 ▲
                    └──── server.mjs (HTTPS + PeerJS signalling) ────┘
                          runs on the host laptop
```

- **Pose estimation:** [MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) (lite model), running in the browser on WebAssembly with GPU acceleration where available. Landmarks below 0.3 confidence are ignored.
- **Squat analysis** (`src/lib/pose/squat.ts`):
  - knee angle (hip, knee, ankle) and hip angle (shoulder, hip, knee)
  - torso lean from vertical
  - depth: hip crease at or below the knee in the image
  - reps: a state machine (standing above 160°, descent below 150°, a rep needs the knee below 125°, then a return to standing)
  - bar path: approximated from the wrist landmark
  - per-rep flags: above depth, torso lean over 55°, wrist drift over 40% of torso length
- **Live link:** WebRTC through [PeerJS](https://peerjs.com). `server.mjs` serves both the Next.js app and the signalling endpoint, so the LAN demo needs no outside server.

The pose model (`pose_landmarker_lite.task`) downloads from Google the first time the camera starts. For an offline demo, run `./scripts/fetch-model.sh` (Git Bash or WSL on Windows), or download the URL inside that script into `public/models/`, then run `npm run build` again.

## Project structure

```
server.mjs                 HTTPS server + PeerJS signalling for LAN demos
scripts/fetch-model.sh     downloads the pose model for offline use
public/wasm/               MediaPipe WebAssembly runtime
src/app/                   pages: /, /squat, /live, /live/coach, /live/athlete
src/components/
  SquatRoom.tsx            athlete camera, pose loop, metrics, report
  CoachView.tsx            coach screen: remote video, overlay, metrics, notes
src/lib/pose/squat.ts      squat analyzer (angles, reps, depth, flags)
src/lib/pose/draw.ts       skeleton and bar-path drawing
src/lib/live.ts            live-session message types and helpers
tests/analyzer.test.ts     unit tests for the analyzer
tests/e2e.mjs              browser tests (headless Firefox, fake camera)
```

## Commands

| Command | What it does |
|---|---|
| `npm run serve:lan` | HTTPS server on port 3443 for phones on the same Wi-Fi (run `npm run build` first) |
| `npm run serve:lan:dev` | Same, with hot reload for development |
| `npm run dev` | Plain HTTP dev server on `http://localhost:3000`. The camera works on this laptop only, and the live session does not work |
| `npm run test:unit` | Analyzer unit tests |
| `npm run test:e2e` | Browser tests. Needs Firefox installed and `npm run build` first |
| `npm run lint` | ESLint |

Set the `PORT` environment variable to change port 3443.

## Tests

- **Unit tests** (15) check the squat analyzer on synthetic poses: rep counting, shallow dips, depth, lean flags, the confidence gate, camera-angle warnings, reset, and the live-message helpers.
- **Browser tests** (21) start their own HTTPS server on port 3555 and drive the real pages in headless Firefox with a fake camera. They cover page loading, phone layout, room creation and joining, video and metrics reaching the coach, notes reaching the athlete, duplicate-coach handling, disconnect and rejoin, and the error shown when the pose model cannot load.

The tests cannot check pose detection on a real person, because a fake camera has no body in it. Rep counting on a real lifter needs a manual test.

## Troubleshooting

| Problem | Fix |
|---|---|
| `'npm' is not recognized` | Install Node.js 20 LTS and reopen cmd |
| Phone cannot open the page | Same Wi-Fi? Firewall prompt allowed? Guest or public Wi-Fi often blocks devices from reaching each other, so try a phone hotspot |
| "Camera needs HTTPS" | Use the `https://` address from `serve:lan`, not `http://` |
| "Could not load the pose model" | The phone has no internet, or Google storage is blocked. Put the model in `public/models/` (see How it works) |
| Coach screen stays on "Waiting for the athlete" | Check that both devices use the same room code and the same laptop address |
| "This room already has a coach open" | Close the other coach tab, or create a new room |
| Red skeleton and a warning bar | The camera cannot see the shoulder, hip, knee and ankle, or it is front-on. Turn the athlete side-on and step back |

## Known limits

- Thresholds for reps, depth and drift are starting values and need tuning against real lifts.
- Depth and bar path are 2D estimates from one camera. Camera height and angle affect them.
- Every device must accept the self-signed certificate once. For investors on their own networks, a trusted HTTPS link (Cloudflare Tunnel or a cloud host) is planned.
- Switching between the front and rear camera briefly drops the coach link while it reconnects.

## Roadmap

1. ~~Solo squat demo~~
2. ~~Coach and athlete live view~~
3. Role switcher (athlete, coach, organisation, admin), dashboards with fictional seed data, unit-economics page with labelled assumptions, demo reset
4. Trusted HTTPS link for remote investors, 5-minute demo script
5. Later: server-side pose models (RTMPose), bar and plate detection, more sports

## Licence

No licence has been chosen yet, so all rights are reserved by default. Third-party components keep their own licences: MediaPipe (Apache 2.0), PeerJS (MIT), Next.js (MIT).
