CREATE TABLE "date_time_votes" (
	"event_id" text NOT NULL,
	"email" text NOT NULL,
	"date" text NOT NULL,
	"time" text NOT NULL,
	CONSTRAINT "date_time_votes_event_id_email_date_time_pk" PRIMARY KEY("event_id","email","date","time")
);
--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "time_slots" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "date_time_votes" ADD CONSTRAINT "date_time_votes_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;