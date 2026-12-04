"use client";

import { useState } from "react";
import { Check, Link2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type CopyLinkButtonProps = {
  eventId: string;
  className?: string;
  iconOnly?: boolean;
};

export function CopyLinkButton({ eventId, className, iconOnly }: CopyLinkButtonProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/e/${eventId}`);
      setCopied(true);
      toast.success("Link copied");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy the link");
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size={iconOnly ? "icon-lg" : "lg"}
      aria-label="Copy event link"
      onClick={handleCopy}
      className={cn("h-10 rounded-xl", iconOnly && "size-10", className)}
    >
      {copied ? <Check className="text-emerald-500" /> : <Link2 />}
      {!iconOnly && (copied ? "Copied" : "Copy link")}
    </Button>
  );
}
