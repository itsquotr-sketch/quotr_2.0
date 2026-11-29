import { JobStatusTag } from "@/components/projects/JobStatusTag";
import type { BusinessStatus } from "@/lib/projects/status";

type BusinessStatusBadgeProps = {
  status: BusinessStatus | string;
  className?: string;
  muted?: boolean;
};

/** UI v5: every status badge is the coloured job status tag. */
export function BusinessStatusBadge({
  status,
  className,
  muted = false,
}: BusinessStatusBadgeProps) {
  return <JobStatusTag status={status} className={className} muted={muted} />;
}
