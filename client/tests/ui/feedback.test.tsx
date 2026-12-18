import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Alert } from "../../src/components/ui/Alert";
import { Badge } from "../../src/components/ui/Badge";
import { Card } from "../../src/components/ui/Card";
import { EmptyState } from "../../src/components/ui/EmptyState";
import { Spinner } from "../../src/components/ui/Spinner";

describe("Alert", () => {
  it.each([
    ["error", "alert"],
    ["warning", "alert"],
    ["info", "status"],
    ["success", "status"],
  ] as const)("%s uses role=%s", (tone, role) => {
    render(
      <Alert tone={tone} title="Heads up">
        Details
      </Alert>,
    );
    const alert = screen.getByRole(role);
    expect(alert).toHaveTextContent("Heads up");
    expect(alert).toHaveTextContent("Details");
  });

  it("has a labelled dismiss button only when dismissible", async () => {
    const onDismiss = vi.fn();
    const { rerender } = render(<Alert title="Saved" tone="success" />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    rerender(<Alert title="Saved" tone="success" onDismiss={onDismiss} />);
    await userEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("renders actions", () => {
    render(<Alert tone="error" title="Failed" actions={<button type="button">Retry</button>} />);
    expect(within(screen.getByRole("alert")).getByRole("button", { name: "Retry" })).toBeVisible();
  });
});

describe("Spinner", () => {
  it("announces a status with a hidden label by default", () => {
    render(<Spinner label="Loading applications" />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading applications");
  });

  it("can be decorative, with no role or text", () => {
    const { container } = render(<Spinner decorative />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(container).toHaveTextContent("");
  });
});

describe("Badge", () => {
  it("shows its text", () => {
    render(<Badge tone="success">Offer</Badge>);
    expect(screen.getByText("Offer")).toBeVisible();
  });
});

describe("Card", () => {
  it("is a region named by its title, at the chosen heading level", () => {
    render(
      <Card title="Recruiter" headingLevel={3} description="Who to contact" footer="Updated today">
        Jane Doe
      </Card>,
    );
    const region = screen.getByRole("region", { name: "Recruiter" });
    expect(within(region).getByRole("heading", { level: 3, name: "Recruiter" })).toBeVisible();
    expect(region).toHaveTextContent("Who to contact");
    expect(region).toHaveTextContent("Jane Doe");
    expect(region).toHaveTextContent("Updated today");
  });

  it("is not a named region without a title", () => {
    render(<Card>Body</Card>);
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    expect(screen.getByText("Body")).toBeVisible();
  });
});

describe("EmptyState", () => {
  it("shows a heading, description and action", () => {
    render(
      <EmptyState
        title="No applications yet"
        headingLevel={3}
        description="Add your first application to start tracking."
        action={<a href="/applications/new">Add application</a>}
      />,
    );
    expect(screen.getByRole("heading", { level: 3, name: "No applications yet" })).toBeVisible();
    expect(screen.getByText("Add your first application to start tracking.")).toBeVisible();
    expect(screen.getByRole("link", { name: "Add application" })).toBeVisible();
  });
});
