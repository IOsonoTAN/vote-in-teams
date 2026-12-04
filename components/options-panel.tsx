"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2, Plus, Utensils } from "lucide-react";
import { toast } from "sonner";
import { addOptionsAsOwner } from "@/app/admin-actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { parseOptionLines } from "@/lib/options";

type OptionsPanelProps = {
  eventId: string;
  label: string;
  enabled: boolean;
  options: { id: number; name: string }[];
};

export function OptionsPanel({ eventId, label, enabled, options }: OptionsPanelProps) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [pending, startTransition] = useTransition();
  const parsed = useMemo(() => parseOptionLines(text), [text]);
  const existingNames = useMemo(() => new Set(options.map((option) => option.name.toLowerCase())), [options]);
  const alreadyOnEvent = parsed.valid.filter((option) => existingNames.has(option.name.toLowerCase())).length;
  const readyCount = parsed.valid.length - alreadyOnEvent;
  const noun = label.toLowerCase();

  function handleAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      const result = await addOptionsAsOwner(eventId, text);
      if (result.ok) {
        const message = result.added
          ? `${result.added} ${result.added === 1 ? noun : `${noun}s`} added`
          : "Nothing new to add";
        toast.success(result.skipped > 0 ? `${message}, ${result.skipped} skipped` : message);
        setText("");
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
          <Utensils className="size-4 text-primary" />
          {label} options
        </CardTitle>
        <CardDescription>
          {options.length} on this event. Add more below, one per line: Name | website | Google Maps link.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-4">
        {!enabled ? (
          <p className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            Turn on the second question in the form above and save before adding options.
          </p>
        ) : (
          <form onSubmit={handleAdd} className="grid grid-cols-1 gap-2">
            <Textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder={"Great Harbour International Buffet | https://example.com | https://maps.app.goo.gl/...\nAnother place"}
              aria-label={`New ${noun} options`}
              className="min-h-24 rounded-xl"
              disabled={pending}
            />
            <div className="grid grid-cols-1 gap-1" aria-live="polite">
              <p className="text-sm text-muted-foreground">
                {readyCount} to add
                {alreadyOnEvent > 0 && ` · ${alreadyOnEvent} already on this event will be skipped`}
                {parsed.duplicates > 0 && ` · ${parsed.duplicates} duplicate ${parsed.duplicates === 1 ? "name" : "names"} skipped`}
              </p>
              {parsed.invalid.length > 0 && (
                <p className="flex items-center gap-1.5 text-sm text-destructive">
                  <AlertCircle className="size-4" />
                  Check these lines: {parsed.invalid.join(" / ")}
                </p>
              )}
            </div>
            <div className="flex justify-end">
              <Button
                type="submit"
                size="lg"
                className="h-10 rounded-xl px-4"
                disabled={pending || text.trim() === "" || parsed.invalid.length > 0 || readyCount === 0}
              >
                {pending ? <Loader2 className="animate-spin" /> : <Plus />}
                Add {noun}
              </Button>
            </div>
          </form>
        )}
        {options.length > 0 && (
          <ul className="flex flex-wrap gap-1.5">
            {options.map((option) => (
              <li key={option.id} className="rounded-full border bg-card px-3 py-1 text-xs">
                {option.name}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
