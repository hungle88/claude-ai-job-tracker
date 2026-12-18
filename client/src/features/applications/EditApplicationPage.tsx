import { UnavailableFeature } from "../../components/UnavailableFeature";
import { NotFoundContent } from "../../pages/NotFoundPage";
import { useJobIdParam } from "./jobId";

export function EditApplicationPage() {
  const id = useJobIdParam();
  if (id === null) return <NotFoundContent />;
  return (
    <UnavailableFeature
      title="Edit application"
      description="Update an application's details, status and notes."
    />
  );
}
