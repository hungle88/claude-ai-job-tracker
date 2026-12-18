import { Outlet } from "react-router";

export function RootLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:rounded-md focus:bg-white focus:px-3 focus:py-2 focus:text-indigo-700 focus:shadow"
      >
        Skip to main content
      </a>
      <Outlet />
    </div>
  );
}
