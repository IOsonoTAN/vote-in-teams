import { and, eq, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { emailAttempts } from "@/db/schema";
import { hashIdentifier } from "@/lib/crypto";
import { getDb } from "@/lib/db";

export const MAX_FAILED_ATTEMPTS = 3;
export const BLOCK_SECONDS = 3600;

const resetCondition = sql`(email_attempts.updated_at < now() - interval '1 hour' or (email_attempts.blocked_until is not null and email_attempts.blocked_until <= now()))`;
const nextFailures = sql`(case when ${resetCondition} then 1 else email_attempts.failures + 1 end)`;

async function getClientHash(eventId: string) {
  const headerStore = await headers();
  const ip =
    headerStore.get("cf-connecting-ip") ??
    headerStore.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown";
  return hashIdentifier(`${eventId}|${ip}`);
}

export function minutesRemaining(blockedUntil: Date) {
  return Math.max(1, Math.ceil((blockedUntil.getTime() - Date.now()) / 60000));
}

export function blockedMessage(blockedUntil: Date) {
  const minutes = minutesRemaining(blockedUntil);
  return `Too many incorrect attempts. Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`;
}

export async function getBlock(eventId: string): Promise<Date | null> {
  const ipHash = await getClientHash(eventId);
  const rows = await getDb()
    .select({ blockedUntil: emailAttempts.blockedUntil })
    .from(emailAttempts)
    .where(
      and(
        eq(emailAttempts.eventId, eventId),
        eq(emailAttempts.ipHash, ipHash),
        sql`${emailAttempts.blockedUntil} > now()`,
      ),
    )
    .limit(1);
  return rows[0]?.blockedUntil ?? null;
}

export async function recordFailure(eventId: string): Promise<{ blockedUntil: Date | null; attemptsLeft: number }> {
  const ipHash = await getClientHash(eventId);
  const db = getDb();
  const result = await db.execute<{ failures: number; blocked_until: string | null }>(sql`
    insert into email_attempts (event_id, ip_hash, failures, blocked_until, updated_at)
    values (${eventId}, ${ipHash}, 1, null, now())
    on conflict (event_id, ip_hash) do update set
      failures = ${nextFailures},
      blocked_until = case
        when email_attempts.blocked_until > now() then email_attempts.blocked_until
        when ${nextFailures} >= ${MAX_FAILED_ATTEMPTS} then now() + make_interval(secs => ${BLOCK_SECONDS})
        else null
      end,
      updated_at = now()
    returning failures, blocked_until
  `);

  await db.execute(
    sql`delete from email_attempts where updated_at < now() - interval '1 day' and (blocked_until is null or blocked_until < now())`,
  );

  const row = result.rows[0];
  const blockedUntil = row?.blocked_until ? new Date(row.blocked_until) : null;
  const failures = Number(row?.failures ?? 1);
  return { blockedUntil, attemptsLeft: blockedUntil ? 0 : Math.max(0, MAX_FAILED_ATTEMPTS - failures) };
}

export async function clearFailures(eventId: string) {
  const ipHash = await getClientHash(eventId);
  await getDb()
    .delete(emailAttempts)
    .where(and(eq(emailAttempts.eventId, eventId), eq(emailAttempts.ipHash, ipHash)));
}
