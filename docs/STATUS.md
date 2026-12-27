# ATHLONIQ prototype status

Last updated: 27 Dec 2026.

This page sorts every part of the prototype into one of four states. "Verified" means an automated test checks that exact behaviour. A feature that compiles, or that should work, is not marked verified.

| Mark | State | Meaning |
|---|---|---|
| ✅ | **Verified** | Built, and an automated test passes for it |
| 🟡 | **Built, unverified** | Code exists but has never run in the real conditions it needs (real person, real phone, real pose model) |
| ❌ | **Not built** | Planned, no code yet |
| ⚠️ | **Known issue** | Built, with a limitation or defect we know about |

## Summary

- **Works and is tested:** the HTTPS server, the room system, the coach screen (video, overlay, metrics, rep cards), coach notes, disconnect and rejoin, the phone layout, and the squat maths on synthetic poses.
- **The biggest gap:** the real pose model has **never run**. The test server cannot download it, because Google storage is blocked there. Everything from "camera frame" to "landmarks" is therefore unverified. That includes the athlete phone's own connection to the coach, which only starts after the model loads.
- **Missing for a "live online session":** there is no audio, and the athlete cannot see the coach. The coach can only send typed notes.
- **Not built yet:** everything outside the squat demo. That means the public pages, portals and dashboards, role switcher, bookings, payments, data storage, economics page and a trusted HTTPS link for remote investors.

## Diagram 1: system and what works

```mermaid
flowchart LR
    classDef ok fill:#1f6f2b,stroke:#c6ff00,color:#fff
    classDef built fill:#7a5c00,stroke:#ffd54a,color:#fff
    classDef none fill:#3a3a3a,stroke:#888,color:#bbb,stroke-dasharray: 4 3
    classDef issue fill:#7a1f1f,stroke:#ff6b6b,color:#fff

    subgraph PHONE["Athlete phone (browser)"]
        CAM["Camera access<br/>getUserMedia"]
        MODEL["Pose model download<br/>pose_landmarker_lite.task"]
        POSE["MediaPipe Pose<br/>landmarks per frame"]
        ANA["Squat analyzer<br/>angles, reps, depth, flags"]
        AUI["Athlete screen<br/>overlay, metrics, report"]
        ALINK["Athlete live link<br/>sends video + metrics"]
        MIC["Microphone / audio"]
    end

    subgraph HOST["Host laptop"]
        SRV["server.mjs<br/>HTTPS, self-signed cert"]
        SIG["PeerJS signalling<br/>/peerjs"]
        PAGES["Next.js pages"]
        DB["Database / seed data"]
    end

    subgraph COACH["Coach laptop (browser)"]
        CV["Coach screen<br/>video, overlay, metrics, rep cards"]
        NOTES["Coach notes<br/>quick cues + typed"]
        CCAM["Coach camera to athlete"]
    end

    CAM --> POSE
    MODEL --> POSE
    POSE --> ANA --> AUI
    ANA --> ALINK
    ALINK -- "WebRTC video + data" --> CV
    NOTES -- "data channel" --> AUI
    PHONE -. "join room" .-> SIG
    COACH -. "open room" .-> SIG
    SRV --- SIG
    SRV --- PAGES

    class CV,NOTES,SRV,SIG,PAGES,ANA ok
    class CAM,AUI,ALINK built
    class MODEL,POSE issue
    class MIC,DB,CCAM none
```

Green: verified. Amber: built, unverified. Red: blocked or known issue. Grey dashed: not built.

The pose model and pose detection are shown red because they have never run anywhere yet. The code is there, but no test environment could load the model.

## Diagram 2: live session flow

```mermaid
flowchart TD
    classDef ok fill:#1f6f2b,stroke:#c6ff00,color:#fff
    classDef built fill:#7a5c00,stroke:#ffd54a,color:#fff
    classDef none fill:#3a3a3a,stroke:#888,color:#bbb,stroke-dasharray: 4 3
    classDef issue fill:#7a1f1f,stroke:#ff6b6b,color:#fff

    A["Coach: Create room<br/>4-letter code shown"] --> B["Coach waits<br/>note buttons disabled"]
    C["Athlete: enter code<br/>Join room"] --> D["Athlete: Start camera"]
    D --> E["Load pose model<br/>(20 s timeout)"]
    E -- "fails" --> F["Clear error shown<br/>camera released"]
    E -- "loads" --> G["Pose loop runs<br/>on the phone"]
    G --> H["Athlete connects to coach<br/>video + metrics"]
    B --> I["Coach sees video,<br/>skeleton, metrics, reps"]
    H --> I
    I --> J["Coach sends note<br/>banner on phone"]
    I --> K["Athlete leaves cleanly<br/>coach back to waiting"]
    I --> L["Phone locks or Wi-Fi drops<br/>'Connection lost' after 7 s"]
    K --> M["Athlete rejoins<br/>same code"]
    L --> M
    M --> I
    I --> N["Voice call"]
    I --> O["Save session report"]

    class A,B,C,F,I,J,K,M ok
    class D,H,L built
    class E,G issue
    class N,O none
```

The coach side of this flow is tested with a **scripted athlete**: a test peer that speaks the same protocol as the phone app. The real athlete page has not completed this flow, because it connects only after the pose model loads (steps E, G and H).

## Diagram 3: product scope

```mermaid
flowchart LR
    classDef ok fill:#1f6f2b,stroke:#c6ff00,color:#fff
    classDef built fill:#7a5c00,stroke:#ffd54a,color:#fff
    classDef none fill:#3a3a3a,stroke:#888,color:#bbb,stroke-dasharray: 4 3

    ROOT["ATHLONIQ prototype"]
    ROOT --> PUB["Public pages"]
    ROOT --> SES["Sessions"]
    ROOT --> POR["Portals"]
    ROOT --> BIZ["Investor extras"]

    PUB --> P1["Home"]
    PUB --> P4["Find a Coach,<br/>Coach Profile"]
    PUB --> P2["Sports, How It Works,<br/>AI Performance, Corporate,<br/>Institutions, About, Contact"]
    PUB --> P3["Login / Register"]

    SES --> S1["Solo squat /squat"]
    SES --> S2["Live coach + athlete /live<br/>(coach side tested)"]
    SES --> S3["Booking + simulated payment"]
    SES --> S4["Other lifts and sports"]

    POR --> R1["Athlete, coach, organisation,<br/>admin dashboards (placeholders)"]
    POR --> R2["Role switcher"]

    BIZ --> B1["Unit-economics page"]
    BIZ --> B2["Demo reset"]
    BIZ --> B3["Trusted HTTPS link<br/>for remote investors"]
    BIZ --> B4["5-minute demo script"]

    class P1,P4,S3,R2 ok
    class S1,S2 built
    class P2,P3,S4,R1,B1,B2,B3,B4 none
```

## Specifications by area

Each row gives the behaviour, its state and the evidence. Test IDs: `U` is `tests/analyzer.test.ts`, and `E` is `tests/e2e.mjs`.

### 1. Server and network

| ID | Behaviour | State | Evidence |
|---|---|---|---|
| N1 | `npm run serve:lan` serves every page over HTTPS on port 3443 (override with `PORT`) | ✅ | E: "HTTPS pages return 200" |
| N2 | Generates a self-signed certificate that covers `localhost` and every LAN IPv4 address, and reuses it until the IPs change | 🟡 | Runs on Linux. Not yet run on the Windows laptop |
| N3 | Prints the phone address for each network interface at start-up | ✅ | Seen in server output |
| N4 | WebRTC signalling at `/peerjs` relays messages between peers | ✅ | E: "signalling relays between two peers over WSS" |
| N5 | A second client with the same peer ID is refused | ✅ | E: "duplicate peer id is rejected" |
| N6 | Phones on the same Wi-Fi reach the laptop | 🟡 | Depends on the Windows firewall and router isolation. Not tested |

### 2. Pages and layout

| ID | Behaviour | State | Evidence |
|---|---|---|---|
| L1 | Home page shows "Train with experts. Improve with intelligence.", the coach-support disclaimer, and a link to `/squat` | ✅ | E: "landing page shows tagline and demo link" |
| L2 | Dark theme: near-black background (#0a0a0a), light text, lime accent (#c6ff00) | ✅ | E: "dark theme applied" |
| L3 | At phone size (390×844) no page scrolls sideways | ✅ | E: two "mobile" tests |
| L4 | The Start button is always on screen and at least 44 px tall | ✅ | E: "mobile 390x844 …" |
| L5 | Looks and behaves correctly in Safari on iPhone and in Chrome on Android | 🟡 | Only tested in desktop Firefox (headless) |

### 3. Pose detection (athlete phone)

| ID | Behaviour | State | Evidence |
|---|---|---|---|
| P1 | Opens the front or rear camera after permission | ✅ | E: fake camera stream opened |
| P2 | Downloads the pose model from `public/models/`, then from Google, giving up after 20 s per source | ⚠️ | Timeout and error path tested (E: "model failure is shown cleanly"). The **successful** download has never happened |
| P3 | Runs MediaPipe Pose on every frame, using the GPU and falling back to the CPU | ⚠️ | **Never run.** Needs a device that can load the model |
| P4 | Draws the skeleton (lime when OK, red when the view is bad) and the white wrist trail | ✅ / 🟡 | Drawing verified on the coach screen with test landmarks. Not seen on a real person |
| P5 | Keeps the phone screen awake during a set | 🟡 | Uses the Wake Lock API. Not tested |
| P6 | Front/rear camera switch | ⚠️ | Built. Drops the coach link briefly while it reconnects. Not tested |

### 4. Squat analysis (`src/lib/pose/squat.ts`)

All rows are checked on **synthetic** poses. None has been checked against a real lifter.

| ID | Behaviour | State | Evidence |
|---|---|---|---|
| A1 | Knee angle (hip, knee, ankle) and hip angle (shoulder, hip, knee) | ✅ | U: "angle(): known geometry" |
| A2 | Torso lean from vertical | ✅ | U: "torsoLean()" |
| A3 | Rep = knee below 150° (descent starts), below 125° (counts as a rep), above 160° (back to standing) | ✅ | U: "counts 3 full reps", "shallow dip", "incomplete rep" |
| A4 | Standing jitter does not count as reps | ✅ | U: "standing still with small jitter" |
| A5 | Depth = hip at or below the knee in the image. An above-depth rep counts but is flagged | ✅ | U: "above-parallel rep" |
| A6 | Flags: above depth, torso lean over 55°, wrist drift over 40% of torso length | ✅ | U: "high torso lean is flagged", "counts 3 full reps" |
| A7 | Ignores landmarks below 0.3 confidence and warns "must all be visible" | ✅ | U: "confidence gate" |
| A8 | Warns when the camera is front-on | ✅ | U: "front-on camera is warned about" |
| A9 | Uses whichever side of the body is more visible | ✅ | U: "picks the visible side" |
| A10 | Thresholds give accurate counts and depth calls on real lifters | 🟡 | **Untested.** Values are starting guesses |
| A11 | Bar path from the wrist approximates the real bar path | 🟡 | Rough by design. Real bar tracking needs a trained detector (roadmap) |

### 5. Live session

| ID | Behaviour | State | Evidence |
|---|---|---|---|
| S1 | Create room gives a random 4-character code (no 0, O, 1 or I) | ✅ | E: "coach: Create room …", U: "live helpers" |
| S2 | Join stays disabled until 4 characters are typed, and the code is uppercased | ✅ | E: "athlete join form" |
| S3 | Coach sees the athlete's live video | ✅ | E: "athlete connects: coach shows connected + live video" (scripted athlete) |
| S4 | Coach sees knee, hip, lean, reps, depth and phase, about 15 updates a second | ✅ | E: "telemetry shows on coach" |
| S5 | Coach sees the skeleton over the video, and a warning bar when the athlete's view is bad | ✅ | E: "telemetry …", "red overlay + warning banner" |
| S6 | Coach sees a card for each rep with depth and flags | ✅ | E: "rep list renders with depth and flags" |
| S7 | Coach quick cues and typed notes reach the athlete. Empty notes are not sent | ✅ | E: "coach quick note and typed note …", "empty note is not sent" |
| S8 | Note appears as a lime banner on the athlete's phone, and a tap dismisses it | 🟡 | Banner code exists. The real athlete page has not received a note |
| S9 | Second coach in the same room gets "This room already has a coach open" | ✅ | E: "second coach in the same room …" |
| S10 | Athlete leaves: coach returns to "Waiting for the athlete" | ✅ | E: "athlete disconnect returns coach to waiting" |
| S11 | Athlete rejoins with the same code | ✅ | E: "athlete can rejoin the same room" |
| S12 | Phone vanishes without closing (lock, Wi-Fi drop): coach shows "Connection lost" after 7 s of silence | 🟡 | Heartbeat and watchdog built. No test covers this case |
| S13 | Real athlete page (`/live/athlete`) connects and streams to the coach | 🟡 | **Never completed.** It connects only after the pose model loads |
| S14 | Failed athlete start never shows the coach as connected | ✅ | E: "failed athlete start never shows the coach as connected" |
| S15 | Voice between coach and athlete | ❌ | Camera is opened with `audio: false` |
| S16 | Athlete sees the coach's video | ❌ | Coach answers the call without sending a stream |
| S17 | Session report is saved or exported | ❌ | Report lives in memory and is lost on refresh |

### 6. Marketplace and roles (added 27 Dec)

| ID | Behaviour | State | Evidence |
|---|---|---|---|
| M1 | Header on every page: logo, navigation, role switcher. On phones a menu button opens the navigation | ✅ | E: "every page shows the header logo …", "mobile: header menu opens …" |
| M2 | Footer badge on every page: "Prototype · fictional data · AI output is a coach-support estimate" | ✅ | E: "every page shows … footer badge" |
| M3 | Find a Coach lists 6 fictional coaches across 5 sports, prices in USD, "Fictional" badge on each | ✅ | E: "Find a Coach lists 6 fictional coaches with USD prices" |
| M4 | Filter by sport, and toggle 30 or 60 minute prices | ✅ | E: "sport filter and 30/60 toggle work" |
| M5 | Coach profile: bio, specialties, prices, sample reviews, live AI note for powerlifting coaches | ✅ | E: "coach profile shows bio, prices …" |
| M6 | Booking: pick length and one of 9 slots over the next 3 days, confirm with "Payment simulated", saved in the browser | ✅ | E: "booking: pick slot, confirm …", "booking survives a page reload" |
| M7 | Role switcher (Athlete, Coach, Organisation, Admin) opens that dashboard and remembers the choice | ✅ | E: "role switcher changes dashboard and remembers the role" |

### 7. Not built yet

| ID | Item |
|---|---|
| X1 | Public pages: Sports, How It Works, AI Performance, Corporate, Institutions, About, Contact |
| X2 | Login / Register |
| X3 | Full athlete, coach, organisation and admin dashboards (placeholders exist; the athlete one lists bookings) |
| X4 | Seed data for athlete history and organisations |
| X6 | Unit-economics page with a commission slider and labelled assumptions |
| X7 | Demo reset button |
| X8 | Trusted HTTPS link for investors on other networks (Cloudflare Tunnel or a cloud host) |
| X9 | 5-minute demo script |
| X10 | Other lifts and sports |

### 8. Known issues

| ID | Issue | Impact |
|---|---|---|
| K1 | The pose model cannot be downloaded on the development server (Google storage blocked) | Real detection is untested. Phones with normal internet should not be affected |
| K2 | Each device must accept the self-signed certificate warning once | Friction for investors. Fixed by X8 |
| K3 | `npm audit` reports 6 vulnerable dependencies (1 critical) | Not reviewed yet. Acceptable for a LAN demo, not for public hosting |
| K4 | `public/wasm/` includes the unused `mask_tracker` files (about 37 MB of 63 MB) | Larger clone. No runtime effect |
| K5 | Tests run only in desktop Firefox | Safari and Chrome on phones are untested (L5) |

## What to test by hand next

These checks would move the most important amber and red items to green. Each needs a real phone and a person.

1. **Pose on a real body (P2, P3, A10).** Open `/squat` on a phone with normal internet. Do 5 squats side-on: 3 to full depth and 2 shallow. Expected: 5 reps counted, depth shown on 3 of them.
2. **Real live session (S8, S13).** Coach on the laptop at `/live`, athlete on the phone. Do 3 reps. Expected: the coach sees the video and skeleton, and the rep count reaches 3. Send "Chest up", and the phone shows the banner.
3. **Dropped connection (S12).** During a live session, turn off the phone's Wi-Fi. Expected: the coach shows "Connection lost" within about 7 s, and rejoining works once Wi-Fi is back.
4. **Phone browsers (L5).** Repeat test 1 on an iPhone (Safari) and an Android phone (Chrome).
5. **Windows host (N2, N6).** Run `serve:lan` on the Windows laptop, and open it from a phone on the same Wi-Fi.

## How to re-run the automated tests

```bash
npm run test:unit                  # 15 analyzer tests
npm run build && npm run test:e2e  # 30 browser tests, needs Firefox
```

Last run: 15/15 unit and 30/30 browser tests passed.
