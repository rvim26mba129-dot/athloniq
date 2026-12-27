"use client";
import { useState } from "react";
import Link from "next/link";
import { newRoomCode } from "@/lib/live";

export default function LiveHome() {
  const [code, setCode] = useState("");
  return (
    <main className="mx-auto max-w-md px-4 py-10">
      <Link href="/" className="text-sm text-neutral-400 hover:text-lime">← ATHLONIQ</Link>
      <h1 className="mt-4 text-3xl font-bold">Live session</h1>
      <p className="mt-2 text-sm text-neutral-400">Coach opens a room on a laptop. Athlete joins from a phone with the 4-letter code. Both must be on the same network as the host.</p>

      <div className="mt-8 rounded-xl bg-charcoal p-4">
        <h2 className="font-semibold">I am the coach</h2>
        <Link href={`/live/coach?room=${newRoomCode()}`} className="mt-3 block rounded-lg bg-lime py-3 text-center font-semibold text-black">Create room</Link>
      </div>

      <div className="mt-4 rounded-xl bg-charcoal p-4">
        <h2 className="font-semibold">I am the athlete</h2>
        <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 4))} placeholder="ROOM CODE" inputMode="text" autoCapitalize="characters"
          className="mt-3 w-full rounded-lg border border-neutral-700 bg-black px-3 py-3 text-center text-2xl tracking-[0.4em]" />
        <Link href={code.length === 4 ? `/live/athlete?room=${code}` : "#"} aria-disabled={code.length !== 4}
          className={`mt-3 block rounded-lg py-3 text-center font-semibold ${code.length === 4 ? "bg-lime text-black" : "bg-neutral-800 text-neutral-500"}`}>Join room</Link>
      </div>
      <p className="mt-6 text-xs text-neutral-500">Simulated demo. Nothing is recorded or uploaded.</p>
    </main>
  );
}
