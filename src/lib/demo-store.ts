"use client";
// Demo state kept in this browser's localStorage. No server, no accounts.
import { useSyncExternalStore } from "react";

import type { Role } from "./roles";
export { ROLES, type Role } from "./roles";

export type Booking = { id: string; coachId: string; minutes: 30 | 60; startIso: string; price: number; createdAt: string };

type State = { role: Role; bookings: Booking[] };
const KEY = "athloniq.demo.v1";
const DEFAULT: State = { role: "athlete", bookings: [] };

let cache: State | null = null;
const listeners = new Set<() => void>();

function read(): State {
  if (cache) return cache;
  try {
    const raw = typeof window !== "undefined" ? window.localStorage.getItem(KEY) : null;
    cache = raw ? { ...DEFAULT, ...JSON.parse(raw) } : DEFAULT;
  } catch {
    cache = DEFAULT;
  }
  return cache!;
}

function write(next: State) {
  cache = next;
  try { window.localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage full or blocked */ }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) { cache = null; l(); } };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(l); window.removeEventListener("storage", onStorage); };
}

export function useDemoState(): State {
  return useSyncExternalStore(subscribe, read, () => DEFAULT);
}

export const setRole = (role: Role) => write({ ...read(), role });

export function addBooking(b: Omit<Booking, "id" | "createdAt">): Booking {
  const booking: Booking = { ...b, id: Math.random().toString(36).slice(2, 10), createdAt: new Date().toISOString() };
  write({ ...read(), bookings: [...read().bookings, booking] });
  return booking;
}

export const resetDemo = () => write(DEFAULT);
