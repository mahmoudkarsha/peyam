import { useSearchParams } from "react-router";

/** The filters and the page of a list, which stand in its address. */
export function useListAddress() {
  const [address, setAddress] = useSearchParams();
  return {
    value: (name: string) => address.get(name) ?? undefined,
    change: (name: string, value: string | undefined) => {
      const next = new URLSearchParams(address);
      if (value === undefined || value === "") next.delete(name);
      else next.set(name, value);
      // Another filter starts at the first page again.
      next.delete("cursor");
      setAddress(next, { replace: true });
    },
    clear: () => {
      setAddress({}, { replace: true });
    },
  };
}

/** What {@link useListAddress} gives. */
export type ListAddress = ReturnType<typeof useListAddress>;
