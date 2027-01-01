# Notifications

What reaches a person while the app is closed or behind other windows, and the service worker that shows it.

## Responsibilities

- The switch in the own account: this browser gets notifications, or not.
- The service worker: a push message becomes a notification, a click opens or focuses the conversation.
- The same for an open page behind other windows: the server sends no push to somebody who is connected, so the page hands its
  messages and ringing calls over to the worker, which shows them like a push.
- The app's own files are kept, so that it opens without a connection and can be installed.

Not responsible for: what the server sends and to whom, and the sounds and the unread number while the app is open.

## Public API

| Name                          | Purpose                                                                        |
| ----------------------------- | ------------------------------------------------------------------------------ |
| `NotificationSetting`         | The switch, or why there is none; in the account page                          |
| `showNotice(userId, payload)` | Shows some news as a push would, for a page that is open                       |
| `showRinging(userId, call)`   | Shows that it rings; the function that it returns takes it away                |
| `forgetRead(userId, ids)`     | Takes away what is shown of conversations that were read                       |
| `PushBridge`                  | In the layout: keeps the subscription, and follows the click on a notification |

## Business rules

1. The browser is asked for its permission only when the person turns the switch on.
2. Unsubscribed before the logout. A login that ends by itself unsubscribes the browser, and the same person is subscribed
   again at their next login. Another person never gets them.
3. The server's title and text are shown as they are. Without them, the worker writes its own, in the person's language, with
   the platform's name from the run-time setting. A notification never says that a recording exists, except that recording was
   switched on or off.
4. With a window of the app in front, nothing is shown. Only the worker knows that of all windows, so it decides, for a push and
   for what a page asks.
5. One conversation or call has one notification, whichever tab or push it comes from: they have the same tag. It goes when the
   conversation was read, here or on another device, and when the call is taken, declined or over.
6. The worker keeps only the app's own files, which are the same for everybody: never an answer of the API, and no page as a
   visitor got it.

## Data

In `localStorage`: whose subscription this browser has (`push`). In the cache storage: the app's files, and the language,
the platform's name and the API's address for the worker.

Personal data: None is stored. A notification on the screen shows a name and the start of a message; the logout takes it away.

## Dependencies

authentication, shell (to change the organization).
