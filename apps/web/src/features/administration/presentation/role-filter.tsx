import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@newstarters/talk-ui/primitives/select";
import { useTranslation } from "react-i18next";
import type { MemberRole } from "../domain/member-rules";

const ALL = "ALL";

/** Only the members with one role. */
export function RoleFilter({
  role,
  onChange,
}: {
  role: MemberRole | undefined;
  onChange: (role: MemberRole | undefined) => void;
}) {
  const { t } = useTranslation();
  const choices = {
    [ALL]: t("administration.allRoles"),
    OWNER: t("roles.OWNER"),
    ADMIN: t("roles.ADMIN"),
    MEMBER: t("roles.MEMBER"),
  };
  return (
    <Select
      items={choices}
      value={role ?? ALL}
      onValueChange={(value) => {
        onChange(value === ALL ? undefined : (value as MemberRole));
      }}
    >
      <SelectTrigger aria-label={t("administration.role")} className="min-w-40">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {Object.entries(choices).map(([value, text]) => (
          <SelectItem key={value} value={value}>
            {text}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
