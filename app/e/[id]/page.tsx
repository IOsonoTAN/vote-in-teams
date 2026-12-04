import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EventBoard } from "@/components/event-board";
import { EventGate } from "@/components/event-gate";
import { RichContent } from "@/components/rich-content";
import { getBallot, getEvent, getEventResults, isInvited } from "@/lib/queries";
import { getBlock, minutesRemaining } from "@/lib/rate-limit";
import { getAdminEmail, getParticipantEmail } from "@/lib/session";

export const dynamic = "force-dynamic";

type EventPageProps = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: EventPageProps): Promise<Metadata> {
  const { id } = await params;
  const event = await getEvent(id);
  if (!event) {
    return { title: "Event not found" };
  }
  return { title: event.requireEmailVerification ? "Private event · VoteInTeams" : `${event.title} · VoteInTeams` };
}

export default async function EventPage({ params }: EventPageProps) {
  const { id } = await params;
  const event = await getEvent(id);
  if (!event) {
    notFound();
  }

  const [email, adminEmail] = await Promise.all([getParticipantEmail(), getAdminEmail()]);
  const invited = email ? await isInvited(event.id, email) : false;
  const isCreator = adminEmail !== null && adminEmail === event.createdBy;

  if (event.requireEmailVerification && !invited && !isCreator) {
    const blockedUntil = await getBlock(event.id);
    return (
      <EventGate eventId={event.id} blockedMinutes={blockedUntil ? minutesRemaining(blockedUntil) : null} />
    );
  }

  const [results, ballot] = await Promise.all([
    getEventResults(event, invited ? email : null),
    invited && email ? getBallot(event.id, email) : null,
  ]);

  return (
    <EventBoard
      key={`${event.id}:${invited ? email : "anonymous"}`}
      event={event}
      description={<RichContent html={event.descriptionHtml} />}
      results={results}
      ballot={ballot}
      email={email}
      invited={invited}
      isCreator={isCreator}
      initialNow={Date.now()}
    />
  );
}
