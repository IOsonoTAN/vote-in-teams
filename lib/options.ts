import { isGoogleMapsUrl, isHttpUrl } from "@/lib/links";

export const MAX_OPTIONS_PER_ADD = 50;
export const MAX_OPTIONS_PER_EVENT = 200;

export type ParsedOption = { name: string; url: string | null; mapUrl: string | null };

export type ParsedOptionList = {
  valid: ParsedOption[];
  invalid: string[];
  duplicates: number;
};

export function parseOptionLines(text: string): ParsedOptionList {
  const seen = new Set<string>();
  const valid: ParsedOption[] = [];
  const invalid: string[] = [];
  let duplicates = 0;

  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) {
      continue;
    }
    const [name = "", url = "", mapUrl = "", ...extra] = line.split("|").map((part) => part.trim());
    const valueValid =
      extra.length === 0 &&
      name.length > 0 &&
      name.length <= 100 &&
      url.length <= 500 &&
      mapUrl.length <= 500 &&
      (url === "" || isHttpUrl(url)) &&
      (mapUrl === "" || isGoogleMapsUrl(mapUrl));
    if (!valueValid) {
      invalid.push(line);
      continue;
    }
    const key = name.toLowerCase();
    if (seen.has(key)) {
      duplicates += 1;
      continue;
    }
    seen.add(key);
    valid.push({ name, url: url || null, mapUrl: mapUrl || null });
  }

  return { valid, invalid, duplicates };
}
