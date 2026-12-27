import type { ReactNode } from "react";

export function Avatar({ initials, size = 56 }: { initials: string; size?: number }) {
  return (
    <div
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-lime to-lime/40 font-bold text-black"
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      {initials}
    </div>
  );
}

export function FictionalBadge({ children = "Fictional" }: { children?: ReactNode }) {
  return <span className="rounded border border-amber-500/60 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-amber-400">{children}</span>;
}

export function Stars({ rating }: { rating: number }) {
  return <span className="text-lime" aria-label={`${rating} out of 5`}>★ <span className="text-white">{rating.toFixed(1)}</span></span>;
}

export function PageTitle({ kicker, title, children }: { kicker?: string; title: ReactNode; children?: ReactNode }) {
  return (
    <div>
      {kicker && <p className="text-xs uppercase tracking-[0.25em] text-lime">{kicker}</p>}
      <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{title}</h1>
      {children && <p className="mt-3 max-w-2xl text-neutral-400">{children}</p>}
    </div>
  );
}
