"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { addOption, updateOption } from "@/app/event-actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type EditingOption = { id: number; name: string; url: string | null; mapUrl: string | null };

type OptionDialogProps = {
  eventId: string;
  label: string;
  open: boolean;
  option: EditingOption | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
};

function OptionForm({
  eventId,
  label,
  option,
  onClose,
  onSaved,
}: {
  eventId: string;
  label: string;
  option: EditingOption | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(option?.name ?? "");
  const [url, setUrl] = useState(option?.url ?? "");
  const [mapUrl, setMapUrl] = useState(option?.mapUrl ?? "");
  const [pending, startTransition] = useTransition();
  const noun = label.toLowerCase();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    startTransition(async () => {
      const result = option
        ? await updateOption({ eventId, id: option.id, name, url, mapUrl })
        : await addOption({ eventId, name, url, mapUrl });
      if (result.ok) {
        toast.success(option ? `${label} updated` : `${label} added`);
        onSaved();
        onClose();
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4">
      <DialogHeader>
        <DialogTitle>{option ? `Edit ${noun}` : `Add a ${noun}`}</DialogTitle>
        <DialogDescription>Both links are optional.</DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-1 gap-3">
        <div className="grid grid-cols-1 gap-1.5">
          <Label htmlFor="option-name">Name</Label>
          <Input
            id="option-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={100}
            required
            autoFocus
            className="h-10 rounded-xl"
          />
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          <Label htmlFor="option-url">Website link</Label>
          <Input
            id="option-url"
            type="url"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://..."
            maxLength={500}
            className="h-10 rounded-xl"
          />
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          <Label htmlFor="option-map-url">Google Maps link</Label>
          <Input
            id="option-map-url"
            type="url"
            value={mapUrl}
            onChange={(event) => setMapUrl(event.target.value)}
            placeholder="https://maps.app.goo.gl/..."
            maxLength={500}
            className="h-10 rounded-xl"
          />
        </div>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" size="lg" className="h-10 rounded-xl" onClick={onClose} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" size="lg" className="h-10 rounded-xl" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          {pending ? "Saving" : option ? "Save changes" : `Add ${noun}`}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function OptionDialog({ eventId, label, open, option, onOpenChange, onSaved }: OptionDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false}>
        <OptionForm
          key={option?.id ?? "new"}
          eventId={eventId}
          label={label}
          option={option}
          onClose={() => onOpenChange(false)}
          onSaved={onSaved}
        />
      </DialogContent>
    </Dialog>
  );
}
