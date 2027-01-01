import type { VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { Link, type LinkProps } from "react-router";
import { buttonVariants, iconHint } from "../primitives/button";
import { Hinted } from "../primitives/tooltip";

/** Props of {@link ButtonLink}. */
export type ButtonLinkProps = Omit<LinkProps, "className"> &
  VariantProps<typeof buttonVariants> & {
    /** As wide as what it stands in, as on the cards of the login. */
    isWide?: boolean;
  };

/** A link that looks like a button. `<Button render={<Link />}>` would tell screen readers that it is a button. */
export function ButtonLink({
  variant,
  size,
  isWide = false,
  ...link
}: ButtonLinkProps) {
  const anchor = (
    <Link
      className={cn(buttonVariants({ variant, size }), isWide && "w-full")}
      {...link}
    />
  );
  const hint = iconHint(size, link["aria-label"]);
  return hint === undefined ? anchor : <Hinted text={hint}>{anchor}</Hinted>;
}
