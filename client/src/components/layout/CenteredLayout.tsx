import type { ReactNode } from "react";

/** The frame for pages outside the signed-in app: sign-in, registration and top-level errors. */
export function CenteredLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center px-4">
          <span className="text-lg font-semibold text-indigo-700">CareerTrack AI</span>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-md flex-1 px-4 py-12">
        {children}
      </main>
    </>
  );
}
