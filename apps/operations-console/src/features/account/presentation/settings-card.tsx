import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@newstarters/talk-ui/primitives/card";
import type { ReactNode } from "react";

/** Props of {@link SettingsCard}. */
export interface SettingsCardProps {
  title: string;
  description?: string;
  /** Beside the title: a state or a button. */
  action?: ReactNode;
  children: ReactNode;
}

/** One block of the account page. */
export function SettingsCard({
  title,
  description,
  action,
  children,
}: SettingsCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{title}</h2>
        </CardTitle>
        {description !== undefined && (
          <CardDescription>{description}</CardDescription>
        )}
        {action !== undefined && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
