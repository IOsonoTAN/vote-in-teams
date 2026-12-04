import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EventForm } from "@/components/event-form";
import { getAdminEmail } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "New event · VoteInTeams" };

export default async function NewEventPage() {
  const email = await getAdminEmail();
  if (!email) {
    redirect("/admin");
  }

  return (
    <div className="mx-auto grid grid-cols-1 max-w-3xl gap-6">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">New event</h1>
        <p className="text-sm text-muted-foreground">Set it up once, then share the link with your invited people.</p>
      </div>
      <EventForm mode="create" />
    </div>
  );
}
