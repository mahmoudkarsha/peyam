import { keepPreviousData, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  useCancelPayment,
  useListPayments,
  useRecordPayment,
} from "@/shared/http";

export type { NewPayment, Payment } from "@/shared/http";

/** One page of the payments, the newest first: all, or those of one customer. */
export function usePayments({
  customerId,
  cursor,
}: {
  customerId?: string | undefined;
  cursor?: string | undefined;
}) {
  return useListPayments(
    {
      limit: 20,
      ...(customerId === undefined ? {} : { customerId }),
      ...(cursor === undefined ? {} : { cursor }),
    },
    { query: { placeholderData: keepPreviousData } },
  );
}

/** A payment changes until when a customer is paid, so everything of the platform is asked again. */
function useAskAgain() {
  const queries = useQueryClient();
  return () =>
    queries.invalidateQueries({
      predicate: ({ queryKey }) =>
        String(queryKey[0]).startsWith("/v1/operations/"),
    });
}

/** Records a payment. One form is one key, so that sending it twice records it once. */
export function useNewPayment() {
  const [key] = useState(() => crypto.randomUUID());
  const askAgain = useAskAgain();
  return useRecordPayment({
    mutation: { onSuccess: askAgain },
    request: { headers: { "Idempotency-Key": key } },
  });
}

/** Takes back the newest payment of a customer. */
export function useTakeBack() {
  const askAgain = useAskAgain();
  return useCancelPayment({ mutation: { onSuccess: askAgain } });
}
