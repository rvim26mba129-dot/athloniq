import CoachList from "@/components/CoachList";
import { PageTitle } from "@/components/ui";

export const metadata = { title: "Find a Coach · ATHLONIQ" };

export default function Page() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <PageTitle kicker="Marketplace" title="Find a coach">
        Book a live 30 or 60 minute online session with a specialist coach. All coaches shown here are fictional examples for this prototype.
      </PageTitle>
      <CoachList />
    </main>
  );
}
