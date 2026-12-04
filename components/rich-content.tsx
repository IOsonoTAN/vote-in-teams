import { sanitizeDescription } from "@/lib/sanitize";
import { cn } from "@/lib/utils";

export function RichContent({ html, className }: { html: string; className?: string }) {
  if (!html.trim()) {
    return null;
  }
  return (
    <div className={cn("rich-content", className)} dangerouslySetInnerHTML={{ __html: sanitizeDescription(html) }} />
  );
}
