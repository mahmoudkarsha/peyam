/** The authenticated caller, from an HTTP OrgContext or a socket's data. */
export interface Actor {
  userId: string;
  orgId: string;
  role: string;
  isOrgAdmin: boolean;
}
