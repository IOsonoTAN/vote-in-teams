"use server";

import { and, eq, inArray, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { dateTimeVotes, dateVotes, eventOptions, optionVotes } from "@/db/schema";
import { PARTICIPANT_COOKIE, PARTICIPANT_MAX_AGE_SECONDS, signSession } from "@/lib/crypto";
import { invalidateResults } from "@/lib/cache";
import { TIME_PATTERN, buildEventDates, getEventStatus } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { normalizeEmail } from "@/lib/emails";
import { isGoogleMapsUrl, isHttpUrl } from "@/lib/links";
import { getEvent, isInvited } from "@/lib/queries";
import { blockedMessage, clearFailures, getBlock, recordFailure } from "@/lib/rate-limit";
import { NotAllowedError, requireInvited } from "@/lib/session";

export type ActionResult = { ok: true } | { ok: false; error: string };

const emailSchema = z.string().trim().email("Enter a valid email address").max(254);

const voteSchema = z.object({
  eventId: z.string().min(1).max(40),
  dates: z.array(z.string()).max(100),
  times: z.array(z.string().max(16)).max(1200),
  optionIds: z.array(z.number().int().positive()).max(200),
});

const optionalUrl = (check: (value: string) => boolean, message: string) =>
  z
    .string()
    .trim()
    .max(500, "Link is too long")
    .transform((value) => (value === "" ? null : value))
    .refine((value) => value === null || check(value), message);

const optionSchema = z.object({
  eventId: z.string().min(1).max(40),
  name: z.string().trim().min(1, "Name is required").max(100, "Name is too long"),
  url: optionalUrl(isHttpUrl, "Website must be a valid http or https link"),
  mapUrl: optionalUrl(isGoogleMapsUrl, "Enter a Google Maps link (google.com/maps or maps.app.goo.gl)"),
});

function fail(error: unknown): ActionResult {
  if (error instanceof NotAllowedError) {
    return { ok: false, error: error.message };
  }
  if (error instanceof z.ZodError) {
    return { ok: false, error: error.issues[0]?.message ?? "Invalid input" };
  }
  if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
    return { ok: false, error: "An option with this name already exists" };
  }
  return { ok: false, error: "Something went wrong. Please try again." };
}

export async function signInToEvent(input: { eventId: string; email: string }): Promise<ActionResult> {
  try {
    const parsed = emailSchema.safeParse(input.email);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Enter a valid email address" };
    }
    const event = await getEvent(input.eventId);
    if (!event) {
      return { ok: false, error: "Event not found" };
    }
    const blockedUntil = await getBlock(event.id);
    if (blockedUntil) {
      return { ok: false, error: blockedMessage(blockedUntil) };
    }

    const email = normalizeEmail(parsed.data);
    if (!(await isInvited(event.id, email))) {
      const failure = await recordFailure(event.id);
      if (failure.blockedUntil) {
        return { ok: false, error: blockedMessage(failure.blockedUntil) };
      }
      return {
        ok: false,
        error: `This email is not invited to this event. ${failure.attemptsLeft} ${failure.attemptsLeft === 1 ? "attempt" : "attempts"} left.`,
      };
    }
    await clearFailures(event.id);

    const cookieStore = await cookies();
    cookieStore.set(PARTICIPANT_COOKIE, await signSession("participant", email), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: PARTICIPANT_MAX_AGE_SECONDS,
    });

    revalidatePath(`/e/${event.id}`);
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function signOutParticipant(eventId: string) {
  const cookieStore = await cookies();
  cookieStore.delete(PARTICIPANT_COOKIE);
  revalidatePath(`/e/${eventId}`);
}

export async function submitVote(input: {
  eventId: string;
  dates: string[];
  times: string[];
  optionIds: number[];
}): Promise<ActionResult> {
  try {
    const parsed = voteSchema.parse(input);
    const { email, event } = await requireInvited(parsed.eventId);
    if (getEventStatus(event.votingStartsAt, event.votingEndsAt) !== "open") {
      return { ok: false, error: "Voting is not open for this event" };
    }

    const allowedDates = new Set(buildEventDates(event.startDate, event.endDate, event.includeWeekends));
    const dates = [...new Set(parsed.dates)];
    if (dates.some((date) => !allowedDates.has(date))) {
      return { ok: false, error: "One of the selected dates is not available" };
    }

    const selectedDates = new Set(dates);
    const allowedTimes = new Set(event.timeSlots);
    const timeEntries = [...new Set(event.timeSlots.length > 0 ? parsed.times : [])].map((key) => ({
      date: key.slice(0, 10),
      time: key.slice(11),
    }));
    if (
      timeEntries.some(
        (entry) => !selectedDates.has(entry.date) || !TIME_PATTERN.test(entry.time) || !allowedTimes.has(entry.time),
      )
    ) {
      return { ok: false, error: "One of the selected times is not available" };
    }

    const db = getDb();
    const requestedIds = event.optionsEnabled ? [...new Set(parsed.optionIds)] : [];
    const existing =
      requestedIds.length > 0
        ? await db
            .select({ id: eventOptions.id })
            .from(eventOptions)
            .where(and(eq(eventOptions.eventId, event.id), inArray(eventOptions.id, requestedIds)))
        : [];
    const optionIds = existing.map((row) => row.id);

    await db.batch([
      db.delete(dateVotes).where(and(eq(dateVotes.eventId, event.id), eq(dateVotes.email, email))),
      db.delete(dateTimeVotes).where(and(eq(dateTimeVotes.eventId, event.id), eq(dateTimeVotes.email, email))),
      db
        .delete(optionVotes)
        .where(
          and(
            eq(optionVotes.email, email),
            inArray(
              optionVotes.optionId,
              db.select({ id: eventOptions.id }).from(eventOptions).where(eq(eventOptions.eventId, event.id)),
            ),
          ),
        ),
      ...(dates.length > 0
        ? [db.insert(dateVotes).values(dates.map((date) => ({ eventId: event.id, email, date })))]
        : []),
      ...(timeEntries.length > 0
        ? [
            db
              .insert(dateTimeVotes)
              .values(timeEntries.map((entry) => ({ eventId: event.id, email, date: entry.date, time: entry.time }))),
          ]
        : []),
      ...(optionIds.length > 0
        ? [db.insert(optionVotes).values(optionIds.map((optionId) => ({ optionId, email })))]
        : []),
    ]);

    await invalidateResults(event.id);
    revalidatePath(`/e/${event.id}`);
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

async function requireOpenOptions(eventId: string) {
  const context = await requireInvited(eventId);
  if (!context.event.optionsEnabled) {
    throw new NotAllowedError("This event has no options to add.");
  }
  if (getEventStatus(context.event.votingStartsAt, context.event.votingEndsAt) === "closed") {
    throw new NotAllowedError("Voting has closed for this event.");
  }
  return context;
}

export async function addOption(input: {
  eventId: string;
  name: string;
  url: string;
  mapUrl: string;
}): Promise<ActionResult> {
  try {
    const parsed = optionSchema.parse(input);
    const { email, event } = await requireOpenOptions(parsed.eventId);
    const db = getDb();

    const duplicate = await db
      .select({ id: eventOptions.id })
      .from(eventOptions)
      .where(and(eq(eventOptions.eventId, event.id), sql`lower(${eventOptions.name}) = lower(${parsed.name})`))
      .limit(1);
    if (duplicate.length > 0) {
      return { ok: false, error: "An option with this name already exists" };
    }

    await db
      .insert(eventOptions)
      .values({ eventId: event.id, name: parsed.name, url: parsed.url, mapUrl: parsed.mapUrl, createdBy: email });

    await invalidateResults(event.id);
    revalidatePath(`/e/${event.id}`);
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function updateOption(input: {
  eventId: string;
  id: number;
  name: string;
  url: string;
  mapUrl: string;
}): Promise<ActionResult> {
  try {
    const id = z.number().int().positive().parse(input.id);
    const parsed = optionSchema.parse(input);
    const { email, event } = await requireOpenOptions(parsed.eventId);
    const db = getDb();

    const duplicate = await db
      .select({ id: eventOptions.id })
      .from(eventOptions)
      .where(
        and(
          eq(eventOptions.eventId, event.id),
          sql`lower(${eventOptions.name}) = lower(${parsed.name}) and ${eventOptions.id} <> ${id}`,
        ),
      )
      .limit(1);
    if (duplicate.length > 0) {
      return { ok: false, error: "An option with this name already exists" };
    }

    const updated = await db
      .update(eventOptions)
      .set({ name: parsed.name, url: parsed.url, mapUrl: parsed.mapUrl })
      .where(and(eq(eventOptions.id, id), eq(eventOptions.eventId, event.id), eq(eventOptions.createdBy, email)))
      .returning({ id: eventOptions.id });
    if (updated.length === 0) {
      return { ok: false, error: "You can only edit options you added" };
    }

    await invalidateResults(event.id);
    revalidatePath(`/e/${event.id}`);
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function deleteOption(input: { eventId: string; id: number }): Promise<ActionResult> {
  try {
    const id = z.number().int().positive().parse(input.id);
    const { email, event } = await requireOpenOptions(input.eventId);
    const db = getDb();

    const deleted = await db
      .delete(eventOptions)
      .where(and(eq(eventOptions.id, id), eq(eventOptions.eventId, event.id), eq(eventOptions.createdBy, email)))
      .returning({ id: eventOptions.id });
    if (deleted.length === 0) {
      return { ok: false, error: "You can only delete options you added" };
    }

    await invalidateResults(event.id);
    revalidatePath(`/e/${event.id}`);
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}
