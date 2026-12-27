import { notFound } from "next/navigation";
import { ROLES } from "@/lib/roles";
import DashboardStub from "@/components/DashboardStub";

export function generateStaticParams() {
  return ROLES.map((r) => ({ role: r.id }));
}

export default function Page({ params }: { params: { role: string } }) {
  const role = ROLES.find((r) => r.id === params.role);
  if (!role) notFound();
  return <DashboardStub role={role.id} label={role.label} />;
}
