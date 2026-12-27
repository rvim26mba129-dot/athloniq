// End-to-end tests in headless Firefox with a fake camera. Run: npm run build && npm run test:e2e
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { Builder, By, until } from "selenium-webdriver";
import firefox from "selenium-webdriver/firefox.js";
import WebSocket from "ws";

const PORT = 3555;
const BASE = `https://localhost:${PORT}`;
const peerBundle = readFileSync("node_modules/peerjs/dist/peerjs.min.js", "utf8");

const results = [];
async function test(name, fn) {
  try { await fn(); results.push([true, name]); console.log("  PASS", name); }
  catch (e) { results.push([false, name, e]); console.log("  FAIL", name, "\n      ", String(e.message ?? e).split("\n")[0]); }
}
const ok = (c, m) => { if (!c) throw new Error(m); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(fn, ms = 15000, what = "condition") {
  const end = Date.now() + ms; let last;
  while (Date.now() < end) { try { last = await fn(); if (last) return last; } catch (e) { last = e; } await sleep(250); }
  throw new Error(`timeout waiting for ${what}${last instanceof Error ? ": " + last.message : ""}`);
}

// ---- start server
const server = spawn("node", ["server.mjs"], { env: { ...process.env, PORT: String(PORT) }, stdio: ["ignore", "pipe", "pipe"] });
let serverLog = ""; server.stdout.on("data", (d) => (serverLog += d)); server.stderr.on("data", (d) => (serverLog += d));
await waitFor(() => serverLog.includes("running over HTTPS"), 60000, "server start");

const opts = new firefox.Options().addArguments("-headless").setAcceptInsecureCerts(true)
  .setPreference("media.navigator.streams.fake", true)
  .setPreference("media.navigator.permission.disabled", true);
const d = await new Builder().forBrowser("firefox").setFirefoxOptions(opts).build();
const text = () => d.executeScript("return document.body.innerText");
const has = async (s) => (await text()).includes(s);

// Scripted athlete: same protocol as the real phone app (PeerJS call + JSON data channel).
async function startFakeAthlete(room) {
  await d.get(`${BASE}/live`); // same origin
  await d.executeScript(peerBundle);
  return d.executeAsyncScript(function (room, done) {
    (async () => {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      const peer = new window.Peer(`athloniq-${room}-athlete`, { host: location.hostname, port: Number(location.port), path: "/peerjs", secure: true });
      window.__notes = [];
      window.__peer = peer;
      peer.on("error", (e) => done("error:" + e.type));
      peer.on("open", () => {
        const coach = `athloniq-${room}-coach`;
        const conn = peer.connect(coach, { serialization: "json", reliable: true });
        conn.on("open", () => { window.__conn = conn; peer.call(coach, stream); setInterval(() => conn.open && conn.send({ t: "ping" }), 2000); done("connected"); });
        conn.on("data", (m) => window.__notes.push(m));
      });
    })().catch((e) => done("error:" + e.message));
  }, room);
}
const sendFromAthlete = (msg) => d.executeScript((m) => window.__conn.send(m), msg);
const syntheticLm = () => {
  const pts = Array.from({ length: 33 }, () => [0.5, 0.5, 0.9]);
  Object.assign(pts, { 11: [0.45, 0.35, 0.9], 12: [0.45, 0.35, 0.9], 23: [0.5, 0.6, 0.9], 24: [0.5, 0.6, 0.9], 25: [0.6, 0.6, 0.9], 26: [0.6, 0.6, 0.9], 27: [0.5, 0.85, 0.9], 28: [0.5, 0.85, 0.9], 15: [0.45, 0.45, 0.9], 16: [0.45, 0.45, 0.9] });
  return pts.flat();
};

try {
  console.log("Server / HTTP");
  await test("HTTPS pages return 200", async () => {
    await d.get(BASE + "/live"); // same origin, so the browser can fetch with the accepted cert
    for (const p of ["/", "/squat", "/live", "/live/coach?room=ABCD", "/live/athlete?room=ABCD", "/wasm/vision_wasm_internal.wasm", "/peerjs/"]) {
      const code = await d.executeAsyncScript((u, done) => fetch(u).then((r) => done(r.status)).catch((e) => done("err " + e)), p);
      ok(code === 200, `${p} -> ${code}`);
    }
  });
  await test("signalling relays between two peers over WSS", async () => {
    const mk = (id) => new Promise((res, rej) => { const w = new WebSocket(`wss://localhost:${PORT}/peerjs/peerjs?key=peerjs&id=${id}&token=${id}t`, { rejectUnauthorized: false }); w.once("message", (m) => (JSON.parse(m).type === "OPEN" ? res(w) : rej(new Error("no OPEN")))); w.on("error", rej); });
    const a = await mk("wsA"), b = await mk("wsB");
    const got = new Promise((res) => b.on("message", (m) => { const j = JSON.parse(m); if (j.type === "OFFER") res(j); }));
    a.send(JSON.stringify({ type: "OFFER", dst: "wsB", payload: { x: 1 } }));
    const j = await Promise.race([got, sleep(4000).then(() => null)]);
    ok(j && j.src === "wsA", "OFFER not relayed");
    a.close(); b.close();
  });
  await test("duplicate peer id is rejected", async () => {
    const mk = (id, tok) => new Promise((res) => { const w = new WebSocket(`wss://localhost:${PORT}/peerjs/peerjs?key=peerjs&id=${id}&token=${tok}`, { rejectUnauthorized: false }); w.once("message", (m) => res([w, JSON.parse(m).type])); });
    const [w1, t1] = await mk("dup", "a"); const [w2, t2] = await mk("dup", "b");
    ok(t1 === "OPEN" && t2 === "ID-TAKEN", `got ${t1}, ${t2}`); w1.close(); w2.close();
  });

  console.log("Pages and layout");
  await test("landing page shows tagline and demo link", async () => {
    await d.get(BASE + "/");
    const t = await text();
    ok(/Train with experts/.test(t) && /Improve with intelligence/.test(t), "hero missing");
    ok(/not medical advice|does not replace/.test(t), "positioning disclaimer missing");
    await d.findElement(By.css('a[href="/squat"]'));
    ok((await d.getTitle()).includes("ATHLONIQ"), "title: " + (await d.getTitle()));
  });
  await test("dark theme applied (near-black background, light text)", async () => {
    await d.get(BASE + "/");
    const [bg, fg] = await d.executeScript("const s=getComputedStyle(document.body);return [s.backgroundColor,s.color]");
    ok(/rgb\(10, 10, 10\)/.test(bg), "bg " + bg); ok(/rgb\((24\d|2[3-5]\d), /.test(fg), "fg " + fg);
  });
  await test("mobile 390x844: /squat has no horizontal overflow, Start button on screen", async () => {
    await d.manage().window().setRect({ width: 390, height: 844 });
    await d.get(BASE + "/squat");
    const m = await d.executeScript("return {sw:document.documentElement.scrollWidth,iw:window.innerWidth,ih:window.innerHeight}");
    ok(m.sw <= m.iw, `overflow: scrollWidth ${m.sw} > ${m.iw}`);
    const b = await d.findElement(By.xpath("//button[contains(.,'Start camera')]"));
    const r = await b.getRect();
    ok(r.y >= 0 && r.y + r.height <= m.ih + 1, `button at y=${r.y} h=${r.height} (viewport ${m.ih})`);
    ok(r.height >= 44, "touch target < 44px: " + r.height);
    ok(await has("not medical advice"), "disclaimer");
  });
  await test("mobile: /live and /live/coach have no horizontal overflow", async () => {
    for (const p of ["/live", "/live/coach?room=ZZZZ"]) {
      await d.get(BASE + p);
      const m = await d.executeScript("return [document.documentElement.scrollWidth,window.innerWidth]");
      ok(m[0] <= m[1], `${p}: ${m[0]} > ${m[1]}`);
    }
  });
  await test("mobile: header menu opens and links to Find a Coach; coaches and profile pages fit", async () => {
    await d.get(BASE + "/");
    await (await d.findElement(By.css("button[aria-label='Menu']"))).click();
    await (await d.findElement(By.xpath("//header/nav//a[normalize-space()='Find a Coach']"))).click();
    await d.wait(until.urlContains("/coaches"), 8000);
    for (const p of ["/coaches", "/coaches/marcus-hale", "/dashboard/athlete"]) {
      await d.get(BASE + p);
      const m = await d.executeScript("return [document.documentElement.scrollWidth,window.innerWidth]");
      ok(m[0] <= m[1], `${p}: ${m[0]} > ${m[1]}`);
    }
  });
  await d.manage().window().setRect({ width: 1280, height: 900 });

  console.log("Marketplace and roles");
  await test("every page shows the header logo and the prototype footer badge", async () => {
    for (const p of ["/", "/coaches", "/coaches/elena-rossi", "/live", "/dashboard/admin"]) {
      await d.get(BASE + p);
      const t = await text();
      ok(t.includes("ATHLONIQ") && /Prototype · fictional data/.test(t), `${p} missing header/footer`);
    }
  });
  await test("Find a Coach lists 6 fictional coaches with USD prices", async () => {
    await d.get(BASE + "/coaches");
    const cards = await d.findElements(By.css("a[data-coach]"));
    ok(cards.length === 6, "cards: " + cards.length);
    const t = await text();
    ok((t.match(/fictional/gi) || []).length >= 6, "fictional badges");
    ok(/\$50 \/ 60 min/.test(t), "USD 60-min price for Marcus");
    ok(!/₹|INR/.test(t), "rupee shown");
  });
  await test("sport filter and 30/60 toggle work", async () => {
    await d.get(BASE + "/coaches");
    await (await d.findElement(By.xpath("//button[starts-with(normalize-space(),'Powerlifting')]"))).click();
    await waitFor(async () => (await d.findElements(By.css("a[data-coach]"))).length === 2, 5000, "2 powerlifting coaches");
    ok(await has("2 coaches"), "count text");
    await (await d.findElement(By.xpath("//button[normalize-space()='30 min']"))).click();
    await waitFor(async () => /\$30 \/ 30 min/.test(await text()), 5000, "30-min price");
    await (await d.findElement(By.xpath("//button[normalize-space()='Yoga']"))).click();
    await waitFor(async () => (await d.findElements(By.css("a[data-coach='elena-rossi']"))).length === 1 && (await d.findElements(By.css("a[data-coach]"))).length === 1, 5000, "yoga only");
    await (await d.findElement(By.xpath("//button[normalize-space()='All sports']"))).click();
    await waitFor(async () => (await d.findElements(By.css("a[data-coach]"))).length === 6, 5000, "all back");
  });
  await test("coach profile shows bio, prices, sample reviews and AI note for powerlifting", async () => {
    await d.get(BASE + "/coaches");
    await (await d.findElement(By.css("a[data-coach='marcus-hale']"))).click();
    await d.wait(until.urlContains("/coaches/marcus-hale"), 8000);
    const t = await text();
    for (const s of ["Marcus Hale", "$30", "$50", "Reviews", "(sample)", "Live AI support in sessions", "not medical advice"]) ok(t.includes(s), "missing: " + s);
    ok(/fictional profile/i.test(t), "missing: Fictional profile badge");
    ok((await d.getTitle()).includes("Marcus Hale"), "title");
  });
  await test("unknown coach id returns the not-found page", async () => {
    await d.get(BASE + "/coaches/nobody");
    ok(/404|could not be found/i.test(await text()), "no 404");
  });
  await test("booking: pick slot, confirm (payment simulated), appears in athlete dashboard", async () => {
    await d.get(BASE + "/dashboard/athlete");
    await d.executeScript("localStorage.clear()");
    await d.get(BASE + "/coaches/marcus-hale");
    const cont = await d.findElement(By.xpath("//button[contains(.,'Pick a time')]"));
    ok(!(await cont.isEnabled()), "continue should be disabled before a slot");
    await (await d.findElement(By.xpath("//button[starts-with(normalize-space(),'30 min')]"))).click();
    const slots = await waitFor(async () => { const b = await d.findElements(By.xpath("//aside//button[contains(.,'AM') or contains(.,'PM')]")); return b.length >= 9 ? b : null; }, 5000, "9 slots");
    await slots[1].click();
    await (await d.findElement(By.xpath("//button[contains(.,'Continue')]"))).click();
    await waitFor(async () => (await has("Payment simulated")) && (await has("$30")), 5000, "confirm step");
    await (await d.findElement(By.xpath("//button[normalize-space()='Confirm booking']"))).click();
    await d.findElement(By.css("[data-testid='booking-done']"));
    ok(await has("Payment simulated, no charge made"), "done text");
    await (await d.findElement(By.xpath("//a[normalize-space()='View in athlete dashboard']"))).click();
    await d.wait(until.urlContains("/dashboard/athlete"), 8000);
    await waitFor(async () => { const t = await text(); return t.includes("Marcus Hale") && /30 min · \$30/.test(t); }, 5000, "booking listed");
  });
  await test("booking survives a page reload", async () => {
    await d.navigate().refresh();
    await waitFor(async () => (await has("Marcus Hale")), 5000, "booking after reload");
  });
  await test("role switcher changes dashboard and remembers the role", async () => {
    await d.get(BASE + "/coaches");
    const sel = async () => d.findElement(By.css("select[aria-label='Switch role']"));
    for (const [val, url, title] of [["org", "/dashboard/org", "Organisation dashboard"], ["admin", "/dashboard/admin", "Admin dashboard"], ["coach", "/dashboard/coach", "Coach dashboard"]]) {
      await (await sel()).findElement(By.css(`option[value='${val}']`)).click();
      await d.wait(until.urlContains(url), 8000);
      await waitFor(async () => (await has(title)), 5000, title);
    }
    await d.get(BASE + "/");
    ok((await (await sel()).getAttribute("value")) === "coach", "role not remembered");
    await d.get(BASE + "/dashboard/athlete");
    await waitFor(async () => (await (await sel()).getAttribute("value")) === "athlete", 5000, "dashboard URL sets role");
  });

  console.log("Room flow");
  let room;
  await test("coach: Create room opens coach page with 4-char code and waiting state", async () => {
    await d.get(BASE + "/live");
    await (await d.findElement(By.xpath("//a[contains(.,'Create room')]"))).click();
    await d.wait(until.urlContains("/live/coach?room="), 8000);
    room = new URL(await d.getCurrentUrl()).searchParams.get("room");
    ok(/^[A-HJ-NP-Z2-9]{4}$/.test(room), "bad code " + room);
    await waitFor(async () => (await text()).includes(`Waiting for the athlete to join with code ${room}`), 10000, "waiting state");
    ok((await text()).includes(room), "code not displayed");
  });
  await test("coach: note buttons disabled until athlete connects", async () => {
    const b = await d.findElement(By.xpath("//button[normalize-space()='Chest up']"));
    ok(!(await b.isEnabled()), "should be disabled");
  });
  await test("athlete join form: Join disabled until 4 chars, then goes to athlete page", async () => {
    await d.get(BASE + "/live");
    const input = await d.findElement(By.css("input"));
    ok((await d.findElement(By.xpath("//a[contains(.,'Join room')]")).getAttribute("aria-disabled")) === "true", "join should be disabled");
    await input.sendKeys("ab");
    ok((await d.findElement(By.xpath("//a[contains(.,'Join room')]")).getAttribute("aria-disabled")) === "true", "still disabled at 2 chars");
    await input.sendKeys("cd");
    ok((await input.getAttribute("value")) === "ABCD", "uppercased: " + (await input.getAttribute("value")));
    await d.findElement(By.xpath("//a[contains(.,'Join room')]")).click();
    await d.wait(until.urlContains("/live/athlete?room=ABCD"), 8000);
    ok(await has("Room ABCD"), "room not shown on athlete page");
  });

  console.log("Live coach view (scripted athlete + fake camera)");
  const coachTab = await (async () => { await d.get(`${BASE}/live/coach?room=TEST`); return d.getWindowHandle(); })();
  await d.switchTo().newWindow("tab"); const athTab = await d.getWindowHandle();
  await test("athlete connects: coach shows connected + live video", async () => {
    const r = await startFakeAthlete("TEST"); ok(r === "connected", "athlete: " + r);
    await d.switchTo().window(coachTab);
    await waitFor(async () => !(await has("Waiting for the athlete")), 15000, "overlay to clear");
    const w = await waitFor(() => d.executeScript("const v=document.querySelector('video');return v&&v.videoWidth>0&&!v.paused?v.videoWidth:0"), 20000, "video playing");
    ok(w > 0, "no video");
  });
  await test("telemetry shows on coach (angles, reps, depth) and skeleton is drawn", async () => {
    await d.switchTo().window(athTab);
    const lm = syntheticLm();
    await sendFromAthlete({ t: "m", ok: true, knee: 95, hip: 108, lean: 12, phase: "descending", reps: 2, depthOk: 2, lm });
    await d.switchTo().window(coachTab);
    await waitFor(async () => { const t = await text(); return /95°/.test(t) && /108°/.test(t) && /12°/.test(t) && /2\/2/.test(t); }, 8000, "telemetry values");
    const lime = await waitFor(() => d.executeScript(`const c=document.querySelector('canvas');if(!c||!c.width)return 0;const g=c.getContext('2d');const p=g.getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<p.length;i+=4)if(p[i+3]>0&&p[i+1]>200&&p[i]>150&&p[i+2]<80)n++;return n`), 8000, "lime pixels on overlay");
    ok(lime > 200, "overlay pixels: " + lime);
  });
  await test("red overlay + warning banner when athlete frame not ok", async () => {
    await d.switchTo().window(athTab);
    await sendFromAthlete({ t: "m", ok: false, phase: "none", reps: 0, depthOk: 0, warning: "Turn side-on to the camera.", lm: syntheticLm() });
    await d.switchTo().window(coachTab);
    await waitFor(async () => (await has("Athlete camera: Turn side-on to the camera.")), 8000, "warning banner");
  });
  await test("rep list renders with depth and flags", async () => {
    await d.switchTo().window(athTab);
    await sendFromAthlete({ t: "reps", reps: [
      { n: 1, minKnee: 88, minHip: 70, maxLean: 30, depth: true, durationS: 2.1, barDriftPct: 10, flags: [] },
      { n: 2, minKnee: 112, minHip: 90, maxLean: 60, depth: false, durationS: 1.8, barDriftPct: 12, flags: ["Depth: hip crease did not pass below knee", "Torso lean high (>55° from vertical)"] } ] });
    await d.switchTo().window(coachTab);
    await waitFor(async () => { const t = await text(); return /Reps \(1\/2 to depth\)/.test(t) && /Above depth/.test(t) && /Torso lean high/.test(t); }, 8000, "rep cards");
  });
  await test("coach quick note and typed note reach the athlete", async () => {
    await d.switchTo().window(coachTab);
    await waitFor(async () => await (await d.findElement(By.xpath("//button[normalize-space()='Chest up']"))).isEnabled(), 5000, "enabled");
    await (await d.findElement(By.xpath("//button[normalize-space()='Chest up']"))).click();
    await (await d.findElement(By.css("input[placeholder^='Type a note']"))).sendKeys("Slow the descent");
    await (await d.findElement(By.xpath("//button[normalize-space()='Send']"))).click();
    await d.switchTo().window(athTab);
    const notes = await waitFor(async () => { const n = await d.executeScript("return window.__notes"); return n.length >= 2 ? n : null; }, 8000, "2 notes");
    ok(notes[0].t === "note" && notes[0].text === "Chest up", JSON.stringify(notes[0]));
    ok(notes[1].text === "Slow the descent", JSON.stringify(notes[1]));
    await d.switchTo().window(coachTab);
    ok(await has("✓ Chest up") && await has("✓ Slow the descent"), "sent log");
    ok((await d.findElement(By.css("input[placeholder^='Type a note']")).getAttribute("value")) === "", "input should clear");
  });
  await test("empty note is not sent", async () => {
    await d.switchTo().window(coachTab);
    await (await d.findElement(By.xpath("//button[normalize-space()='Send']"))).click();
    await sleep(500);
    await d.switchTo().window(athTab);
    ok((await d.executeScript("return window.__notes.length")) === 2, "extra note arrived");
  });
  await test("second coach in the same room gets a clear error", async () => {
    await d.switchTo().newWindow("tab");
    await d.get(`${BASE}/live/coach?room=TEST`);
    await waitFor(async () => (await has("already has a coach")), 10000, "duplicate coach error");
    await d.close(); await d.switchTo().window(coachTab);
  });
  await test("athlete disconnect returns coach to waiting", async () => {
    await d.switchTo().window(athTab);
    await d.executeScript("window.__conn.close(); window.__peer.destroy();");
    await d.switchTo().window(coachTab);
    await waitFor(async () => (await has("Waiting for the athlete")), 15000, "waiting overlay");
  });
  await test("athlete can rejoin the same room", async () => {
    await d.switchTo().window(athTab);
    const r = await startFakeAthlete("TEST"); ok(r === "connected", "athlete: " + r);
    await d.switchTo().window(coachTab);
    await waitFor(async () => !(await has("Waiting for the athlete")), 15000, "reconnected");
  });

  console.log("Athlete app page with fake camera (pose model unreachable on this host)");
  await test("Start camera: camera opens, then model failure is shown cleanly and UI recovers", async () => {
    await d.switchTo().window(athTab);
    await d.get(`${BASE}/live/athlete?room=TEST`);
    await (await d.findElement(By.xpath("//button[contains(.,'Start camera')]"))).click();
    const cam = await waitFor(() => d.executeScript("const v=document.querySelector('video');return v&&v.srcObject?v.srcObject.getVideoTracks().length:0"), 10000, "camera stream");
    ok(cam === 1, "no video track");
    await waitFor(async () => (await has("Could not load the pose model")), 70000, "clear model error");
    const t = await text();
    ok(/Could not load the pose model/.test(t), "no clear error shown");
    const tracksLive = await d.executeScript("const v=document.querySelector('video');return v&&v.srcObject?v.srcObject.getTracks().filter(t=>t.readyState==='live').length:0");
    ok(tracksLive === 0, "camera tracks left running: " + tracksLive);
  });
  await test("failed athlete start never shows the coach as connected", async () => {
    await d.switchTo().window(coachTab);
    try { await waitFor(async () => (await has("Waiting for the athlete")), 15000, "coach back to waiting"); }
    catch (e) { console.log("      coach url:", await d.getCurrentUrl(), "\n      coach text:", JSON.stringify((await text()).slice(0, 400))); throw e; }
  });
} finally {
  await d.quit().catch(() => {});
  server.kill();
}
const failed = results.filter((r) => !r[0]);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
