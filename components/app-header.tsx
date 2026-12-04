import Link from "next/link";
import { CalendarCheck2 } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function AppHeader() {
  return (
    <header className="sticky top-0 z-30 border-b bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
        <Link href="/" className="group flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <span className="flex size-8 items-center justify-center rounded-xl bg-brand-gradient text-white shadow-glow transition-transform group-hover:scale-105">
            <CalendarCheck2 className="size-4" />
          </span>
          <span className="text-[0.95rem] font-semibold tracking-tight">VoteInTeams</span>
        </Link>
        <nav className="flex items-center gap-1">
          <Link href="/admin" className={cn(buttonVariants({ variant: "ghost", size: "lg" }), "h-10 rounded-full px-4")}>
            My events
          </Link>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
