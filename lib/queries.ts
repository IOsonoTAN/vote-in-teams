import { and, asc, desc, eq, sql } from "drizzle-orm";
import { dateTimeVotes, dateVotes, eventInvites, eventOptions, events, optionVotes } from "@/db/schema";
import {
  CACHE_TTL_SECONDS,
  MISSING_TTL_SECONDS,
  cacheGet,
  cacheSet,
  eventKey,
  invitesCheck,
  invitesStore,
  resultsKey,
} from "@/lib/cache";
import { getDb } from "@/lib/db";
import { buildEventDates, timeKey } from "@/lib/dates";

export type EventView = {
  id: string;
  title: string;
  descriptionHtml: string;
  startDate: string;
  endDate: string;
  includeWeekends: boolean;
  votingStartsAt: string;
  votingEndsAt: string;
  optionsEnabled: boolean;
  optionsLabel: string;
  requireEmailVerification: boolean;
  timeSlots: string[];
  createdBy: string;
};

export type DateResult = { date: string; count: number };

export type TimeResult = { date: string; time: string; count: number };

export type OptionResult = {
  id: number;
  name: string;
  url: string | null;
  mapUrl: string | null;
  isOwner: boolean;
  count: number;
};

export type Results = {
  voters: number;
  invited: number;
  dates: DateResult[];
  times: TimeResult[];
  options: OptionResult[];
  voterEmails: string[] | null;
};

export type Ballot = {
  dates: string[];
  times: string[];
  optionIds: number[];
};

export type EventSummary = EventView & {
  invited: number;
  voters: number;
};

export type InviteView = { email: string; voted: boolean };

function toEventView(row: typeof events.$inferSelect): EventView {
  return {
    id: row.id,
    title: row.title,
    descriptionHtml: row.descriptionHtml,
    startDate: row.startDate,
    endDate: row.endDate,
    includeWeekends: row.includeWeekends,
    votingStartsAt: row.votingStartsAt.toISOString(),
    votingEndsAt: row.votingEndsAt.toISOString(),
    optionsEnabled: row.optionsEnabled,
    optionsLabel: row.optionsLabel,
    requireEmailVerification: row.requireEmailVerification,
    timeSlots: row.timeSlots,
    createdBy: row.createdBy,
  };
}

export async function getEvent(eventId: string): Promise<EventView | null> {
  const cached = await cacheGet<EventView | { missing: true }>(eventKey(eventId));
  if (cached) {
    return "missing" in cached ? null : cached;
  }

  const db = getDb();
  const rows = await db.select().from(events).where(eq(events.id, eventId)).limit(1);
  const event = rows[0] ? toEventView(rows[0]) : null;
  await cacheSet(eventKey(eventId), event ?? { missing: true }, event ? CACHE_TTL_SECONDS : MISSING_TTL_SECONDS);
  return event;
}

export async function listEventsByCreator(email: string): Promise<EventSummary[]> {
  const db = getDb();
  const rows = await db
    .select({
      event: events,
      invited: sql<number>`(select count(*)::int from event_invites ei where ei.event_id = "events"."id")`,
      voters: sql<number>`(select count(*)::int from (select dv.email from date_votes dv where dv.event_id = "events"."id" union select ov.email from option_votes ov join event_options eo on eo.id = ov.option_id where eo.event_id = "events"."id") v)`,
    })
    .from(events)
    .where(eq(events.createdBy, email))
    .orderBy(desc(events.createdAt));

  return rows.map((row) => ({ ...toEventView(row.event), invited: row.invited, voters: row.voters }));
}

type SharedResults = Omit<Results, "options" | "voterEmails"> & {
  options: (Omit<OptionResult, "isOwner"> & { createdBy: string })[];
  voterEmails: string[];
};

export async function getEventResults(event: EventView, viewerEmail: string | null): Promise<Results> {
  let shared = await cacheGet<SharedResults>(resultsKey(event.id));
  if (!shared) {
    shared = await loadSharedResults(event);
    await cacheSet(resultsKey(event.id), shared);
  }

  return {
    ...shared,
    voterEmails: viewerEmail !== null ? shared.voterEmails : null,
    options: shared.options.map(({ createdBy, ...option }) => ({
      ...option,
      isOwner: viewerEmail !== null && createdBy === viewerEmail,
    })),
  };
}

async function loadSharedResults(event: EventView): Promise<SharedResults> {
  const db = getDb();

  const [dateRows, timeRows, optionRows, voterRows, inviteRows] = await Promise.all([
    db
      .select({ date: dateVotes.date, count: sql<number>`count(*)::int` })
      .from(dateVotes)
      .where(eq(dateVotes.eventId, event.id))
      .groupBy(dateVotes.date),
    db
      .select({ date: dateTimeVotes.date, time: dateTimeVotes.time, count: sql<number>`count(*)::int` })
      .from(dateTimeVotes)
      .where(eq(dateTimeVotes.eventId, event.id))
      .groupBy(dateTimeVotes.date, dateTimeVotes.time),
    db
      .select({
        id: eventOptions.id,
        name: eventOptions.name,
        url: eventOptions.url,
        mapUrl: eventOptions.mapUrl,
        createdBy: eventOptions.createdBy,
        count: sql<number>`count(${optionVotes.email})::int`,
      })
      .from(eventOptions)
      .leftJoin(optionVotes, eq(optionVotes.optionId, eventOptions.id))
      .where(eq(eventOptions.eventId, event.id))
      .groupBy(eventOptions.id)
      .orderBy(asc(eventOptions.createdAt)),
    db.execute<{ email: string }>(
      sql`select email from (select email from date_votes where event_id = ${event.id} union select ov.email from option_votes ov join event_options eo on eo.id = ov.option_id where eo.event_id = ${event.id}) v order by email`,
    ),
    db
      .select({ invited: sql<number>`count(*)::int` })
      .from(eventInvites)
      .where(eq(eventInvites.eventId, event.id)),
  ]);

  const dateCounts = new Map(dateRows.map((row) => [row.date, row.count]));
  const dates = buildEventDates(event.startDate, event.endDate, event.includeWeekends);

  const voterEmails = voterRows.rows.map((row) => row.email);

  return {
    voters: voterEmails.length,
    invited: inviteRows[0]?.invited ?? 0,
    dates: dates.map((date) => ({ date, count: dateCounts.get(date) ?? 0 })),
    times: timeRows,
    options: optionRows,
    voterEmails,
  };
}

export async function getBallot(eventId: string, email: string): Promise<Ballot> {
  const db = getDb();

  const [dateRows, timeRows, optionRows] = await Promise.all([
    db
      .select({ date: dateVotes.date })
      .from(dateVotes)
      .where(and(eq(dateVotes.eventId, eventId), eq(dateVotes.email, email))),
    db
      .select({ date: dateTimeVotes.date, time: dateTimeVotes.time })
      .from(dateTimeVotes)
      .where(and(eq(dateTimeVotes.eventId, eventId), eq(dateTimeVotes.email, email))),
    db
      .select({ optionId: optionVotes.optionId })
      .from(optionVotes)
      .innerJoin(eventOptions, eq(eventOptions.id, optionVotes.optionId))
      .where(and(eq(eventOptions.eventId, eventId), eq(optionVotes.email, email))),
  ]);

  return {
    dates: dateRows.map((row) => row.date),
    times: timeRows.map((row) => timeKey(row.date, row.time)),
    optionIds: optionRows.map((row) => row.optionId),
  };
}

export async function isInvited(eventId: string, email: string) {
  const cached = await invitesCheck(eventId, email);
  if (cached !== null) {
    return cached;
  }

  const db = getDb();
  const rows = await db
    .select({ email: eventInvites.email })
    .from(eventInvites)
    .where(eq(eventInvites.eventId, eventId));
  const emails = rows.map((row) => row.email);
  await invitesStore(eventId, emails);
  return emails.includes(email);
}

export async function getOptionNames(eventId: string): Promise<{ id: number; name: string }[]> {
  const db = getDb();
  return db
    .select({ id: eventOptions.id, name: eventOptions.name })
    .from(eventOptions)
    .where(eq(eventOptions.eventId, eventId))
    .orderBy(asc(eventOptions.createdAt));
}

export async function getInvites(eventId: string): Promise<InviteView[]> {
  const db = getDb();
  const rows = await db
    .select({
      email: eventInvites.email,
      voted: sql<boolean>`(exists (select 1 from date_votes dv where dv.event_id = ${eventId} and dv.email = "event_invites"."email") or exists (select 1 from option_votes ov join event_options eo on eo.id = ov.option_id where eo.event_id = ${eventId} and ov.email = "event_invites"."email"))`,
    })
    .from(eventInvites)
    .where(eq(eventInvites.eventId, eventId))
    .orderBy(asc(eventInvites.email));
  return rows;
}
