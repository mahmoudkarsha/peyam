import type { Locale } from "@/shared/languages/locale.js";
import type { DeviceLogin } from "./push-registrations.js";

/** Which logins still count. The area `authentication` knows it. */
export abstract class DeviceLogins {
  /** The language of each login with which somebody may hear of this organization now, by session. All others are missing. */
  abstract languagesIn(
    organizationId: string,
    logins: readonly DeviceLogin[],
  ): Promise<ReadonlyMap<string, Locale>>;
  /** Those that are over for good. */
  abstract endedAmong(logins: readonly DeviceLogin[]): Promise<DeviceLogin[]>;
}
