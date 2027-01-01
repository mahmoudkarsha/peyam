import type { Delivery } from "../../domain/delivery.js";
import type { PushNotice } from "../../domain/push-notice.js";
import type {
  BrowserKeys,
  PushRegistration,
} from "../../domain/push-registration.js";

/** A way to browsers or phones. Nothing here ever throws because of a push service, and no log names an address. */
export abstract class PushChannel {
  /** False without its settings. */
  abstract readonly isOn: boolean;
  abstract send(
    registration: PushRegistration,
    notice: PushNotice,
  ): Promise<Delivery>;
}

/** The push services of browsers (RFC 8030). */
export abstract class BrowserPush extends PushChannel {
  /** What a browser needs to subscribe. Undefined when it is off. */
  abstract readonly publicKey: string | undefined;
  /** Whether we may send there: the address comes from a person, and must never lead into our own network (SEC-IO-06). */
  abstract mayReach(endpoint: string): boolean;
  /** Whether something can be encrypted for these keys. */
  abstract canEncryptFor(keys: BrowserKeys): boolean;
}

/** Firebase, for the apps on phones. */
export abstract class PhonePush extends PushChannel {}
