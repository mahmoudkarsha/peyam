/** What has to be done for each organization of a customer, and so not in the transaction of the customer. */
export abstract class PlanTasks {
  /** The plan of this customer allows less than before. Inside a transaction. */
  abstract tellOrganizations(customerId: string): Promise<void>;
}

/** The job for it. Its subject is the ID of the customer. */
export const TELL_PLAN_CHANGE = "tell-plan-change";
