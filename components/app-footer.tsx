import { GitFork } from "lucide-react";

const REPOSITORY_URL = "https://github.com/IOsonoTAN/vote-in-teams";

export function AppFooter() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-5xl flex-col items-center gap-3 px-4 py-6 text-center text-sm text-muted-foreground sm:flex-row sm:justify-between sm:text-left">
        <p className="max-w-xl">
          VoteInTeams is open source under the MIT license.
        </p>
        <p className="max-w-xl">
          Download it and install it on your own Cloudflare Workers, Neon, and Upstash accounts.
        </p>
        <a
          href={REPOSITORY_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-1.5 font-medium text-foreground outline-none transition-colors hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <GitFork className="size-4" />
          View on GitHub
        </a>
      </div>
    </footer>
  );
}
