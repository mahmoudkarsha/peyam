import { Injectable } from "@nestjs/common";
import { OpenLogins } from "@/contexts/authentication/index.js";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { ExportRights } from "../../../application/ports/export-rights.js";

/** Asks the area `authentication`. */
@Injectable()
export class AreaExportRights extends ExportRights {
  constructor(private readonly logins: OpenLogins) {
    super();
  }

  async mayGoOn({
    id,
    sessionId,
    organizationId,
  }: MemberCaller): Promise<boolean> {
    if (sessionId === undefined) return false;
    const [login] = await this.logins.reaching(organizationId, [
      { userId: id, sessionId },
    ]);
    return login?.permissions.includes("organizationExport:read") ?? false;
  }
}
