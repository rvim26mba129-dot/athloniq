import { test } from "node:test";
import assert from "node:assert/strict";
import { SquatAnalyzer, angle, torsoLean, LM } from "../src/lib/pose/squat";
import { packLm, unpackLm, peerId, newRoomCode } from "../src/lib/live";

type Opt = { vis?: number; shGap?: number; lean?: number; only?: "left" | "right" };
/** Synthetic side-on body. kneeDeg is the knee joint angle; lean shifts shoulder forward (fraction of torso). */
function body(kneeDeg: number, o: Opt = {}): LM[] {
  const v = o.vis ?? 0.9;
  const lm: LM[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0 }));
  const ank = { x: 0.5, y: 0.9 }, knee = { x: 0.5, y: 0.7 };
  const a = ((180 - kneeDeg) * Math.PI) / 180;
  const hip = { x: knee.x - 0.2 * Math.sin(a), y: knee.y - 0.2 * Math.cos(a) };
  const sh = { x: hip.x - (o.lean ?? 0.05), y: hip.y - 0.25 };
  const set = (idx: number[], p: { x: number; y: number }, vis = v) => idx.forEach((k) => (lm[k] = { ...p, visibility: vis }));
  const L = o.only !== "right", R = o.only !== "left";
  if (L) { set([11], sh); set([23], hip); set([25], knee); set([27], ank); set([15], sh); }
  if (R) { set([12], { x: sh.x + (o.shGap ?? 0), y: sh.y }); set([24], hip); set([26], knee); set([28], ank); set([16], sh); }
  return lm;
}
function run(a: SquatAnalyzer, seq: number[], o: Opt = {}, t0 = 0) {
  let t = t0, last;
  for (const k of seq) { last = a.update(body(k, o), t); t += 150; }
  return last!;
}
const REP = [175, 150, 120, 95, 80, 95, 120, 150, 175, 175];

test("angle(): known geometry", () => {
  assert.equal(Math.round(angle({ x: 0, y: 1 }, { x: 0, y: 0 }, { x: 1, y: 0 })), 90);
  assert.equal(Math.round(angle({ x: -1, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 })), 180);
  assert.equal(Math.round(angle({ x: 1, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 })), 0);
  assert.equal(angle({ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 }), 180); // degenerate, no NaN
});

test("torsoLean(): upright = 0, 45° diagonal = 45", () => {
  assert.equal(Math.round(torsoLean({ x: 0.5, y: 0.3 }, { x: 0.5, y: 0.6 })), 0);
  assert.equal(Math.round(torsoLean({ x: 0.8, y: 0.3 }, { x: 0.5, y: 0.6 })), 45);
});

test("counts 3 full reps with depth", () => {
  const a = new SquatAnalyzer();
  run(a, [...REP, ...REP, ...REP]);
  assert.equal(a.reps.length, 3);
  assert.ok(a.reps.every((r) => r.depth), "all reps reach depth");
  assert.deepEqual(a.reps.map((r) => r.n), [1, 2, 3]);
  assert.ok(a.reps[0].minKnee < 110, `min knee ${a.reps[0].minKnee}`);
  assert.ok(a.reps[0].durationS > 0);
});

test("shallow dip (knee never below 125°) is not a rep", () => {
  const a = new SquatAnalyzer();
  run(a, [175, 160, 145, 135, 140, 160, 175, 175]);
  assert.equal(a.reps.length, 0);
});

test("above-parallel rep counts but is flagged no-depth", () => {
  const a = new SquatAnalyzer();
  run(a, [175, 150, 125, 112, 110, 112, 125, 150, 175, 175]);
  assert.equal(a.reps.length, 1);
  assert.equal(a.reps[0].depth, false);
  assert.ok(a.reps[0].flags.some((f) => f.startsWith("Depth")));
});

test("standing still with small jitter gives 0 reps", () => {
  const a = new SquatAnalyzer();
  run(a, Array.from({ length: 60 }, (_, i) => 172 + (i % 2 ? 3 : -3)));
  assert.equal(a.reps.length, 0);
  assert.equal(a.phase, "standing");
});

test("incomplete rep (stops at bottom) is not counted until standing", () => {
  const a = new SquatAnalyzer();
  run(a, [175, 150, 120, 95, 80, 80, 80]);
  assert.equal(a.reps.length, 0);
  run(a, [95, 120, 150, 175, 175], {}, 5000);
  assert.equal(a.reps.length, 1);
});

test("no landmarks -> warning, not ok", () => {
  const f = new SquatAnalyzer().update(undefined, 0);
  assert.equal(f.ok, false);
  assert.match(f.warning!, /No person/);
});

test("confidence gate: low visibility -> warning, no reps", () => {
  const a = new SquatAnalyzer();
  const f = run(a, [...REP, ...REP], { vis: 0.1 });
  assert.equal(f.ok, false);
  assert.match(f.warning!, /visible/);
  assert.equal(a.reps.length, 0);
});

test("front-on camera is warned about but still analyses", () => {
  const f = run(new SquatAnalyzer(), [175, 175], { shGap: 0.4 });
  assert.equal(f.ok, true);
  assert.match(f.warning!, /front-on/);
});

test("side-on camera has no warning", () => {
  assert.equal(run(new SquatAnalyzer(), [175, 175]).warning, undefined);
});

test("picks the visible side (left only / right only)", () => {
  assert.equal(run(new SquatAnalyzer(), [175, 175], { only: "left" }).side, "left");
  assert.equal(run(new SquatAnalyzer(), [175, 175], { only: "right" }).side, "right");
});

test("high torso lean is flagged", () => {
  const a = new SquatAnalyzer();
  run(a, REP, { lean: 0.4 });
  assert.equal(a.reps.length, 1);
  assert.ok(a.reps[0].maxLean > 55, `lean ${a.reps[0].maxLean}`);
  assert.ok(a.reps[0].flags.some((f) => /lean/i.test(f)));
});

test("reset() clears reps and state", () => {
  const a = new SquatAnalyzer();
  run(a, REP);
  assert.equal(a.reps.length, 1);
  a.reset();
  assert.equal(a.reps.length, 0);
  assert.equal(a.phase, "none");
  run(a, REP, {}, 10000);
  assert.equal(a.reps[0].n, 1);
});

test("live helpers: pack/unpack landmarks, room codes, peer ids", () => {
  const lm = body(100);
  const back = unpackLm(packLm(lm));
  assert.equal(back.length, 33);
  assert.ok(Math.abs(back[25].x - lm[25].x) < 0.001 && Math.abs(back[25].y - lm[25].y) < 0.001);
  assert.equal(peerId("ab12", "coach"), "athloniq-AB12-coach");
  for (let i = 0; i < 200; i++) assert.match(newRoomCode(), /^[A-HJ-NP-Z2-9]{4}$/);
});
