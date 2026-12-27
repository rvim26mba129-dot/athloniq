"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { PoseLandmarker } from "@mediapipe/tasks-vision";
import { SquatAnalyzer, Frame, Rep, LM } from "@/lib/pose/squat";

const LOCAL_MODEL = "/models/pose_landmarker_lite.task";
const REMOTE_MODEL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task";
// Skeleton edges (subset of MediaPipe pose connections)
const EDGES = [[11,12],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[11,13],[13,15],[12,14],[14,16],[27,31],[28,32]];

type Status = "idle" | "loading" | "running" | "error";

export default function SquatRoom() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const analyzer = useRef(new SquatAnalyzer());
  const rafRef = useRef<number>(0);
  const streamRef = useRef<MediaStream | null>(null);
  const landmarkerRef = useRef<PoseLandmarker | null>(null);
  const lastVideoT = useRef(-1);
  const lastUi = useRef(0);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [frame, setFrame] = useState<Frame | null>(null);
  const [reps, setReps] = useState<Rep[]>([]);
  const [report, setReport] = useState(false);

  const stop = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    landmarkerRef.current?.close?.();
    landmarkerRef.current = null;
    setStatus("idle");
  }, []);
  useEffect(() => stop, [stop]);

  async function start() {
    setError(""); setStatus("loading"); setReport(false);
    analyzer.current.reset(); setReps([]);
    try {
      if (!navigator.mediaDevices?.getUserMedia)
        throw new Error("Camera needs HTTPS or localhost. See the setup guide.");
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 960, height: 540, facingMode: "user" }, audio: false });
      streamRef.current = stream;
      const v = videoRef.current!;
      v.srcObject = stream; await v.play();

      const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
      const fileset = await FilesetResolver.forVisionTasks("/wasm");
      const make = (path: string) =>
        PoseLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: path, delegate: "GPU" },
          runningMode: "VIDEO", numPoses: 1,
          minPoseDetectionConfidence: 0.3, minPosePresenceConfidence: 0.3, minTrackingConfidence: 0.3,
        });
      const head = await fetch(LOCAL_MODEL, { method: "HEAD" }).catch(() => null);
      const lmk = await make(head?.ok ? LOCAL_MODEL : REMOTE_MODEL);
      landmarkerRef.current = lmk;
      setStatus("running");
      loop();
    } catch (e) {
      stop(); setError(e instanceof Error ? e.message : String(e)); setStatus("error");
    }
  }

  function loop() {
    const v = videoRef.current, c = canvasRef.current, lmk = landmarkerRef.current;
    if (!v || !c || !lmk) return;
    if (v.currentTime !== lastVideoT.current && v.readyState >= 2) {
      lastVideoT.current = v.currentTime;
      const now = performance.now();
      const res = lmk.detectForVideo(v, now);
      const lm = res.landmarks?.[0];
      const f = analyzer.current.update(lm, now);
      draw(c, v, lm, f);
      if (now - lastUi.current > 100) { lastUi.current = now; setFrame(f); setReps([...analyzer.current.reps]); }
    }
    rafRef.current = requestAnimationFrame(loop);
  }

  function draw(c: HTMLCanvasElement, v: HTMLVideoElement, lm: LM[] | undefined, f: Frame) {
    c.width = v.videoWidth; c.height = v.videoHeight;
    const g = c.getContext("2d")!;
    g.clearRect(0, 0, c.width, c.height);
    if (!lm) return;
    g.lineWidth = 4; g.strokeStyle = f.ok ? "#c6ff00" : "#ff5555";
    for (const [a, b] of EDGES) {
      if ((lm[a].visibility ?? 0) < 0.3 || (lm[b].visibility ?? 0) < 0.3) continue;
      g.beginPath(); g.moveTo(lm[a].x * c.width, lm[a].y * c.height); g.lineTo(lm[b].x * c.width, lm[b].y * c.height); g.stroke();
    }
    const path = analyzer.current.path;
    if (path.length > 1) {
      g.strokeStyle = "#ffffff"; g.lineWidth = 2; g.beginPath();
      path.forEach((p, i) => (i ? g.lineTo(p.x * c.width, p.y * c.height) : g.moveTo(p.x * c.width, p.y * c.height)));
      g.stroke();
    }
  }

  const depthOk = reps.filter((r) => r.depth).length;

  return (
    <main className="mx-auto max-w-6xl px-6 py-8">
      <div className="flex items-center justify-between">
        <Link href="/" className="text-sm text-neutral-400 hover:text-lime">← ATHLONIQ</Link>
        <span className="rounded border border-neutral-700 px-2 py-1 text-xs text-neutral-400">
          Simulated demo · coach-support estimates, not medical or certified measurement
        </span>
      </div>
      <h1 className="mt-4 text-3xl font-bold">Squat session <span className="text-lime">· side-on camera</span></h1>

      <div className="mt-6 grid gap-6 lg:grid-cols-[2fr_1fr]">
        <div className="relative overflow-hidden rounded-xl bg-charcoal">
          <video ref={videoRef} playsInline muted className="block w-full -scale-x-100" />
          <canvas ref={canvasRef} className="absolute inset-0 h-full w-full -scale-x-100" />
          {status !== "running" && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/60">
              <p className="text-neutral-300">{status === "loading" ? "Starting camera and loading pose model…" : "Camera is off"}</p>
            </div>
          )}
          {frame?.warning && status === "running" && (
            <div className="absolute inset-x-0 bottom-0 bg-red-900/80 p-3 text-sm">{frame.warning}</div>
          )}
        </div>

        <div className="space-y-4">
          <div className="flex gap-3">
            {status === "running" ? (
              <>
                <button onClick={() => { stop(); setReport(true); }} className="rounded-lg bg-lime px-5 py-2 font-semibold text-black">End set &amp; report</button>
                <button onClick={() => { analyzer.current.reset(); setReps([]); }} className="rounded-lg border border-neutral-600 px-4 py-2">Reset</button>
              </>
            ) : (
              <button onClick={start} disabled={status === "loading"} className="rounded-lg bg-lime px-5 py-2 font-semibold text-black disabled:opacity-50">Start camera</button>
            )}
          </div>
          {error && <p className="rounded bg-red-900/60 p-3 text-sm">{error}</p>}

          <div className="grid grid-cols-2 gap-3">
            <Stat label="Reps" value={String(reps.length)} big />
            <Stat label="Depth hit" value={reps.length ? `${depthOk}/${reps.length}` : "–"} big />
            <Stat label="Knee angle" value={frame?.knee ? `${Math.round(frame.knee)}°` : "–"} />
            <Stat label="Hip angle" value={frame?.hipAngle ? `${Math.round(frame.hipAngle)}°` : "–"} />
            <Stat label="Torso lean" value={frame?.lean != null ? `${Math.round(frame.lean)}°` : "–"} />
            <Stat label="Phase" value={frame?.phase ?? "–"} />
          </div>
          <p className="text-xs text-neutral-500">
            Bar path is approximated from the wrist landmark (white trail). Depth is hip below knee in the image. Both are rough.
          </p>
        </div>
      </div>

      {(report || reps.length > 0) && (
        <section className="mt-8 rounded-xl bg-charcoal p-6">
          <h2 className="text-xl font-semibold">Session report {report ? "" : <span className="text-sm text-neutral-500">(live)</span>}</h2>
          {reps.length === 0 ? (
            <p className="mt-3 text-neutral-400">No complete reps were detected.</p>
          ) : (
            <table className="mt-4 w-full text-left text-sm">
              <thead className="text-neutral-400">
                <tr><th className="py-1">Rep</th><th>Min knee</th><th>Min hip</th><th>Max lean</th><th>Depth</th><th>Time</th><th>Bar drift</th><th>Flags</th></tr>
              </thead>
              <tbody>
                {reps.map((r) => (
                  <tr key={r.n} className="border-t border-neutral-800 align-top">
                    <td className="py-2">{r.n}</td><td>{r.minKnee}°</td><td>{r.minHip}°</td><td>{r.maxLean}°</td>
                    <td className={r.depth ? "text-lime" : "text-red-400"}>{r.depth ? "Yes" : "No"}</td>
                    <td>{r.durationS}s</td><td>{r.barDriftPct}%</td>
                    <td className="text-neutral-400">{r.flags.join("; ") || "None"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}
    </main>
  );
}

function Stat({ label, value, big }: { label: string; value: string; big?: boolean }) {
  return (
    <div className="rounded-lg bg-charcoal p-3">
      <div className="text-xs uppercase tracking-wider text-neutral-500">{label}</div>
      <div className={`${big ? "text-3xl text-lime" : "text-xl"} font-semibold capitalize`}>{value}</div>
    </div>
  );
}
