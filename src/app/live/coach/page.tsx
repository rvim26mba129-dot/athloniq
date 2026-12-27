"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import CoachView from "@/components/CoachView";

function Inner() {
  const room = useSearchParams().get("room")?.toUpperCase() ?? "";
  return <CoachView room={room} />;
}
export default function Page() {
  return <Suspense><Inner /></Suspense>;
}
