import { Outlet } from "react-router";

export function RootLayout() {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2 focus:font-medium focus:text-indigo-700 focus:shadow focus:outline-2 focus:outline-indigo-600"
      >
        Skip to main content
      </a>
      <Outlet />
    </>
  );
}
