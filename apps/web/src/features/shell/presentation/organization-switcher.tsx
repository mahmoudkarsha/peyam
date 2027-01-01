import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@newstarters/talk-ui/primitives/dropdown-menu";
import { SidebarMenuButton } from "@newstarters/talk-ui/primitives/sidebar";
import { CheckIcon, ChevronsUpDownIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import type { Membership } from "@/features/authentication";
import { errorText } from "@/shared/errors/error-text";
import { useSwitchOrganization } from "../data/organization-queries";
import { OrganizationTile } from "./organization-tile";

/** Props of {@link OrganizationSwitcher}. */
export interface OrganizationSwitcherProps {
  organizations: readonly Membership[];
  current: Membership;
}

/** The organization that the user works in, and the way to another one. Only for somebody with two or more. */
export function OrganizationSwitcher({
  organizations,
  current,
}: OrganizationSwitcherProps) {
  const { t } = useTranslation();
  const switchTo = useSwitchOrganization();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<SidebarMenuButton size="lg" />}>
        <span className="sr-only">{t("organization.switch")}</span>
        <OrganizationTile organization={current} />
        <ChevronsUpDownIcon aria-hidden className="ms-auto" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t("organization.yours")}</DropdownMenuLabel>
          {organizations.map(({ id, name }) => (
            <DropdownMenuItem
              key={id}
              aria-current={id === current.id}
              onClick={() => {
                if (id === current.id) return;
                switchTo.mutate(
                  { organizationId: id },
                  { onError: (error) => toast.error(errorText(t, error)) },
                );
              }}
            >
              <span className="truncate">{name}</span>
              {id === current.id && (
                <CheckIcon aria-hidden className="ms-auto" />
              )}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
