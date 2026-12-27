"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { upcomingSlots, usd } from "@/lib/data/seed";
import { addBooking, Booking } from "@/lib/demo-store";

type Slot = ReturnType<typeof upcomingSlots>[number];

export default function BookingPanel({ coachId, coachName, price30, price60 }: { coachId: string; coachName: string; price30: number; price60: number }) {
  const [minutes, setMinutes] = useState<30 | 60>(60);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [step, setStep] = useState<"pick" | "confirm" | "done">("pick");
  const [booking, setBooking] = useState<Booking | null>(null);

  // Slots depend on today's date, so build them in the browser to avoid a server/client mismatch.
  useEffect(() => setSlots(upcomingSlots(coachId)), [coachId]);

  const price = minutes === 30 ? price30 : price60;
  const days = Array.from(new Set(slots.map((s) => s.day)));

  if (step === "done" && booking) {
    return (
      <div className="rounded-xl border border-lime/50 bg-charcoal p-5" data-testid="booking-done">
        <p className="text-sm uppercase tracking-wider text-lime">Booked</p>
        <h2 className="mt-1 text-xl font-semibold">{minutes}-minute session with {coachName}</h2>
        <p className="mt-2 text-neutral-300">{slot?.day} at {slot?.label}</p>
        <p className="mt-1 text-neutral-400">{usd(price)} · <span className="text-amber-400">Payment simulated, no charge made</span></p>
        <div className="mt-5 grid gap-2">
          <Link href="/live" className="rounded-lg bg-lime py-3 text-center font-semibold text-black">Join live session</Link>
          <Link href="/dashboard/athlete" className="rounded-lg border border-neutral-600 py-3 text-center">View in athlete dashboard</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-neutral-800 bg-charcoal p-5">
      <h2 className="text-lg font-semibold">Book a live session</h2>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {([30, 60] as const).map((m) => (
          <button key={m} onClick={() => setMinutes(m)} className={`rounded-lg border py-2 text-sm ${minutes === m ? "border-lime bg-lime text-black" : "border-neutral-700"}`}>
            {m} min · {usd(m === 30 ? price30 : price60)}
          </button>
        ))}
      </div>

      {step === "pick" && (
        <>
          <div className="mt-4 space-y-3">
            {days.map((d) => (
              <div key={d}>
                <div className="text-xs uppercase tracking-wider text-neutral-500">{d}</div>
                <div className="mt-1 flex flex-wrap gap-2">
                  {slots.filter((s) => s.day === d).map((s) => (
                    <button key={s.iso} onClick={() => setSlot(s)} className={`rounded-md border px-3 py-1.5 text-sm ${slot?.iso === s.iso ? "border-lime text-lime" : "border-neutral-700 text-neutral-300"}`}>{s.label}</button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <button disabled={!slot} onClick={() => setStep("confirm")} className="mt-5 w-full rounded-lg bg-lime py-3 font-semibold text-black disabled:opacity-40">
            {slot ? `Continue · ${usd(price)}` : "Pick a time"}
          </button>
          <p className="mt-2 text-xs text-neutral-500">Times shown in your local time zone.</p>
        </>
      )}

      {step === "confirm" && slot && (
        <div className="mt-4">
          <dl className="space-y-1 text-sm">
            <div className="flex justify-between"><dt className="text-neutral-400">Coach</dt><dd>{coachName}</dd></div>
            <div className="flex justify-between"><dt className="text-neutral-400">When</dt><dd>{slot.day}, {slot.label}</dd></div>
            <div className="flex justify-between"><dt className="text-neutral-400">Length</dt><dd>{minutes} min</dd></div>
            <div className="flex justify-between border-t border-neutral-700 pt-2 font-semibold"><dt>Total</dt><dd>{usd(price)}</dd></div>
          </dl>
          <div className="mt-4 rounded-lg border border-dashed border-amber-500/60 p-3 text-sm text-amber-300">
            Payment simulated. This prototype does not take payments.
          </div>
          <div className="mt-4 grid grid-cols-[1fr_2fr] gap-2">
            <button onClick={() => setStep("pick")} className="rounded-lg border border-neutral-600 py-3">Back</button>
            <button
              onClick={() => { setBooking(addBooking({ coachId, minutes, startIso: slot.iso, price })); setStep("done"); }}
              className="rounded-lg bg-lime py-3 font-semibold text-black"
            >
              Confirm booking
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
