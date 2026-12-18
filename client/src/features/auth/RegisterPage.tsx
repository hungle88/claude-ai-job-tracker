import { useRef, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link, useSearchParams } from "react-router";
import { ErrorAlert } from "../../components/ErrorAlert";
import { applyServerFieldErrors } from "../../components/form/serverErrors";
import { Button } from "../../components/ui/Button";
import { cx, FOCUS_RING } from "../../components/ui/cx";
import { Input } from "../../components/ui/Input";
import { PasswordInput } from "../../components/ui/PasswordInput";
import { usePageTitle } from "../../lib/usePageTitle";
import { registerSchema } from "./schemas";
import type { RegisterValues } from "./schemas";
import { useRegister } from "./session";

export function RegisterPage() {
  usePageTitle("Create an account");
  const [searchParams] = useSearchParams();
  const registerUser = useRegister();
  const [formError, setFormError] = useState<unknown>(null);
  // Set synchronously, so a second Enter or click before React re-renders is still ignored.
  const submitting = useRef(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "" },
  });

  const submit = (values: RegisterValues) => {
    if (submitting.current) return;
    submitting.current = true;
    setFormError(null);
    // Registration signs the user in; GuestOnly then redirects.
    registerUser.mutate(values, {
      onError: (error) => {
        if (!applyServerFieldErrors(error, setError, ["name", "email", "password"])) {
          setFormError(error);
        }
      },
      onSettled: () => {
        submitting.current = false;
        registerUser.reset(); // drops the finished request, and the password in it, from the cache
      },
    });
  };

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Create an account</h1>
        <p className="mt-1 text-sm text-slate-700">Track every application in one place.</p>
      </div>
      {formError !== null && <ErrorAlert title="Could not create your account" error={formError} />}
      <form noValidate onSubmit={(event) => void handleSubmit(submit)(event)} className="space-y-4">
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
        <PasswordInput
          label="Password"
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
