import Link from "next/link";
import { ArrowRight, CalendarCheck2, Mail, Vote } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const STEPS = [
  { icon: CalendarCheck2, title: "Create an event", text: "Pick a date range, a voting window, and an optional second question." },
  { icon: Mail, title: "Invite by email", text: "Only the emails you list can vote. Share one link with everyone." },
  { icon: Vote, title: "Vote and decide", text: "Everyone picks their dates, changes them while voting is open, and sees live results." },
];

export default function Home() {
  return (
    <div className="grid grid-cols-1 gap-12 py-6 sm:py-12">
      <section className="mx-auto grid grid-cols-1 max-w-2xl justify-items-center gap-5 text-center">
        <h1 className="text-4xl font-bold tracking-tight text-balance sm:text-5xl">
          Decide <span className="text-brand-gradient">when and where</span>, together
        </h1>
        <p className="max-w-xl text-pretty text-muted-foreground">
          Create an event, invite people by email, and let everyone vote on the date and more. Results are public to
          anyone with the link.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link
            href="/admin"
            className={cn(
              buttonVariants({ size: "lg" }),
              "h-11 rounded-xl bg-brand-gradient px-6 text-white shadow-glow hover:opacity-90",
            )}
          >
            Creator sign in
            <ArrowRight />
          </Link>
        </div>
        <p className="text-sm text-muted-foreground">Have an invite? Open the event link you were sent to vote.</p>
      </section>

      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {STEPS.map((step) => (
          <li key={step.title} className="rounded-3xl border bg-card p-5 shadow-soft">
            <span className="mb-3 flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <step.icon className="size-5" />
            </span>
            <h2 className="font-semibold">{step.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{step.text}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
