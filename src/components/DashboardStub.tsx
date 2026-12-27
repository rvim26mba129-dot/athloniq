"use client";
import { useEffect } from "react";
import Link from "next/link";
import { Role, setRole, useDemoState } from "@/lib/demo-store";
import { getCoach, usd } from "@/lib/data/seed";
import { PageTitle } from "@/components/ui";

// Temporary dashboards. Full versions are scheduled in docs/DEMO_SPEC.md (section 3.3).
export default function DashboardStub({ role, label }: { role: Role; label: string }) {
  const state = useDemoState();
  useEffect(() => { if (state.role !== role) setRole(role); }, [role, state.role]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <PageTitle kicker="Dashboard" title={`${label} dashboard`} />
      {role === "athlete" && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold">Upcoming bookings</h2>
          {state.bookings.length === 0 ? (
            <p className="mt-2 text-neutral-400">No bookings yet. <Link href="/coaches" className="text-lime underline">Find a coach</Link>.</p>
          ) : (
            <ul className="mt-3 grid gap-2 sm:grid-cols-2" data-testid="bookings">
              {[...state.bookings].sort((a, b) => a.startIso.localeCompare(b.startIso)).map((b) => (
                <li key={b.id} className="rounded-lg bg-charcoal p-3 text-sm">
                  <div className="font-semibold">{getCoach(b.coachId)?.name ?? b.coachId}</div>
                  <div className="text-neutral-400">
                    {new Date(b.startIso).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} · {b.minutes} min · {usd(b.price)}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      <p className="mt-10 rounded-lg border border-dashed border-neutral-700 p-4 text-sm text-neutral-500">
        The full {label.toLowerCase()} dashboard is being built for the 4 January demo.
      </p>
    </main>
  );
}
