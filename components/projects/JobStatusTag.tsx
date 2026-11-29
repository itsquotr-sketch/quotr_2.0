import { getBusinessStatusDefinition, type BusinessStatus } from "@/lib/projects/status";
import { cn } from "@/lib/utils";

/**
 * UI v5 job status tag: a coloured pill with a dot. Display only.
 * Quotr moves the stored status as the job progresses (pricing, quote drafted,
 * sent, accepted). Manual outcomes live in the Job menu, not on the tag.
 * Colours follow the Today pipeline strip so a stage reads the same everywhere.
 */
const TONE: Record<string, string> = {
  lead: "bg-muted text-foreground/80",
  site_visit: "bg-muted text-foreground/80",
  scoping: "bg-muted text-foreground/80",
  estimating: "bg-info-soft text-info",
  estimate_ready: "bg-info-soft text-info",
  quote_draft: "bg-warning-soft text-warning",
  quote_sent: "bg-accent text-accent-foreground",
  won: "bg-success-soft text-success",
  lost: "bg-[#fbe9e7] text-destructive",
  archived: "bg-transparent text-muted-foreground ring-1 ring-border ring-inset",
};

export function JobStatusTag({
  status,
  className,
  muted = false,
}: {
  status: BusinessStatus | string;
  className?: string;
  muted?: boolean;
}) {
  const definition = getBusinessStatusDefinition(status);
  return (
    <span
      className={cn(
        "inline-flex h-6 max-w-full shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap",
        TONE[definition.value] ?? TONE.lead,
        muted && "opacity-70",
        className
      )}
      data-job-status={definition.value}
    >
      <span className="size-1.5 shrink-0 rounded-full bg-current opacity-85" aria-hidden />
      <span className="truncate">{definition.label}</span>
    </span>
  );
}
