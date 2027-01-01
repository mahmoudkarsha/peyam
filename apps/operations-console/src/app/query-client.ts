import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { reportIfUnexpected } from "@/shared/errors/report-if-unexpected";
import { noteSecondStep } from "@/shared/errors/second-step";
import { loadAgain } from "@/shared/http";

/** The cache of everything that is loaded. What fails unexpectedly is reported here, in one place (OBS-FE-04). */
export function createQueryClient(): QueryClient {
  const queries: QueryClient = new QueryClient({
    defaultOptions: {
      queries: loadAgain,
      // What was sent isn't kept: it can be a password or a key.
      mutations: { gcTime: 0 },
    },
    queryCache: new QueryCache({
      onError: (error) => {
        noteSecondStep(queries, error);
        reportIfUnexpected(error);
      },
    }),
    mutationCache: new MutationCache({
      onError: (error, _variables, _context, mutation) => {
        // Switching the second step off is refused with the same code, and must not lead away.
        if (mutation.meta?.["keepsPage"] !== true)
          noteSecondStep(queries, error);
        reportIfUnexpected(error);
      },
    }),
  });
  return queries;
}
