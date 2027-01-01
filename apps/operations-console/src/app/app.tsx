import * as Sentry from "@sentry/react";
import { ErrorView } from "@newstarters/talk-ui/components/error-view";
import { RouterProvider } from "react-router/dom";
import { Providers } from "./providers";
import { createQueryClient } from "./query-client";
import { router } from "./router";

const queryClient = createQueryClient();

/** The whole app. React Router catches the errors of pages itself, so they are reported there. */
export function App() {
  return (
    <Sentry.ErrorBoundary fallback={<ErrorView />}>
      <Providers client={queryClient}>
        <RouterProvider
          router={router}
          onError={(error) => {
            Sentry.captureException(error);
          }}
        />
      </Providers>
    </Sentry.ErrorBoundary>
  );
}
