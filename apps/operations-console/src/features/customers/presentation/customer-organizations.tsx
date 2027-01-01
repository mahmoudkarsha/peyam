import { StatusBadge } from "@newstarters/talk-ui/components/status-badge";
import { useFormat } from "@newstarters/talk-ui/format/use-format";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { OrganizationAccess } from "@/features/organizations";
import { SectionCard } from "@/shared/ui/section-card";
import type { Customer } from "../data/customer-queries";

/** The organizations of a customer, each with suspending and letting in again, unless the customer is deleted. */
export function CustomerOrganizations({
  organizations,
  isDeleted,
}: {
  organizations: Customer["organizations"];
  isDeleted: boolean;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  return (
    <SectionCard title={t("menu.organizations")}>
      <ul className="divide-y">
        {organizations.map(({ id, name, members, suspendedAt }) => (
          <li
            key={id}
            className="flex flex-wrap items-center justify-between gap-2 py-3"
          >
            <div className="min-w-0">
              <Link
                className="inline-flex min-h-6 items-center font-medium text-primary underline-offset-4 hover:underline"
                to={`/organizations/${id}`}
              >
                <bdi>{name}</bdi>
              </Link>
              <p className="text-xs text-muted-foreground">
                {t("customers.memberCount", { count: format.number(members) })}
              </p>
              {suspendedAt !== undefined && (
                <StatusBadge
                  tone="danger"
                  label={t("organizations.isSuspended")}
                />
              )}
            </div>
            {!isDeleted && (
              <OrganizationAccess
                organizationId={id}
                name={name}
                isSuspended={suspendedAt !== undefined}
              />
            )}
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}
