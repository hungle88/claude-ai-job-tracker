import { UnavailableFeature } from "../../components/UnavailableFeature";
import { NotFoundContent } from "../../pages/NotFoundPage";
import { useJobIdParam } from "./jobId";

export function ApplicationDetailPage() {
  const id = useJobIdParam();
  if (id === null) return <NotFoundContent />;
  return (
    <UnavailableFeature
      title="Application details"
      description="The full record for one application: status, salary, recruiter and notes."
    />
  );
}
