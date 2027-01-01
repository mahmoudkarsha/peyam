/** Who is logged in, as the pages need them. */
export interface User {
  id: string;
  name: string;
  email: string;
  /** Only they get past the login (OPS-02a). */
  isSuperAdmin: boolean;
  hasSecondFactor: boolean;
}
