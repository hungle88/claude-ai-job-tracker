import { createRef } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Input } from "../../src/components/ui/Input";
import { Select } from "../../src/components/ui/Select";
import { Textarea } from "../../src/components/ui/Textarea";

describe("Input", () => {
  it("is labelled, and links its hint and error in that order", () => {
    render(
      <Input label="Password" type="password" hint="12 to 128 characters." error="Too short" />,
    );
    const input = screen.getByLabelText("Password");
    expect(input).toHaveAccessibleDescription("12 to 128 characters. Too short");
    expect(input).toHaveAttribute("aria-invalid", "true");
  });

  it("has no description or invalid state when there is nothing to say", () => {
    render(<Input label="Company" />);
    const input = screen.getByRole("textbox", { name: "Company" });
    expect(input).not.toHaveAttribute("aria-describedby");
    expect(input).not.toHaveAttribute("aria-invalid");
  });

  it("marks required fields for assistive technology, not only visually", () => {
    render(<Input label="Company" required />);
    const input = screen.getByRole("textbox", { name: "Company" });
    expect(input).toBeRequired();
    expect(input).toHaveAttribute("aria-required", "true");
  });

  it("forwards its ref and input props (React Hook Form needs both)", async () => {
    const ref = createRef<HTMLInputElement>();
    render(<Input label="Company" ref={ref} placeholder="Acme" />);
    expect(ref.current).toBe(screen.getByRole("textbox", { name: "Company" }));
    expect(ref.current).toHaveAttribute("placeholder", "Acme");
    await userEvent.type(ref.current as HTMLInputElement, "Bluefin");
    expect(ref.current).toHaveValue("Bluefin");
  });

  it("gives each instance a unique id", () => {
    render(
      <>
        <Input label="First" />
        <Input label="Second" />
      </>,
    );
    expect(screen.getByLabelText("First").id).not.toBe(screen.getByLabelText("Second").id);
  });
});

describe("Select", () => {
  const options = [
    { value: "APPLIED", label: "Applied" },
    { value: "OFFER", label: "Offer" },
  ];

  it("is a labelled native select with an optional empty first option", async () => {
    render(<Select label="Status" placeholder="Any status" options={options} error="Pick one" />);
    const select = screen.getByRole("combobox", { name: "Status" });
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Any status",
      "Applied",
      "Offer",
    ]);
    expect(select).toHaveValue("");
    expect(select).toHaveAccessibleDescription("Pick one");
    await userEvent.selectOptions(select, "OFFER");
    expect(select).toHaveValue("OFFER");
  });

  it("works from the keyboard", async () => {
    render(<Select label="Status" options={options} />);
    const user = userEvent.setup();
    await user.tab();
    expect(screen.getByRole("combobox", { name: "Status" })).toHaveFocus();
  });
});

describe("Textarea", () => {
  it("is labelled, linked to its error and forwards its ref", async () => {
    const ref = createRef<HTMLTextAreaElement>();
    render(<Textarea label="Notes" error="Too long" ref={ref} />);
    const textarea = screen.getByRole("textbox", { name: "Notes" });
    expect(ref.current).toBe(textarea);
    expect(textarea).toHaveAttribute("rows", "4");
    expect(textarea).toHaveAccessibleDescription("Too long");
    await userEvent.type(textarea, "Line one{Enter}Line two");
    expect(textarea).toHaveValue("Line one\nLine two");
  });
});
