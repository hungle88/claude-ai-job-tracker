import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link, useSearchParams } from "react-router";
import { ErrorAlert } from "../../components/ErrorAlert";
import { applyServerFieldErrors } from "../../components/form/serverErrors";
import { SubmitButton } from "../../components/form/SubmitButton";
import { TextField } from "../../components/form/TextField";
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
      <h1 className="text-2xl font-bold">Log in</h1>
      {formError !== null && <ErrorAlert title="Could not log in" error={formError} />}
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="space-y-4">
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register("email")}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register("password")}
        />
        <SubmitButton pending={login.isPending} label="Log in" pendingLabel="Logging in…" />
      </form>
      <p className="text-sm text-slate-700">
        New to CareerTrack?{" "}
        <Link
          to={{ pathname: "/register", search: searchParams.toString() }}
          className="font-medium text-indigo-700 underline underline-offset-2"
        >
          Create an account
        </Link>
      </p>
    </section>
  );
}
