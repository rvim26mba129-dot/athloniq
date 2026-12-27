import type Peer from "peerjs";
import type { LM, Rep } from "./pose/squat";

export type Telemetry = {
  t: "m";
  ok: boolean;
  knee?: number; hip?: number; lean?: number;
  phase: string; reps: number; depthOk: number;
  warning?: string;
  lm?: number[]; // flattened [x,y,visibility] x 33
  trail?: number[]; // flattened [x,y]
};
export type RepsMsg = { t: "reps"; reps: Rep[] };
export type NoteMsg = { t: "note"; text: string; at: number };
export type PingMsg = { t: "ping" };
export type Msg = Telemetry | RepsMsg | NoteMsg | PingMsg;
export const HEARTBEAT_MS = 2000;
export const STALE_MS = 7000;

export const peerId = (room: string, role: "coach" | "athlete") => `athloniq-${room.toUpperCase()}-${role}`;
export const newRoomCode = () => Array.from({ length: 4 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join("");

export async function newPeer(id: string): Promise<Peer> {
  const { default: P } = await import("peerjs");
  const secure = location.protocol === "https:";
  return new P(id, {
    host: location.hostname,
    port: Number(location.port) || (secure ? 443 : 80),
    path: "/peerjs",
    secure,
  });
}

export const packLm = (lm: LM[]) => lm.flatMap((p) => [+p.x.toFixed(3), +p.y.toFixed(3), +(p.visibility ?? 0).toFixed(2)]);
export const unpackLm = (a: number[]): LM[] => Array.from({ length: a.length / 3 }, (_, i) => ({ x: a[i * 3], y: a[i * 3 + 1], visibility: a[i * 3 + 2] }));
