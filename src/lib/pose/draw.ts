import type { LM } from "./squat";

const EDGES = [[11,12],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[11,13],[13,15],[12,14],[14,16],[27,31],[28,32]];

export function drawSkeleton(g: CanvasRenderingContext2D, w: number, h: number, lm: LM[], ok: boolean, trail?: { x: number; y: number }[]) {
  g.clearRect(0, 0, w, h);
  g.lineWidth = Math.max(3, w / 200);
  g.strokeStyle = ok ? "#c6ff00" : "#ff5555";
  for (const [a, b] of EDGES) {
    if ((lm[a].visibility ?? 0) < 0.3 || (lm[b].visibility ?? 0) < 0.3) continue;
    g.beginPath(); g.moveTo(lm[a].x * w, lm[a].y * h); g.lineTo(lm[b].x * w, lm[b].y * h); g.stroke();
  }
  if (trail && trail.length > 1) {
    g.strokeStyle = "#ffffff"; g.lineWidth = 2; g.beginPath();
    trail.forEach((p, i) => (i ? g.lineTo(p.x * w, p.y * h) : g.moveTo(p.x * w, p.y * h)));
    g.stroke();
  }
}
