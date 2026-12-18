import { createRef } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm } from "react-hook-form";
import { describe, expect, it, vi } from "vitest";
import { PasswordInput } from "../../src/components/ui/PasswordInput";

const field = () => screen.getByLabelText("Password");

describe("PasswordInput", () => {
  it("starts hidden, with a labelled Show button", () => {
    render(<PasswordInput label="Password" autoComplete="current-password" />);
    expect(field()).toHaveAttribute("type", "password");
    expect(field()).toHaveAttribute("autocomplete", "current-password");
    expect(screen.getByRole("button", { name: "Show password" })).toHaveAttribute("type", "button");
    expect(screen.getByRole("status")).toBeEmptyDOMElement(); // nothing announced on load
  });

  it("shows and hides the password, announcing each change", async () => {
    const user = userEvent.setup();
    render(<PasswordInput label="Password" />);
    await user.type(field(), "correct horse battery");

    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(field()).toHaveAttribute("type", "text");
    expect(field()).toHaveValue("correct horse battery");
    expect(screen.getByRole("status")).toHaveTextContent("Your password is shown.");

    await user.click(screen.getByRole("button", { name: "Hide password" }));
    expect(field()).toHaveAttribute("type", "password");
    expect(screen.getByRole("status")).toHaveTextContent("Your password is hidden.");
  });

  it("works from the keyboard", async () => {
    const user = userEvent.setup();
    render(<PasswordInput label="Password" />);
    await user.tab();
    expect(field()).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "Show password" })).toHaveFocus();
    await user.keyboard(" ");
    expect(field()).toHaveAttribute("type", "text");
    await user.keyboard("{Enter}");
    expect(field()).toHaveAttribute("type", "password");
  });

  it("does not submit the form when toggled", async () => {
    const onSubmit = vi.fn();
    render(
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <PasswordInput label="Password" />
      </form>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("hides the password again when the form is submitted", async () => {
    const user = userEvent.setup();
    render(
      <form
        onSubmit={(event) => {
          event.preventDefault();
        }}
      >
        <PasswordInput label="Password" />
        <button type="submit">Log in</button>
      </form>,
    );
    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(field()).toHaveAttribute("type", "text");
    await user.click(screen.getByRole("button", { name: "Log in" }));
    expect(field()).toHaveAttribute("type", "password");
  });

  it("never auto-corrects or capitalises what is typed", () => {
    render(<PasswordInput label="Password" />);
    expect(field()).toHaveAttribute("autocapitalize", "none");
    expect(field()).toHaveAttribute("autocorrect", "off");
    expect(field()).toHaveAttribute("spellcheck", "false");
  });

  it("keeps hints and errors linked", () => {
    render(<PasswordInput label="Password" hint="12 to 128 characters." error="Too short" />);
    expect(field()).toHaveAccessibleDescription("12 to 128 characters. Too short");
    expect(field()).toHaveAttribute("aria-invalid", "true");
  });

  it("forwards an object ref", () => {
    const ref = createRef<HTMLInputElement>();
    render(<PasswordInput label="Password" ref={ref} />);
    expect(ref.current).toBe(field());
  });

  it("works with React Hook Form's register", async () => {
    const onValid = vi.fn();
    function Form() {
      const { register, handleSubmit } = useForm({ defaultValues: { password: "" } });
      return (
        <form onSubmit={(event) => void handleSubmit(onValid)(event)}>
          <PasswordInput label="Password" {...register("password")} />
          <button type="submit">Save</button>
        </form>
      );
    }
    const user = userEvent.setup();
    render(<Form />);
    await user.type(field(), "secret value 12");
    await user.click(screen.getByRole("button", { name: "Show password" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(onValid).toHaveBeenCalledWith({ password: "secret value 12" }, expect.anything());
  });
});
