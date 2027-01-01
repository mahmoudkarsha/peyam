import {
  type Column,
  DataTable,
} from "@newstarters/talk-ui/components/data-table";
import { EmptyState } from "@newstarters/talk-ui/components/empty-state";
import { PageHeader } from "@newstarters/talk-ui/components/page-header";
import { Pager } from "@newstarters/talk-ui/components/pager";
import { SearchInput } from "@newstarters/talk-ui/components/search-input";
import { StatusBadge } from "@newstarters/talk-ui/components/status-badge";
import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { UsersIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useUser } from "@/features/authentication";
import { useListAddress } from "@/shared/ui/list-address";
import { type PlatformUser, useUsers } from "../data/user-queries";
import { UserActions } from "./user-actions";

/** `/users`: every account, with name and email. */
export function UsersPage() {
  const { t } = useTranslation();
  const { value, change } = useListAddress();
  const users = useUsers({ search: value("search"), cursor: value("cursor") });
  const columns = useColumns();
  return (
    <>
      <PageHeader
        title={t("menu.users")}
        description={t("users.description")}
      />
      <div className="mb-4">
        <SearchInput
          label={t("users.search")}
          value={value("search") ?? ""}
          onSearch={(text) => {
            change("search", text);
          }}
        />
      </div>
      <DataTable
        label={t("menu.users")}
        columns={columns}
        query={users}
        rowKey={({ id }) => id}
        empty={<EmptyState icon={UsersIcon} title={t("list.nothingFound")} />}
      />
      <Pager nextCursor={users.data?.nextCursor} />
    </>
  );
}

function useColumns(): Column<PlatformUser>[] {
  const { t } = useTranslation();
  const format = useFormat();
  const { data: me } = useUser();
  return [
    {
      title: t("users.name"),
      className: "whitespace-normal [overflow-wrap:anywhere]",
      cell: (user) => (
        <>
          <bdi className="font-medium">{user.name}</bdi>
          <span className="block text-xs text-muted-foreground">
            <bdi>{user.email}</bdi>
          </span>
          {user.role === "SUPER_ADMIN" && (
            <span className="block text-xs">{t("users.superAdmin")}</span>
          )}
          {/* A phone has no room for a column of its own. */}
          <span className="mt-1 block sm:hidden">
            <State user={user} />
          </span>
        </>
      ),
    },
    {
      title: t("users.state"),
      className: "hidden sm:table-cell",
      cell: (user) => <State user={user} />,
    },
    {
      title: t("users.twoFactor"),
      className: "hidden lg:table-cell",
      cell: ({ twoFactorEnabled }) =>
        t(twoFactorEnabled ? "users.yes" : "users.no"),
    },
    {
      title: t("organizations.since"),
      className: "hidden md:table-cell",
      cell: ({ createdAt }) => format.date(createdAt),
    },
    {
      title: t("users.actions"),
      className: "text-end",
      cell: (user) =>
        // Nobody blocks or signs out themselves from this list.
        user.email === me?.email ? null : <UserActions user={user} />,
    },
  ];
}

function State({ user }: { user: PlatformUser }) {
  const { t } = useTranslation();
  const format = useFormat();
  if (!user.banned) {
    return <StatusBadge tone="success" label={t("users.active")} />;
  }
  return (
    <span className="grid justify-items-start gap-1 whitespace-normal">
      <StatusBadge tone="danger" label={t("users.blocked")} />
      {user.banReason !== undefined && (
        <span className="text-xs">
          <bdi>{user.banReason}</bdi>
        </span>
      )}
      {user.banExpiresAt !== undefined && (
        <span className="text-xs text-muted-foreground">
          {t("users.until", { date: format.date(user.banExpiresAt) })}
        </span>
      )}
    </span>
  );
}
