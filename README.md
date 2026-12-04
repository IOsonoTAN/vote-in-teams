# VoteInTeams

An open source event voting platform. A creator sets up an event, invites people by email, and shares one link so everyone can vote on the date and an optional second question, such as a restaurant.

- Creators sign in at `/admin` with an allowed email and a shared passcode.
- Events have a rich-text description, a date range (optionally including weekends, up to 62 days), and a voting window.
- Only invited emails can vote. Results are public to anyone with the event link.
- Optional second question with its own label, where invited people can suggest options with a website link and a Google Maps link.
- Light and dark themes, animated results, and a responsive layout.

Stack: Next.js (via vinext) on Cloudflare Workers, shadcn/ui, Tiptap, Motion, Neon Postgres with Drizzle ORM, and Upstash Redis for caching.

## How it works

1. A creator signs in at `/admin` and creates an event with its dates, voting window, invited emails and optional options.
2. The creator shares the event link `/e/<id>`. No emails are sent by the app.
3. An invited person types their email on the event page. The site remembers it in a signed, httpOnly cookie for 30 days.
4. Votes can be cast and changed only while the voting window is open. Before it opens and after it closes, the page is read-only and shows the final standings.

## Prerequisites

- [Node.js](https://nodejs.org/) 22 or newer
- [pnpm](https://pnpm.io/) 10. With Node installed, run `corepack enable`; the version is pinned by the `packageManager` field in `package.json`.
- A [Neon](https://neon.com/) account for the Postgres database (free tier works)
- An [Upstash](https://upstash.com/) account for a Redis database (free tier works)
- A [Cloudflare](https://dash.cloudflare.com/) account, only if you want to deploy

## Getting started

1. Clone the repository and install dependencies:

   ```sh
   git clone https://github.com/IOsonoTAN/vote-in-teams.git
   cd vote-in-teams
   pnpm install
   ```

2. Create the environment file:

   ```sh
   cp .env.example .env
   ```

3. Fill in `.env`:

   | Variable | Where to get it |
   | --- | --- |
   | `DATABASE_URL` | Create a Neon project and copy its connection string (`postgresql://...?sslmode=require`). |
   | `SESSION_SECRET` | A random string. Generate one with `openssl rand -base64 32`. |
   | `ADMIN_EMAILS` | Comma-separated emails of the people allowed to create events, for example `you@example.com,colleague@example.com`. |
   | `ADMIN_PASSCODE` | A shared passcode for creators. Choose a long one, or generate it with `openssl rand -base64 24`. |
   | `UPSTASH_REDIS_REST_URL` | Create a Redis database in Upstash and copy the REST URL from its details page. |
   | `UPSTASH_REDIS_REST_TOKEN` | The REST token from the same Upstash page. |

   Keep `.env` private. It is git-ignored and must never be committed.

4. Create the database tables in Neon:

   ```sh
   pnpm db:migrate
   ```

5. Start the dev server:

   ```sh
   pnpm dev
   ```

6. Open `http://localhost:5173`, go to `/admin`, and sign in with one of the `ADMIN_EMAILS` and the `ADMIN_PASSCODE`.

### Configuration notes

- All six variables above are declared as required secrets in [cloudflare.config.ts](cloudflare.config.ts). The Cloudflare tooling reports `Missing required secrets` and stops if any of them is unset (for example when running `pnpm start`). Set all six, even though Upstash is optional at runtime.
- If Upstash is unreachable at runtime, the site reads from Neon directly, so it keeps working without the cache.
- `ADMIN_EMAILS` is compared to the creator's typed email in lowercase. Add or remove creators and restart the dev server (or redeploy) to apply changes.

## Deploy to Cloudflare Workers

1. Log in to Cloudflare: `pnpm exec cf auth login` (or set `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`).
2. First deploy. The secrets must be supplied on the first deploy because the Worker has to exist before secrets can be set:

   ```sh
   pnpm build
   pnpm exec cf deploy --prebuilt --mode production --secrets-file .env
   ```

   The Worker is served at `https://vote-in-teams.<your-subdomain>.workers.dev`. Your subdomain is shown in the deploy output. If Cloudflare asks you to register a workers.dev subdomain first, create one in the Cloudflare dashboard under Workers & Pages, then run the command again.

3. Later deploys: `pnpm run deploy`. Use `pnpm run`, because `pnpm deploy` is a built-in pnpm command and does not run this script. Secrets stay attached across deploys.
4. To change a secret, for example the creator list, update `.env` and run the deploy command from step 2 again. Use `pnpm exec cf workers secrets list --mode production` to see which secrets are set.

## Caching

Event details, public results and each event's invited emails are cached in Upstash Redis for 24 hours.

| Key | Content | Cleared when |
| --- | --- | --- |
| `event:<id>` | Event details | The event is edited or deleted |
| `results:<id>` | Vote counts per date and option, voters, invited count | Someone votes, an option is added, edited or deleted, invites change, or the event is edited or deleted |
| `invites:<id>` | Set of invited emails | Invites are added or removed, or the event is edited or deleted |

Each person's own ballot, the creator's event list and the invites panel are always read from the database. The voting status is computed from the stored times on every request, so it changes on time without touching the cache.

## Scripts

- `pnpm dev` starts the dev server.
- `pnpm build` builds the Worker output.
- `pnpm start` previews the built Worker locally.
- `pnpm run deploy` builds and deploys to Cloudflare Workers.
- `pnpm db:generate`, `pnpm db:migrate`, `pnpm db:push` manage the Neon schema with Drizzle.

## Important notes

- Participants are trusted by the email they type. The site does not verify mailbox ownership, so anyone who knows an invited address can vote as that person. Invite lists are a convenience filter, not authentication.
- Creator identity rests on the shared `ADMIN_PASSCODE`. Anyone with the passcode and a listed creator email can act as that creator. Keep the passcode private and rotate it if it leaks.
- Emails are stored in plain lowercase text in the database.
- Removing an invite also removes that person's vote.

## Project structure

- `app/` - pages, layouts and server actions (`admin-actions.ts`, `event-actions.ts`)
- `components/` - UI components, including shadcn/ui primitives in `components/ui/`
- `lib/` - database queries, caching, sessions, date and link helpers
- `db/schema.ts` - Drizzle schema; migrations live in `drizzle/`

## Contributing

Contributions are welcome.

1. Fork the repository and create a branch for your change.
2. Keep changes focused on one thing.
3. Before opening a pull request, run:

   ```sh
   pnpm exec tsc --noEmit
   pnpm build
   ```

4. Open a pull request describing what changed and why.

## License

This project is released under the [MIT License](LICENSE).
