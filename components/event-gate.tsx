import { Lock } from "lucide-react";
import { EmailStep } from "@/components/email-step";
import { Card, CardContent } from "@/components/ui/card";

export function EventGate({ eventId, blockedMinutes }: { eventId: string; blockedMinutes: number | null }) {
  return (
    <div className="mx-auto w-full max-w-md py-10 sm:py-16">
      <Card className="ring-primary/30 shadow-glow">
        <CardContent className="grid grid-cols-1 gap-5">
          <div className="grid grid-cols-1 justify-items-center gap-3 text-center">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-brand-gradient text-white shadow-glow">
              <Lock className="size-5" />
            </span>
            <h1 className="text-lg font-semibold">This event is private</h1>
          </div>
          <EmailStep
            bare
            eventId={eventId}
            rejectedEmail={null}
            description="Enter the email you were invited with to view this event. After 3 incorrect attempts you will be blocked for 1 hour."
            blockedMinutes={blockedMinutes}
          />
        </CardContent>
      </Card>
    </div>
  );
}
