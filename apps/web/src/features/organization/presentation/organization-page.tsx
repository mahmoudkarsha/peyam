import { ConfirmDialog } from "@newstarters/talk-ui/components/confirm-dialog";
import { PageHeader } from "@newstarters/talk-ui/components/page-header";
import { Button } from "@newstarters/talk-ui/primitives/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@newstarters/talk-ui/primitives/card";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { type Membership, useUser } from "@/features/authentication";
import { errorText } from "@/shared/errors/error-text";
import { useLeave } from "../data/organization-queries";

/** `/organization`: the organization that the user works in, and the way out of it. For every member. */
export function OrganizationPage() {
  const { t } = useTranslation();
  const { data: user } = useUser();
  const organization = user?.activeOrganization;
  if (!organization) return null;
  return (
    <>
      <PageHeader
        title={organization.name}
        description={t("organization.youAre", {
          role: t(
            `roles.${organization.role.toUpperCase() as Uppercase<Membership["role"]>}`,
          ),
        })}
      />
      <LeaveCard organization={organization} />
    </>
  );
}

function LeaveCard({ organization }: { organization: Membership }) {
  const { t } = useTranslation();
  const leave = useLeaveOrganizationAndGo(organization);
  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>
          <h2>{t("organization.leaveTitle")}</h2>
        </CardTitle>
        <CardDescription>{t("organization.leaveHint")}</CardDescription>
      </CardHeader>
      <CardContent>
        <ConfirmDialog
          trigger={
            <Button variant="destructive">{t("organization.leave")}</Button>
          }
          title={t("organization.leaveQuestion", { name: organization.name })}
          description={t("organization.leaveText")}
          confirmLabel={t("organization.leave")}
          onConfirm={leave}
        />
      </CardContent>
    </Card>
  );
}

function useLeaveOrganizationAndGo({ id, name }: Membership) {
  const { t } = useTranslation();
  const leave = useLeave();
  const queries = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    try {
      await leave.mutateAsync({ organizationId: id });
    } catch (error) {
      toast.error(errorText(t, error));
      throw error;
    }
    toast.success(t("organization.left", { name }));
    // First the page, so that nothing of this organization is asked for again.
    await navigate("/");
    await queries.resetQueries();
  };
}
