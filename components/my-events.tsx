"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, CalendarPlus, LogOut, Pencil, Trash2, Users } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { adminSignOut } from "@/app/admin-actions";
import { CopyLinkButton } from "@/components/copy-link-button";
import { CountUp } from "@/components/count-up";
import { DeleteEventDialog } from "@/components/delete-event-dialog";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useNow } from "@/components/use-now";
import { VoteBar } from "@/components/vote-bar";
import { formatVoteDate, getEventStatus, type EventStatus } from "@/lib/dates";
import type { EventSummary } from "@/lib/queries";
import { cn } from "@/lib/utils";

const STATUS_LABEL: Record<EventStatus, string> = {
  upcoming: "Upcoming",
  open: "Open",
  closed: "Closed",
};

const STATUS_CLASS: Record<EventStatus, string> = {
  upcoming: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  open: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  closed: "bg-muted text-muted-foreground",
};

type MyEventsProps = {
  email: string;
  events: EventSummary[];
  initialNow: number;
};

export function MyEvents({ email, events, initialNow }: MyEventsProps) {
  const router = useRouter();
  const now = useNow(initialNow, 30000);
  const [deleting, setDeleting] = useState<{ id: string; title: string } | null>(null);
  const [signingOut, startSignOut] = useTransition();

  function handleSignOut() {
    startSignOut(async () => {
      await adminSignOut();
      router.refresh();
    });
  }

  return (
    <div className="grid grid-cols-1 gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight">My events</h1>
          <p className="text-sm text-muted-foreground">Signed in as {email}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="lg"
            className="h-10 rounded-xl"
            onClick={handleSignOut}
            disabled={signingOut}
          >
            <LogOut />
            Sign out
          </Button>
          <Link
            href="/admin/events/new"
            className={cn(
              buttonVariants({ size: "lg" }),
              "h-10 rounded-xl bg-brand-gradient px-4 text-white shadow-glow hover:opacity-90",
            )}
          >
            <CalendarPlus />
            New event
          </Link>
        </div>
      </div>

      {events.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col items-center gap-4 rounded-3xl border border-dashed bg-card/60 px-6 py-16 text-center"
        >
          <span className="flex size-14 items-center justify-center rounded-2xl bg-brand-gradient text-white shadow-glow">
            <CalendarPlus className="size-6" />
          </span>
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">Create your first event</h2>
            <p className="mx-auto max-w-sm text-sm text-muted-foreground">
              Pick a date range, invite people by email, and share one link so everyone can vote.
            </p>
          </div>
          <Link
            href="/admin/events/new"
            className={cn(
              buttonVariants({ size: "lg" }),
              "h-10 rounded-xl bg-brand-gradient px-5 text-white shadow-glow hover:opacity-90",
            )}
          >
            New event
          </Link>
        </motion.div>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <AnimatePresence initial>
            {events.map((event, index) => {
              const status = getEventStatus(event.votingStartsAt, event.votingEndsAt, new Date(now));
              const percent = event.invited > 0 ? Math.round((event.voters / event.invited) * 100) : 0;
              return (
                <motion.li
                  key={event.id}
                  layout
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.3, delay: Math.min(index, 8) * 0.05 }}
                  whileHover={{ y: -3 }}
                >
                  <Card className="h-full shadow-soft transition-shadow hover:shadow-glow">
                    <CardContent className="flex h-full flex-col gap-4">
                      <div className="flex items-start justify-between gap-3">
                        <Link
                          href={`/admin/events/${event.id}`}
                          className="min-w-0 rounded-md text-lg leading-snug font-semibold outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
                        >
                          <span className="line-clamp-2">{event.title}</span>
                        </Link>
                        <Badge className={cn("shrink-0", STATUS_CLASS[status])}>{STATUS_LABEL[status]}</Badge>
                      </div>
                      <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <CalendarDays className="size-4" />
                        {formatVoteDate(event.startDate).label} to {formatVoteDate(event.endDate).label}
                      </p>
                      <div className="grid grid-cols-1 gap-2">
                        <div className="flex items-center justify-between text-sm">
                          <span className="flex items-center gap-1.5 text-muted-foreground">
                            <Users className="size-4" />
                            <CountUp value={event.voters} className="font-semibold tabular-nums text-foreground" /> of{" "}
                            <CountUp value={event.invited} className="tabular-nums" /> voted
                          </span>
                          <span className="tabular-nums text-muted-foreground">{percent}%</span>
                        </div>
                        <VoteBar percent={percent} leading />
                      </div>
                      <div className="mt-auto flex items-center gap-2 pt-1">
                        <Link
                          href={`/admin/events/${event.id}`}
                          className={cn(buttonVariants({ variant: "secondary", size: "lg" }), "h-10 flex-1 rounded-xl")}
                        >
                          <Pencil />
                          Edit
                        </Link>
                        <CopyLinkButton eventId={event.id} iconOnly />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-lg"
                          aria-label={`Delete ${event.title}`}
                          className="size-10 rounded-xl text-muted-foreground hover:text-destructive"
                          onClick={() => setDeleting({ id: event.id, title: event.title })}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}

      <DeleteEventDialog event={deleting} onClose={() => setDeleting(null)} onDeleted={() => router.refresh()} />
    </div>
  );
}
