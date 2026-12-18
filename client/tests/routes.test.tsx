import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { routes } from "../src/routes";

function renderAt(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe("routes", () => {
  it("shows the server as online when the readiness check succeeds", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ status: "ok", database: "ok" }), { status: 200 }),
        ),
    );
    renderAt("/");
    expect(screen.getByRole("heading", { name: "CareerTrack AI" })).toBeInTheDocument();
    expect(await screen.findByText("Server online")).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith("/api/health/ready", expect.anything());
  });

  it("shows the server as unavailable when the readiness check fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: { code: "SERVICE_UNAVAILABLE", message: "Database unavailable" },
          }),
          { status: 503 },
        ),
      ),
    );
    renderAt("/");
    expect(await screen.findByText("Server unavailable")).toBeInTheDocument();
  });

  it("renders the 404 page for unknown paths", () => {
    renderAt("/does-not-exist");
    expect(screen.getByRole("heading", { name: "Page not found" })).toBeInTheDocument();
  });
});
