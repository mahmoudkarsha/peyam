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
import { MailIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  type OrganizationInvitation,
  useOpenInvitations,
  useRevokeInvitation,
  useSendInvitationAgain,
} from "../data/member-queries";
import { InviteDialog } from "./invite-dialog";
import { ReadOnlyHint, useIsReadOnly } from "@/features/plan";
import { useListAddress } from "./list-address";
import { useAttempt } from "@newstarters/talk-ui/hooks/use-attempt";
import { errorText } from "@/shared/errors/error-text";

/** `/administration/invitations`: the links that nobody used yet. */
export function InvitationsPage() {
  const { t } = useTranslation();
  const { value } = useListAddress();
  const invitations = useOpenInvitations(value("cursor"));
  const columns = useColumns();
  const [isInviting, setInviting] = useState(false);
  const isReadOnly = useIsReadOnly();
  const invite = isReadOnly ? (
    <ReadOnlyHint />
  ) : (
    <Button
      onClick={() => {
        setInviting(true);
      }}
    >
      {t("administration.invite")}
    </Button>
  );
  return (
    <>
      <PageHeader
        title={t("administration.invitationsTitle")}
        description={t("administration.invitationsText")}
        actions={invite}
      />
      <DataTable
        label={t("administration.invitationsTitle")}
        columns={columns}
        query={invitations}
        rowKey={({ id }) => id}
        empty={
          <EmptyState
            icon={MailIcon}
            title={t("administration.noInvitations")}
          />
        }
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

function useColumns(): Column<OrganizationInvitation>[] {
  const { t } = useTranslation();
  const format = useFormat();
  return [
    {
      title: t("authentication.email"),
      className: "whitespace-normal break-all",
      cell: ({ email, role }) => (
        <>
          <bdi>{email}</bdi>
          <span className="block text-xs text-muted-foreground">
            {t(`roles.${role}`)}
          </span>
        </>
      ),
    },
    {
      title: t("administration.status"),
      cell: ({ status, expiresAt }) => (
        <>
          <StatusBadge
            tone={status === "EXPIRED" ? "danger" : "warning"}
            label={t(
              status === "EXPIRED"
                ? "administration.expired"
                : "administration.pending",
            )}
          />
          <span className="block text-xs text-muted-foreground">
            {format.relative(expiresAt)}
          </span>
        </>
      ),
    },
    {
      title: t("administration.invitedBy"),
      className: "hidden md:table-cell",
      cell: ({ invitedBy }) => <bdi>{invitedBy.name}</bdi>,
    },
    {
      title: t("administration.actions"),
      className: "text-end",
      cell: (invitation) => <InvitationActions invitation={invitation} />,
    },
  ];
}

function InvitationActions({
  invitation: { id: invitationId, email },
}: {
  invitation: OrganizationInvitation;
}) {
  const { t } = useTranslation();
  const attempt = useAttempt(errorText);
  const isReadOnly = useIsReadOnly();
  const again = useSendInvitationAgain();
  const revoke = useRevokeInvitation();
  return (
    <div className="flex flex-wrap justify-end gap-2">
      {!isReadOnly && (
        <Button
          variant="outline"
          size="sm"
          disabled={again.isPending}
          onClick={() => {
            void attempt(
              again.mutateAsync({ invitationId }),
              t("administration.sentAgain", { email }),
            ).catch(() => {});
          }}
        >
          {t("administration.sendAgain")}
          <span className="sr-only"> {email}</span>
        </Button>
      )}
      <ConfirmDialog
        trigger={
          <Button variant="outline" size="sm">
            {t("administration.revoke")}
            <span className="sr-only"> {email}</span>
          </Button>
        }
        title={t("administration.revokeTitle")}
        description={t("administration.revokeText", { email })}
        confirmLabel={t("administration.revoke")}
        onConfirm={() =>
          attempt(
            revoke.mutateAsync({ invitationId }),
            t("administration.revoked"),
          )
        }
      />
    </div>
  );
}
