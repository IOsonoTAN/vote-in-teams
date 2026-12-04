import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { EventDetailActions } from "@/components/event-detail-actions";
import { EventForm } from "@/components/event-form";
import { InvitesPanel } from "@/components/invites-panel";
import { OptionsPanel } from "@/components/options-panel";
import { getEvent, getInvites, getOptionNames } from "@/lib/queries";
import { getAdminEmail } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Edit event · VoteInTeams" };

type EditEventPageProps = { params: Promise<{ id: string }> };

export default async function EditEventPage({ params }: EditEventPageProps) {
  const { id } = await params;
  const email = await getAdminEmail();
  if (!email) {
    redirect("/admin");
  }

  const event = await getEvent(id);
  if (!event || event.createdBy !== email) {
    notFound();
  }

  const [invites, options] = await Promise.all([getInvites(event.id), getOptionNames(event.id)]);

  return (
    <div className="mx-auto grid grid-cols-1 max-w-5xl gap-6">
      <div className="grid grid-cols-1 gap-3">
        <h1 className="text-3xl font-bold tracking-tight text-balance">{event.title}</h1>
        <EventDetailActions id={event.id} title={event.title} />
      </div>
      <EventForm key={event.id} mode="edit" event={event} />
      <OptionsPanel eventId={event.id} label={event.optionsLabel} enabled={event.optionsEnabled} options={options} />
      <InvitesPanel eventId={event.id} invites={invites} />
    </div>
  );
}
