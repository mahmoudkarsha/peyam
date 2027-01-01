# Notifications

Tells people who aren't looking: in their browser when it is closed, and on their phone, which also rings.

## Responsibilities

- Where the notifications of each login go: browsers with web push, phones with Firebase.
- Who is told of a message, of a call that began and of recording, and in which words.
- Letting phones ring, and stop ringing, when the area `calls` says so.

Not responsible for: what open apps hear (`shared/live`), emails (also the one about recording, which `calls` sends), and when a call rings (`calls`).

## Public API

| Name                                                             | Kind    | Purpose                                                                                          |
| ---------------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------ |
| `CallNotifications.ring(organizationId, call, userIds)`          | Service | Their phones ring, also of who is connected. Inside the transaction of the call                  |
| `CallNotifications.stopRinging(organizationId, callId, userIds)` | Service | They stop: somebody answered, refused, or it is over                                             |
| `CallNotifications.tellStarted(organizationId, call)`            | Service | A call for which nothing rings: everybody in the conversation who is offline, without the caller |

## Business rules

1. Without `VAPID_…` browsers get none, and without `FCM_SERVICE_ACCOUNT` phones get none. `GET /v1/push-settings` says it, and no job is started for what is off.
2. An address belongs to the login that sent it last: another login on the same browser or phone takes it over, and the ID stays. A login has one browser or one phone. A person gets each notification on at most 10.
3. **Without the login there is nothing.** Before each sending the area `authentication` is asked which logins count for this organization now ([open-logins](../../../authentication/features/open-logins/README.md)). So a device gets nothing from the moment its login ended, whoever ended it and however late the event is.
4. What belongs to an ended login is deleted at once: after logging out, a new password, being signed out or blocked, and leaving the last organization. Every hour a job (`forget-ended-push-logins`) deletes what is left, such as logins that ended by their time. After a new password the app has a new login, and registers again.
5. A login isn't of one organization: somebody who is in two hears of both. Whoever leaves one of them hears nothing of that one any more.
6. A message is told to everybody in the conversation who is offline, came before it and hasn't read it, never to the sender. This is asked when it is sent, not when it was written. A deleted message and one of a call are told to nobody.
7. The title is who wrote, and in a group where: `<conversation>: <person>`. The body has at most 140 characters. For a file without a text it is the name of the file, and for a voice message what it is, in the language of the person.
8. Recording switched on or off is told to every member, also who is connected. When it was switched again meanwhile, only the newest is told. It is the only notification that says anything about recordings, except `recorded` of a call that rings ([ADR 0006](../../../../../../../docs/adr/0006-recordings-belong-to-the-organization.md)).
9. A call lets Android phones ring. An iPhone whose app is closed shows it and doesn't ring: for that, Apple wants notifications of its own kind, over a connection to Apple and with its certificate. It was so in the old version too.
10. They live 45 seconds (ringing and its end), 10 minutes (a call began) or an hour. What is older isn't sent.

What comes with each is in [contract-rules](../../../../../../../docs/migration/contract-rules.md#notifications).

## When a push service doesn't answer

| What happens                           | What we do                                                                                                              |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| It doesn't know the address any more   | The registration is deleted                                                                                             |
| No answer in 5 seconds, `429` or `5xx` | Two more tries, after 10 seconds and a minute; for a phone that rings after 2 and 5 seconds. Only for those that failed |
| It refuses                             | Nothing more. The log has the status: most likely our keys are wrong                                                    |
| Firebase fails five times in a row     | Nobody asks it for 10 seconds, and what comes meanwhile is tried again later                                            |
| Redis doesn't say who is online        | The job comes again                                                                                                     |

At most 20 calls at once to each of the two. The services of browsers have no circuit breaker: the addresses come from people, so a stranger could open it for everybody, and one for each host would grow without end.

**Addresses of browsers come from people** (SEC-IO-06). Only `https` on port 443 is taken, and only to public addresses: the name is looked up by us, and the connection goes to the address that was checked. No redirect is followed, and the body of the answer isn't read.

## Data

`chat.push_registrations`. It belongs to no organization, so it has no row-level security, and every question names people.

Jobs carry only IDs, times and how a call is made. Texts, names, addresses and keys are in no job, no event and no log.

Personal data: which browsers and phones somebody uses, as addresses of push services; kept until the login ends. What the push services can read is in [personal-data](../../../../../../../docs/personal-data.md#third-parties).

## Dependencies

- [messages](../messages/README.md): what to say about a message, and whom to tell.
- [conversations](../conversations/README.md): who is in a conversation.
- `authentication`: which logins count. `organizations`: the members, the name, and when recording was switched.
- `shared/live`: who is online.
- The push services of browsers, and Firebase.
