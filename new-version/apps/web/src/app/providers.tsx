import { ThemeProvider } from "@peyam/ui/components/theme-provider";
import { Toaster } from "@peyam/ui/primitives/sonner";
import { TooltipProvider } from "@peyam/ui/primitives/tooltip";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";

/** Everything that the pages need around them. */
export function Providers({
  client,
  children,
}: {
  client: QueryClient;
  children: ReactNode;
}) {
  return (
    <QueryClientProvider client={client}>
      <ThemeProvider>
        <TooltipProvider delay={300}>{children}</TooltipProvider>
        <Toaster />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
