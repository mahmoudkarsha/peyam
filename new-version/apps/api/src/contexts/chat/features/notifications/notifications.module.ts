import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "@/config/env.schema.js";
import { AuthenticationAreaModule } from "@/contexts/authentication/index.js";
import { OrganizationsAreaModule } from "@/contexts/organizations/index.js";
import { readFirebaseAccount } from "@/shared/push-keys/firebase-account.js";
import type { VapidKeys } from "@/shared/push-keys/vapid-keys.js";
import { ConversationsModule } from "../conversations/index.js";
import { MessagesModule } from "../messages/index.js";
import { AreaDeviceLogins } from "./adapters/driven/authentication/area-device-logins.js";
import { FirebasePush } from "./adapters/driven/firebase/firebase-push.js";
import { RegisterOnlinePeople } from "./adapters/driven/live/register-online-people.js";
import { AreaOrganizationFacts } from "./adapters/driven/organizations/area-organization-facts.js";
import { DbPushRegistrations } from "./adapters/driven/persistence/db-push-registrations.js";
import { WebPush } from "./adapters/driven/web-push/web-push.js";
import { EndedLoginsListener } from "./adapters/driving/events/ended-logins.listener.js";
import { NoticeListener } from "./adapters/driving/events/notice.listener.js";
import { NotificationJobsConsumer } from "./adapters/driving/messaging/notification-jobs.consumer.js";
import { NotificationSchedules } from "./adapters/driving/schedules/notification-schedules.js";
import { PushController } from "./adapters/driving/web/push.controller.js";
import { CallNotifications } from "./application/call-notifications.js";
import { EndedLogins } from "./application/ended-logins.js";
import { MessageNotifications } from "./application/message-notifications.js";
import { NoticeJobs } from "./application/notice-jobs.js";
import { Notifier } from "./application/notifier.js";
import { DeviceLogins } from "./application/ports/device-logins.js";
import { OnlinePeople } from "./application/ports/online-people.js";
import { OrganizationFacts } from "./application/ports/organization-facts.js";
import { BrowserPush, PhonePush } from "./application/ports/push-channel.js";
import { PushRegistrations } from "./application/ports/push-registrations.js";
import { PushChannels } from "./application/push-channels.js";
import { PushRegistrationService } from "./application/push-registration.service.js";
import { RecordingNotifications } from "./application/recording-notifications.js";

type Config = ConfigService<Env, true>;

/** Undefined when this server has none: `env.schema.ts` has checked that all three are there, or none. */
function vapidKeysOf(config: Config): VapidKeys | undefined {
  const publicKey = config.get("VAPID_PUBLIC_KEY", { infer: true });
  const privateKey = config.get("VAPID_PRIVATE_KEY", { infer: true });
  const subject = config.get("VAPID_SUBJECT", { infer: true });
  return publicKey === undefined ||
    privateKey === undefined ||
    subject === undefined
    ? undefined
    : { publicKey, privateKey, subject };
}

function webPushOf(config: Config): WebPush {
  return new WebPush({
    keys: vapidKeysOf(config),
    allowsPrivateNetwork: config.get("ALLOW_PRIVATE_NETWORK", { infer: true }),
  });
}

function firebaseOf(config: Config): FirebasePush {
  const account = config.get("FCM_SERVICE_ACCOUNT", { infer: true });
  return new FirebasePush({
    account: account === undefined ? undefined : readFirebaseAccount(account),
  });
}

/** Binds the ports of notifications to their adapters. */
@Module({
  imports: [
    ConversationsModule,
    MessagesModule,
    AuthenticationAreaModule,
    OrganizationsAreaModule,
  ],
  controllers: [PushController],
  providers: [
    PushRegistrationService,
    PushChannels,
    EndedLogins,
    Notifier,
    NoticeJobs,
    MessageNotifications,
    CallNotifications,
    RecordingNotifications,
    NoticeListener,
    EndedLoginsListener,
    NotificationJobsConsumer,
    NotificationSchedules,
    { provide: PushRegistrations, useClass: DbPushRegistrations },
    { provide: DeviceLogins, useClass: AreaDeviceLogins },
    { provide: OrganizationFacts, useClass: AreaOrganizationFacts },
    { provide: OnlinePeople, useClass: RegisterOnlinePeople },
    { provide: BrowserPush, inject: [ConfigService], useFactory: webPushOf },
    { provide: PhonePush, inject: [ConfigService], useFactory: firebaseOf },
  ],
  exports: [CallNotifications],
})
export class NotificationsModule {}
