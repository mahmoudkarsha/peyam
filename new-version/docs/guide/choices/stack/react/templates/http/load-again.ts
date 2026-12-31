import type { Query } from "@tanstack/react-query";
import { ApiError } from "./api-fetch";

/** How long to wait when the answer doesn't say. */
const DEFAULT_WAIT_SECONDS = 10;
/** Without this, everybody who was refused comes back at the same moment. */
const SPREAD_MS = 5_000;
const MAX_RETRIES = 3;

/**
 * For `new QueryClient({ defaultOptions: { queries: loadAgain } })`: when the app loads something again by itself.
 *
 * - No answer, or the API broke: three times more, within two seconds. A refusal such as 404 is shown at once.
 * - The API is overloaded: the page shows that at once, and loads again every 10 to 15 seconds while the user looks at
 *   it (PROD-LOAD-04).
 *
 * Only for loading. What changes data is never sent again without the user.
 */
export const loadAgain = {
  retry: (failures: number, error: Error): boolean =>
    error instanceof ApiError &&
    !error.isRefusal &&
    !error.isOverloaded &&
    failures < MAX_RETRIES,
  retryDelay: (failures: number): number => 200 * 2 ** failures,
  refetchInterval: ({ state }: Query): number | false => {
    const { error, errorUpdatedAt } = state;
    if (!(error instanceof ApiError && error.isOverloaded)) return false;
    const seconds = error.retryAfter ?? DEFAULT_WAIT_SECONDS;
    // The moment of the failure is as good as random, and stays the same when the page is drawn again.
    return seconds * 1_000 + (errorUpdatedAt % SPREAD_MS);
  },
};
