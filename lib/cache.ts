import { Redis } from "@upstash/redis";

export const CACHE_TTL_SECONDS = 24 * 60 * 60;
export const MISSING_TTL_SECONDS = 60;

const INVITES_SENTINEL = "*";

let client: Redis | null = null;
let clientKey = "";

function getRedis() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    return null;
  }
  const key = `${url}|${token}`;
  if (!client || clientKey !== key) {
    client = new Redis({ url, token });
    clientKey = key;
  }
  return client;
}

export const eventKey = (eventId: string) => `event:v2:${eventId}`;
export const resultsKey = (eventId: string) => `results:v3:${eventId}`;
export const invitesKey = (eventId: string) => `invites:${eventId}`;

export async function cacheGet<T>(key: string): Promise<T | null> {
  const redis = getRedis();
  if (!redis) {
    return null;
  }
  try {
    return await redis.get<T>(key);
  } catch {
    return null;
  }
}

export async function cacheSet(key: string, value: unknown, ttlSeconds = CACHE_TTL_SECONDS) {
  const redis = getRedis();
  if (!redis) {
    return;
  }
  try {
    await redis.set(key, value, { ex: ttlSeconds });
  } catch {}
}

export async function cacheDel(...keys: string[]) {
  const redis = getRedis();
  if (!redis || keys.length === 0) {
    return;
  }
  try {
    await redis.del(...keys);
  } catch {}
}

export async function invitesCheck(eventId: string, email: string): Promise<boolean | null> {
  const redis = getRedis();
  if (!redis) {
    return null;
  }
  try {
    const key = invitesKey(eventId);
    const pipeline = redis.pipeline();
    pipeline.exists(key);
    pipeline.sismember(key, email);
    const [exists, member] = await pipeline.exec<[number, number]>();
    return exists === 1 ? member === 1 : null;
  } catch {
    return null;
  }
}

export async function invitesStore(eventId: string, emails: string[]) {
  const redis = getRedis();
  if (!redis) {
    return;
  }
  try {
    const key = invitesKey(eventId);
    const pipeline = redis.pipeline();
    pipeline.del(key);
    pipeline.sadd(key, INVITES_SENTINEL, ...emails);
    pipeline.expire(key, CACHE_TTL_SECONDS);
    await pipeline.exec();
  } catch {}
}

export async function invalidateEvent(eventId: string) {
  await cacheDel(eventKey(eventId), resultsKey(eventId), invitesKey(eventId));
}

export async function invalidateResults(eventId: string) {
  await cacheDel(resultsKey(eventId));
}

export async function invalidateInvites(eventId: string) {
  await cacheDel(invitesKey(eventId), resultsKey(eventId));
}
