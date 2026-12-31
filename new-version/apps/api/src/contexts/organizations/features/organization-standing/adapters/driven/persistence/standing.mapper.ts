import { Standing } from "../../../domain/standing.js";
import type { StandingOrmModel } from "./standing.orm-model.js";

/** The row as the domain knows it. */
export function toStanding(row: StandingOrmModel): Standing {
  const { organizationId, suspendedAt, suspendedReason } = row;
  return Standing.restore({
    organizationId,
    suspension:
      suspendedAt && suspendedReason
        ? { at: suspendedAt, reason: suspendedReason }
        : undefined,
  });
}

/** The columns that the standing decides. */
export function toColumns({ state }: Standing) {
  const { organizationId, suspension } = state;
  return {
    organizationId,
    suspendedAt: suspension?.at ?? null,
    suspendedReason: suspension?.reason ?? null,
  };
}
