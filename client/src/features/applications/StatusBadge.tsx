import { Badge } from "../../components/ui/Badge";
import type { ApplicationStatus } from "./api";
import { STATUS_LABELS, STATUS_TONES } from "./format";

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  return <Badge tone={STATUS_TONES[status]}>{STATUS_LABELS[status]}</Badge>;
}
