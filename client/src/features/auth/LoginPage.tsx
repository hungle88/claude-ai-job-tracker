import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link, useSearchParams } from "react-router";
import { ErrorAlert } from "../../components/ErrorAlert";
import { applyServerFieldErrors } from "../../components/form/serverErrors";
import { Button } from "../../components/ui/Button";
import { cx, FOCUS_RING } from "../../components/ui/cx";
import { Input } from "../../components/ui/Input";
import { usePageTitle } from "../../lib/usePageTitle";
import { loginSchema } from "./schemas";
import { useLogin } from "./session";

export function LoginPage() {
  usePageTitle("Log in");
  const [searchParams] = useSearchParams();
  const login = useLogin();
  const [formError, setFormError] = useState<unknown>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    // On success the session is set and GuestOnly redirects to `redirectTo`.
    login.mutate(values, {
      onError: (error) => {
        if (!applyServerFieldErrors(error, setError, ["email", "password"])) setFormError(error);
      },
    });
  });

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Log in</h1>
        <p className="mt-1 text-sm text-slate-700">Welcome back. Pick up where you left off.</p>
      </div>
      {formError !== null && <ErrorAlert title="Could not log in" error={formError} />}
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="space-y-4">
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register("email")}
        />
        <Input
          label="Password"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register("password")}
        />
        <Button type="submit" fullWidth loading={login.isPending} loadingText="Logging in…">
          Log in
        </Button>
      </form>
      <p className="text-sm text-slate-700">
        New to CareerTrack?{" "}
        <Link
          to={{ pathname: "/register", search: searchParams.toString() }}
          className={cx(
            "rounded-sm font-medium text-indigo-700 underline underline-offset-2",
            FOCUS_RING,
          )}
        >
          Create an account
        </Link>
      </p>
    </section>
  );
}
