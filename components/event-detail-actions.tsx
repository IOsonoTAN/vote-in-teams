"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ExternalLink, Trash2 } from "lucide-react";
import { CopyLinkButton } from "@/components/copy-link-button";
import { DeleteEventDialog } from "@/components/delete-event-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function EventDetailActions({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <CopyLinkButton eventId={id} />
      <Link
        href={`/e/${id}`}
        target="_blank"
        className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-10 rounded-xl px-4")}
      >
        <ExternalLink />
        Open page
      </Link>
      <Button
        type="button"
        variant="destructive"
        size="lg"
        className="h-10 rounded-xl px-4"
        onClick={() => setDeleting(true)}
      >
        <Trash2 />
        Delete
      </Button>
      <DeleteEventDialog
        event={deleting ? { id, title } : null}
        onClose={() => setDeleting(false)}
        onDeleted={() => router.push("/admin")}
      />
    </div>
  );
}
