import { createBrowserRouter } from "react-router-dom";
import App from "./App";
import RouteErrorBoundary from "./RouteErrorBoundary";
import LandingPage from "../features/upload/LandingPage";
import ProcessingPage from "../features/processing/ProcessingPage";
import WorkspacePage from "../features/workspace/WorkspacePage";
import AIToolPage from "../features/ai-tools/AIToolPage";
export const router = createBrowserRouter(
  [
    {
      path: "/",
      element: <App />,
      errorElement: <RouteErrorBoundary />,
      children: [
        { index: true, element: <LandingPage /> },
        { path: "process/:sessionId", element: <ProcessingPage /> },
        { path: "workspace/:sessionId", element: <WorkspacePage /> },
        { path: "workspace/:sessionId/tools/:feature", element: <AIToolPage /> },
      ],
    },
  ],
  { basename: "/studypdf" },
);