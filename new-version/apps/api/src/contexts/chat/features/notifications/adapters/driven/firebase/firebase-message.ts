import { secondsUntil } from "../../../domain/delivery.js";
import type { PushNotice } from "../../../domain/push-notice.js";
import type { PushRegistration } from "../../../domain/push-registration.js";

/** The channel of Android in which the app shows messages. */
const CHANNEL = "messages";

/** A notification as Firebase wants it (HTTP v1, `messages:send`). Each platform gets only its own part. */
export function firebaseMessage(
  { platform, address }: PushRegistration,
  notice: PushNotice,
): Record<string, unknown> {
  const isApple = platform === "IOS";
  const shown = notice.shown ?? (isApple ? notice.shownOnIphone : undefined);
  const { data } = notice;
  return {
    token: address,
    // Firebase takes only texts.
    data: Object.fromEntries(
      Object.entries(data).map(([name, value]) => [name, String(value)]),
    ),
    ...(shown !== undefined && { notification: shown }),
    ...(isApple
      ? { apns: forApple({ ...notice, ...(shown !== undefined && { shown }) }) }
      : { android: forAndroid(notice) }),
  };
}

function forAndroid({ shown, tag, until, isUrgent }: PushNotice) {
  return {
    priority: isUrgent ? "HIGH" : "NORMAL",
    ttl: `${String(secondsUntil(until))}s`,
    collapse_key: tag,
    ...(shown !== undefined && {
      notification: { channel_id: CHANNEL, tag },
    }),
  };
}

/** Apple refuses the highest priority for a notification that shows nothing. */
function forApple({ shown, tag, until }: PushNotice) {
  return {
    headers: {
      "apns-priority": shown === undefined ? "5" : "10",
      "apns-push-type": shown === undefined ? "background" : "alert",
      "apns-expiration": String(Math.floor(until.getTime() / 1000)),
      "apns-collapse-id": tag,
    },
    payload: {
      aps:
        shown === undefined
          ? { "content-available": 1 }
          : { sound: "default", "thread-id": tag },
    },
  };
}
