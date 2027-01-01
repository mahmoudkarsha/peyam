import type { Permission } from "@shop/authorization";

/** Somebody who is logged in. */
export interface User {
  id: string;
  name: string;
  /** What they may do. It only decides what is shown: the API checks every call. */
  permissions: readonly Permission[];
}
