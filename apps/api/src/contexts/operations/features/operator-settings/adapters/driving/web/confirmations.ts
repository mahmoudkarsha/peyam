import { Injectable } from "@nestjs/common";
import { fromNodeHeaders } from "better-auth/node";
import type { AuthenticatedRequest } from "@/shared/authentication/current-caller.js";
import {
  type ConfirmedPerson,
  Reauthentication,
} from "@/shared/authentication/reauthentication.js";
import { UnauthenticatedError } from "@/shared/errors/shared-errors.js";
import type { ConfirmedRequest } from "./operator-settings.requests.js";

/** Reads the proof out of a request, and has it checked. */
@Injectable()
export class Confirmations {
  constructor(private readonly reauthentication: Reauthentication) {}

  async confirm(
    { user, headers }: AuthenticatedRequest,
    { confirmation }: ConfirmedRequest,
  ): Promise<ConfirmedPerson> {
    if (user === undefined) throw new UnauthenticatedError();
    return this.reauthentication.confirm(
      fromNodeHeaders(headers),
      user.id,
      confirmation,
    );
  }
}
