const AVATAR_PALETTE_SIZE = 8;

export function initialsFor(email: string) {
  const [local = ""] = email.split("@");
  const parts = local.split(/[._-]+/).filter(Boolean);
  const initials =
    parts.length >= 2
      ? parts
          .slice(0, 2)
          .map((part) => part.charAt(0))
          .join("")
      : parts.join("").slice(0, 2);
  return initials.toUpperCase() || "?";
}

export function avatarColorIndex(email: string) {
  let hash = 0;
  for (let index = 0; index < email.length; index++) {
    hash = (hash * 31 + email.charCodeAt(index)) >>> 0;
  }
  return hash % AVATAR_PALETTE_SIZE;
}
