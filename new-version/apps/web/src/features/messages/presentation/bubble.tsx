import { cn } from "cn";
import type { ReactNode } from "react";

/** The shape of a message: the reader's own on the end side in the colour of the platform. */
export function Bubble({
  isOwn,
  isQuiet = false,
  children,
}: {
  isOwn: boolean;
  /** Without a ground: a deleted message or a like. */
  isQuiet?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 min-w-0 gap-1 rounded-2xl px-3 py-1.5",
        isOwn
          ? "bg-bubble-out text-bubble-out-foreground"
          : "border bg-bubble-in text-bubble-in-foreground",
        isQuiet && "border border-dashed bg-background text-foreground",
      )}
    >
      {children}
    </div>
  );
}
