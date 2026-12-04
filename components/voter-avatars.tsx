import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { avatarColorIndex, initialsFor } from "@/lib/avatar";

type VoterAvatarsProps = { emails: string[] };

export function VoterAvatars({ emails }: VoterAvatarsProps) {
  if (emails.length === 0) {
    return null;
  }

  return (
    <ul className="flex flex-wrap items-center pt-1" aria-label="People who voted">
      {emails.map((email) => (
        <li key={email} className="-ml-2 first:ml-0">
          <Tooltip>
            <TooltipTrigger
              render={<span />}
              tabIndex={0}
              className="flex size-9 cursor-default select-none items-center justify-center rounded-full border-2 border-background text-xs font-semibold text-white shadow-sm"
              style={{ backgroundColor: `var(--chart-${avatarColorIndex(email) + 1})` }}
            >
              {initialsFor(email)}
            </TooltipTrigger>
            <TooltipContent>{email}</TooltipContent>
          </Tooltip>
        </li>
      ))}
    </ul>
  );
}
