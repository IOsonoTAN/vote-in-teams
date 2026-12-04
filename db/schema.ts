import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const events = pgTable(
  "events",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    descriptionHtml: text("description_html").notNull().default(""),
    startDate: text("start_date").notNull(),
    endDate: text("end_date").notNull(),
    includeWeekends: boolean("include_weekends").notNull().default(false),
    votingStartsAt: timestamp("voting_starts_at", { withTimezone: true }).notNull(),
    votingEndsAt: timestamp("voting_ends_at", { withTimezone: true }).notNull(),
    optionsEnabled: boolean("options_enabled").notNull().default(false),
    optionsLabel: text("options_label").notNull().default("Restaurant"),
    requireEmailVerification: boolean("require_email_verification").notNull().default(false),
    timeSlots: text("time_slots").array().notNull().default(sql`'{}'::text[]`),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("events_created_by_idx").on(table.createdBy)],
);

export const eventInvites = pgTable(
  "event_invites",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
  },
  (table) => [primaryKey({ columns: [table.eventId, table.email] })],
);

export const emailAttempts = pgTable(
  "email_attempts",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    ipHash: text("ip_hash").notNull(),
    failures: integer("failures").notNull().default(0),
    blockedUntil: timestamp("blocked_until", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.eventId, table.ipHash] })],
);

export const dateVotes = pgTable(
  "date_votes",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    date: text("date").notNull(),
  },
  (table) => [primaryKey({ columns: [table.eventId, table.email, table.date] })],
);

export const dateTimeVotes = pgTable(
  "date_time_votes",
  {
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    date: text("date").notNull(),
    time: text("time").notNull(),
  },
  (table) => [primaryKey({ columns: [table.eventId, table.email, table.date, table.time] })],
);

export const eventOptions = pgTable(
  "event_options",
  {
    id: serial("id").primaryKey(),
    eventId: text("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    url: text("url"),
    mapUrl: text("map_url"),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("event_options_event_name_idx").on(table.eventId, sql`lower(${table.name})`)],
);

export const optionVotes = pgTable(
  "option_votes",
  {
    optionId: integer("option_id")
      .notNull()
      .references(() => eventOptions.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
  },
  (table) => [primaryKey({ columns: [table.optionId, table.email] })],
);
