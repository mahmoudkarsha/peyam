import { ForbiddenError } from "@/shared/errors/shared-errors.js";
import type { MemberRole } from "../../../shared/member-role.js";
import { LastOwnerError } from "./membership.errors.js";

/**
 * Who may do something with somebody who is, or becomes, `target`: owners with everybody, admins with everybody but owners.
 *
 * @throws ForbiddenError
 */
export function refuseManaging(caller: MemberRole, target: MemberRole): void {
  if (caller === "OWNER") return;
  if (caller === "ADMIN" && target !== "OWNER") return;
  throw new ForbiddenError();
}

/** @throws LastOwnerError when the only owner stops being one. */
export function keepAnOwner(from: MemberRole, ownerCount: number): void {
  if (from === "OWNER" && ownerCount < 2) throw new LastOwnerError();
}
