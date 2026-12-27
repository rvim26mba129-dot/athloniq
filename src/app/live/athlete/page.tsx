"use client";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import SquatRoom from "@/components/SquatRoom";

function Inner() {
  const room = useSearchParams().get("room")?.toUpperCase() ?? "";
  return <SquatRoom room={room} />;
}
export default function Page() {
  return <Suspense><Inner /></Suspense>;
}
