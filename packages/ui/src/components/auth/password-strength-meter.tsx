import { useTranslation } from "react-i18next";
import { cn } from "cn";
import {
  assessPassword,
  BARS,
  type PasswordStrength,
} from "./password-strength.ts";

const COLOURS: Record<PasswordStrength, [bar: string, text: string]> = {
  empty: ["bg-muted", "text-muted-foreground"],
  tooShort: ["bg-destructive", "text-destructive"],
  isEmail: ["bg-destructive", "text-destructive"],
  fair: ["bg-warning", "text-warning"],
  strong: ["bg-success", "text-success"],
  veryStrong: ["bg-success", "text-success"],
};

/** Props of {@link PasswordStrengthMeter}. */
export interface PasswordStrengthMeterProps {
  password: string;
  /** The password mustn't be the same. */
  email?: string | undefined;
}

/** Four bars and a word of advice under a new password. */
export function PasswordStrengthMeter({
  password,
  email,
}: PasswordStrengthMeterProps) {
  const { t } = useTranslation();
  const strength = assessPassword(password, email);
  const [bar, text] = COLOURS[strength];
  return (
    <div className="grid gap-2">
      <div aria-hidden className="flex gap-2">
        {[1, 2, 3, 4].map((position) => (
          <span
            key={position}
            className={cn(
              "h-1 flex-1 rounded-full",
              position <= BARS[strength] ? bar : "bg-muted",
            )}
          />
        ))}
      </div>
      <p aria-live="polite" className={cn("text-xs font-medium", text)}>
        {t(`password.strength.${strength}`)}
      </p>
    </div>
  );
}
