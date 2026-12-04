"use server";

import { and, eq, inArray, notInArray, or } from "drizzle-orm";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { dateTimeVotes, dateVotes, eventInvites, eventOptions, events, optionVotes } from "@/db/schema";
import {
  ADMIN_COOKIE,
  ADMIN_MAX_AGE_SECONDS,
  generateEventId,
  signSession,
  verifyPasscode,
} from "@/lib/crypto";
import { invalidateEvent, invalidateInvites, invalidateResults } from "@/lib/cache";
import { MAX_TIME_SLOTS, TIME_PATTERN, buildEventDates, validateDateRange } from "@/lib/dates";
import { getDb } from "@/lib/db";
import { isAdminEmail, normalizeEmail } from "@/lib/emails";
import { MAX_OPTIONS_PER_ADD, MAX_OPTIONS_PER_EVENT, parseOptionLines } from "@/lib/options";
import { parseEmailList } from "@/lib/links";
import { sanitizeDescription } from "@/lib/sanitize";
import { NotAllowedError, requireAdmin, requireEventOwner } from "@/lib/session";

export type AdminResult = { ok: true } | { ok: false; error: string };
export type CreateEventResult = { ok: true; id: string } | { ok: false; error: string };

const MAX_INVITES = 500;

const eventSchema = z
  .object({
    title: z.string().trim().min(1, "Title is required").max(120, "Title is too long"),
    descriptionHtml: z.string().max(20000, "Description is too long"),
    startDate: z.string(),
    endDate: z.string(),
    includeWeekends: z.boolean(),
    votingStartsAt: z.string().refine((value) => !Number.isNaN(Date.parse(value)), "Enter a valid voting start"),
    votingEndsAt: z.string().refine((value) => !Number.isNaN(Date.parse(value)), "Enter a valid voting end"),
    optionsEnabled: z.boolean(),
    optionsLabel: z.string().trim().max(40, "Label is too long"),
    requireEmailVerification: z.boolean(),
    timeSlots: z
      .array(z.string().regex(TIME_PATTERN, "Enter times as HH:MM"))
      .max(MAX_TIME_SLOTS, `You can add at most ${MAX_TIME_SLOTS} times`)
      .transform((value) => [...new Set(value)].sort()),
  })
  .superRefine((value, context) => {
    const rangeError = validateDateRange(value.startDate, value.endDate);
    if (rangeError) {
      context.addIssue({ code: "custom", message: rangeError });
      return;
    }
    if (buildEventDates(value.startDate, value.endDate, value.includeWeekends).length === 0) {
      context.addIssue({ code: "custom", message: "The selected range has no votable days" });
    }
    if (Date.parse(value.votingEndsAt) <= Date.parse(value.votingStartsAt)) {
      context.addIssue({ code: "custom", message: "Voting must end after it starts" });
    }
    if (value.optionsEnabled && value.optionsLabel === "") {
      context.addIssue({ code: "custom", message: "Enter a label for the options, for example Restaurant" });
    }
  });

export type EventInput = z.input<typeof eventSchema>;

function fail(error: unknown): { ok: false; error: string } {
  if (error instanceof NotAllowedError) {
    return { ok: false, error: error.message };
  }
  if (error instanceof z.ZodError) {
    return { ok: false, error: error.issues[0]?.message ?? "Invalid input" };
  }
  return { ok: false, error: "Something went wrong. Please try again." };
}

export async function adminSignIn(input: { email: string; passcode: string }): Promise<AdminResult> {
  try {
    const email = normalizeEmail(input.email ?? "");
    const valid = isAdminEmail(email) && (await verifyPasscode(input.passcode ?? ""));
    if (!valid) {
      return { ok: false, error: "Invalid email or passcode" };
    }

    const cookieStore = await cookies();
    cookieStore.set(ADMIN_COOKIE, await signSession("admin", email), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: ADMIN_MAX_AGE_SECONDS,
    });

    revalidatePath("/admin");
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function adminSignOut() {
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_COOKIE);
  revalidatePath("/admin");
}

export async function createEvent(
  input: EventInput & { invitesText: string; optionsText?: string },
): Promise<CreateEventResult> {
  try {
    const email = await requireAdmin();
    const parsed = eventSchema.parse(input);
    const invites = parseEmailList(input.invitesText ?? "");
    if (invites.invalid.length > 0) {
      return { ok: false, error: `Invalid email: ${invites.invalid[0]}` };
    }
    if (invites.valid.length > MAX_INVITES) {
      return { ok: false, error: `You can invite at most ${MAX_INVITES} emails per event` };
    }
    const options = parsed.optionsEnabled ? parseOptionLines(input.optionsText ?? "") : { valid: [], invalid: [], duplicates: 0 };
    if (options.invalid.length > 0) {
      return { ok: false, error: `Invalid option: ${options.invalid[0]}` };
    }
    if (options.valid.length > MAX_OPTIONS_PER_ADD) {
      return { ok: false, error: `You can add at most ${MAX_OPTIONS_PER_ADD} options at once` };
    }

    const db = getDb();
    const id = generateEventId();
    await db.batch([
      db.insert(events).values({
        id,
        title: parsed.title,
        descriptionHtml: sanitizeDescription(parsed.descriptionHtml),
        startDate: parsed.startDate,
        endDate: parsed.endDate,
        includeWeekends: parsed.includeWeekends,
        votingStartsAt: new Date(parsed.votingStartsAt),
        votingEndsAt: new Date(parsed.votingEndsAt),
        optionsEnabled: parsed.optionsEnabled,
        optionsLabel: parsed.optionsLabel || "Restaurant",
        requireEmailVerification: parsed.requireEmailVerification,
        timeSlots: parsed.timeSlots,
        createdBy: email,
      }),
      ...(invites.valid.length > 0
        ? [db.insert(eventInvites).values(invites.valid.map((invite) => ({ eventId: id, email: invite })))]
        : []),
      ...(options.valid.length > 0
        ? [
            db.insert(eventOptions).values(
              options.valid.map((option) => ({
                eventId: id,
                name: option.name,
                url: option.url,
                mapUrl: option.mapUrl,
                createdBy: email,
              })),
            ),
          ]
        : []),
    ]);

    await invalidateEvent(id);
    revalidatePath("/admin");
    return { ok: true, id };
  } catch (error) {
    return fail(error);
  }
}

export async function updateEvent(eventId: string, input: EventInput): Promise<AdminResult> {
  try {
    const { event } = await requireEventOwner(eventId);
    const parsed = eventSchema.parse(input);
    const db = getDb();

    const dates = buildEventDates(parsed.startDate, parsed.endDate, parsed.includeWeekends);

    await db.batch([
      db
        .update(events)
        .set({
          title: parsed.title,
          descriptionHtml: sanitizeDescription(parsed.descriptionHtml),
          startDate: parsed.startDate,
          endDate: parsed.endDate,
          includeWeekends: parsed.includeWeekends,
          votingStartsAt: new Date(parsed.votingStartsAt),
          votingEndsAt: new Date(parsed.votingEndsAt),
          optionsEnabled: parsed.optionsEnabled,
          optionsLabel: parsed.optionsLabel || event.optionsLabel,
          requireEmailVerification: parsed.requireEmailVerification,
          timeSlots: parsed.timeSlots,
        })
        .where(eq(events.id, event.id)),
      db.delete(dateVotes).where(and(eq(dateVotes.eventId, event.id), notInArray(dateVotes.date, dates))),
      db
        .delete(dateTimeVotes)
        .where(
          parsed.timeSlots.length > 0
            ? and(
                eq(dateTimeVotes.eventId, event.id),
                or(notInArray(dateTimeVotes.date, dates), notInArray(dateTimeVotes.time, parsed.timeSlots)),
              )
            : eq(dateTimeVotes.eventId, event.id),
        ),
    ]);

    await invalidateEvent(event.id);
    revalidatePath("/admin");
    revalidatePath(`/e/${event.id}`);
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function deleteEvent(eventId: string): Promise<AdminResult> {
  try {
    const { event } = await requireEventOwner(eventId);
    const db = getDb();
    await db.delete(events).where(eq(events.id, event.id));

    await invalidateEvent(event.id);
    revalidatePath("/admin");
    revalidatePath(`/e/${event.id}`);
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function addInvites(eventId: string, text: string): Promise<AdminResult & { added?: number }> {
  try {
    const { event } = await requireEventOwner(eventId);
    const parsed = parseEmailList(text ?? "");
    if (parsed.invalid.length > 0) {
      return { ok: false, error: `Invalid email: ${parsed.invalid[0]}` };
    }
    if (parsed.valid.length === 0) {
      return { ok: false, error: "Enter at least one email address" };
    }

    const db = getDb();
    const existing = await db
      .select({ email: eventInvites.email })
      .from(eventInvites)
      .where(eq(eventInvites.eventId, event.id));
    const existingSet = new Set(existing.map((row) => row.email));
    const fresh = parsed.valid.filter((email) => !existingSet.has(email));
    if (existing.length + fresh.length > MAX_INVITES) {
      return { ok: false, error: `You can invite at most ${MAX_INVITES} emails per event` };
    }
    if (fresh.length > 0) {
      await db.insert(eventInvites).values(fresh.map((email) => ({ eventId: event.id, email })));
    }

    await invalidateInvites(event.id);
    revalidatePath(`/admin/events/${event.id}`);
    return { ok: true, added: fresh.length };
  } catch (error) {
    return fail(error);
  }
}

export async function removeInvite(eventId: string, email: string): Promise<AdminResult> {
  try {
    const { event } = await requireEventOwner(eventId);
    const db = getDb();
    const normalized = normalizeEmail(email);
    await db.batch([
      db.delete(eventInvites).where(and(eq(eventInvites.eventId, event.id), eq(eventInvites.email, normalized))),
      db.delete(dateVotes).where(and(eq(dateVotes.eventId, event.id), eq(dateVotes.email, normalized))),
      db
        .delete(optionVotes)
        .where(
          and(
            eq(optionVotes.email, normalized),
            inArray(
              optionVotes.optionId,
              db.select({ id: eventOptions.id }).from(eventOptions).where(eq(eventOptions.eventId, event.id)),
            ),
          ),
        ),
    ]);

    await invalidateInvites(event.id);
    revalidatePath(`/admin/events/${event.id}`);
    revalidatePath(`/e/${event.id}`);
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export type AddOptionsResult = { ok: true; added: number; skipped: number } | { ok: false; error: string };

export async function addOptionsAsOwner(eventId: string, text: string): Promise<AddOptionsResult> {
  try {
    const { event } = await requireEventOwner(eventId);
    if (!event.optionsEnabled) {
      return { ok: false, error: "Turn on the second question and save before adding options." };
    }
    const parsed = parseOptionLines(text ?? "");
    if (parsed.invalid.length > 0) {
      return { ok: false, error: `Check this line: ${parsed.invalid[0]}` };
    }
    if (parsed.valid.length === 0) {
      return { ok: false, error: "Enter at least one option" };
    }
    if (parsed.valid.length > MAX_OPTIONS_PER_ADD) {
      return { ok: false, error: `You can add at most ${MAX_OPTIONS_PER_ADD} options at once` };
    }

    const db = getDb();
    const existing = await db
      .select({ name: eventOptions.name })
      .from(eventOptions)
      .where(eq(eventOptions.eventId, event.id));
    const existingNames = new Set(existing.map((row) => row.name.toLowerCase()));
    const fresh = parsed.valid.filter((option) => !existingNames.has(option.name.toLowerCase()));
    if (existing.length + fresh.length > MAX_OPTIONS_PER_EVENT) {
      return { ok: false, error: `An event can have at most ${MAX_OPTIONS_PER_EVENT} options` };
    }
    if (fresh.length > 0) {
      await db.insert(eventOptions).values(
        fresh.map((option) => ({
          eventId: event.id,
          name: option.name,
          url: option.url,
          mapUrl: option.mapUrl,
          createdBy: event.createdBy,
        })),
      );
    }

    await invalidateResults(event.id);
    revalidatePath(`/admin/events/${event.id}`);
    revalidatePath(`/e/${event.id}`);
    return { ok: true, added: fresh.length, skipped: parsed.valid.length - fresh.length + parsed.duplicates };
  } catch (error) {
    return fail(error);
  }
}

export async function deleteOptionAsOwner(eventId: string, optionId: number): Promise<AdminResult> {
  try {
    const { event } = await requireEventOwner(eventId);
    const id = z.number().int().positive().parse(optionId);
    const db = getDb();
    await db.delete(eventOptions).where(and(eq(eventOptions.eventId, event.id), inArray(eventOptions.id, [id])));

    await invalidateResults(event.id);
    revalidatePath(`/e/${event.id}`);
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}
