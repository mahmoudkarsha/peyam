import { ConfirmDialog } from "@newstarters/talk-ui/components/confirm-dialog";
import { Button } from "@newstarters/talk-ui/primitives/button";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import type { Membership } from "@/features/authentication";
import { errorText } from "@/shared/errors/error-text";
import { useDelete } from "../data/organization-data-queries";
import { SettingsCard } from "./settings-card";

/** The end of the organization, confirmed by typing its name. Only for who has `organization:delete`. */
export function DeleteOrganizationCard({
  organization,
}: {
  organization: Membership;
}) {
  const { t } = useTranslation();
  const { confirm, problem, forget } = useDeleteAndGo(organization);
  const { name } = organization;
  return (
    <SettingsCard
      title={t("administration.deleteOrganization")}
      description={t("administration.deleteOrganizationText")}
    >
      <ConfirmDialog
        trigger={
          <Button variant="destructive">
            {t("administration.deleteOrganization")}
          </Button>
        }
        onOpenChange={forget}
        title={t("administration.deleteOrganizationTitle", { name })}
        description={t("administration.deleteOrganizationText")}
        confirmLabel={t("administration.deleteOrganization")}
        confirmText={name}
        onConfirm={confirm}
      >
        {problem !== null && (
          <p role="alert" className="text-sm text-destructive">
            {errorText(t, problem)}
          </p>
        )}
      </ConfirmDialog>
    </SettingsCard>
  );
}

/** Deletes it, and leads to where somebody without it belongs: another organization, or the page that says there is none. */
function useDeleteAndGo({ id, name }: Membership) {
  const { t } = useTranslation();
  const remove = useDelete();
  const queries = useQueryClient();
  const navigate = useNavigate();
  const confirm = async () => {
    await remove.mutateAsync({ organizationId: id });
    toast.success(t("administration.organizationDeleted", { name }));
    // First the page, so that nothing of this organization is asked for again.
    await navigate("/");
    await queries.resetQueries();
  };
  return { confirm, problem: remove.error, forget: remove.reset };
}
