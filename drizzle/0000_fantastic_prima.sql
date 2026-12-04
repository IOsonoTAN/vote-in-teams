CREATE TABLE "date_votes" (
	"event_id" text NOT NULL,
	"email" text NOT NULL,
	"date" text NOT NULL,
	CONSTRAINT "date_votes_event_id_email_date_pk" PRIMARY KEY("event_id","email","date")
);
--> statement-breakpoint
CREATE TABLE "event_invites" (
	"event_id" text NOT NULL,
	"email" text NOT NULL,
	CONSTRAINT "event_invites_event_id_email_pk" PRIMARY KEY("event_id","email")
);
--> statement-breakpoint
CREATE TABLE "event_options" (
	"id" serial PRIMARY KEY NOT NULL,
	"event_id" text NOT NULL,
	"name" text NOT NULL,
	"url" text,
	"map_url" text,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "events" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"description_html" text DEFAULT '' NOT NULL,
	"start_date" text NOT NULL,
	"end_date" text NOT NULL,
	"include_weekends" boolean DEFAULT false NOT NULL,
	"voting_starts_at" timestamp with time zone NOT NULL,
	"voting_ends_at" timestamp with time zone NOT NULL,
	"options_enabled" boolean DEFAULT false NOT NULL,
	"options_label" text DEFAULT 'Restaurant' NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "option_votes" (
	"option_id" integer NOT NULL,
	"email" text NOT NULL,
	CONSTRAINT "option_votes_option_id_email_pk" PRIMARY KEY("option_id","email")
);
--> statement-breakpoint
ALTER TABLE "date_votes" ADD CONSTRAINT "date_votes_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_invites" ADD CONSTRAINT "event_invites_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_options" ADD CONSTRAINT "event_options_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "option_votes" ADD CONSTRAINT "option_votes_option_id_event_options_id_fk" FOREIGN KEY ("option_id") REFERENCES "public"."event_options"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "event_options_event_name_idx" ON "event_options" USING btree ("event_id",lower("name"));--> statement-breakpoint
CREATE INDEX "events_created_by_idx" ON "events" USING btree ("created_by");