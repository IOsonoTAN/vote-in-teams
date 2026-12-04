import { cookies } from "next/headers";
import { ADMIN_COOKIE, PARTICIPANT_COOKIE, verifySession } from "@/lib/crypto";
import { isAdminEmail, normalizeEmail } from "@/lib/emails";
import { getEvent, isInvited, type EventView } from "@/lib/queries";

export class NotAllowedError extends Error {
  constructor(message = "You are not allowed to do this.") {
    super(message);
  }
}

export async function getParticipantEmail() {
  const cookieStore = await cookies();
  const session = await verifySession("participant", cookieStore.get(PARTICIPANT_COOKIE)?.value);
  return session ? normalizeEmail(session.email) : null;
}

export async function getAdminEmail() {
  const cookieStore = await cookies();
  const session = await verifySession("admin", cookieStore.get(ADMIN_COOKIE)?.value);
  if (!session || !isAdminEmail(session.email)) {
    return null;
  }
  return normalizeEmail(session.email);
}

export async function requireAdmin() {
  const email = await getAdminEmail();
  if (!email) {
    throw new NotAllowedError("Please sign in as an event creator.");
  }
  return email;
}

export async function requireEventOwner(eventId: string): Promise<{ email: string; event: EventView }> {
  const email = await requireAdmin();
  const event = await getEvent(eventId);
  if (!event || event.createdBy !== email) {
    throw new NotAllowedError("Event not found.");
  }
  return { email, event };
}

export async function requireInvited(eventId: string): Promise<{ email: string; event: EventView }> {
  const email = await getParticipantEmail();
  if (!email) {
    throw new NotAllowedError("Enter your invited email to do this.");
  }
  const event = await getEvent(eventId);
  if (!event) {
    throw new NotAllowedError("Event not found.");
  }
  if (!(await isInvited(eventId, email))) {
    throw new NotAllowedError("This email is not invited to this event.");
  }
  return { email, event };
}
