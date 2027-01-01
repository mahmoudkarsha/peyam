import "./app/zod";
import "./app/observability";
import "./app/i18n";
import "@newstarters/talk-ui/theme.css";
import * as Sentry from "@sentry/react";
import { createRoot } from "react-dom/client";
import { App } from "./app/app";

const root = document.getElementById("root");
if (root === null) throw new Error("index.html has no #root");

createRoot(root, { onUncaughtError: Sentry.reactErrorHandler() }).render(
  <App />,
);
