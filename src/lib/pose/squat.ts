// Squat analysis from MediaPipe pose landmarks (side-on camera).
// Coach-support estimates only. Not certified measurement, not medical advice.

export type LM = { x: number; y: number; z?: number; visibility?: number };

export const MIN_VIS = 0.3; // confidence gate
const STAND_KNEE = 160; // knee angle above this = standing
const START_KNEE = 150; // below this = descent started
const MIN_REP_KNEE = 125; // must go below this to count as a rep
const EMA = 0.5;

export type Side = "left" | "right";
const IDX = {
  left: { sh: 11, wr: 15, hip: 23, knee: 25, ank: 27 },
  right: { sh: 12, wr: 16, hip: 24, knee: 26, ank: 28 },
};

export function angle(a: LM, b: LM, c: LM): number {
  const v1 = { x: a.x - b.x, y: a.y - b.y };
  const v2 = { x: c.x - b.x, y: c.y - b.y };
  const dot = v1.x * v2.x + v1.y * v2.y;
  const m = Math.hypot(v1.x, v1.y) * Math.hypot(v2.x, v2.y);
  if (m === 0) return 180;
  return (Math.acos(Math.max(-1, Math.min(1, dot / m))) * 180) / Math.PI;
}

/** Angle of the hip->shoulder line from vertical, degrees. 0 = upright. */
export function torsoLean(sh: LM, hip: LM): number {
  return (Math.atan2(Math.abs(sh.x - hip.x), hip.y - sh.y) * 180) / Math.PI;
}

export type Frame = {
  ok: boolean;
  warning?: string;
  side?: Side;
  knee?: number;
  hipAngle?: number;
  lean?: number;
  depthReached?: boolean; // hip crease approx below knee
  wrist?: { x: number; y: number };
  phase: "standing" | "descending" | "ascending" | "none";
};

export type Rep = {
  n: number;
  minKnee: number;
  minHip: number;
  maxLean: number;
  depth: boolean;
  durationS: number;
  barDriftPct: number; // horizontal wrist drift as % of torso length (approx bar path)
  flags: string[];
};

export class SquatAnalyzer {
  reps: Rep[] = [];
  phase: Frame["phase"] = "none";
  private knee = 0;
  private hipA = 0;
  private lean = 0;
  private init = false;
  private cur: null | {
    t0: number; minKnee: number; minHip: number; maxLean: number; depth: boolean;
    wxMin: number; wxMax: number; torso: number; lastKnee: number;
  } = null;
  path: { x: number; y: number }[] = [];

  reset() {
    this.reps = []; this.phase = "none"; this.init = false; this.cur = null; this.path = [];
  }

  update(lm: LM[] | undefined, tMs: number): Frame {
    if (!lm || lm.length < 29) return { ok: false, warning: "No person detected. Step into frame.", phase: this.phase };
    const vis = (s: Side) => {
      const i = IDX[s];
      return Math.min(...[i.sh, i.hip, i.knee, i.ank].map((k) => lm[k].visibility ?? 0));
    };
    const side: Side = vis("left") >= vis("right") ? "left" : "right";
    if (vis(side) < MIN_VIS)
      return { ok: false, side, warning: "Shoulder, hip, knee and ankle must all be visible. Turn side-on to the camera.", phase: this.phase };
    const i = IDX[side];
    const [sh, hip, knee, ank, wr] = [lm[i.sh], lm[i.hip], lm[i.knee], lm[i.ank], lm[i.wr]];

    // Side-on check: shoulders should overlap horizontally (small gap vs torso length)
    const torso = Math.hypot(sh.x - hip.x, sh.y - hip.y) || 1e-6;
    const shGap = Math.abs(lm[11].x - lm[12].x);
    const frontOn = shGap > torso * 0.9;

    const rawKnee = angle(hip, knee, ank);
    const rawHip = angle(sh, hip, knee);
    const rawLean = torsoLean(sh, hip);
    if (!this.init) { this.knee = rawKnee; this.hipA = rawHip; this.lean = rawLean; this.init = true; }
    else {
      this.knee += EMA * (rawKnee - this.knee);
      this.hipA += EMA * (rawHip - this.hipA);
      this.lean += EMA * (rawLean - this.lean);
    }
    const depth = hip.y >= knee.y - 0.005;
    const wv = (wr.visibility ?? 0) >= MIN_VIS ? { x: wr.x, y: wr.y } : undefined;

    // Rep state machine
    const prev = this.cur?.lastKnee ?? this.knee;
    if (!this.cur && this.knee < START_KNEE) {
      this.cur = { t0: tMs, minKnee: this.knee, minHip: this.hipA, maxLean: this.lean, depth, wxMin: Infinity, wxMax: -Infinity, torso, lastKnee: this.knee };
      this.path = [];
    }
    if (this.cur) {
      const c = this.cur;
      c.minKnee = Math.min(c.minKnee, this.knee);
      c.minHip = Math.min(c.minHip, this.hipA);
      c.maxLean = Math.max(c.maxLean, this.lean);
      c.depth = c.depth || depth;
      c.torso = (c.torso + torso) / 2;
      if (wv) { c.wxMin = Math.min(c.wxMin, wv.x); c.wxMax = Math.max(c.wxMax, wv.x); this.path.push(wv); }
      this.phase = this.knee < prev - 0.3 ? "descending" : this.knee > prev + 0.3 ? "ascending" : this.phase;
      c.lastKnee = this.knee;
      if (this.knee > STAND_KNEE) {
        if (c.minKnee < MIN_REP_KNEE) this.reps.push(this.finish(c, tMs));
        this.cur = null; this.phase = "standing";
      }
    } else this.phase = "standing";

    return {
      ok: true, side, knee: this.knee, hipAngle: this.hipA, lean: this.lean, depthReached: depth,
      wrist: wv, phase: this.phase,
      warning: frontOn ? "Camera looks front-on. Turn 90° so the camera sees your side." : undefined,
    };
  }

  private finish(c: NonNullable<SquatAnalyzer["cur"]>, tMs: number): Rep {
    const flags: string[] = [];
    if (!c.depth) flags.push("Depth: hip crease did not pass below knee");
    if (c.maxLean > 55) flags.push("Torso lean high (>55° from vertical)");
    const drift = isFinite(c.wxMax - c.wxMin) ? ((c.wxMax - c.wxMin) / c.torso) * 100 : 0;
    if (drift > 40) flags.push("Wrist path drifted horizontally (>40% of torso length)");
    return {
      n: this.reps.length + 1,
      minKnee: Math.round(c.minKnee), minHip: Math.round(c.minHip), maxLean: Math.round(c.maxLean),
      depth: c.depth, durationS: +((tMs - c.t0) / 1000).toFixed(1),
      barDriftPct: Math.round(drift), flags,
    };
  }
}
