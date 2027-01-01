import { Injectable } from "@nestjs/common";
import { CallNotifications } from "@/contexts/chat/index.js";
import {
  type AlertedCall,
  CallAlerts,
  type RingingCall,
} from "../../../application/ports/call-alerts.js";

/** The area `chat` sends the notifications of browsers and phones. */
@Injectable()
export class ChatCallAlerts extends CallAlerts {
  constructor(private readonly notifications: CallNotifications) {
    super();
  }

  async ring(
    organizationId: string,
    call: RingingCall,
    userIds: readonly string[],
  ): Promise<void> {
    await this.notifications.ring(organizationId, call, userIds);
  }

  async stopRinging(
    organizationId: string,
    callId: string,
    userIds: readonly string[],
  ): Promise<void> {
    await this.notifications.stopRinging(organizationId, callId, userIds);
  }

  async tellStarted(organizationId: string, call: AlertedCall): Promise<void> {
    await this.notifications.tellStarted(organizationId, call);
  }
}
