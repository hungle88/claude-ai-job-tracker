import { errorMessage } from "../api/http";
import { Alert } from "./ui/Alert";
import { Button } from "./ui/Button";

interface ErrorAlertProps {
  error: unknown;
  title?: string;
  onRetry?: () => void;
  className?: string;
}

/** An error Alert with a user-safe message for any thrown value, and an optional retry. */
export function ErrorAlert({
  error,
  title = "Something went wrong",
  onRetry,
  className,
}: ErrorAlertProps) {
  return (
    <Alert
      tone="error"
      title={title}
      className={className}
      actions={
        onRetry && (
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Try again
          </Button>
        )
      }
    >
      {errorMessage(error)}
    </Alert>
  );
}
