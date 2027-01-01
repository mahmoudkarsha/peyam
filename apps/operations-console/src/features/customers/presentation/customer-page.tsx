import { PageHeader } from "@newstarters/talk-ui/components/page-header";
import { StatusBadge } from "@newstarters/talk-ui/components/status-badge";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router";
import { CustomerPaymentsCard } from "@/features/payments";
import {
  CustomerPlanCard,
  useCustomerSubscription,
} from "@/features/subscriptions";
import { Loaded } from "@/shared/ui/loaded";
import { type Customer, useCustomer } from "../data/customer-queries";
import { CustomerOrganizations } from "./customer-organizations";
import { DeletionCard } from "./deletion-card";
import { OwnerCard } from "./owner-card";
import { SwitchesCard } from "./switches-card";

/** `/customers/:customerId`: the plan, the payments, the owner, the switches, the organizations and deleting. */
export function CustomerPage() {
  const { customerId = "" } = useParams();
  const customer = useCustomer(customerId);
  return (
    <Loaded query={customer}>{(data) => <Details customer={data} />}</Loaded>
  );
}

function Details({ customer }: { customer: Customer }) {
  const { t } = useTranslation();
  const { data: subscription } = useCustomerSubscription(customer.id);
  // Nothing about a deleted customer can be changed, until it is back.
  const isDeleted = customer.deletedAt !== undefined;
  return (
    <>
      <PageHeader
        title={customer.name}
        badge={
          isDeleted && (
            <StatusBadge tone="danger" label={t("deletion.deleted")} />
          )
        }
      />
      <div className="grid gap-4">
        {isDeleted && <DeletionCard customer={customer} />}
        <CustomerPlanCard customerId={customer.id} isDeleted={isDeleted} />
        <CustomerPaymentsCard
          customerId={customer.id}
          isDeleted={isDeleted}
          payer={
            subscription && {
              id: customer.id,
              name: customer.name,
              planId: subscription.plan.id,
              planName: subscription.plan.name,
            }
          }
        />
        {!isDeleted && (
          <>
            <OwnerCard customer={customer} />
            <SwitchesCard customer={customer} />
          </>
        )}
        <CustomerOrganizations
          organizations={customer.organizations}
          isDeleted={isDeleted}
        />
        {!isDeleted && <DeletionCard customer={customer} />}
      </div>
    </>
  );
}
