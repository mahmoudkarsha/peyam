import type { LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "cn";
import { Input } from "../primitives/input";

/** Props of {@link IconInput}. Everything else that an `<input>` knows is passed on to it. */
export interface IconInputProps extends ComponentProps<"input"> {
  /** Shown at the start of the input. It is decoration: the input still needs a label. */
  icon: LucideIcon;
}

/** A text input with an icon at its start, such as a letter in an email field. */
export function IconInput({ icon: Icon, className, ...input }: IconInputProps) {
  return (
    <div className="relative">
      <Icon
        aria-hidden
        className="pointer-events-none absolute top-1/2 start-2.5 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input className={cn("ps-8", className)} {...input} />
    </div>
  );
}
