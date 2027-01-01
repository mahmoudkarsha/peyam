# push

What the app and its service worker share about notifications: the subscription of this browser, and what the worker has to
know. It is here because the logout needs it too.

| File                 | What it has                                                                          |
| -------------------- | ------------------------------------------------------------------------------------ |
| `subscription.ts`    | Subscribing and unsubscribing this browser, and what of it is kept in `localStorage` |
| `worker-settings.ts` | The language, the platform's name and the API's address, for the service worker      |
