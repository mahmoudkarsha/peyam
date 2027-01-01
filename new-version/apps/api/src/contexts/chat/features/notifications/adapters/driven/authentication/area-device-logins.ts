import { Injectable } from "@nestjs/common";
import { OpenLogins } from "@/contexts/authentication/index.js";
import type { Locale } from "@/shared/languages/locale.js";
import { DeviceLogins } from "../../../application/ports/device-logins.js";
import type { DeviceLogin } from "../../../application/ports/push-registrations.js";

/** Asks the area `authentication`. */
@Injectable()
export class AreaDeviceLogins extends DeviceLogins {
  constructor(private readonly logins: OpenLogins) {
    super();
  }

  async languagesIn(
    organizationId: string,
    logins: readonly DeviceLogin[],
  ): Promise<ReadonlyMap<string, Locale>> {
    const open = await this.logins.reaching(organizationId, logins);
    return new Map(open.map(({ sessionId, locale }) => [sessionId, locale]));
  }

  async endedAmong(logins: readonly DeviceLogin[]): Promise<DeviceLogin[]> {
    return this.logins.endedAmong(logins);
  }
}
