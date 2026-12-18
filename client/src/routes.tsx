import { Navigate } from "react-router";
import type { RouteObject } from "react-router";
import { AppLayout } from "./components/layout/AppLayout";
import { CenteredLayout } from "./components/layout/CenteredLayout";
import { RootLayout } from "./components/layout/RootLayout";
import { CoverLetterPage } from "./features/ai/CoverLetterPage";
import { ResumeAnalysisPage } from "./features/ai/ResumeAnalysisPage";
import { ApplicationDetailPage } from "./features/applications/ApplicationDetailPage";
import { ApplicationsPage } from "./features/applications/ApplicationsPage";
import { EditApplicationPage } from "./features/applications/EditApplicationPage";
import { NewApplicationPage } from "./features/applications/NewApplicationPage";
import { GuestOnly } from "./features/auth/GuestOnly";
import { LoginPage } from "./features/auth/LoginPage";
import { RegisterPage } from "./features/auth/RegisterPage";
import { RequireAuth } from "./features/auth/RequireAuth";
import { DashboardPage } from "./features/dashboard/DashboardPage";
import { NotFoundContent } from "./pages/NotFoundPage";
import { RouteErrorPage } from "./pages/RouteErrorPage";

export const routes: RouteObject[] = [
  {
    path: "/",
    element: <RootLayout />,
    // Last resort: an error outside the signed-in pages (or in a layout itself).
    errorElement: (
      <CenteredLayout>
        <RouteErrorPage />
      </CenteredLayout>
    ),
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      {
        element: <GuestOnly />,
        children: [
          { path: "login", element: <LoginPage /> },
          { path: "register", element: <RegisterPage /> },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AppLayout />,
            children: [
              {
                // Errors in a page render inside AppLayout, keeping the navigation usable.
                errorElement: <RouteErrorPage />,
                children: [
                  { path: "dashboard", element: <DashboardPage /> },
                  { path: "applications", element: <ApplicationsPage /> },
                  { path: "applications/new", element: <NewApplicationPage /> },
                  { path: "applications/:id", element: <ApplicationDetailPage /> },
                  { path: "applications/:id/edit", element: <EditApplicationPage /> },
                  { path: "ai/resume-analysis", element: <ResumeAnalysisPage /> },
                  { path: "ai/cover-letter", element: <CoverLetterPage /> },
                ],
              },
            ],
          },
        ],
      },
      {
        path: "*",
        element: (
          <CenteredLayout>
            <NotFoundContent />
          </CenteredLayout>
        ),
      },
    ],
  },
];
