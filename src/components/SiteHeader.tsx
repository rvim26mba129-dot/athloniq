"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ROLES, Role, setRole, useDemoState } from "@/lib/demo-store";

// Links appear here as their pages are built.
export const NAV = [
  { href: "/coaches", label: "Find a Coach" },
  { href: "/live", label: "Live session" },
];

export default function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { role } = useDemoState();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);

  function switchRole(r: Role) {
    setRole(r);
    router.push(`/dashboard/${r}`);
  }

  const active = (href: string) => pathname === href || pathname.startsWith(href + "/");

  return (
    <header className="sticky top-0 z-20 border-b border-neutral-800 bg-black/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Link href="/" className="text-lg font-extrabold tracking-[0.18em] text-lime">ATHLONIQ</Link>

        <nav className="ml-4 hidden flex-1 gap-5 text-sm md:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={active(n.href) ? "text-lime" : "text-neutral-300 hover:text-white"}>{n.label}</Link>
          ))}
        </nav>

        <label className="ml-auto flex items-center gap-2 text-xs text-neutral-400 md:ml-0">
          <span className="hidden sm:inline">View as</span>
          <select
            aria-label="Switch role"
            value={role}
            onChange={(e) => switchRole(e.target.value as Role)}
            className="rounded-md border border-neutral-700 bg-charcoal px-2 py-1.5 text-sm text-white"
          >
            {ROLES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
          </select>
        </label>

        <button onClick={() => setOpen((o) => !o)} aria-label="Menu" aria-expanded={open} className="rounded-md border border-neutral-700 px-2.5 py-1.5 text-sm md:hidden">
          {open ? "✕" : "☰"}
        </button>
      </div>
      {open && (
        <nav className="border-t border-neutral-800 px-4 py-2 md:hidden">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={`block py-2 ${active(n.href) ? "text-lime" : "text-neutral-200"}`}>{n.label}</Link>
          ))}
          <Link href={`/dashboard/${role}`} className="block py-2 text-neutral-200">My dashboard</Link>
        </nav>
      )}
    </header>
  );
}
