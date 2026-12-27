"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { COACHES, SPORTS, SportId, sportName, usd } from "@/lib/data/seed";
import { Avatar, FictionalBadge, Stars } from "@/components/ui";

export default function CoachList() {
  const [sport, setSport] = useState<SportId | "all">("all");
  const [minutes, setMinutes] = useState<30 | 60>(60);
  const list = useMemo(() => COACHES.filter((c) => sport === "all" || c.sport === sport), [sport]);

  const chip = (on: boolean) => `rounded-full border px-3 py-1.5 text-sm ${on ? "border-lime bg-lime text-black" : "border-neutral-700 text-neutral-300 hover:border-neutral-500"}`;

  return (
    <>
      <div className="mt-8 flex flex-wrap items-center gap-2">
        <button className={chip(sport === "all")} onClick={() => setSport("all")}>All sports</button>
        {SPORTS.map((s) => (
          <button key={s.id} className={chip(sport === s.id)} onClick={() => setSport(s.id)}>
            {s.name}{s.status === "live" && <span className="ml-1 text-[10px] font-bold">• AI</span>}
          </button>
        ))}
        <span className="mx-2 hidden h-6 w-px bg-neutral-700 sm:block" />
        <div className="flex gap-2">
          {([30, 60] as const).map((m) => (
            <button key={m} className={chip(minutes === m)} onClick={() => setMinutes(m)}>{m} min</button>
          ))}
        </div>
      </div>

      <p className="mt-4 text-sm text-neutral-500" aria-live="polite">{list.length} coach{list.length === 1 ? "" : "es"}</p>

      <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((c) => (
          <li key={c.id}>
            <Link href={`/coaches/${c.id}`} data-coach={c.id} className="flex h-full flex-col rounded-xl border border-neutral-800 bg-charcoal p-4 transition hover:border-lime/60">
              <div className="flex items-start gap-3">
                <Avatar initials={c.initials} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="truncate font-semibold">{c.name}</h2>
                    <FictionalBadge />
                  </div>
                  <p className="text-sm text-neutral-400">{sportName(c.sport)} · {c.city}, {c.country}</p>
                  <p className="mt-1 text-sm"><Stars rating={c.rating} /> <span className="text-neutral-500">({c.reviewCount} sample reviews)</span></p>
                </div>
              </div>
              <p className="mt-3 flex-1 text-sm text-neutral-300">{c.headline}</p>
              <div className="mt-4 flex items-center justify-between">
                <span className="text-lg font-semibold">{usd(minutes === 30 ? c.price30 : c.price60)} <span className="text-sm font-normal text-neutral-500">/ {minutes} min</span></span>
                {c.sport === "powerlifting" && <span className="rounded bg-lime/15 px-2 py-0.5 text-xs text-lime">Live AI support</span>}
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
