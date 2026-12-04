"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Mail, UserPlus, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { addInvites, removeInvite } from "@/app/admin-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import type { InviteView } from "@/lib/queries";

export function InvitesPanel({ eventId, invites }: { eventId: string; invites: InviteView[] }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [pending, startTransition] = useTransition();
  const [removing, setRemoving] = useState<string | null>(null);
  const votedCount = invites.filter((invite) => invite.voted).length;

  function handleAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      const result = await addInvites(eventId, text);
      if (result.ok) {
        toast.success(result.added ? `${result.added} invited` : "Everyone was already invited");
        setText("");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  function handleRemove(email: string) {
    setRemoving(email);
    startTransition(async () => {
      const result = await removeInvite(eventId, email);
      setRemoving(null);
      if (result.ok) {
        toast.success("Invite removed");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <Card className="shadow-soft">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Mail className="size-4 text-primary" />
          Invited emails
        </CardTitle>
        <CardDescription>
          {invites.length} invited · {votedCount} voted. Removing an invite also removes that person&apos;s vote.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-4">
        <form onSubmit={handleAdd} className="grid grid-cols-1 gap-2">
          <Textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Add emails separated by commas or new lines"
            aria-label="Emails to invite"
            className="min-h-20 rounded-xl"
          />
          <div className="flex justify-end">
            <Button type="submit" size="lg" className="h-10 rounded-xl px-4" disabled={pending || text.trim() === ""}>
              {pending && removing === null ? <Loader2 className="animate-spin" /> : <UserPlus />}
              Add invites
            </Button>
          </div>
        </form>
        {invites.length === 0 ? (
          <p className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            Nobody is invited yet. Add emails above so people can vote.
          </p>
        ) : (
          <ul className="grid grid-cols-1 gap-1.5">
            <AnimatePresence initial={false} mode="popLayout">
              {invites.map((invite) => (
                <motion.li
                  key={invite.email}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ duration: 0.18 }}
                  className="flex items-center gap-3 rounded-xl border bg-card px-3 py-1.5"
                >
                  <span className="min-w-0 flex-1 truncate text-sm">{invite.email}</span>
                  {invite.voted ? (
                    <span className="flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="size-3.5" />
                      Voted
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground">Not voted</span>
                  )}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-lg"
                    className="size-9 rounded-lg text-muted-foreground hover:text-destructive"
                    aria-label={`Remove ${invite.email}`}
                    disabled={pending}
                    onClick={() => handleRemove(invite.email)}
                  >
                    {removing === invite.email ? <Loader2 className="animate-spin" /> : <X />}
                  </Button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
