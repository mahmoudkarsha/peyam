import {
  type Column,
  DataTable,
} from "@newstarters/talk-ui/components/data-table";
import { EmptyState } from "@newstarters/talk-ui/components/empty-state";
import { Notice } from "@newstarters/talk-ui/components/notice";
import { PageHeader } from "@newstarters/talk-ui/components/page-header";
import { StatusBadge } from "@newstarters/talk-ui/components/status-badge";
import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { TriangleAlertIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router";
import { listOf } from "@/shared/ui/list-of";
import { Loaded } from "@/shared/ui/loaded";
import {
  type CustomerOrganization,
  type OrganizationMember,
  useOrganization,
} from "../data/organization-queries";
import { OrganizationAccess } from "./organization-access";
import { RenameOrganization } from "./rename-organization";

/** `/organizations/:organizationId`: members and suspension, and nothing of what is in it (ADR 0006). */
export function OrganizationPage() {
  const { organizationId = "" } = useParams();
  const organization = useOrganization(organizationId);
  return (
    <Loaded query={organization}>
      {(data) => <Details organization={data} query={organization} />}
    </Loaded>
  );
}

function Details({
  organization,
  query,
}: {
  organization: CustomerOrganization;
  query: ReturnType<typeof useOrganization>;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const { id, name, slug, createdAt, suspendedAt, suspendedReason } =
    organization;
  const columns = useColumns();
  return (
    <>
      <PageHeader
        title={name}
        description={t("organizations.created", {
          slug,
          date: format.date(createdAt),
        })}
        actions={
          <>
            <RenameOrganization organizationId={id} name={name} />
            <OrganizationAccess
              organizationId={id}
              name={name}
              isSuspended={suspendedAt !== undefined}
            />
          </>
        }
      />
      {suspendedReason !== undefined && (
        <div className="mb-4">
          <Notice icon={TriangleAlertIcon} tone="danger">
            {t("organizations.closedBecause", { reason: suspendedReason })}
          </Notice>
        </div>
      )}
      <DataTable
        label={t("organizations.members")}
        columns={columns}
        query={listOf(query, (data) => data.members)}
        rowKey={({ userId }) => userId}
        empty={<EmptyState title={t("organizations.noMembers")} />}
      />
    </>
  );
}

function useColumns(): Column<OrganizationMember>[] {
  const { t } = useTranslation();
  const format = useFormat();
  return [
    {
      title: t("organizations.member"),
      className: "whitespace-normal break-all",
      cell: ({ name, email }) => (
        <>
          <bdi className="font-medium">{name}</bdi>
          <span className="block text-xs text-muted-foreground">
            <bdi>{email}</bdi>
          </span>
        </>
      ),
    },
    {
      title: t("organizations.role"),
      cell: ({ role, banned }) => (
        <span className="grid justify-items-start gap-1">
          {t(`roles.${role}`)}
          {banned && <StatusBadge tone="danger" label={t("users.blocked")} />}
        </span>
      ),
    },
    {
      title: t("organizations.since"),
      className: "hidden md:table-cell",
      cell: ({ createdAt }) => format.date(createdAt),
    },
  ];
}
