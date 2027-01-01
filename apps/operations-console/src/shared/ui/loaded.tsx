import { LoadError } from "@newstarters/talk-ui/components/load-error";
import { LoadingView } from "@newstarters/talk-ui/components/loading-view";
import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";

/** What a page shows of something that is loaded: that it is loading, why it couldn't be, or the thing. */
export function Loaded<Data>({
  query,
  children,
}: {
  query: UseQueryResult<Data>;
  children: (data: Data) => ReactNode;
}) {
  if (query.data !== undefined) return children(query.data);
  return query.isError ? (
    <LoadError error={query.error} onRetry={() => void query.refetch()} />
  ) : (
    <LoadingView />
  );
}
