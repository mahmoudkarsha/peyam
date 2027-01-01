/**
 * The tables with something of an organization that have no row-level security (TENANT-SHARED-04): they are read before
 * anybody knows which organization it is. Whoever adds one says here why.
 */
export const UNPROTECTED: Readonly<Record<string, string>> = {
  "public.members": "the login reads which organizations a person is in",
  "public.invitations": "the login reads it for somebody who isn't a member",
  "public.outbox": "a worker sends the messages of everybody",
  "chat.push_registrations":
    "of a login and not of an organization: somebody in two has one phone. Every query names the person",
  "organizations.deletions":
    "read by the jobs, also when the organization is gone. IDs, times and the last error",
  "organizations.storage_usages":
    "added up for all organizations of a customer. One number for each",
};

/** The tables of the areas that belong to customers, who are above the organizations, and only hold what we agreed with them. */
export const OF_CUSTOMERS: Readonly<Record<string, string>> = {
  "organizations.plans": "the same for everybody",
  "organizations.subscriptions":
    "one for all organizations of a customer together",
  "organizations.payments": "they stay when the organizations are gone",
};
