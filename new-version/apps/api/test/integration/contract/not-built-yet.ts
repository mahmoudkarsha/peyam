/**
 * Operations of the contract that have no code yet, while the old version moves (docs/migration/api.md). Whoever builds one takes it off.
 * The file goes with the last one.
 */
export const NOT_BUILT_YET: ReadonlySet<string> = new Set([
  // organization-overview
  "getOrganizationOverview",
  // organization-export
  "exportOrganization",
  // contacts
  "listContacts",
  "addContact",
  "removeContact",
  // notifications
  "getPushSettings",
  "createPushSubscription",
  "deletePushSubscription",
  "createPushDevice",
  "deletePushDevice",
]);
