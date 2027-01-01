import type { MemberPermission } from "./organization-permissions.js";
import type { PersonPermission } from "./permissions.js";

/** One permission, such as "file:read". */
export type Permission = MemberPermission | PersonPermission;
