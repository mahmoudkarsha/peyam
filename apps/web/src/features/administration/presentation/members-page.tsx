import {
  type Column,
  DataTable,
} from "@newstarters/talk-ui/components/data-table";
import { EmptyState } from "@newstarters/talk-ui/components/empty-state";
import { PageHeader } from "@newstarters/talk-ui/components/page-header";
import { Pager } from "@newstarters/talk-ui/components/pager";
import { SearchInput } from "@newstarters/talk-ui/components/search-input";
import { UsersIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { type User, useUser } from "@/features/authentication";
import { type Member, useMembers } from "../data/member-queries";
import type { MemberRole } from "../domain/member-rules";
import { useListAddress } from "./list-address";
import { MemberActionsBar } from "./member-actions-bar";
import { RoleFilter } from "./role-filter";
import { useMemberColumns } from "./use-member-columns";

/** `/administration/members`: everybody in the organization. */
export function MembersPage() {
  const { data: user } = useUser();
  return user?.activeOrganization ? (
    <Members user={user} caller={user.activeOrganization.role} />
  ) : null;
}

function Members({
  user,
  caller,
}: {
  user: User;
  caller: NonNullable<User["activeOrganization"]>["role"];
}) {
  const { t } = useTranslation();
  const columns = useMemberColumns(user.id, caller);
  return (
    <>
      <PageHeader
        title={t("administration.membersTitle")}
        description={t("administration.membersText")}
        actions={<MemberActionsBar caller={caller} />}
      />
      <MemberList columns={columns} />
    </>
  );
}

function MemberList({ columns }: { columns: readonly Column<Member>[] }) {
  const { t } = useTranslation();
  const { value, change } = useListAddress();
  const [role, setRole] = useState(value("role") as MemberRole | undefined);
  const members = useMembers({
    query: value("query"),
    role,
    cursor: value("cursor"),
  });
  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        <SearchInput
          label={t("administration.search")}
          value={value("query") ?? ""}
          onSearch={(text) => {
            change("query", text);
          }}
        />
        <RoleFilter
          role={role}
          onChange={(next) => {
            setRole(next);
            change("role", next ?? "");
          }}
        />
      </div>
      <DataTable
        label={t("administration.membersTitle")}
        columns={columns}
        query={members}
        rowKey={({ userId }) => userId}
        empty={<EmptyState icon={UsersIcon} title={t("list.nothingFound")} />}
      />
      <Pager nextCursor={members.data?.nextCursor} />
    </>
  );
}
