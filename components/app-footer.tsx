import { GitFork } from "lucide-react";

const REPOSITORY_URL = "https://github.com/IOsonoTAN/vote-in-teams";

export function AppFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto grid max-w-5xl grid-cols-1 gap-3 px-4 py-6 text-left text-sm text-muted-foreground sm:grid-cols-[1fr_auto] sm:items-center sm:gap-6">
        <div className="grid grid-cols-1 gap-1">
          <p>VoteInTeams is open source under the MIT license.</p>
          <p>Download it and install it on your own Cloudflare Workers, Neon, and Upstash accounts.</p>
        </div>
        <a
          href={REPOSITORY_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-1.5 justify-self-start font-medium text-foreground outline-none transition-colors hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 sm:justify-self-end"
        >
          <GitFork className="size-4" />
          View on GitHub
        </a>
      </div>
    </footer>
  );
}
