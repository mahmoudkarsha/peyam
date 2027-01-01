import {
  type Theme,
  useTheme,
} from "@newstarters/talk-ui/components/theme-provider";
import {
  type Language,
  LANGUAGE_CODES,
  LANGUAGES,
} from "@newstarters/talk-ui/i18n/languages";
import { useLanguage } from "@newstarters/talk-ui/i18n/use-language";
import { Label } from "@newstarters/talk-ui/primitives/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@newstarters/talk-ui/primitives/select";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { useChangeMe } from "@/features/authentication";
import { SettingsCard } from "./settings-card";

const THEMES = ["system", "light", "dark"] as const;

/** The language, also of the user's emails, and the theme. Both are saved as soon as they are chosen. */
export function AppearanceCard() {
  const { t } = useTranslation();
  const [language, setLanguage] = useLanguage();
  const { theme, setTheme } = useTheme();
  const change = useChangeMe();
  return (
    <SettingsCard title={t("account.appearanceTitle")}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Choice<Language>
          label={t("menu.language")}
          value={language}
          options={LANGUAGE_CODES.map((code) => [
            code,
            LANGUAGES[code].nativeName,
          ])}
          onChoose={(code) => {
            setLanguage(code);
            change.mutate({ locale: code });
          }}
        />
        <Choice<Theme>
          label={t("menu.theme")}
          value={theme}
          options={THEMES.map((name) => [name, t(`theme.${name}`)])}
          onChoose={setTheme}
        />
      </div>
    </SettingsCard>
  );
}

interface ChoiceProps<Value extends string> {
  label: string;
  value: Value;
  options: readonly [Value, string][];
  onChoose: (value: Value) => void;
}

function Choice<Value extends string>({
  label,
  value,
  options,
  onChoose,
}: ChoiceProps<Value>) {
  const id = useId();
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Select
        value={value}
        items={Object.fromEntries(options)}
        onValueChange={(chosen) => {
          if (chosen !== null) onChoose(chosen);
        }}
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map(([option, name]) => (
            <SelectItem key={option} value={option}>
              {name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
