import { useEffect, useState } from "react";
import { Input } from "../primitives/input";

const WAIT_MS = 300;

/** Props of {@link SearchInput}. */
export interface SearchInputProps {
  label: string;
  /** The search in the address. */
  value: string;
  /** Called when the user stops typing for a moment. */
  onSearch: (text: string) => void;
}

/** Searches while the user types, without a request for every letter. */
export function SearchInput({ label, value, onSearch }: SearchInputProps) {
  const [text, setText] = useState(value);
  const [sent, setSent] = useState(value);
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    // Not what we sent: the user went "back" or cleared the filters, so the input follows.
    if (value !== sent) {
      setSent(value);
      setText(value);
    }
  }

  useEffect(() => {
    const search = text.trim();
    if (search === sent) return undefined;
    const timer = setTimeout(() => {
      setSent(search);
      onSearch(search);
    }, WAIT_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [text, sent, onSearch]);

  return (
    <Input
      type="search"
      aria-label={label}
      placeholder={label}
      className="max-w-xs"
      value={text}
      onChange={(event) => {
        setText(event.target.value);
      }}
    />
  );
}
