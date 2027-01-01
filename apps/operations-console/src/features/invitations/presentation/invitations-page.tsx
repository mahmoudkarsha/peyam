import { ConfirmDialog } from "@newstarters/talk-ui/components/confirm-dialog";
import {
  type Column,
  DataTable,
} from "@newstarters/talk-ui/components/data-table";
import { EmptyState } from "@newstarters/talk-ui/components/empty-state";
import { PageHeader } from "@newstarters/talk-ui/components/page-header";
import { Pager } from "@newstarters/talk-ui/components/pager";
import { StatusBadge } from "@newstarters/talk-ui/components/status-badge";
import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { MailPlusIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useListAddress } from "@/shared/ui/list-address";
import { useAttempt } from "@newstarters/talk-ui/hooks/use-attempt";
import { errorText } from "@/shared/errors/error-text";
import {
  type AccountInvitation,
  useInvitations,
  useRevoke,
} from "../data/invitation-queries";
import { InviteDialog } from "./invite-dialog";

const TONES = {
  PENDING: "warning",
  ACCEPTED: "success",
  REVOKED: "neutral",
  EXPIRED: "neutral",
} as const;

/** `/account-invitations`: who was invited to make an account. */
export function InvitationsPage() {
  const { t } = useTranslation();
  const { value } = useListAddress();
  const invitations = useInvitations(value("cursor"));
  const columns = useColumns();
  const [isInviting, setInviting] = useState(false);
  return (
    <>
      <PageHeader
        title={t("menu.accountInvitations")}
        description={t("invitations.description")}
        actions={
          <Button
            onClick={() => {
              setInviting(true);
            }}
          >
            {t("invitations.invite")}
          </Button>
        }
      />
      <DataTable
        label={t("menu.accountInvitations")}
        columns={columns}
        query={invitations}
        rowKey={({ id }) => id}
        empty={<EmptyState icon={MailPlusIcon} title={t("invitations.none")} />}
      />
      <Pager nextCursor={invitations.data?.nextCursor} />
      {isInviting && (
        <InviteDialog
          onClose={() => {
            setInviting(false);
          }}
        />
      )}
    </>
  );
}

function useColumns(): Column<AccountInvitation>[] {
  const { t } = useTranslation();
  const format = useFormat();
  return [
    {
      title: t("authentication.email"),
      className: "whitespace-normal break-all",
      cell: ({ email }) => <bdi>{email}</bdi>,
    },
    {
      title: t("users.state"),
      cell: ({ status }) => (
        <StatusBadge
          tone={TONES[status]}
          label={t(`invitations.status.${status}`)}
        />
      ),
    },
    {
      title: t("invitations.invitedBy"),
      className: "hidden lg:table-cell",
      cell: ({ invitedBy }) => <bdi>{invitedBy?.name}</bdi>,
    },
    {
      title: t("invitations.worksUntil"),
      className: "hidden md:table-cell",
      cell: ({ expiresAt }) => format.date(expiresAt),
    },
    {
      title: t("users.actions"),
      className: "text-end",
      cell: (invitation) =>
        invitation.status === "PENDING" && <Revoke {...invitation} />,
    },
  ];
}

function Revoke({ id: invitationId, email }: AccountInvitation) {
  const { t } = useTranslation();
  const attempt = useAttempt(errorText);
  const revoke = useRevoke();
  return (
    <ConfirmDialog
      trigger={
        <Button variant="outline" size="sm">
          {t("invitations.revoke")}
          <span className="sr-only"> {email}</span>
        </Button>
      }
      title={t("invitations.revokeTitle")}
      description={t("invitations.revokeText", { email })}
      confirmLabel={t("invitations.revoke")}
      onConfirm={() =>
        attempt(revoke.mutateAsync({ invitationId }), t("invitations.revoked"))
      }
    />
  );
}
