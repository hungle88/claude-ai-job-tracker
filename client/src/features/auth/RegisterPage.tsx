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
import { registerSchema } from "./schemas";
import { useRegister } from "./session";

export function RegisterPage() {
  usePageTitle("Create an account");
  const [searchParams] = useSearchParams();
  const registerUser = useRegister();
  const [formError, setFormError] = useState<unknown>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "" },
  });

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    // Registration signs the user in; GuestOnly then redirects.
    registerUser.mutate(values, {
      onError: (error) => {
        if (!applyServerFieldErrors(error, setError, ["name", "email", "password"])) {
          setFormError(error);
        }
      },
    });
  });

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Create an account</h1>
        <p className="mt-1 text-sm text-slate-700">Track every application in one place.</p>
      </div>
      {formError !== null && <ErrorAlert title="Could not create your account" error={formError} />}
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="space-y-4">
        <Input
          label="Name"
          autoComplete="name"
          error={errors.name?.message}
          {...register("name")}
        />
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
          autoComplete="new-password"
          hint="12 to 128 characters."
          error={errors.password?.message}
          {...register("password")}
        />
        <Button
          type="submit"
          fullWidth
          loading={registerUser.isPending}
          loadingText="Creating account…"
        >
          Create account
        </Button>
      </form>
      <p className="text-sm text-slate-700">
        Already have an account?{" "}
        <Link
          to={{ pathname: "/login", search: searchParams.toString() }}
          className={cx(
            "rounded-sm font-medium text-indigo-700 underline underline-offset-2",
            FOCUS_RING,
          )}
        >
          Log in
        </Link>
      </p>
    </section>
  );
}
