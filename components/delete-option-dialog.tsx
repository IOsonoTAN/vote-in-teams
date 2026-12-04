"use client";

import { useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ActionResult } from "@/app/event-actions";

type DeleteOptionDialogProps = {
  label: string;
  option: { id: number; name: string } | null;
  onDelete: (id: number) => Promise<ActionResult>;
  onClose: () => void;
  onDeleted: () => void;
};

export function DeleteOptionDialog({ label, option, onDelete, onClose, onDeleted }: DeleteOptionDialogProps) {
  const [pending, startTransition] = useTransition();
  const noun = label.toLowerCase();

  function handleDelete() {
    if (!option) {
      return;
    }
    startTransition(async () => {
      const result = await onDelete(option.id);
      if (result.ok) {
        toast.success(`${label} deleted`);
        onDeleted();
        onClose();
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <Dialog open={option !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Delete {noun}</DialogTitle>
          <DialogDescription>Delete {option?.name}? All votes for it will be removed too.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" size="lg" className="h-10 rounded-xl" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button variant="destructive" size="lg" className="h-10 rounded-xl" onClick={handleDelete} disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            {pending ? "Deleting" : "Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
