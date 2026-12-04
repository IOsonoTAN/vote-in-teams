"use client";

import { CalendarClock, Clock3, Lock, Trophy } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { formatCountdown } from "@/components/use-now";
import { formatVoteDate, leadingTimes, type EventStatus } from "@/lib/dates";
import type { Results } from "@/lib/queries";
import { cn } from "@/lib/utils";

type EventStatusBannerProps = {
  status: EventStatus;
  now: number;
  votingStartsAt: string;
  votingEndsAt: string;
  results: Results;
  optionsEnabled: boolean;
  optionsLabel: string;
};

function winners<T extends { count: number }>(items: T[]) {
  const max = Math.max(0, ...items.map((item) => item.count));
  return max > 0 ? items.filter((item) => item.count === max) : [];
}

function formatWindow(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function EventStatusBanner({
  status,
  now,
  votingStartsAt,
  votingEndsAt,
  results,
  optionsEnabled,
  optionsLabel,
}: EventStatusBannerProps) {
  const winningDates = winners(results.dates);
  const winningOptions = optionsEnabled ? winners(results.options) : [];

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.section
        key={status}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.25 }}
        aria-live="polite"
        className={cn(
          "rounded-2xl border p-4 sm:p-5",
          status === "open" && "border-primary/25 bg-primary/5",
          status === "upcoming" && "border-amber-500/30 bg-amber-500/10",
          status === "closed" && "bg-muted/50",
        )}
      >
        {status === "open" && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="flex items-center gap-2 text-sm font-medium text-primary">
              <span className="relative flex size-2.5">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary/60" />
                <span className="relative inline-flex size-2.5 rounded-full bg-primary" />
              </span>
              Voting is open
            </span>
            <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Clock3 className="size-4" />
              Closes in <span className="font-medium tabular-nums text-foreground">{formatCountdown(new Date(votingEndsAt).getTime() - now)}</span>
            </span>
          </div>
        )}
        {status === "upcoming" && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="flex items-center gap-2 text-sm font-medium text-amber-700 dark:text-amber-300">
              <CalendarClock className="size-4" />
              Voting has not started yet
            </span>
            <span className="text-sm text-muted-foreground">
              Opens in <span className="font-medium tabular-nums text-foreground">{formatCountdown(new Date(votingStartsAt).getTime() - now)}</span>
              {" · "}
              {formatWindow(votingStartsAt)}
            </span>
          </div>
        )}
        {status === "closed" && (
          <div className="grid grid-cols-1 gap-3">
            <span className="flex items-center gap-2 text-sm font-medium">
              <Lock className="size-4 text-muted-foreground" />
              Voting closed on {formatWindow(votingEndsAt)}. Final standings below.
            </span>
            <div className="flex flex-wrap gap-3">
              <div className="flex min-w-48 items-center gap-3 rounded-xl bg-card p-3 shadow-soft">
                <span className="flex size-9 items-center justify-center rounded-full bg-brand-gradient text-white">
                  <Trophy className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">Winning date</p>
                  <p className="truncate text-sm font-semibold">
                    {winningDates.length > 0
                      ? winningDates
                          .map((item) => {
                            const times = leadingTimes(results.times, item.date);
                            return `${formatVoteDate(item.date).full}${times.length > 0 ? ` at ${times.join(" / ")}` : ""}`;
                          })
                          .join(" · ")
                      : "No votes were cast"}
                  </p>
                </div>
              </div>
              {optionsEnabled && (
                <div className="flex min-w-48 items-center gap-3 rounded-xl bg-card p-3 shadow-soft">
                  <span className="flex size-9 items-center justify-center rounded-full bg-brand-gradient text-white">
                    <Trophy className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">Winning {optionsLabel.toLowerCase()}</p>
                    <p className="truncate text-sm font-semibold">
                      {winningOptions.length > 0
                        ? winningOptions.map((item) => item.name).join(" · ")
                        : "No votes were cast"}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </motion.section>
    </AnimatePresence>
  );
}
