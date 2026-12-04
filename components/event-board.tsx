"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  Check,
  Clock3,
  Globe,
  Loader2,
  LogOut,
  MapPin,
  Pencil,
  Plus,
  Settings2,
  Trash2,
  Trophy,
  Undo2,
  Utensils,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { deleteOptionAsOwner } from "@/app/admin-actions";
import { deleteOption, signOutParticipant, submitVote } from "@/app/event-actions";
import { DeleteOptionDialog } from "@/components/delete-option-dialog";
import { EmailStep } from "@/components/email-step";
import { EventStatusBanner } from "@/components/event-status-banner";
import { OptionDialog, type EditingOption } from "@/components/option-dialog";
import { ResultsOverview } from "@/components/results-overview";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { useNow } from "@/components/use-now";
import { VoteBar } from "@/components/vote-bar";
import { buildCalendarWeeks, formatVoteDate, getEventStatus, timeKey } from "@/lib/dates";
import type { Ballot, EventView, Results } from "@/lib/queries";
import { cn } from "@/lib/utils";

const REFRESH_INTERVAL_MS = 10000;

const CALENDAR_WEEKDAYS = [
  { label: "S", name: "Sunday" },
  { label: "M", name: "Monday" },
  { label: "T", name: "Tuesday" },
  { label: "W", name: "Wednesday" },
  { label: "TH", name: "Thursday" },
  { label: "F", name: "Friday" },
  { label: "S", name: "Saturday" },
];

type EventBoardProps = {
  event: EventView;
  description: React.ReactNode;
  results: Results;
  ballot: Ballot | null;
  email: string | null;
  invited: boolean;
  isCreator: boolean;
  initialNow: number;
};

function sameSet<T>(a: Set<T>, b: T[]) {
  return a.size === b.length && b.every((item) => a.has(item));
}

function toggle<T>(set: Set<T>, value: T) {
  const next = new Set(set);
  if (next.has(value)) {
    next.delete(value);
  } else {
    next.add(value);
  }
  return next;
}

function linkButtonClass() {
  return cn(buttonVariants({ variant: "ghost", size: "icon-lg" }), "size-10 rounded-xl text-muted-foreground hover:text-primary");
}

export function EventBoard({ event, description, results, ballot, email, invited, isCreator, initialNow }: EventBoardProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const now = useNow(initialNow);
  const status = getEventStatus(event.votingStartsAt, event.votingEndsAt, new Date(now));
  const signedIn = email !== null && invited;
  const canVote = signedIn && status === "open";
  const canManageOptions = signedIn && status !== "closed";

  const baseline = useMemo(() => ballot ?? { dates: [], times: [], optionIds: [] }, [ballot]);
  const hasVoted = baseline.dates.length + baseline.optionIds.length > 0;

  const [selectedDates, setSelectedDates] = useState(() => new Set(baseline.dates));
  const [selectedTimes, setSelectedTimes] = useState(() => new Set(baseline.times));
  const [selectedOptions, setSelectedOptions] = useState(() => new Set(baseline.optionIds));
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<EditingOption | null>(null);
  const [deleting, setDeleting] = useState<{ id: number; name: string; asOwner: boolean } | null>(null);

  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const bar = barRef.current;
    if (!canVote || !bar) {
      return;
    }
    const apply = () => {
      document.body.style.paddingBottom = `${bar.offsetHeight}px`;
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(bar);
    return () => {
      observer.disconnect();
      document.body.style.paddingBottom = "";
    };
  }, [canVote]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    }, REFRESH_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [router]);

  const validOptionIds = useMemo(() => new Set(results.options.map((item) => item.id)), [results.options]);
  const activeOptions = useMemo(
    () => new Set([...selectedOptions].filter((id) => validOptionIds.has(id))),
    [selectedOptions, validOptionIds],
  );

  const dirty = !sameSet(selectedDates, baseline.dates) || !sameSet(selectedTimes, baseline.times) || !sameSet(activeOptions, baseline.optionIds);

  const maxDateCount = Math.max(0, ...results.dates.map((item) => item.count));
  const maxOptionCount = Math.max(0, ...results.options.map((item) => item.count));
  const closed = status === "closed";

  const dateCounts = useMemo(() => new Map(results.dates.map((item) => [item.date, item.count])), [results.dates]);
  const calendarCells = useMemo(
    () =>
      buildCalendarWeeks(event.startDate, event.endDate, new Set(results.dates.map((item) => item.date))).flat(),
    [event.startDate, event.endDate, results.dates],
  );

  const timeCounts = useMemo(
    () => new Map(results.times.map((item) => [timeKey(item.date, item.time), item.count])),
    [results.times],
  );
  const timeDates = canVote
    ? results.dates.filter((item) => selectedDates.has(item.date))
    : results.dates.filter((item) => results.times.some((entry) => entry.date === item.date));
  const showTimes = event.timeSlots.length > 0 && timeDates.length > 0;

  function toggleDate(date: string) {
    if (selectedDates.has(date)) {
      setSelectedTimes((current) => new Set([...current].filter((key) => !key.startsWith(`${date}T`))));
    }
    setSelectedDates((current) => toggle(current, date));
  }

  function resetSelection() {
    setSelectedTimes(new Set(baseline.times));
    setSelectedDates(new Set(baseline.dates));
    setSelectedOptions(new Set(baseline.optionIds));
  }

  function handleSubmit() {
    startTransition(async () => {
      const result = await submitVote({
        eventId: event.id,
        dates: [...selectedDates],
        times: [...selectedTimes],
        optionIds: [...activeOptions],
      });
      if (result.ok) {
        if (hasVoted) {
          toast.success("Your vote was updated");
        } else {
          toast.success("Your vote was saved");
          const confetti = (await import("canvas-confetti")).default;
          confetti({ particleCount: 110, spread: 75, origin: { y: 0.92 }, disableForReducedMotion: true });
        }
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  function handleSignOut() {
    startTransition(async () => {
      await signOutParticipant(event.id);
      router.refresh();
    });
  }

  function openAddDialog() {
    setEditing(null);
    setDialogOpen(true);
  }

  function openEditDialog(option: EditingOption) {
    setEditing(option);
    setDialogOpen(true);
  }

  return (
    <div className="grid grid-cols-1 gap-6">
      <motion.header
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="grid grid-cols-1 gap-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-2">
            <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">{event.title}</h1>
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <CalendarDays className="size-4" />
              {formatVoteDate(event.startDate).full} to {formatVoteDate(event.endDate).full}
            </p>
          </div>
          {isCreator && (
            <Link
              href={`/admin/events/${event.id}`}
              className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-10 rounded-xl px-4")}
            >
              <Settings2 />
              Manage event
            </Link>
          )}
        </div>
        {description}
      </motion.header>

      <EventStatusBanner
        status={status}
        now={now}
        votingStartsAt={event.votingStartsAt}
        votingEndsAt={event.votingEndsAt}
        results={results}
        optionsEnabled={event.optionsEnabled}
        optionsLabel={event.optionsLabel}
      />

      {signedIn ? (
        <div className="flex flex-col justify-between gap-2 rounded-2xl border bg-card/70 px-4 py-3 text-sm sm:flex-row sm:items-center">
          <span className="min-w-0 break-words sm:truncate">
            Voting as <span className="font-medium">{email}</span>
            {hasVoted && <span className="text-muted-foreground"> · you have voted{canVote ? ", you can change it until voting closes" : ""}</span>}
          </span>
          <Button type="button" variant="ghost" size="lg" className="h-10 w-full rounded-xl sm:w-auto" onClick={handleSignOut} disabled={pending}>
            <LogOut />
            Use a different email
          </Button>
        </div>
      ) : (
        !closed && <EmailStep eventId={event.id} rejectedEmail={email} />
      )}

      <ResultsOverview results={results} optionsEnabled={event.optionsEnabled} optionsLabel={event.optionsLabel} />

      <Card className="shadow-soft">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarDays className="size-4 text-primary" />
            When
          </CardTitle>
          <CardDescription>
            {canVote
              ? "Tap every date that works for you."
              : closed
                ? "Final results for each date."
                : "Results for each date."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {CALENDAR_WEEKDAYS.map((weekday) => (
              <span key={weekday.name} title={weekday.name} className="pb-1 text-center text-xs font-medium text-muted-foreground">
                {weekday.label}
              </span>
            ))}
            {calendarCells.map((cell, index) => {
              if (cell.date === null) {
                return <span key={`pad-${index}`} aria-hidden="true" />;
              }
              const date = cell.date;
              const { full, day, month } = formatVoteDate(date);
              if (!cell.votable) {
                return (
                  <span
                    key={cell.date}
                    aria-disabled="true"
                    aria-label={`${full}, not available`}
                    title={`${full}, not available`}
                    className="flex aspect-square cursor-not-allowed items-center justify-center rounded-xl text-sm tabular-nums text-muted-foreground opacity-40"
                  >
                    {day}
                  </span>
                );
              }
              const count = dateCounts.get(cell.date) ?? 0;
              const selected = selectedDates.has(cell.date);
              const leading = count > 0 && count === maxDateCount;
              const label = `${full}, ${count} ${count === 1 ? "vote" : "votes"}`;
              const showMonth = cell.date === event.startDate || day === "1";
              return (
                <motion.button
                  key={cell.date}
                  type="button"
                  aria-pressed={selected}
                  aria-label={label}
                  title={label}
                  disabled={!canVote || pending}
                  onClick={() => toggleDate(date)}
                  whileTap={canVote ? { scale: 0.95 } : undefined}
                  className={cn(
                    "relative flex aspect-square w-full flex-col items-center justify-center gap-0.5 rounded-xl border px-0.5 text-center outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/60",
                    selected ? "border-transparent bg-brand-gradient text-white shadow-glow" : "bg-card",
                    canVote && !selected && "hover:border-primary/50 hover:bg-primary/5",
                    !canVote && "cursor-default",
                  )}
                >
                  <AnimatePresence>
                    {selected && (
                      <motion.span
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        exit={{ scale: 0 }}
                        className="absolute top-0.5 left-0.5 flex size-3.5 items-center justify-center rounded-full bg-white/25"
                      >
                        <Check className="size-2.5" />
                      </motion.span>
                    )}
                  </AnimatePresence>
                  {leading && (
                    <Trophy
                      className={cn("absolute top-0.5 right-0.5 size-3", selected ? "text-white" : "text-amber-500")}
                      aria-label="Leading"
                    />
                  )}
                  {showMonth && (
                    <span className={cn("text-[0.6rem] leading-none font-medium", selected ? "text-white/80" : "text-muted-foreground")}>{month}</span>
                  )}
                  <span className="text-sm leading-none font-bold tabular-nums sm:text-base">{day}</span>
                  <span
                    className={cn(
                      "rounded-full px-1 text-[0.6rem] leading-4 font-medium tabular-nums",
                      selected ? "bg-white/20" : "bg-muted text-muted-foreground",
                    )}
                  >
                    {count}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {showTimes && (
        <Card className="shadow-soft">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock3 className="size-4 text-primary" />
              {canVote ? "Pick a time" : "Times"}
            </CardTitle>
            <CardDescription>
              {canVote
                ? "Choose the times that work for each date you selected. Leave a date empty if any time works."
                : "Votes for each time on each date."}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4">
            {timeDates.map((item) => {
              const { weekday, label } = formatVoteDate(item.date);
              const counts = event.timeSlots.map((time) => timeCounts.get(timeKey(item.date, time)) ?? 0);
              const maxCount = Math.max(0, ...counts);
              return (
                <div key={item.date} className="grid grid-cols-1 gap-2 rounded-2xl border bg-card p-3.5">
                  <p className="text-sm font-medium">
                    <span className="text-muted-foreground">{weekday}</span> {label}
                  </p>
                  <ul className="flex flex-wrap gap-2">
                    {event.timeSlots.map((time, index) => {
                      const key = timeKey(item.date, time);
                      const selected = selectedTimes.has(key);
                      const count = counts[index];
                      const leading = count > 0 && count === maxCount;
                      return (
                        <li key={key}>
                          <button
                            type="button"
                            aria-pressed={selected}
                            disabled={!canVote || pending}
                            onClick={() => setSelectedTimes((current) => toggle(current, key))}
                            className={cn(
                              "flex h-10 items-center gap-2 rounded-xl border px-3 text-sm tabular-nums outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/60",
                              selected ? "border-transparent bg-brand-gradient text-white shadow-glow" : "bg-background",
                              canVote && !selected && "hover:border-primary/50 hover:bg-primary/5",
                              !canVote && "cursor-default",
                            )}
                          >
                            {leading && <Trophy className={cn("size-3.5", selected ? "text-white" : "text-amber-500")} aria-label="Leading" />}
                            <span className="font-medium">{time}</span>
                            <span className={cn("text-xs", selected ? "text-white/80" : "text-muted-foreground")}>{count}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {event.optionsEnabled && (
        <Card className="shadow-soft">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Utensils className="size-4 text-primary" />
              {event.optionsLabel}
            </CardTitle>
            <CardDescription>
              {canVote
                ? `Select every ${event.optionsLabel.toLowerCase()} you would be happy with, or suggest a new one.`
                : closed
                  ? "Final results."
                  : "Suggested options and their votes."}
            </CardDescription>
            {canManageOptions && (
              <CardAction className="col-start-1 row-span-1 row-start-3 mt-2 justify-self-start sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:mt-0 sm:justify-self-end">
                <Button variant="outline" size="lg" className="h-10 rounded-xl" onClick={openAddDialog}>
                  <Plus />
                  Add {event.optionsLabel.toLowerCase()}
                </Button>
              </CardAction>
            )}
          </CardHeader>
          <CardContent>
            {results.options.length === 0 && (
              <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                No options yet.{canManageOptions ? " Be the first to add one." : signedIn ? "" : " Enter your email to add one."}
              </p>
            )}
            <ul className="grid grid-cols-1 gap-2.5">
              <AnimatePresence initial={false} mode="popLayout">
                {results.options.map((item) => {
                  const checked = selectedOptions.has(item.id);
                  const leading = item.count > 0 && item.count === maxOptionCount;
                  const percent = results.voters > 0 ? Math.round((item.count / results.voters) * 100) : 0;
                  const canEdit = item.isOwner && canManageOptions;
                  const canDelete = canEdit || isCreator;
                  return (
                    <motion.li
                      key={item.id}
                      layout
                      initial={{ opacity: 0, scale: 0.97 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.97 }}
                      transition={{ type: "spring", stiffness: 380, damping: 34 }}
                      className={cn(
                        "rounded-2xl border bg-card p-3.5 transition-colors",
                        checked && "border-primary/50 bg-primary/5 shadow-glow",
                        canVote && !checked && "hover:border-primary/30",
                      )}
                    >
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 sm:flex-nowrap">
                        <label className={cn("flex min-w-0 basis-full items-center gap-3 py-1 sm:flex-1 sm:basis-0", canVote && "cursor-pointer")}>
                          <Checkbox
                            checked={checked}
                            disabled={!canVote || pending}
                            onCheckedChange={() => setSelectedOptions((current) => toggle(current, item.id))}
                          />
                          <span className="min-w-0 flex-1 truncate font-medium">{item.name}</span>
                        </label>
                        {leading && (
                          <Badge variant="secondary" className="gap-1">
                            <Trophy className="size-3 text-amber-500" />
                            {closed ? "Winner" : "Leading"}
                          </Badge>
                        )}
                        <span className="mr-auto w-16 text-sm tabular-nums text-muted-foreground sm:mr-0 sm:text-right">
                          {item.count} {item.count === 1 ? "vote" : "votes"}
                        </span>
                        <span className="flex items-center">
                          {item.url && (
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={linkButtonClass()}
                              aria-label={`Open website for ${item.name}`}
                              title="Open website"
                            >
                              <Globe className="size-4" />
                            </a>
                          )}
                          {item.mapUrl && (
                            <a
                              href={item.mapUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={linkButtonClass()}
                              aria-label={`Open ${item.name} in Google Maps`}
                              title="Open in Google Maps"
                            >
                              <MapPin className="size-4" />
                            </a>
                          )}
                          {canEdit && (
                            <Button
                              variant="ghost"
                              size="icon-lg"
                              className="size-10 rounded-xl text-muted-foreground"
                              aria-label={`Edit ${item.name}`}
                              onClick={() =>
                                openEditDialog({ id: item.id, name: item.name, url: item.url, mapUrl: item.mapUrl })
                              }
                            >
                              <Pencil />
                            </Button>
                          )}
                          {canDelete && (
                            <Button
                              variant="ghost"
                              size="icon-lg"
                              className="size-10 rounded-xl text-muted-foreground hover:text-destructive"
                              aria-label={`Delete ${item.name}`}
                              onClick={() => setDeleting({ id: item.id, name: item.name, asOwner: !canEdit })}
                            >
                              <Trash2 />
                            </Button>
                          )}
                        </span>
                      </div>
                      <VoteBar percent={percent} leading={leading} className="mt-2.5" />
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
          </CardContent>
        </Card>
      )}

      <AnimatePresence>
        {canVote && (
          <motion.div
            key="vote-bar"
            ref={barRef}
            initial={{ y: 96, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 96, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
            className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl"
          >
            <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0" aria-live="polite">
                <p className="text-sm leading-snug font-medium">
                  {selectedDates.size} {selectedDates.size === 1 ? "date" : "dates"}
                  {event.timeSlots.length > 0 && (
                    <>
                      {" · "}
                      {selectedTimes.size} {selectedTimes.size === 1 ? "time" : "times"}
                    </>
                  )}
                  {event.optionsEnabled && (
                    <>
                      {" · "}
                      {activeOptions.size} {activeOptions.size === 1 ? "option" : "options"}
                    </>
                  )}{" "}
                  selected
                </p>
                <p className="flex min-h-5 flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                  {dirty ? (
                    <>
                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                        <span className="size-1.5 rounded-full bg-amber-500" />
                        Unsaved changes
                      </span>
                      <button
                        type="button"
                        onClick={resetSelection}
                        className="inline-flex items-center gap-1 rounded-md font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Undo2 className="size-3" />
                        Undo
                      </button>
                    </>
                  ) : hasVoted ? (
                    "Your vote is saved"
                  ) : (
                    "Pick at least one option to vote"
                  )}
                </p>
              </div>
              <Button
                onClick={handleSubmit}
                size="lg"
                disabled={pending || (hasVoted ? !dirty : selectedDates.size + activeOptions.size === 0)}
                className="h-10 shrink-0 rounded-xl bg-brand-gradient px-4 text-white shadow-glow hover:opacity-90 sm:px-6"
              >
                {pending && <Loader2 className="animate-spin" />}
                {pending ? "Saving" : hasVoted ? "Update my vote" : "Submit my vote"}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <OptionDialog
        eventId={event.id}
        label={event.optionsLabel}
        open={dialogOpen}
        option={editing}
        onOpenChange={setDialogOpen}
        onSaved={() => router.refresh()}
      />
      <DeleteOptionDialog
        label={event.optionsLabel}
        option={deleting}
        onDelete={(id) =>
          deleting?.asOwner ? deleteOptionAsOwner(event.id, id) : deleteOption({ eventId: event.id, id })
        }
        onClose={() => setDeleting(null)}
        onDeleted={() => router.refresh()}
      />
    </div>
  );
}
