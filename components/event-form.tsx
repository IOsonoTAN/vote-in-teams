"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlarmClock, AlertCircle, CalendarDays, Clock3, Loader2, Mail, ShieldCheck, Utensils, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { createEvent, updateEvent } from "@/app/admin-actions";
import { RichTextEditor } from "@/components/rich-text-editor";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { MAX_TIME_SLOTS, TIME_PATTERN, buildEventDates, formatVoteDate, toDateInput, toDateTimeLocal, validateDateRange } from "@/lib/dates";
import { parseEmailList } from "@/lib/links";
import { parseOptionLines } from "@/lib/options";
import type { EventView } from "@/lib/queries";

type EventFormProps = { mode: "create" } | { mode: "edit"; event: EventView };

type FormState = {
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
  timeEnabled: boolean;
  timeSlots: string[];
};

const DAY_MS = 24 * 60 * 60 * 1000;

function initialState(props: EventFormProps): FormState {
  if (props.mode === "edit") {
    const { event } = props;
    return {
      title: event.title,
      descriptionHtml: event.descriptionHtml,
      startDate: event.startDate,
      endDate: event.endDate,
      includeWeekends: event.includeWeekends,
      votingStartsAt: toDateTimeLocal(event.votingStartsAt),
      votingEndsAt: toDateTimeLocal(event.votingEndsAt),
      optionsEnabled: event.optionsEnabled,
      optionsLabel: event.optionsLabel,
      requireEmailVerification: event.requireEmailVerification,
      timeEnabled: event.timeSlots.length > 0,
      timeSlots: event.timeSlots,
    };
  }
  return {
    title: "",
    descriptionHtml: "",
    startDate: "",
    endDate: "",
    includeWeekends: false,
    votingStartsAt: "",
    votingEndsAt: "",
    optionsEnabled: false,
    optionsLabel: "Restaurant",
    requireEmailVerification: false,
    timeEnabled: false,
    timeSlots: [],
  };
}

function Section({
  icon,
  title,
  description,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="shadow-soft">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <span className="text-primary">{icon}</span>
          {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-4">{children}</CardContent>
    </Card>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor?: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}

export function EventForm(props: EventFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [state, setState] = useState(() => initialState(props));
  const [invitesText, setInvitesText] = useState("");
  const [optionsText, setOptionsText] = useState("");
  const [newTime, setNewTime] = useState("18:00");

  useEffect(() => {
    if (props.mode !== "create") {
      return;
    }
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const end = new Date(start.getTime() + 13 * DAY_MS);
    const opens = new Date(today.getFullYear(), today.getMonth(), today.getDate(), today.getHours(), today.getMinutes());
    const closes = new Date(opens.getTime() + 7 * DAY_MS);
    setState((current) => ({
      ...current,
      startDate: toDateInput(start),
      endDate: toDateInput(end),
      votingStartsAt: toDateTimeLocal(opens),
      votingEndsAt: toDateTimeLocal(closes),
    }));
  }, [props.mode]);

  function patch(next: Partial<FormState>) {
    setState((current) => ({ ...current, ...next }));
  }

  const rangeError = state.startDate && state.endDate ? validateDateRange(state.startDate, state.endDate) : null;
  const dates = useMemo(
    () => (rangeError ? [] : buildEventDates(state.startDate, state.endDate, state.includeWeekends)),
    [rangeError, state.startDate, state.endDate, state.includeWeekends],
  );
  const windowError =
    state.votingStartsAt &&
    state.votingEndsAt &&
    new Date(state.votingEndsAt).getTime() <= new Date(state.votingStartsAt).getTime()
      ? "Voting must end after it starts"
      : null;
  const invites = useMemo(() => parseEmailList(invitesText), [invitesText]);
  const options = useMemo(() => parseOptionLines(optionsText), [optionsText]);

  function removeInvite(email: string) {
    setInvitesText([...invites.valid.filter((item) => item !== email), ...invites.invalid].join("\n"));
  }

  function addTime(value: string) {
    if (!TIME_PATTERN.test(value) || state.timeSlots.includes(value)) {
      return;
    }
    if (state.timeSlots.length >= MAX_TIME_SLOTS) {
      toast.error(`You can add at most ${MAX_TIME_SLOTS} times`);
      return;
    }
    patch({ timeSlots: [...state.timeSlots, value].sort() });
  }

  function removeTime(value: string) {
    patch({ timeSlots: state.timeSlots.filter((item) => item !== value) });
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (rangeError || windowError) {
      toast.error(rangeError ?? windowError ?? "");
      return;
    }
    if (state.timeEnabled && state.timeSlots.length === 0) {
      toast.error("Add at least one time, or turn off the time question");
      return;
    }
    const payload = {
      title: state.title,
      descriptionHtml: state.descriptionHtml,
      startDate: state.startDate,
      endDate: state.endDate,
      includeWeekends: state.includeWeekends,
      votingStartsAt: new Date(state.votingStartsAt).toISOString(),
      votingEndsAt: new Date(state.votingEndsAt).toISOString(),
      optionsEnabled: state.optionsEnabled,
      optionsLabel: state.optionsLabel,
      requireEmailVerification: state.requireEmailVerification,
      timeSlots: state.timeEnabled ? state.timeSlots : [],
    };
    startTransition(async () => {
      if (props.mode === "create") {
        const result = await createEvent({ ...payload, invitesText, optionsText });
        if (result.ok) {
          toast.success("Event created");
          router.push(`/admin/events/${result.id}`);
        } else {
          toast.error(result.error);
        }
        return;
      }
      const result = await updateEvent(props.event.id, payload);
      if (result.ok) {
        toast.success("Event saved");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-5">
      <Section icon={<CalendarDays className="size-4" />} title="Basics" description="Name your event and tell people what it is about.">
        <Field label="Title" htmlFor="event-title">
          <Input
            id="event-title"
            value={state.title}
            onChange={(event) => patch({ title: event.target.value })}
            placeholder="Team celebration party"
            maxLength={120}
            required
            className="h-10 rounded-xl"
          />
        </Field>
        <Field label="Description">
          <RichTextEditor value={state.descriptionHtml} onChange={(html) => patch({ descriptionHtml: html })} />
        </Field>
      </Section>

      <Section icon={<CalendarDays className="size-4" />} title="Dates" description="People vote on the days in this range.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="First day" htmlFor="event-start">
            <Input
              id="event-start"
              type="date"
              value={state.startDate}
              onChange={(event) => patch({ startDate: event.target.value })}
              required
              className="h-10 rounded-xl"
            />
          </Field>
          <Field label="Last day" htmlFor="event-end">
            <Input
              id="event-end"
              type="date"
              value={state.endDate}
              min={state.startDate}
              onChange={(event) => patch({ endDate: event.target.value })}
              required
              className="h-10 rounded-xl"
            />
          </Field>
        </div>
        <label className="flex items-center justify-between gap-4 rounded-xl border bg-muted/30 px-4 py-3">
          <span className="grid grid-cols-1 gap-0.5">
            <span className="text-sm font-medium">Include weekends</span>
            <span className="text-xs text-muted-foreground">Turn on to let people vote on Saturdays and Sundays too.</span>
          </span>
          <Switch checked={state.includeWeekends} onCheckedChange={(checked) => patch({ includeWeekends: checked })} />
        </label>
        <div className="grid grid-cols-1 gap-2" aria-live="polite">
          {rangeError ? (
            <p className="flex items-center gap-1.5 text-sm text-destructive">
              <AlertCircle className="size-4" />
              {rangeError}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              {dates.length} votable {dates.length === 1 ? "day" : "days"}
            </p>
          )}
          <ul className="flex flex-wrap gap-1.5">
            <AnimatePresence initial={false} mode="popLayout">
              {dates.map((date) => {
                const { weekday, label } = formatVoteDate(date);
                return (
                  <motion.li
                    key={date}
                    layout
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.85 }}
                    transition={{ duration: 0.18 }}
                    className="rounded-lg border bg-card px-2.5 py-1 text-xs"
                  >
                    <span className="text-muted-foreground">{weekday}</span> <span className="font-medium">{label}</span>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        </div>
      </Section>

      <Section icon={<AlarmClock className="size-4" />} title="Times" description="Optional. After picking a date, people choose which of these times work.">
        <label className="flex items-center justify-between gap-4 rounded-xl border bg-muted/30 px-4 py-3">
          <span className="grid gap-0.5">
            <span className="text-sm font-medium">Ask for a time after the date</span>
            <span className="text-xs text-muted-foreground">People pick the times that work for each date they select.</span>
          </span>
          <Switch checked={state.timeEnabled} onCheckedChange={(checked) => patch({ timeEnabled: checked })} />
        </label>
        <AnimatePresence initial={false}>
          {state.timeEnabled && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="grid grid-cols-1 gap-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                  <Field label="Add a time" htmlFor="event-time">
                    <Input
                      id="event-time"
                      type="time"
                      value={newTime}
                      onChange={(event) => setNewTime(event.target.value)}
                      className="h-10 rounded-xl"
                    />
                  </Field>
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    className="h-10 rounded-xl px-4"
                    onClick={() => addTime(newTime)}
                    disabled={!TIME_PATTERN.test(newTime)}
                  >
                    Add time
                  </Button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-muted-foreground">Quick add</span>
                  {["12:00", "18:00", "19:00"].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => addTime(preset)}
                      className="rounded-full border px-2.5 py-1 text-xs outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <p className="text-sm text-muted-foreground" aria-live="polite">
                  {state.timeSlots.length === 0
                    ? "No times yet. Add at least one, or turn this off."
                    : `${state.timeSlots.length} ${state.timeSlots.length === 1 ? "time" : "times"} added`}
                </p>
                <ul className="flex flex-wrap gap-1.5">
                  <AnimatePresence initial={false} mode="popLayout">
                    {state.timeSlots.map((time) => (
                      <motion.li
                        key={time}
                        layout
                        initial={{ opacity: 0, scale: 0.85 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.85 }}
                        transition={{ duration: 0.16 }}
                        className="flex items-center gap-1 rounded-full bg-primary/10 py-1 pr-1 pl-3 text-xs tabular-nums text-primary"
                      >
                        {time}
                        <button
                          type="button"
                          onClick={() => removeTime(time)}
                          aria-label={`Remove ${time}`}
                          className="flex size-5 items-center justify-center rounded-full outline-none hover:bg-primary/15 focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <X className="size-3" />
                        </button>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </Section>

      <Section icon={<Clock3 className="size-4" />} title="Voting window" description="Votes can be cast and changed only between these times.">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Voting opens" htmlFor="event-opens">
            <Input
              id="event-opens"
              type="datetime-local"
              value={state.votingStartsAt}
              onChange={(event) => patch({ votingStartsAt: event.target.value })}
              required
              className="h-10 rounded-xl"
            />
          </Field>
          <Field label="Voting closes" htmlFor="event-closes">
            <Input
              id="event-closes"
              type="datetime-local"
              value={state.votingEndsAt}
              min={state.votingStartsAt}
              onChange={(event) => patch({ votingEndsAt: event.target.value })}
              required
              className="h-10 rounded-xl"
            />
          </Field>
        </div>
        {windowError && (
          <p className="flex items-center gap-1.5 text-sm text-destructive" aria-live="polite">
            <AlertCircle className="size-4" />
            {windowError}
          </p>
        )}
      </Section>

      <Section icon={<Utensils className="size-4" />} title="Second question" description="Optional. Let people suggest and vote on options, like a restaurant.">
        <label className="flex items-center justify-between gap-4 rounded-xl border bg-muted/30 px-4 py-3">
          <span className="grid grid-cols-1 gap-0.5">
            <span className="text-sm font-medium">Enable a second question</span>
            <span className="text-xs text-muted-foreground">Invited people can add options with a website and Google Maps link.</span>
          </span>
          <Switch checked={state.optionsEnabled} onCheckedChange={(checked) => patch({ optionsEnabled: checked })} />
        </label>
        <AnimatePresence initial={false}>
          {state.optionsEnabled && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <Field label="Label" htmlFor="event-options-label">
                <Input
                  id="event-options-label"
                  value={state.optionsLabel}
                  onChange={(event) => patch({ optionsLabel: event.target.value })}
                  placeholder="Restaurant"
                  maxLength={40}
                  required
                  className="h-10 rounded-xl"
                />
              </Field>
              {props.mode === "create" && (
                <div className="mt-4 grid grid-cols-1 gap-2">
                  <Field label={`Starting ${state.optionsLabel.toLowerCase() || "options"} (optional)`} htmlFor="event-options-start">
                    <Textarea
                      id="event-options-start"
                      value={optionsText}
                      onChange={(event) => setOptionsText(event.target.value)}
                      placeholder={"Great Harbour International Buffet | https://example.com | https://maps.app.goo.gl/...\nAnother place"}
                      className="min-h-24 rounded-xl"
                    />
                  </Field>
                  <div className="grid grid-cols-1 gap-1" aria-live="polite">
                    <p className="text-sm text-muted-foreground">
                      One per line: Name | website | Google Maps link. The website and map link are optional.
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {options.valid.length} {options.valid.length === 1 ? "option" : "options"} ready
                      {options.duplicates > 0 && ` · ${options.duplicates} duplicate ${options.duplicates === 1 ? "name" : "names"} skipped`}
                    </p>
                    {options.invalid.length > 0 && (
                      <p className="flex items-center gap-1.5 text-sm text-destructive">
                        <AlertCircle className="size-4" />
                        Check these lines: {options.invalid.join(" / ")}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </Section>

      <Section icon={<ShieldCheck className="size-4" />} title="Access" description="Control who can open this event page.">
        <label className="flex items-center justify-between gap-4 rounded-xl border bg-muted/30 px-4 py-3">
          <span className="grid grid-cols-1 gap-0.5">
            <span className="text-sm font-medium">Require email verification</span>
            <span className="text-xs text-muted-foreground">
              Visitors must enter an invited email before they can see this event. After 3 wrong attempts they are blocked for 1 hour.
            </span>
          </span>
          <Switch
            checked={state.requireEmailVerification}
            onCheckedChange={(checked) => patch({ requireEmailVerification: checked })}
          />
        </label>
      </Section>

      {props.mode === "create" && (
        <Section icon={<Mail className="size-4" />} title="Invited emails" description="Only these emails can vote. Separate them with commas or new lines. You can add more later.">
          <Textarea
            value={invitesText}
            onChange={(event) => setInvitesText(event.target.value)}
            placeholder="alex@company.com, sam@company.com"
            aria-label="Invited emails"
            className="min-h-28 rounded-xl"
          />
          <div className="grid grid-cols-1 gap-2" aria-live="polite">
            <p className="text-sm text-muted-foreground">
              {invites.valid.length} {invites.valid.length === 1 ? "email" : "emails"} invited
            </p>
            {invites.invalid.length > 0 && (
              <p className="flex items-center gap-1.5 text-sm text-destructive">
                <AlertCircle className="size-4" />
                Invalid: {invites.invalid.join(", ")}
              </p>
            )}
            <ul className="flex flex-wrap gap-1.5">
              <AnimatePresence initial={false} mode="popLayout">
                {invites.valid.map((email) => (
                  <motion.li
                    key={email}
                    layout
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.85 }}
                    transition={{ duration: 0.16 }}
                    className="flex items-center gap-1 rounded-full bg-primary/10 py-1 pr-1 pl-3 text-xs text-primary"
                  >
                    {email}
                    <button
                      type="button"
                      onClick={() => removeInvite(email)}
                      aria-label={`Remove ${email}`}
                      className="flex size-5 items-center justify-center rounded-full outline-none hover:bg-primary/15 focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <X className="size-3" />
                    </button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          </div>
        </Section>
      )}

      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="h-10 rounded-xl px-5"
          onClick={() => router.push("/admin")}
          disabled={pending}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          size="lg"
          disabled={pending || invites.invalid.length > 0 || (state.optionsEnabled && options.invalid.length > 0)}
          className="h-10 rounded-xl bg-brand-gradient px-6 text-white shadow-glow hover:opacity-90"
        >
          {pending && <Loader2 className="animate-spin" />}
          {pending ? "Saving" : props.mode === "create" ? "Create event" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
