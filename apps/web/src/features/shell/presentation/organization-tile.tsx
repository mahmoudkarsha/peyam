import { UserAvatar } from "@newstarters/talk-ui/components/user-avatar";
import { useTranslation } from "react-i18next";
import type { Membership } from "@/features/authentication";

/** An organization's tile, its name, and what the user is in it. */
export function OrganizationTile({
  organization: { id, name, role },
}: {
  organization: Membership;
}) {
  const { t } = useTranslation();
  return (
    <>
      <UserAvatar name={name} seed={id} shape="tile" />
      <span className="grid flex-1 text-start leading-tight">
        <span className="truncate font-medium">{name}</span>
        <span className="truncate text-xs text-muted-foreground">
          {t(`roles.${roleKey(role)}`)}
        </span>
      </span>
    </>
  );
}

/** The head of the menu for somebody with one organization: nothing to press. */
export function CurrentOrganization({
  organization,
}: {
  organization: Membership;
}) {
  return (
    <div className="flex h-12 items-center gap-2 overflow-hidden p-2 text-sm group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:p-0">
      <OrganizationTile organization={organization} />
    </div>
  );
}

const roleKey = (role: Membership["role"]) =>
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the same three words, as the contract writes them
  role.toUpperCase() as Uppercase<Membership["role"]>;
