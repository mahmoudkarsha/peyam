import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { reportIfUnexpected } from "@/shared/errors/report-if-unexpected";
import { loadAgain } from "@/shared/http";

/** The cache of everything that is loaded. What fails unexpectedly is reported here, in one place (OBS-FE-04). */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: loadAgain,
      // What was sent isn't kept: it can be a password or a key.
      mutations: { gcTime: 0 },
    },
    queryCache: new QueryCache({ onError: reportIfUnexpected }),
    mutationCache: new MutationCache({ onError: reportIfUnexpected }),
  });
}
