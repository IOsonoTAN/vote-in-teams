"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Mail } from "lucide-react";
import { toast } from "sonner";
import { signInToEvent } from "@/app/event-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type EmailStepProps = {
  eventId: string;
  rejectedEmail: string | null;
  heading?: string;
  description?: string;
  blockedMinutes?: number | null;
  bare?: boolean;
};

export function EmailStep({
  eventId,
  rejectedEmail,
  heading = "Enter your email to vote",
  description,
  blockedMinutes = null,
  bare = false,
}: EmailStepProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [pending, startTransition] = useTransition();
  const blocked = blockedMinutes !== null;

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      const result = await signInToEvent({ eventId, email });
      if (result.ok) {
        router.refresh();
      } else {
        toast.error(result.error);
        router.refresh();
      }
    });
  }

  const message = blocked
    ? `Too many incorrect attempts. Try again in ${blockedMinutes} ${blockedMinutes === 1 ? "minute" : "minutes"}.`
    : (description ??
      (rejectedEmail
        ? `${rejectedEmail} is not invited to this event. Try the email you were invited with.`
        : "Only invited emails can vote. You can still see the results without signing in."));

  const form = (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row sm:items-end">
      <div className="grid grid-cols-1 flex-1 gap-1.5">
        <Label htmlFor="participant-email" className="sr-only">
          Email
        </Label>
        <Input
          id="participant-email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@company.com"
          autoComplete="email"
          className="h-10 rounded-xl px-3.5"
          disabled={blocked}
          required
        />
      </div>
      <Button type="submit" size="lg" disabled={pending || blocked} className="h-10 rounded-xl px-5">
        {pending && <Loader2 className="animate-spin" />}
        {pending ? "Checking" : "Continue"}
      </Button>
    </form>
  );

  if (bare) {
    return (
      <div className="grid grid-cols-1 gap-4">
        <p className={blocked ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>{message}</p>
        {form}
      </div>
    );
  }

  return (
    <Card className="ring-primary/30 shadow-glow">
      <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-[auto_1fr] sm:items-center">
        <span className="hidden size-12 items-center justify-center rounded-2xl bg-brand-gradient text-white shadow-glow sm:flex">
          <Mail className="size-5" />
        </span>
        <div className="grid grid-cols-1 gap-3">
          <div>
            <h2 className="text-base font-semibold">{heading}</h2>
            <p className={blocked ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>{message}</p>
          </div>
          {form}
        </div>
      </CardContent>
    </Card>
  );
}
