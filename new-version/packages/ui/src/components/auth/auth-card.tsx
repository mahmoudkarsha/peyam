import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "../../primitives/card";

/** Props of {@link AuthCard}. */
export interface AuthCardProps {
  /** The page's heading, and its name in the browser tab. */
  title: string;
  description?: ReactNode;
  /** A tile over the title, such as a shield for the second step. */
  icon?: LucideIcon;
  /** The band at the foot, such as "No account yet? Create one". */
  footer?: ReactNode;
  children?: ReactNode;
}

/** The card of a page before the login. */
export function AuthCard({
  title,
  description,
  icon: Icon,
  footer,
  children,
}: AuthCardProps) {
  return (
    <Card className="w-full max-w-sm gap-6 pt-6 [--card-spacing:--spacing(6)]">
      <CardHeader>
        <title>{title}</title>
        {Icon && (
          <span className="mb-2 flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Icon className="size-5" aria-hidden />
          </span>
        )}
        <CardTitle>
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        </CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      {children && <CardContent>{children}</CardContent>}
      {footer && (
        <CardFooter className="flex-wrap justify-center gap-1 text-sm">
          {footer}
        </CardFooter>
      )}
    </Card>
  );
}
