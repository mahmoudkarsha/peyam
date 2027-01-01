import type { VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { Link, type LinkProps } from "react-router";
import { buttonVariants } from "../primitives/button";

/** Props of {@link ButtonLink}. */
export type ButtonLinkProps = Omit<LinkProps, "className"> &
  VariantProps<typeof buttonVariants>;

/** A link that looks like a button. `<Button render={<Link />}>` would tell screen readers that it is a button. */
export function ButtonLink({ variant, size, ...link }: ButtonLinkProps) {
  return <Link className={cn(buttonVariants({ variant, size }))} {...link} />;
}
