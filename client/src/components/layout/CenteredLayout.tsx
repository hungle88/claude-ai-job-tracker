import type { ReactNode } from "react";

/** The frame for pages outside the signed-in app: sign-in, registration and top-level errors. */
export function CenteredLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="flex h-16 items-center justify-center">
        <span className="text-lg font-bold tracking-tight text-indigo-700">
          Claude AI Job Tracker
        </span>
      </header>
      <main id="main" className="flex flex-1 justify-center px-4 pt-4 pb-16 sm:pt-10">
        <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
