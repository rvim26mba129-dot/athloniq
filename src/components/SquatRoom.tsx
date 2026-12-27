"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { PoseLandmarker } from "@mediapipe/tasks-vision";
import type Peer from "peerjs";
import type { DataConnection } from "peerjs";
import { SquatAnalyzer, Frame, Rep } from "@/lib/pose/squat";
import { drawSkeleton } from "@/lib/pose/draw";
import { HEARTBEAT_MS, Msg, Telemetry, newPeer, packLm, peerId } from "@/lib/live";

const LOCAL_MODEL = "/models/pose_landmarker_lite.task";
const REMOTE_MODEL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/latest/pose_landmarker_lite.task";

/** Downloads the model with a timeout so an unreachable host gives a clear error instead of hanging. */
async function loadModel(): Promise<Uint8Array> {
  for (const url of [LOCAL_MODEL, REMOTE_MODEL]) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 20000);
    try {
      const r = await fetch(url, { signal: ctl.signal });
      if (r.ok) {
        const buf = new Uint8Array(await r.arrayBuffer());
        if (buf.byteLength > 100_000) return buf; // guards against an HTML error page
      }
    } catch { /* try next source */ } finally { clearTimeout(timer); }
  }
  throw new Error("Could not load the pose model. Check the internet connection, or place pose_landmarker_lite.task in public/models/.");
}

type Status = "idle" | "loading" | "running" | "error";
type Facing = "user" | "environment";

export default function SquatRoom({ room }: { room?: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const analyzer = useRef(new SquatAnalyzer());
  const rafRef = useRef<number>(0);
  const streamRef = useRef<MediaStream | null>(null);
  const landmarkerRef = useRef<PoseLandmarker | null>(null);
  const wakeRef = useRef<WakeLockSentinel | null>(null);
  const peerRef = useRef<Peer | null>(null);
  const connRef = useRef<DataConnection | null>(null);
  const beatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastSend = useRef(0);
  const lastRepsSent = useRef(-1);
  const lastVideoT = useRef(-1);
  const lastUi = useRef(0);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [facing, setFacing] = useState<Facing>("user");
  const [frame, setFrame] = useState<Frame | null>(null);
  const [reps, setReps] = useState<Rep[]>([]);
  const [ended, setEnded] = useState(false);
  const [link, setLink] = useState<"off" | "waiting" | "connected">("off");
  const [note, setNote] = useState("");

  const stop = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    landmarkerRef.current?.close();
    landmarkerRef.current = null;
    wakeRef.current?.release().catch(() => {});
    wakeRef.current = null;
    if (beatRef.current) clearInterval(beatRef.current);
    beatRef.current = null;
    connRef.current = null;
    peerRef.current?.destroy();
    peerRef.current = null;
    setLink("off");
    setStatus("idle");
  }, []);
  useEffect(() => stop, [stop]);

  async function start(face: Facing = facing) {
    setError(""); setStatus("loading"); setEnded(false);
    analyzer.current.reset(); setReps([]); lastVideoT.current = -1;
    try {
      if (!navigator.mediaDevices?.getUserMedia)
        throw new Error("Camera needs HTTPS. Open the https:// address and accept the certificate warning.");
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: face, width: { ideal: 960 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      const v = videoRef.current!;
      v.srcObject = stream; await v.play();
      try { wakeRef.current = (await navigator.wakeLock?.request("screen")) ?? null; } catch { /* optional */ }

      const model = await loadModel();
      const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
      const fileset = await FilesetResolver.forVisionTasks("/wasm");
      const make = (delegate: "GPU" | "CPU") =>
        PoseLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetBuffer: model.slice(), delegate },
          runningMode: "VIDEO", numPoses: 1,
          minPoseDetectionConfidence: 0.3, minPosePresenceConfidence: 0.3, minTrackingConfidence: 0.3,
        });
      let lmk: PoseLandmarker;
      try { lmk = await make("GPU"); } catch { lmk = await make("CPU"); }
      landmarkerRef.current = lmk;
      if (room) await connectCoach(stream);
      setStatus("running");
      loop();
    } catch (e) {
      stop();
      const msg = e instanceof Error ? e.message : String(e);
      setError(/Permission|NotAllowed/i.test(msg) ? "Camera permission was denied. Allow it in the browser settings and retry." : msg);
      setStatus("error");
    }
  }

  async function connectCoach(stream: MediaStream) {
    const peer = await newPeer(peerId(room!, "athlete"));
    peerRef.current = peer;
    setLink("waiting");
    const attempt = () => {
      if (peerRef.current !== peer || peer.destroyed) return;
      const conn = peer.connect(peerId(room!, "coach"), { reliable: true, serialization: "json" });
      conn.on("open", () => {
        connRef.current = conn;
        lastRepsSent.current = -1;
        setLink("connected");
        peer.call(peerId(room!, "coach"), stream);
        if (beatRef.current) clearInterval(beatRef.current);
        beatRef.current = setInterval(() => { if (conn.open) conn.send({ t: "ping" }); }, HEARTBEAT_MS);
      });
      conn.on("data", (d) => { const m = d as Msg; if (m.t === "note") setNote(m.text); });
      conn.on("close", () => { if (connRef.current === conn) connRef.current = null; setLink("waiting"); setTimeout(attempt, 2000); });
    };
    peer.on("error", (e) => {
      if (e.type === "peer-unavailable") setTimeout(attempt, 2000);
      else if (e.type === "unavailable-id") setError("This room already has an athlete connected. Use a new room code.");
    });
    peer.on("open", attempt);
  }

  function sendLive(f: Frame, lm: Parameters<typeof packLm>[0] | undefined, now: number) {
    const conn = connRef.current;
    if (!conn?.open) return;
    const a = analyzer.current;
    if (a.reps.length !== lastRepsSent.current) { lastRepsSent.current = a.reps.length; conn.send({ t: "reps", reps: a.reps }); }
    if (now - lastSend.current < 66) return;
    lastSend.current = now;
    const msg: Telemetry = {
      t: "m", ok: f.ok, knee: f.knee, hip: f.hipAngle, lean: f.lean, phase: f.phase,
      reps: a.reps.length, depthOk: a.reps.filter((r) => r.depth).length, warning: f.warning,
      lm: lm ? packLm(lm) : undefined,
      trail: a.path.length > 1 ? a.path.slice(-60).flatMap((p) => [+p.x.toFixed(3), +p.y.toFixed(3)]) : undefined,
    };
    conn.send(msg);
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
      sendLive(f, lm, now);
      if (now - lastUi.current > 100) { lastUi.current = now; setFrame(f); setReps([...analyzer.current.reps]); }
    }
    rafRef.current = requestAnimationFrame(loop);
  }

  function draw(c: HTMLCanvasElement, v: HTMLVideoElement, lm: Parameters<typeof packLm>[0] | undefined, f: Frame) {
    c.width = v.videoWidth; c.height = v.videoHeight;
    const g = c.getContext("2d")!;
    if (!lm) { g.clearRect(0, 0, c.width, c.height); return; }
    drawSkeleton(g, c.width, c.height, lm, f.ok, analyzer.current.path);
  }

  async function flip() {
    const next: Facing = facing === "user" ? "environment" : "user";
    setFacing(next);
    if (status === "running") { stop(); await start(next); }
  }

  const depthOk = reps.filter((r) => r.depth).length;
  const mirror = facing === "user" ? "-scale-x-100" : "";
  const running = status === "running";

  return (
    <main className="mx-auto max-w-5xl px-3 pb-28 pt-3 sm:px-6 sm:pt-6">
      <div className="flex items-center justify-between gap-2">
        <Link href="/" className="text-sm text-neutral-400 hover:text-lime">← ATHLONIQ</Link>
        <span className="rounded border border-neutral-700 px-2 py-0.5 text-[10px] leading-tight text-neutral-400 sm:text-xs">
          Simulated demo · not medical advice
        </span>
      </div>
      <h1 className="mt-3 text-xl font-bold sm:text-3xl">Squat <span className="text-lime">· side-on</span>
        {room && <span className="ml-2 text-sm font-normal text-neutral-400">Room {room} · {link === "connected" ? <span className="text-lime">coach connected</span> : link === "waiting" ? "waiting for coach…" : "coach link off"}</span>}
      </h1>

      <div className="mt-3 grid gap-4 lg:grid-cols-[2fr_1fr]">
        <div className="relative overflow-hidden rounded-xl bg-charcoal">
          <video ref={videoRef} playsInline muted className={`block max-h-[65vh] w-full object-contain ${mirror}`} style={{ minHeight: running ? undefined : 220 }} />
          <canvas ref={canvasRef} className={`pointer-events-none absolute inset-0 h-full w-full ${mirror}`} />
          {running && (
            <div className="absolute left-2 top-2 rounded-lg bg-black/60 px-3 py-1 text-center">
              <div className="text-[10px] uppercase tracking-wider text-neutral-400">Reps</div>
              <div className="text-3xl font-bold leading-none text-lime">{reps.length}</div>
            </div>
          )}
          {!running && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/60 p-4 text-center text-sm text-neutral-300">
              {status === "loading" ? "Starting camera and loading pose model…" : "Prop the phone up, 2 to 3 m away, hip height, so your whole body is in frame side-on. Then tap Start."}
            </div>
          )}
          {note && running && (
            <button onClick={() => setNote("")} className="absolute inset-x-2 top-14 rounded-lg bg-lime px-3 py-2 text-left text-sm font-semibold text-black shadow-lg">Coach: {note}</button>
          )}
          {frame?.warning && running && (
            <div className="absolute inset-x-0 bottom-0 bg-red-900/85 p-2 text-xs sm:text-sm">{frame.warning}</div>
          )}
        </div>

        <div className="space-y-3">
          {error && <p className="rounded bg-red-900/60 p-3 text-sm">{error}</p>}
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Knee" value={frame?.knee ? `${Math.round(frame.knee)}°` : "–"} />
            <Stat label="Hip" value={frame?.hipAngle ? `${Math.round(frame.hipAngle)}°` : "–"} />
            <Stat label="Lean" value={frame?.lean != null ? `${Math.round(frame.lean)}°` : "–"} />
            <Stat label="Reps" value={String(reps.length)} accent />
            <Stat label="Depth" value={reps.length ? `${depthOk}/${reps.length}` : "–"} accent />
            <Stat label="Phase" value={frame?.phase && frame.phase !== "none" ? frame.phase.slice(0, 5) : "–"} />
          </div>
          <p className="text-[11px] text-neutral-500">
            Bar path (white trail) is approximated from the wrist. Depth is hip below knee in the image. Both are rough coach-support estimates.
          </p>
        </div>
      </div>

      {(ended || reps.length > 0) && (
        <section className="mt-5">
          <h2 className="text-lg font-semibold">Session report {!ended && <span className="text-sm font-normal text-neutral-500">(live)</span>}</h2>
          {reps.length === 0 ? (
            <p className="mt-2 text-sm text-neutral-400">No complete reps were detected.</p>
          ) : (
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {reps.map((r) => (
                <li key={r.n} className="rounded-lg bg-charcoal p-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">Rep {r.n}</span>
                    <span className={r.depth ? "text-lime" : "text-red-400"}>{r.depth ? "Depth ✓" : "Above depth"}</span>
                  </div>
                  <div className="mt-1 text-neutral-400">
                    Knee {r.minKnee}° · Hip {r.minHip}° · Lean {r.maxLean}° · {r.durationS}s · Bar drift {r.barDriftPct}%
                  </div>
                  {r.flags.length > 0 && <div className="mt-1 text-xs text-amber-400">{r.flags.join("; ")}</div>}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-neutral-800 bg-black/90 p-3 backdrop-blur" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
        <div className="mx-auto flex max-w-5xl gap-2">
          {running ? (
            <>
              <button onClick={() => { stop(); setEnded(true); }} className="h-12 flex-1 rounded-lg bg-lime font-semibold text-black">End set &amp; report</button>
              <button onClick={() => { analyzer.current.reset(); setReps([]); }} className="h-12 rounded-lg border border-neutral-600 px-4">Reset</button>
            </>
          ) : (
            <button onClick={() => start()} disabled={status === "loading"} className="h-12 flex-1 rounded-lg bg-lime font-semibold text-black disabled:opacity-50">
              {ended ? "New set" : "Start camera"}
            </button>
          )}
          <button onClick={flip} aria-label="Switch camera" className="h-12 rounded-lg border border-neutral-600 px-4">
            {facing === "user" ? "Front" : "Rear"} ⇄
          </button>
        </div>
      </div>
    </main>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-lg bg-charcoal px-2 py-2 text-center">
      <div className="text-[10px] uppercase tracking-wider text-neutral-500">{label}</div>
      <div className={`text-xl font-semibold capitalize ${accent ? "text-lime" : ""}`}>{value}</div>
    </div>
  );
}
