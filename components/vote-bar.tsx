"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/utils";

export function VoteBar({ percent, leading, className }: { percent: number; leading?: boolean; className?: string }) {
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)}
    >
      <motion.div
        className={cn("h-full rounded-full", leading ? "bg-brand-gradient" : "bg-primary/45")}
        initial={false}
        animate={{ width: `${percent}%` }}
        transition={{ type: "spring", stiffness: 140, damping: 22 }}
      />
    </div>
  );
}
