import { PageHeader } from "@peyam/ui/components/page-header";
import { useParams } from "react-router";
import { Loaded } from "@/shared/ui/loaded";
import { useCustomer } from "../data/customer-queries";
import { CustomerOrganizations } from "./customer-organizations";
import { OwnerCard } from "./owner-card";
import { SwitchesCard } from "./switches-card";

/** `/customers/:customerId`: the owner, the switches, the limit and the organizations. */
export function CustomerPage() {
  const { customerId = "" } = useParams();
  const customer = useCustomer(customerId);
  return (
    <Loaded query={customer}>
      {(data) => (
        <>
          <PageHeader title={data.name} />
          <div className="grid gap-4">
            <OwnerCard customer={data} />
            <SwitchesCard customer={data} />
            <CustomerOrganizations organizations={data.organizations} />
          </div>
        </>
      )}
    </Loaded>
  );
}
