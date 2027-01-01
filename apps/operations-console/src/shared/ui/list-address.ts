import { useSearchParams } from "react-router";

/** The search, the filters and the page of a list, which stand in its address. */
export function useListAddress() {
  const [address, setAddress] = useSearchParams();
  const change = (name: string, value: string) => {
    const next = new URLSearchParams(address);
    if (value === "") next.delete(name);
    else next.set(name, value);
    // Another search starts at the first page again.
    if (name !== "cursor") next.delete("cursor");
    setAddress(next, { replace: true });
  };
  return { value: (name: string) => address.get(name) ?? undefined, change };
}
