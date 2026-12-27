# ATHLONIQ demo specification

**Event:** investor and incubator demo, 4 January 2027
**Audience:** lecturers and industry investors, in an incubation room with a projector
**Format:** 5-minute live demo, then questions
**Target markets:** USA, Europe and Australia. All prices are in US dollars (USD).
**People:** Krishna plays the coach (laptop on the projector). A teammate plays the athlete (prepared demo phone), squatting with a stick.

This document says what the demo must show, in what order, and how we check each part works. [STATUS.md](STATUS.md) tracks what is built today.

## 1. Decisions

| # | Decision | Source |
|---|---|---|
| D1 | Athlete squats with a stick (broomstick or PVC pipe), side-on to the phone | Agreed |
| D2 | Krishna is the coach on the laptop. A teammate is the athlete on the phone | Agreed |
| D3 | No voice. Coach cues are text banners on the phone | Agreed |
| D4 | Backup "demo mode" replays a built-in recorded squat, labelled "Recorded sample" | Agreed |
| D5 | One prepared demo phone. Investors try it after the demo | Agreed |
| D6 | The pose model is bundled on the laptop, so the demo needs no internet | Agreed (laptop must download it once) |
| D7 | Network: venue Wi-Fi first, phone hotspot as fallback | Agreed |
| D8 | Build Find a Coach with fictional coaches, the athlete dashboard, the unit-economics page and the role switcher | Agreed |
| D9 | Build **all** public pages. **Corporate and Institutions are key pitch points** and get the most depth | Agreed |
| D10 | All prices in USD, for the USA, Europe and Australia. Economics figures are illustrative and labelled "Assumption" | Agreed |
| D11 | Text logo "ATHLONIQ" in lime. No external brand guide | Agreed |
| D12 | AI output is always labelled "coach-support estimate". No accuracy figures anywhere | Agreed |

## 2. Demo storyline (5 minutes)

The laptop drives the projector throughout. The coach screen is the centre of the demo.

| Time | Screen (laptop on projector) | What happens | What the audience should take away |
|---|---|---|---|
| 0:00–0:30 | **Home** | Tagline, the problem (good coaching is scarce and hard to measure remotely), the three audiences: athletes, corporates, institutions | What ATHLONIQ is |
| 0:30–1:00 | **Find a Coach → Coach profile** | Filter by sport (powerlifting), open a fictional coach, tap **Book session** (mock, no payment) | It's a marketplace with real coaches at the centre |
| 1:00–2:45 | **Live session (coach view)** | Teammate squats with the stick. The projector shows the live video, skeleton, rep count and depth. Coach taps "Go deeper", and the phone shows the banner. After 3 to 5 reps, coach taps **End set** | The AI supports the coach live, with no uploads |
| 2:45–3:15 | **Session report → Athlete dashboard** | The set just recorded appears in the athlete's history and progress chart | Sessions build into measurable progress |
| 3:15–4:15 | **Role switcher → Corporate, Institutions, Organisation dashboard** | Switch to Organisation. Show a corporate wellness programme and a college sports programme: participation, sessions, progress across members | The B2B story (key pitch point) |
| 4:15–4:45 | **Unit economics** | Move the commission and price sliders. Revenue per session and per month update | How the business makes money (labelled assumptions) |
| 4:45–5:00 | **Home or closing slide** | "Train Smart. Perform Beyond." | Close |

**Fallback:** if the live camera or network fails at 1:00, the coach taps **Demo mode**. The same coach screen replays the recorded squat with a "Recorded sample" badge, and the storyline continues unchanged.

## 3. Screen requirements

Every screen must meet the general requirements in section 4. IDs are used in the acceptance checks.

### 3.1 Public pages

| ID | Page | Must show |
|---|---|---|
| PB1 | **Home** `/` | Hero "Train with experts. Improve with intelligence.", the problem, how it works in 3 steps, the three audiences (Athletes, Corporate, Institutions) with links, sports covered, CTA to Find a Coach |
| PB2 | **Sports** `/sports` | Cricket, badminton, powerlifting, yoga, tennis. Powerlifting marked "Live AI demo". The others marked "Coming soon" |
| PB3 | **Find a Coach** `/coaches` | 6 fictional coaches (see 3.5). Filter by sport and session length (30 or 60 min). Each card: name, sport, rating, price, "Fictional" badge |
| PB4 | **Coach profile** `/coaches/[id]` | Bio, sports, experience, price for 30 and 60 min, sample reviews, available slots, **Book session** (mock confirmation screen, no payment, labelled "Payment simulated") |
| PB5 | **How It Works** `/how-it-works` | Book, train live, get a report, track progress. Note that no video is uploaded |
| PB6 | **AI Performance** `/ai` | What the AI measures for the squat (knee and hip angle, torso lean, depth, reps, bar-path estimate), what it does not do (no medical or injury diagnosis), and the roadmap for other sports |
| PB7 | **Corporate** `/corporate` | *Key page.* Employee wellness programme: problem, offer (group and 1:1 sessions, participation reports), sample packages with illustrative USD prices, a sample organisation dashboard preview, CTA "Request a pilot" |
| PB8 | **Institutions** `/institutions` | *Key page.* Schools, colleges and academies: access to specialist coaches, student progress tracking, coach-side tools, sample packages in USD, dashboard preview, CTA "Request a pilot" |
| PB9 | **About** `/about` | Mission, the coach-first principle, stage ("prototype, validating with pilots"). No invented team, funding or customers |
| PB10 | **Contact** `/contact` | Form (name, email, organisation type, message). Submitting shows "Thanks, this is a demo, nothing was sent" |
| PB11 | **Login / Register** `/login` | Mock sign-in. Any input continues, then the user picks a role. Labelled "Demo login" |

### 3.2 Live session

| ID | Requirement |
|---|---|
| LS1 | Everything in [STATUS.md](STATUS.md) section 5 stays working |
| LS2 | **Projector layout:** the coach view is legible from the back of a room at 1280×720. Rep count at least 64 px, metrics at least 28 px |
| LS3 | **End set** saves the set (reps, depth count, per-rep details, date, coach, athlete) to the laptop and opens the session report |
| LS4 | The session report has a **View in athlete dashboard** button |
| LS5 | **Demo mode** button on the coach view. It replays a bundled squat clip with precomputed landmarks through the same coach screen, and shows a "Recorded sample" badge at all times |
| LS6 | Demo mode works with no network and no phone |
| LS7 | The pose model loads from the laptop (`public/models/`), with no Google download during the demo |
| LS8 | A **stick mode** is on by default: bar path uses the midpoint of both wrists, and the trail is labelled "stick path" |

### 3.3 Dashboards and role switcher

| ID | Requirement |
|---|---|
| RS1 | A role switcher in the header: Athlete, Coach, Organisation, Admin. It changes the dashboard instantly. No password |
| AD1 | **Athlete dashboard** `/dashboard/athlete`: upcoming booking, session history (seed sessions plus any live sets), progress chart (depth-hit rate and reps over time), latest coach notes |
| CD1 | **Coach dashboard** `/dashboard/coach`: today's sessions, athlete list, earnings this month (fictional), button to start a live session |
| OD1 | **Organisation dashboard** `/dashboard/org`, with a toggle between **Corporate** (fictional company, employees enrolled, participation rate, sessions this month, sports mix) and **Institution** (fictional college, students, teams, coaches assigned, progress by team) |
| AM1 | **Admin dashboard** `/dashboard/admin`: coach applications to approve (fictional), sessions today, platform revenue (from the economics assumptions), and the **Demo reset** button |
| DR1 | **Demo reset** clears live sets saved on the laptop and restores the seed data. It asks for confirmation first |

### 3.4 Unit economics `/economics`

| ID | Requirement |
|---|---|
| UE1 | Sliders: session price ($), commission %, sessions per athlete per month, active athletes, AI subscription price and uptake %, B2B contracts and price per contract |
| UE2 | Outputs update instantly: revenue per session, monthly marketplace revenue, monthly AI subscription revenue, monthly B2B revenue, total, and coach payout per session |
| UE3 | Each input is labelled "Assumption". A visible note says the figures are illustrative and not forecasts |
| UE4 | Default values (illustrative): $50 per 60-minute session, 15% commission, 4 sessions per athlete per month, 200 athletes, $9.99 a month for AI with 20% uptake, 3 B2B contracts at $2,000 a month |

### 3.5 Seed data

| ID | Requirement |
|---|---|
| SD1 | 6 coaches covering all 5 sports (2 in powerlifting). international names from the USA, UK, Europe and Australia that are clearly fictional, prices in USD, initials avatars (no stock photos of real people), and a "Fictional" badge everywhere |
| SD2 | 1 athlete (the teammate's demo profile) with 6 past sessions over 6 weeks showing gradual improvement |
| SD3 | 1 fictional company and 1 fictional college for the organisation dashboard, set in the target markets |
| SD4 | Stored in code and in the laptop browser (localStorage). No database |

## 4. General requirements

| ID | Requirement |
|---|---|
| G1 | Dark theme (near-black, charcoal, white text, lime #c6ff00) on every page |
| G2 | A small "Prototype · fictional data" badge in the footer of every page |
| G3 | AI numbers are always labelled "coach-support estimate" (D12) |
| G4 | No invented claims: no accuracy figures, customers, funding, team size or partnerships |
| G5 | Every page works at phone size (390×844) and on the projector (1280×720) |
| G6 | Every page works with no internet once the server is running |
| G7 | No page takes longer than 2 seconds to load on the laptop |

## 5. Venue and network

| ID | Requirement |
|---|---|
| V1 | Venue Wi-Fi first. If the phone can't load the page within 1 minute, switch both devices to the phone hotspot |
| V2 | The certificate covers the laptop's IP on each network. The demo phone must accept the certificate warning **once on each network**, so rehearse on both venue Wi-Fi and the hotspot |
| V3 | The server prints the current address in large text on the coach screen, so the athlete phone can be pointed at it quickly |
| V4 | If neither network works, use demo mode (LS5) |

## 6. Acceptance checks

These must all pass at the dress rehearsal (by 3 January).

| # | Check | Covers |
|---|---|---|
| T1 | Run the full storyline in under 5 minutes, live, on venue Wi-Fi | Section 2 |
| T2 | Repeat T1 on the phone hotspot | V1, V2 |
| T3 | Repeat T1 in demo mode with Wi-Fi turned off on the laptop | LS5, LS6, G6 |
| T4 | 5 stick squats (3 deep, 2 shallow) give 5 reps, with depth on 3 | Pose on a real body |
| T5 | The coach screen is readable from the back of the room on the projector | LS2 |
| T6 | After End set, the set appears in the athlete dashboard | LS3, AD1 |
| T7 | Demo reset restores seed data | DR1 |
| T8 | Every public page opens from the navigation with no errors | PB1–PB11 |
| T9 | Automated tests pass (`npm test`) | Regression |

## 7. Build plan

| Day | Work |
|---|---|
| 28 Dec | Shared layout and navigation, seed data, role switcher, Find a Coach and coach profile with mock booking |
| 29 Dec | Corporate, Institutions, and the other public pages |
| 30 Dec | Athlete, coach, organisation and admin dashboards. Demo reset |
| 31 Dec | Unit economics. Session saving and report link. Projector layout. Stick mode |
| 1 Jan | Demo mode (record a clip on the demo phone, precompute landmarks). Model bundling on the laptop |
| 2 Jan | First real-device test (T4–T6) and threshold tuning. Bug fixes |
| 3 Jan | Dress rehearsal (T1–T9) on venue Wi-Fi and hotspot. Freeze the code |
| 4 Jan | Demo |

**Needs from the team:**
- 1 Jan: a 10-second side-on clip of the teammate doing 3 stick squats, recorded on the demo phone.
- Before 2 Jan: run the model download on the laptop once.
