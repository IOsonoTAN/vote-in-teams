import { normalizeEmail } from "@/lib/emails";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type ParsedEmailList = { valid: string[]; invalid: string[] };

export function parseEmailList(text: string): ParsedEmailList {
  const seen = new Set<string>();
  const valid: string[] = [];
  const invalid: string[] = [];

  for (const raw of text.split(/[\s,;]+/)) {
    const value = normalizeEmail(raw);
    if (!value || seen.has(value)) {
      continue;
    }
    seen.add(value);
    if (value.length <= 254 && EMAIL_PATTERN.test(value)) {
      valid.push(value);
    } else {
      invalid.push(value);
    }
  }

  return { valid, invalid };
}

function parseHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

export function isHttpUrl(value: string) {
  return parseHttpUrl(value) !== null;
}

export function isGoogleMapsUrl(value: string) {
  const url = parseHttpUrl(value);
  if (!url) {
    return false;
  }
  const host = url.hostname.toLowerCase();
  const path = url.pathname.toLowerCase();
  if (host === "maps.google.com" || host === "maps.app.goo.gl") {
    return true;
  }
  if (host === "goo.gl") {
    return path.startsWith("/maps");
  }
  if (/^(www\.)?google\.[a-z.]+$/.test(host)) {
    return path.startsWith("/maps");
  }
  return false;
}
