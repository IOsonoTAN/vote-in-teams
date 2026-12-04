import { normalizeEmail } from "@/lib/emails";

const encoder = new TextEncoder();

export const PARTICIPANT_COOKIE = "vote_session";
export const ADMIN_COOKIE = "admin_session";
export const PARTICIPANT_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
export const ADMIN_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

export type SessionKind = "participant" | "admin";

function requireSessionSecret() {
  const value = process.env.SESSION_SECRET;
  if (!value) {
    throw new Error("SESSION_SECRET is not set");
  }
  return value;
}

async function hmac(secret: string, message: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(message)));
}

function toBase64Url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value: string) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function constantTimeEqual(a: string, b: string) {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let index = 0; index < a.length; index += 1) {
    diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  }
  return diff === 0;
}

export async function signSession(kind: SessionKind, email: string) {
  const maxAge = kind === "admin" ? ADMIN_MAX_AGE_SECONDS : PARTICIPANT_MAX_AGE_SECONDS;
  const payload = toBase64Url(
    encoder.encode(
      JSON.stringify({ kind, email: normalizeEmail(email), exp: Math.floor(Date.now() / 1000) + maxAge }),
    ),
  );
  const signature = toBase64Url(await hmac(requireSessionSecret(), payload));
  return `${payload}.${signature}`;
}

export async function verifySession(kind: SessionKind, token: string | undefined) {
  if (!token) {
    return null;
  }
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra !== undefined) {
    return null;
  }
  const expected = toBase64Url(await hmac(requireSessionSecret(), payload));
  if (!constantTimeEqual(signature, expected)) {
    return null;
  }
  try {
    const data = JSON.parse(new TextDecoder().decode(fromBase64Url(payload))) as {
      kind?: unknown;
      email?: unknown;
      exp?: unknown;
    };
    if (
      data.kind !== kind ||
      typeof data.email !== "string" ||
      typeof data.exp !== "number" ||
      data.exp < Date.now() / 1000
    ) {
      return null;
    }
    return { email: data.email };
  } catch {
    return null;
  }
}

export async function verifyPasscode(input: string) {
  const expected = process.env.ADMIN_PASSCODE;
  if (!expected) {
    return false;
  }
  const secret = requireSessionSecret();
  const [a, b] = await Promise.all([hmac(secret, input), hmac(secret, expected)]);
  return constantTimeEqual(toBase64Url(a), toBase64Url(b));
}

export async function hashIdentifier(value: string) {
  return toBase64Url(await hmac(requireSessionSecret(), value));
}

export function generateEventId() {
  const alphabet = "abcdefghijkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}
