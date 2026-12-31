import { cn } from "cn";
import { Loader2Icon } from "lucide-react";

/** Turns while something is loading. It is decoration: the text beside it says what happens. */
function Spinner({ className, ...props }: React.ComponentProps<"svg">) {
  return (
    <Loader2Icon
      data-slot="spinner"
      aria-hidden
      className={cn("size-4 animate-spin", className)}
      {...props}
    />
  );
}

export { Spinner };
