import Link from "next/link";
import { notFound } from "next/navigation";
import { COACHES, getCoach, sportName, usd } from "@/lib/data/seed";
import { Avatar, FictionalBadge, Stars } from "@/components/ui";
import BookingPanel from "@/components/BookingPanel";

export function generateStaticParams() {
  return COACHES.map((c) => ({ id: c.id }));
}

export function generateMetadata({ params }: { params: { id: string } }) {
  const c = getCoach(params.id);
  return { title: c ? `${c.name} · ATHLONIQ` : "Coach · ATHLONIQ" };
}

export default function Page({ params }: { params: { id: string } }) {
  const c = getCoach(params.id);
  if (!c) notFound();
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <Link href="/coaches" className="text-sm text-neutral-400 hover:text-lime">← All coaches</Link>
      <div className="mt-4 grid gap-8 lg:grid-cols-[3fr_2fr]">
        <section>
          <div className="flex items-start gap-4">
            <Avatar initials={c.initials} size={80} />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-3xl font-bold">{c.name}</h1>
                <FictionalBadge>Fictional profile</FictionalBadge>
              </div>
              <p className="mt-1 text-neutral-400">{sportName(c.sport)} coach · {c.city}, {c.country} · {c.timezone}</p>
              <p className="mt-1 text-sm"><Stars rating={c.rating} /> <span className="text-neutral-500">· {c.reviewCount} sample reviews · {c.years} years coaching</span></p>
            </div>
          </div>

          <p className="mt-6 text-lg text-neutral-200">{c.headline}</p>
          <p className="mt-3 text-neutral-300">{c.bio}</p>

          <div className="mt-6 flex flex-wrap gap-2">
            {c.specialties.map((s) => <span key={s} className="rounded-full border border-neutral-700 px-3 py-1 text-sm text-neutral-300">{s}</span>)}
          </div>
          <p className="mt-3 text-sm text-neutral-500">Languages: {c.languages.join(", ")}</p>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:max-w-sm">
            <div className="rounded-lg bg-charcoal p-3"><div className="text-xs text-neutral-500">30 min</div><div className="text-xl font-semibold">{usd(c.price30)}</div></div>
            <div className="rounded-lg bg-charcoal p-3"><div className="text-xs text-neutral-500">60 min</div><div className="text-xl font-semibold">{usd(c.price60)}</div></div>
          </div>

          {c.sport === "powerlifting" && (
            <div className="mt-6 rounded-xl border border-lime/40 bg-lime/5 p-4 text-sm">
              <p className="font-semibold text-lime">Live AI support in sessions</p>
              <p className="mt-1 text-neutral-300">During a live squat session, the coach sees your rep count, depth, knee and hip angles and torso lean on screen. These are coach-support estimates, not medical advice. No video is uploaded.</p>
            </div>
          )}

          <h2 className="mt-8 text-xl font-semibold">Reviews <span className="text-sm font-normal text-neutral-500">(sample)</span></h2>
          <ul className="mt-3 space-y-3">
            {c.reviews.map((r, i) => (
              <li key={i} className="rounded-lg bg-charcoal p-3">
                <div className="flex justify-between text-sm"><span className="font-semibold">{r.author}</span><span className="text-lime">{"★".repeat(r.rating)}</span></div>
                <p className="mt-1 text-sm text-neutral-300">{r.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <aside className="lg:sticky lg:top-20 lg:self-start">
          <BookingPanel coachId={c.id} coachName={c.name} price30={c.price30} price60={c.price60} />
        </aside>
      </div>
    </main>
  );
}
