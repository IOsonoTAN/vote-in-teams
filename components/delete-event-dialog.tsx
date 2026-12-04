"use client";

import { useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { deleteEvent } from "@/app/admin-actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type DeleteEventDialogProps = {
  event: { id: string; title: string } | null;
  onClose: () => void;
  onDeleted: () => void;
};

export function DeleteEventDialog({ event, onClose, onDeleted }: DeleteEventDialogProps) {
  const [pending, startTransition] = useTransition();

  function handleDelete() {
    if (!event) {
      return;
    }
    startTransition(async () => {
      const result = await deleteEvent(event.id);
      if (result.ok) {
        toast.success("Event deleted");
        onDeleted();
        onClose();
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <Dialog open={event !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Delete event</DialogTitle>
          <DialogDescription>
            Delete {event?.title}? Its link, invites, options and all votes will be removed. This cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" size="lg" className="h-10 rounded-xl" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button variant="destructive" size="lg" className="h-10 rounded-xl" onClick={handleDelete} disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            {pending ? "Deleting" : "Delete event"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
