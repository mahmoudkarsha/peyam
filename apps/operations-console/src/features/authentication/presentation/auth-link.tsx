import { Link } from "react-router";

/** A link at the foot of a card of the login. */
export function AuthLink({ to, children }: { to: string; children: string }) {
  return (
    <Link
      className="inline-flex min-h-6 items-center font-medium underline-offset-4 hover:underline"
      to={to}
    >
      {children}
    </Link>
  );
}
