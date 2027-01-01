import {
  type QueryClient,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { ApiError } from "@/shared/http";

// Whether the API has asked for a second step. Kept in the cache, so that logging out forgets it with everything else.
const KEY = ["second-step-needed"];

/** The address of the page that sets up a second step, and comes back to where somebody was. */
export function secondStepAddress(path: string, search: string): string {
  return `/second-step?redirect=${encodeURIComponent(`${path}${search}`)}`;
}

/** Notes that the API refused because the login has no second step. */
export function noteSecondStep(queries: QueryClient, error: unknown): void {
  // As text: the contract's list of codes doesn't name this one.
  const code: string | undefined =
    error instanceof ApiError ? error.code : undefined;
  if (code === "SECOND_STEP_REQUIRED") askForSecondStep(queries);
}

/** Notes it where no failed call says it, such as for the live connection. */
export function askForSecondStep(queries: QueryClient): void {
  queries.setQueryData(KEY, true);
}

/** Whether a page has to lead to the second step. */
export function useSecondStepNeeded(): boolean {
  const { data } = useQuery({
    queryKey: KEY,
    queryFn: () => false,
    initialData: false,
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: Number.POSITIVE_INFINITY,
  });
  return data;
}

/** Forgets it, once the second step is set up: the next refusal says it again. */
export function useSecondStepDone(): () => void {
  const queries = useQueryClient();
  return () => {
    queries.setQueryData(KEY, false);
  };
}
