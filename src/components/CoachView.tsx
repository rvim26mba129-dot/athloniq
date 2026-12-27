"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type Peer from "peerjs";
import type { DataConnection } from "peerjs";
import { Msg, Telemetry, STALE_MS, peerId, newPeer, unpackLm } from "@/lib/live";
import type { Rep } from "@/lib/pose/squat";
import { drawSkeleton } from "@/lib/pose/draw";

export default function CoachView({ room }: { room: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const connRef = useRef<DataConnection | null>(null);
  const lastMsg = useRef(0);
  const [state, setState] = useState<"starting" | "waiting" | "lost" | "connected" | "error">("starting");
  const [error, setError] = useState("");
  const [m, setM] = useState<Telemetry | null>(null);
  const [reps, setReps] = useState<Rep[]>([]);
  const [text, setText] = useState("");
  const [sent, setSent] = useState<{ text: string; at: number }[]>([]);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(location.origin);
    let peer: Peer | undefined;
    let dead = false;
    (async () => {
      peer = await newPeer(peerId(room, "coach"));
      peer.on("open", () => !dead && setState("waiting"));
      peer.on("error", (e) => {
        if (dead) return;
        // peer-unavailable fires when the athlete vanishes mid-call. It is not fatal: keep the room open.
        if (e.type === "peer-unavailable") return;
        if (e.type === "network" || e.type === "disconnected") { peer?.reconnect(); return; }
        setError(e.type === "unavailable-id" ? "This room already has a coach open. Close the other tab or create a new room." : `Connection error: ${e.type}`);
        setState("error");
      });
      peer.on("connection", (conn) => {
        connRef.current?.close();
        connRef.current = conn;
        conn.on("open", () => { lastMsg.current = Date.now(); setState("connected"); });
        conn.on("close", () => { if (connRef.current === conn) { connRef.current = null; setM(null); setState("waiting"); } });
        conn.on("data", (d) => {
          const msg = d as Msg;
          lastMsg.current = Date.now();
          if (msg.t === "m") {
            setM(msg);
            const c = canvasRef.current, v = videoRef.current;
            if (c && v && v.videoWidth) {
              c.width = v.videoWidth; c.height = v.videoHeight;
              const g = c.getContext("2d")!;
              if (msg.lm) {
                const tr = msg.trail ? Array.from({ length: msg.trail.length / 2 }, (_, i) => ({ x: msg.trail![i * 2], y: msg.trail![i * 2 + 1] })) : undefined;
                drawSkeleton(g, c.width, c.height, unpackLm(msg.lm), msg.ok, tr);
              } else g.clearRect(0, 0, c.width, c.height);
            }
          } else if (msg.t === "reps") setReps(msg.reps);
        });
      });
      peer.on("call", (call) => {
        call.answer();
        call.on("stream", (s) => { if (videoRef.current) { videoRef.current.srcObject = s; videoRef.current.play().catch(() => {}); } });
      });
    })();
    // An athlete that vanishes without a clean close (phone locked, Wi-Fi drop) stops sending heartbeats.
    const watchdog = setInterval(() => {
      if (connRef.current && Date.now() - lastMsg.current > STALE_MS) {
        connRef.current.close(); connRef.current = null; setM(null); setState((s) => (s === "connected" ? "lost" : s));
      }
    }, 1000);
    return () => { dead = true; clearInterval(watchdog); connRef.current?.close(); peer?.destroy(); };
  }, [room]);

  function sendNote(t: string) {
    const body = t.trim();
    if (!body || !connRef.current?.open) return;
    const at = Date.now();
    connRef.current.send({ t: "note", text: body, at });
    setSent((s) => [{ text: body, at }, ...s]);
    setText("");
  }

  const quick = ["Chest up", "Knees out", "Go deeper", "Brace core", "Good rep"];
  const depthOk = reps.filter((r) => r.depth).length;

  return (
    <main className="mx-auto max-w-6xl px-3 py-4 sm:px-6">
      <div className="flex items-center justify-between">
        <Link href="/live" className="text-sm text-neutral-400 hover:text-lime">← Live</Link>
        <span className="rounded border border-neutral-700 px-2 py-0.5 text-xs text-neutral-400">Simulated demo · coach support only</span>
      </div>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-bold">Coach view</h1>
        <div className="rounded-lg bg-charcoal px-4 py-2 text-right">
          <div className="text-[10px] uppercase tracking-wider text-neutral-500">Room code</div>
          <div className="text-3xl font-bold tracking-[0.3em] text-lime">{room}</div>
        </div>
      </div>
      <p className="mt-2 text-xs text-neutral-500">Athlete: open <span className="text-neutral-300">{origin}/live</span> on the phone and enter the code.</p>

      <div className="mt-4 grid gap-4 lg:grid-cols-[2fr_1fr]">
        <div className="relative overflow-hidden rounded-xl bg-charcoal">
          <video ref={videoRef} playsInline muted className="block max-h-[70vh] min-h-[240px] w-full object-contain" />
          <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
          {state !== "connected" && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/70 p-4 text-center text-neutral-300">
              {state === "starting" && "Opening room…"}
              {state === "waiting" && `Waiting for the athlete to join with code ${room}…`}
              {state === "lost" && `Connection lost. Waiting for the athlete to rejoin with code ${room}…`}
              {state === "error" && error}
            </div>
          )}
          {m?.warning && state === "connected" && <div className="absolute inset-x-0 bottom-0 bg-red-900/85 p-2 text-sm">Athlete camera: {m.warning}</div>}
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Knee" v={m?.knee != null ? `${Math.round(m.knee)}°` : "–"} />
            <Stat label="Hip" v={m?.hip != null ? `${Math.round(m.hip)}°` : "–"} />
            <Stat label="Lean" v={m?.lean != null ? `${Math.round(m.lean)}°` : "–"} />
            <Stat label="Reps" v={String(m?.reps ?? 0)} accent />
            <Stat label="Depth" v={m && m.reps ? `${m.depthOk}/${m.reps}` : "–"} accent />
            <Stat label="Phase" v={m?.phase && m.phase !== "none" ? m.phase.slice(0, 5) : "–"} />
          </div>

          <div className="rounded-xl bg-charcoal p-3">
            <h2 className="text-sm font-semibold">Send a note to the athlete</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              {quick.map((q) => (
                <button key={q} onClick={() => sendNote(q)} disabled={state !== "connected"} className="rounded-full border border-neutral-600 px-3 py-1 text-xs disabled:opacity-40">{q}</button>
              ))}
            </div>
            <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); sendNote(text); }}>
              <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a note…" className="min-w-0 flex-1 rounded-lg border border-neutral-700 bg-black px-3 py-2 text-sm" />
              <button disabled={state !== "connected"} className="rounded-lg bg-lime px-4 py-2 text-sm font-semibold text-black disabled:opacity-40">Send</button>
            </form>
            {sent.length > 0 && <ul className="mt-2 max-h-28 space-y-1 overflow-auto text-xs text-neutral-400">{sent.map((n) => <li key={n.at}>✓ {n.text}</li>)}</ul>}
          </div>
        </div>
      </div>

      {reps.length > 0 && (
        <section className="mt-5">
          <h2 className="text-lg font-semibold">Reps ({depthOk}/{reps.length} to depth)</h2>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {reps.map((r) => (
              <li key={r.n} className="rounded-lg bg-charcoal p-3 text-sm">
                <div className="flex justify-between"><span className="font-semibold">Rep {r.n}</span><span className={r.depth ? "text-lime" : "text-red-400"}>{r.depth ? "Depth ✓" : "Above depth"}</span></div>
                <div className="mt-1 text-neutral-400">Knee {r.minKnee}° · Hip {r.minHip}° · Lean {r.maxLean}° · {r.durationS}s</div>
                {r.flags.length > 0 && <div className="mt-1 text-xs text-amber-400">{r.flags.join("; ")}</div>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}

function Stat({ label, v, accent }: { label: string; v: string; accent?: boolean }) {
  return (
    <div className="rounded-lg bg-charcoal px-2 py-2 text-center">
      <div className="text-[10px] uppercase tracking-wider text-neutral-500">{label}</div>
      <div className={`text-xl font-semibold capitalize ${accent ? "text-lime" : ""}`}>{v}</div>
    </div>
  );
}
