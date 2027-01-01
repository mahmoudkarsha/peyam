import type { Column } from "@newstarters/talk-ui/components/data-table";
import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { useTranslation } from "react-i18next";
import type { Role } from "@/features/authentication";
import { PersonAvatar } from "@/features/conversations";
import type { Member } from "../data/member-queries";
import { MemberRowActions } from "./member-actions";

/** The columns of the members. A phone keeps the person, with their role under the name, and the button. */
export function useMemberColumns(
  selfId: string,
  caller: Role,
): Column<Member>[] {
  const { t } = useTranslation();
  const format = useFormat();
  return [
    {
      title: t("administration.member"),
      cell: (member) => (
        <Person member={member} isSelf={member.userId === selfId} />
      ),
    },
    {
      title: t("administration.role"),
      className: "hidden md:table-cell",
      cell: ({ role }) => t(`roles.${role}`),
    },
    {
      title: t("administration.status"),
      className: "hidden lg:table-cell",
      cell: ({ online, lastSeenAt }) => {
        if (online) return t("avatar.online");
        return lastSeenAt === undefined
          ? t("administration.neverSeen")
          : format.relative(lastSeenAt);
      },
    },
    {
      title: t("administration.createsGroupsShort"),
      className: "hidden lg:table-cell",
      cell: ({ createsGroups }) =>
        t(createsGroups ? "administration.yes" : "administration.no"),
    },
    {
      title: t("administration.actions"),
      className: "text-end",
      cell: (member) => (
        <MemberRowActions
          member={member}
          caller={caller}
          isSelf={member.userId === selfId}
        />
      ),
    },
  ];
}

function Person({ member, isSelf }: { member: Member; isSelf: boolean }) {
  const { t } = useTranslation();
  const { name, email, handle, online, role } = member;
  return (
    <div className="flex min-w-0 items-center gap-3">
      <PersonAvatar person={member} isOnline={online} />
      <div className="min-w-0 whitespace-normal">
        <p className="font-medium break-words">
          <bdi>{name}</bdi>
          {isSelf && (
            <span className="font-normal text-muted-foreground">
              {" "}
              ({t("administration.you")})
            </span>
          )}
        </p>
        <p className="text-xs break-all text-muted-foreground">
          <bdi dir="ltr" className="block">
            {email}
          </bdi>
          {handle !== undefined && (
            <bdi dir="ltr" className="block">
              @{handle}
            </bdi>
          )}
        </p>
        <p className="text-xs text-muted-foreground md:hidden">
          {t(`roles.${role}`)}
        </p>
      </div>
    </div>
  );
}
