import {
  BrowserPush,
  PhonePush,
} from "@/contexts/chat/features/notifications/application/ports/push-channel.js";
import type { Delivery } from "@/contexts/chat/features/notifications/domain/delivery.js";
import type { PushNotice } from "@/contexts/chat/features/notifications/domain/push-notice.js";
import type { PushRegistration } from "@/contexts/chat/features/notifications/domain/push-registration.js";

/** A notification that went out. */
export interface Sent {
  readonly to: PushRegistration;
  readonly notice: PushNotice;
}

/** Both push services, without sending anything. */
export class FakePush {
  readonly sent: Sent[] = [];
  /** What happens to an address. Without it, it is sent. */
  readonly outcomes = new Map<string, Delivery>();
  readonly browsers: BrowserPush;
  readonly phones: PhonePush;

  constructor() {
    const send = async (to: PushRegistration, notice: PushNotice) => {
      this.sent.push({ to, notice });
      return Promise.resolve(this.outcomes.get(to.address) ?? "SENT");
    };
    this.browsers = {
      isOn: true,
      publicKey: "the-public-key",
      mayReach: () => true,
      canEncryptFor: () => true,
      send,
    };
    this.phones = { isOn: true, send };
  }

  /** What went to these people, and forgets everything. */
  takeOf(...people: readonly { readonly id: string }[]): Sent[] {
    const ids = people.map(({ id }) => id);
    const found = this.sent.filter(({ to }) => ids.includes(to.userId));
    this.sent.length = 0;
    return found;
  }
}
