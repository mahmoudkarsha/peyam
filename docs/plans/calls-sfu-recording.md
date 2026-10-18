# Plan: group calls, server-routed calls, recording and screen sharing

Status (2026-10-18): **phases 1–5 implemented.** Real Egress recording verified locally (2026-10-18). Not yet verified: the Android build (needs SDK Platform 37) and on-device tests; phase 6 is open. Follows the "Group calls" open follow-up in `Plan.md`.
Items marked 🅳 are defaults I picked; tell me if you want them changed.

## Goal

Support two media paths side by side:

| Path | Media flow | Used for | Server can record / enforce? |
|---|---|---|---|
| **P2P** (exists today) | Device ↔ device, or through coturn (encrypted relay only) | 1:1 calls when the org does not record calls | No. The server only does signaling; "end call" is a request the clients obey |
| **SFU** (new) | Every device ↔ media server ↔ every other device | Group calls, and every call when the org records calls | Yes. The server forwards the media, so it can record it, mute or remove participants, and end the call for everyone |

On top of the SFU we add group calls, moderation and recording. Screen sharing works on both paths.

## Product decisions (agreed 2026-10-18)

| Topic | Decision |
|---|---|
| Recording on/off | **An org setting `recordCalls`.** When it's on, **every call in the org is recorded automatically** from the moment it connects. Users have no Record button and can't turn it off |
| Who sees recordings | **The org owner(s)**, in a new **Recordings** page in `/admin`, and **the platform admin**, in `/platform` (for support and legal requests). Recordings are **not** posted in conversations, and participants, group admins and org admins can't access them |
| Member alert | When an owner **turns recording on**, every member of the org is alerted: an in-app notice they must acknowledge, and an email. Members who join later see the same notice at their first sign-in. Turning it off sends a lighter notice |
| Channels | **No calls in channels** for now. The server rejects them (`CALLS_NOT_ALLOWED`) and the UI hides the call buttons |
| Screen sharing | **Supported in 1:1 and group calls**, on web and mobile, subject to an org setting `allowScreenShare` |

## Technical decisions

| Topic | Decision |
|---|---|
| SFU | **LiveKit** (open source, self-hosted, Apache 2.0). Multi-node through Redis, which we already run. SDKs: `livekit-client` (web), `livekit_client` (Flutter), `livekit-server-sdk` (Node: tokens, room API, webhook verification) |
| Recording engine | **LiveKit Egress**, a separate service. `RoomComposite` egress (one mixed file) written directly to our S3 bucket. 🅳 Always `.mp4` (also for voice calls), so a screen share during a voice call is still captured. Voice calls render as avatar tiles |
| Who decides the path | **The server**, at call start. Clients never choose the path |
| Path rule | `recordCalls` on → **every call uses SFU**, 1:1 included. Otherwise 1:1 → P2P, group → SFU |
| Setting changes | `recordCalls` applies to calls that start after the change. Calls already running keep their path (🅳; with the setting on, no P2P call starts, so nothing goes unrecorded) |
| Room naming | `org_{orgId}_call_{callId}`. Tenancy is in the name and is re-checked on every webhook |
| Identity | LiveKit `identity` = `userId`, put in the token by our server from the session (architecture rule 1). Clients never pick their identity or room |
| Token | 🅳 10 minutes to join (LiveKit keeps the session alive after joining); a new token for each join or rejoin. `canPublishSources` limits what the user may send: mic, plus camera if `allowVideo`, plus screen share if `allowScreenShare` |
| Call history | New `calls` collection in Mongo (today calls only live in Redis). Needed for recordings, audit and "missed call" messages |
| Recording notice | Participants can't watch the recording, but they're told it exists: a persistent "This call is being recorded" indicator, a notice before joining (old clients that can't show it can't join; see Risks), and a line in the call message |
| E2EE for calls | Out of scope. It can't coexist with server recording |

## Architecture

```
            signaling (Socket.IO, existing)          media
 web/mobile ───────────────────────────────▶ api ◀──── webhooks ──── LiveKit ◀──── WebRTC ──── web/mobile
     │                                        │                         │
     │  P2P path: offer/answer/ice (as today) │ mints LiveKit tokens    │ RoomComposite
     └──────────── coturn ◀───────────────────┘ room API (mute/kick)    ▼
                                                                      Egress ──▶ S3 (orgs/{orgId}/recordings/…)
                                              worker ◀── BullMQ ── api (egress_ended → finalize recording)
```

- **api** stays stateless. Call state stays in Redis, now with a `mode` field. LiveKit webhooks can land on any replica.
- **LiveKit nodes** use Redis for routing (a separate DB index or key prefix). Run them on hosts with public UDP, like coturn.
- **Egress** is CPU-heavy (a headless Chrome per recording). It scales independently. If an org turns on `recordCalls` and Egress isn't deployed, the setting is refused (`RECORDING_UNAVAILABLE`), so calls are never silently unrecorded.
- **TURN:** LiveKit has its own TURN/TLS. 🅳 Enable LiveKit's embedded TURN on 443/udp+tls for SFU calls, and keep coturn for P2P. Check whether pointing LiveKit at the existing coturn is supported in the version we pin; if it is, use it and run one TURN service.

## Data model

### Shared (`packages/shared`)

- `enums.ts`: `CALL_MODES = ['p2p', 'sfu']`, `CALL_STATUSES = ['ringing', 'active', 'ended']`.
- `OrgSettings` adds:
  - `allowGroupCalls: boolean` (default `true`)
  - `allowScreenShare: boolean` (default `true`)
  - `maxCallParticipants: int` (default 50; the platform admin can lower or raise it per org)
  - `recordCalls: boolean` (default `false`; **only the org owner** can change it)
  - `recordCallsChangedAt: isoDate | null` (set by the server whenever `recordCalls` changes; drives the member alert)
  - `recordingRetentionDays: int | null` (default `null` = keep; owner only)
- `MeResponse` (or the org context the client already loads) adds `recordingNotice: { recordCalls, changedAt } | null`. It's non-null while the member hasn't acknowledged the current `recordCallsChangedAt`.
- New message type `call`: a system-like message with a `call` payload (`callId`, `mode`, `video`, `status` (missed/ended), `durationSec`, `recorded: boolean`). It never links to the recording file. Adding it to `MESSAGE_TYPES` keeps receipts, unread counts and sync working without new code paths.

### Mongo (`apps/server/src/db/schemas.ts`)

`CallDoc`:
```
orgId, conversationId, mode, video, startedBy, status,
participants: [{ userId, joinedAt, leftAt }],
screenShares: [{ userId, startedAt, endedAt }],
startedAt, answeredAt?, endedAt?, endReason?,
moderation: [{ actorId, action, targetId, at }],
recording?: { egressId, fileId?, startedAt, endedAt?, status: 'active' | 'ready' | 'failed' | 'expired' }
```
Indexes: `(orgId, startedAt desc)` (the recordings page), `(orgId, conversationId, startedAt desc)`, `(orgId, 'recording.egressId')`.

The member profile (`MemberProfilesService`, per org) adds `recordingNoticeAckAt: Date | null`.

`RecordingAccessDoc` (audit): `orgId, callId, actorId, actorKind: 'owner' | 'platform-admin', action: 'play' | 'download' | 'delete', at`.

Recording files reuse `FileDoc` with `purpose: 'recording'`. Download and Range support stay in `FilesService`/`StorageService`, with a separate access rule (below).

### Redis

Existing keys stay for P2P. New ones:

| Key | Value |
|---|---|
| `call:{id}` | adds `mode`, `room`, `hostId`, `egressId`, `screenSharer` |
| `call:conv:{conversationId}` | the active call id of a conversation (SET NX), so a second "Call" press joins instead of starting a second call |
| `call:{id}:members` | set of userIds currently in the room (kept in sync from webhooks) |
| `call:busy:{userId}` | unchanged: one call per user at a time |

## Server work (`apps/server`)

### 1. LiveKit module (`src/calls/livekit/`)

- `LiveKitService`: mint tokens (`AccessToken` with `roomJoin`, `room`, `canSubscribe`, `canPublishSources`), and wrap `RoomServiceClient` (`createRoom` with `emptyTimeout` and `maxParticipants`, `mutePublishedTrack`, `removeParticipant`, `deleteRoom`) and `EgressClient`.
- Env (`config/env.ts`, both `.env.example` files, `deploy/README.md`): `LIVEKIT_URL` (internal API), `LIVEKIT_PUBLIC_URL` (what clients connect to), `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`, `EGRESS_ENABLED`. Without LiveKit config, group calls report `SFU_UNAVAILABLE`, `recordCalls` can't be enabled, and 1:1 P2P keeps working.
- `POST /api/calls/livekit/webhook`: `@AllowAnonymous()`, raw body, signature checked with `WebhookReceiver`. Handles:
  - `participant_joined` / `participant_left`: update the members set and `CallDoc.participants`, emit `call:participants`
  - `track_published` / `track_unpublished` with source `SCREEN_SHARE`: track who is sharing, emit `call:screen`
  - `room_finished`: end the call
  - `egress_started` / `egress_ended`: recording state
  - It rejects any room whose `orgId` doesn't match the stored call. The handlers are idempotent because LiveKit retries webhooks.

### 2. `CallsService` split

- Keep the current P2P code as `P2pCallsService` (behavior unchanged, so the shipped mobile app keeps working for unrecorded 1:1 calls).
- New `SfuCallsService` for group calls and recorded 1:1 calls.
- `CallsService.start()` picks the path:

```
if org.allowCalls is false               → CALLS_DISABLED
if video and org.allowVideo is false     → VIDEO_DISABLED
if conversation is a channel             → CALLS_NOT_ALLOWED
if org.recordCalls is on                 → SFU (direct and group)
direct                                   → P2P (existing flow)
group:   allowGroupCalls must be on      → SFU
```

- **Start (SFU):** check membership, claim `call:conv:{id}` (an existing call returns `CALL_IN_PROGRESS` with its callId, so the client joins it), create the room, write the `CallDoc`, and return `{ callId, mode: 'sfu', url, token, recorded }`.
- **Ringing:**
  - 1:1 SFU calls and groups with ≤ 🅳 16 members ring everyone online (`call:incoming` with `mode: 'sfu'`) and push to phones, as 1:1 does today.
  - Bigger groups don't ring. They get a `call:started` event on the conversation room (an in-chat "Join" banner) and a normal-priority push.
- **Join:** `call:join` (socket) or `POST /api/calls/:id/join` (for a phone woken by push). Checks membership and `maxCallParticipants`, then returns a token. The busy key is still enforced.
- **Leave / end:**
  - Leaving is client-side (disconnect from LiveKit); the webhook updates state.
  - The call ends when the room empties (`emptyTimeout` 🅳 30 s), when the host or an admin ends it (`deleteRoom`), or after 45 s of ringing with nobody joining (existing `ring-timeout` job, reused).
  - For a 1:1 SFU call, it ends when either side leaves, like P2P today.
- **Missed / ended messages:** at the end, post a `call` message in the conversation (missed / duration / "recorded"). This also gives the user a call log.
- `onSocketGone` stays for P2P. For SFU, LiveKit's own disconnect detection plus the webhook is the source of truth.

### 3. Moderation (SFU calls only)

Socket events, with REST equivalents for mobile. Allowed for the call host, group admins, and org owners/admins who are in the call:

| Event | LiveKit call |
|---|---|
| `call:mute` `{ callId, userId, kind: 'audio' \| 'video' \| 'screen' }` | `mutePublishedTrack` (the user can unmute again; 🅳 no "hard mute" in v1). `screen` stops someone's screen share |
| `call:remove` `{ callId, userId }` | `removeParticipant`; the user also gets a short Redis block so they can't rejoin that call |
| `call:end-all` `{ callId }` | `deleteRoom` |

Every action is logged in `CallDoc.moderation` for audit.

### 4. Recording (automatic, owner-only)

- **Setting:** `PATCH` org settings checks `recordCalls` and `recordingRetentionDays` against the caller's Better Auth member role. Only `owner` can change them (admins get 403). The platform admin can still override them from `/platform`, as for other settings.
- **Member alert** when `recordCalls` changes (by the owner or the platform admin):
  1. The server sets `recordCallsChangedAt`.
  2. It emits `org:recording-notice { recordCalls, changedAt }` to the org room. Online clients show the notice immediately.
  3. It queues a `recording-notice` worker job. The job emails every member in batches through the `mail` queue (subject and body in the member's language, falling back to English), and sends a normal push to members' phones.
  4. Clients that were offline get the notice at their next load through `recordingNotice` in the org context, so nobody misses it, including members invited later.
  5. `POST /api/me/recording-notice/ack` stores `recordingNoticeAckAt` for the active org.
  - Recording starts for **new calls** straight away; it doesn't wait for members to acknowledge. 🅳 Calls aren't blocked for members who haven't acknowledged: the per-call pre-join notice still applies to them.
- **Start:** when the first participant connects to an SFU room of an org with `recordCalls` on (on `participant_joined`, or on the first answer for 1:1), the api starts `EgressClient.startRoomCompositeEgress(room, { layout: 'speaker' }, S3Upload{ bucket, endpoint, key: orgs/{orgId}/recordings/{yyyy}/{mm}/{callId}.mp4 })`, guarded by `HSETNX egressId` so it starts only once across replicas. The `speaker` layout puts an active screen share in the main area automatically.
- Egress gets its own S3 credentials, limited to the `recordings/` prefix if the S3 provider supports it.
- **Notice:** `call:recording { callId, active: true }` goes to the participants; the client shows the indicator. Joining clients also get `recorded: true` in the join response before they publish media.
- **Finish:** on `egress_ended`, queue a BullMQ `finalize-recording` job (worker). It creates the `FileDoc` (`purpose: 'recording'`, size and duration from the egress info), sets `CallDoc.recording`, and marks the `call` message `recorded: true`. **Nothing is posted with the file.**
- **Egress failure:** mark `failed`, log it, and notify the org owners (in-app event on their `orgUser` room plus email through the `mail` queue). 🅳 The call continues; we don't drop people from a call because the recorder failed.
- **Access:**
  - Owner: `GET /api/admin/recordings` (paged; filters: date range, conversation, participant) and `GET /api/admin/recordings/:callId/file` (streamed, Range). Both require the active org role `owner`, checked server-side through `AuthDbService`.
  - Platform admin: `GET /api/platform/orgs/:orgId/recordings` and `GET /api/platform/orgs/:orgId/recordings/:callId/file`, behind the existing platform-admin guard. The `orgId` comes from the path here (the platform admin isn't a member), and every query still filters by it.
  - `FilesService` refuses `purpose: 'recording'` files on the normal file routes, so a leaked `fileId` doesn't help anyone else.
  - Every playback, download or delete is written to `RecordingAccessDoc`. The owner's Recordings page shows platform-admin access, so the org can see when its recordings were opened.
- **Delete:** the owner or the platform admin can delete a single recording. A daily `maintenance` job deletes recordings older than `recordingRetentionDays` from S3 and Mongo (`status: 'expired'`).

### 5. Screen sharing

- **SFU path:** native LiveKit screen-share tracks (`Track.Source.ScreenShare`, plus `ScreenShareAudio` for tab audio on Chrome). Allowed through `canPublishSources` only when `allowScreenShare` is on, so the **server enforces** it.
  - 🅳 One active screen share per call in v1. A second user who starts sharing replaces the first (the server stops the old track through `mutePublishedTrack`), which keeps layouts and recordings simple.
- **P2P path:** no server media, so this is client-side, plus a small signaling addition:
  - New clients always negotiate a video transceiver (`sendrecv`, even in voice calls). Sharing calls `RTCRtpSender.replaceTrack()` with the `getDisplayMedia` track, which needs **no renegotiation** and so no new SDP round-trip through our signaling.
  - 🅳 v1 shows one video at a time on P2P: the screen replaces the camera while sharing, and the camera comes back when sharing stops. Showing camera and screen together needs renegotiation; that's phase 6.
  - New event `call:screen { callId, active }` (client → server → peer, relayed like `call:ice`). The peer then shows the track as a screen (fit, not cropped).
  - `allowScreenShare` is enforced in the UI, and the server refuses to relay `call:screen`. It can't stop the raw media, which is the P2P trade-off.
  - If the other side is an old client without the extra transceiver, the Share button is disabled for that call.
- Screen shares are recorded like any other track (only on SFU calls, which are the only recorded ones).

### 6. Contract and docs

- `packages/shared/src/events.ts`:
  - New client→server events: `call:start`, `call:join`, `call:mute`, `call:remove`, `call:end-all`, `call:screen`
  - New server→client events: `call:started`, `call:participants`, `call:recording`, `call:screen`, `call:removed`
  - `CallIncomingEvent` gets optional `mode` and `recorded`, so old clients still parse it
- The existing `call:invite`/`call:answer`/`call:ice` stay as the P2P path.
- New server→client org event: `org:recording-notice`.
- New REST: `/api/calls/:id/join`, `/api/admin/recordings*`, `/api/platform/orgs/:orgId/recordings*`, `/api/me/recording-notice/ack`.
- Update `export-api-docs.ts` (AsyncAPI payloads) and regenerate `docs/api`.

## Web work (`apps/web`)

- Add `livekit-client` (not `@livekit/components-react`: we have no UI library and keep our own tokens).
- `stores/calls.ts`: one store for both paths. It holds `mode`, plus either the existing `RTCPeerConnection` logic (P2P) or a LiveKit `Room` (SFU), behind the same actions (`start`, `accept`, `hangup`, `toggleMic`, `toggleCam`, `toggleScreen`).
- `features/calls/`:
  - `CallOverlay.tsx` stays for 1:1 calls (P2P or SFU), and gets the Share Screen button and the recording indicator
  - new `GroupCallView.tsx`: grid that switches to speaker view above 🅳 6 tiles, a large screen-share stage with the other tiles in a strip, active-speaker highlight, a participant list with host actions (mute, stop share, remove), and the recording indicator (can't be hidden)
  - a "Join call" banner in `ChatView.tsx` when a group has an active call. No call buttons in channels
  - `call` message bubbles in `MessageList.tsx` (missed/ended/duration, "recorded" label)
  - the "This call is recorded" notice before joining or answering a recorded call
- Screen sharing uses `getDisplayMedia`, which works on desktop browsers. Mobile browsers mostly can't share, so the button is hidden when it isn't supported; they can still **watch** a share.
- `/admin`:
  - org settings: group calls, screen sharing, max participants
  - an owner-only "Recording" section: `recordCalls` and retention
  - an owner-only **Recordings** page: list, filters, in-browser player, download, delete, and the access log
- `/platform`: a Recordings tab on the org page with the same list and player. A banner states that access is logged and visible to the org owner
- **Recording notice:** a modal the member must acknowledge ("Calls in {org} are now recorded. Only the org owner and the platform administrator can access recordings."), shown on `org:recording-notice` or when `recordingNotice` is set at load. While recording is on, a small "Calls are recorded" note also shows on the call buttons' tooltip and in the conversation call log
- Strings in `en.json`, then `ku`/`ar`/`tr` (the Arabic plurals for participant counts and durations). Logical CSS for the grid.

## Mobile work (`apps/mobile`)

- Add `livekit_client`. Keep `flutter_webrtc` for P2P (LiveKit's Flutter SDK is built on it; pin compatible versions).
- `state/calls.dart`: the same two-path split as web. `ui/call_screen.dart` gets a group grid, the screen-share stage, the recording indicator and the pre-join notice.
- The org recording notice: the same acknowledge dialog as web, driven by `org:recording-notice` and `recordingNotice`. Tapping the push opens it.
- `flutter_callkit_incoming`: ring for 1:1 SFU calls and small-group calls, as for 1:1 today. The answer action calls `POST /api/calls/:id/join` (the app may be cold-started).
- **Viewing** screen shares works on both platforms in phase 5.
- **Sharing from the phone:**
  - Android needs MediaProjection and a foreground service of type `mediaProjection`. Doable in phase 5.
  - iOS needs a Broadcast Upload Extension (a separate target, an app group, and ReplayKit). 🅳 Phase 6.
- Background audio and the iOS audio session for long group calls. Test on Android 14+ (foreground service types `phoneCall`/`microphone`/`mediaProjection`).

## Deployment (`deploy/`)

- `docker-compose.dev.yml`: `livekit/livekit-server --dev` (fixed dev key/secret, ports 7880/7881/udp range) and `livekit/egress` under a `recording` profile pointing at SeaweedFS.
- `docker-compose.prod.yml`:
  - `livekit` (host networking like coturn; `livekit.yaml` with Redis, the webhook URL `http://api/api/calls/livekit/webhook`, `rtc.port_range`, TURN/TLS, `room.max_participants`)
  - `egress` under a `recording` profile, with CPU limits
  - Caddy: proxy `wss://{APP_DOMAIN}/rtc` (or a `rtc.` subdomain 🅳) to LiveKit's signaling port, and add it to the CSP `connect-src`
- `deploy/README.md`: ports to open, sizing guidance, and how to run LiveKit/Egress on separate hosts.
- Pin exact image and SDK versions (no `latest`), including coturn.

## Testing

- **Server unit:**
  - path selection: `recordCalls` × direct/group/channel
  - permission matrix: host, group admin, member, org admin, org owner
  - only the owner can change `recordCalls` or read recordings
  - webhook signature and tenancy check; idempotent webhook handling; Egress started only once across replicas
- **Server e2e** (vitest, 2 api replicas + LiveKit dev):
  - start a group call on replica A, join on replica B, webhooks update state
  - mute, remove and end work; `call:conv` prevents duplicate calls
  - channel calls are refused; a member of another org can't get a token
  - with `allowScreenShare` off, the token has no screen-share source
- **Recording e2e** (with Egress):
  - with `recordCalls` on, a 1:1 call goes SFU and a file appears under the org's prefix
  - the owner and the platform admin can play it, and both accesses are in the audit log; an org admin, a participant and another org's owner get 403
  - the normal file route refuses it, and the retention job deletes it
  - turning `recordCalls` on emails every member (Mailpit), emits the notice to online members, and shows it at next load to offline ones until they acknowledge
- **Playwright** (fake media and fake screen capture: `--use-fake-device-for-media-stream`, `--auto-select-desktop-capture-source`):
  - three browsers in a group call; the host mutes and removes someone; a screen share shows on the others
  - a P2P 1:1 call shares its screen without renegotiation
  - the recording indicator shows in a recorded call
- **Load:** extend `deploy/loadtest` with LiveKit's `lk load-test` to size SFU nodes (e.g. 20 rooms × 8 participants, one screen share each) and Egress nodes (concurrent recordings per core). Record the results.

## Phases

| # | Deliverable | Exit criterion |
|---|---|---|
| 1 | LiveKit in dev/prod compose, `LiveKitService`, webhook endpoint, `CallDoc`, shared contract, channel calls refused | e2e: a token is minted only for members; webhooks reach any replica |
| 2 | **Group calls** (server + web): start/join/leave, ringing rules, join banner, grid UI, `call` messages | 3 browsers in a group call across 2 api replicas |
| 3 | **Screen sharing** (web, both paths) + **moderation** + org settings (`allowGroupCalls`, `allowScreenShare`, `maxCallParticipants`) | share works in 1:1 P2P and group; host stops a share, mutes, removes, ends |
| 4 | **Recording**: owner-only setting, member alert (in-app + email), automatic Egress, 1:1 forced to SFU, per-call notice and indicator, finalize job, Recordings pages in `/admin` and `/platform`, access audit, retention | owner and platform admin play back a recording; everyone else gets 403; every member was alerted |
| 5 | **Mobile**: SFU calls, CallKit ringing for groups, viewing screen shares, Android screen sharing, recording notice | group call with a screen share between phone and web |
| 6 (later) | Upgrade a live P2P call to SFU when a third person is added; camera and screen at the same time on P2P; iOS screen sharing; hard mute; calls in channels | — |

Phases 1–3 need no Egress. Recording turns on only when Egress is deployed and an owner enables it.

## Risks and notes

- **Privacy and law:** many jurisdictions require that participants know a call is recorded, and some require consent from everyone. The indicator, the pre-join notice and the "recorded" label cover notice. The owner-only settings page states that the org is responsible for consent.
- **Cost:** with `recordCalls` on, all of the org's traffic (1:1 included) goes through our servers, and Egress needs about 2–4 CPU cores per concurrent recording. Show this next to the setting, and size Egress before enabling it for a large org.
- **Old mobile builds** only know P2P. A 1:1 call that must be SFU (recording on) can't reach an old client:
  - 🅳 Clients send an app version in the socket handshake.
  - Old callees get no ring; the caller sees "The other person needs to update the app" (`CLIENT_UPGRADE_REQUIRED`).
  - An old client can never place a P2P call while `recordCalls` is on: the server rejects `call:invite` with the same code.
- **Single-device policy** and session revoke: when a session is revoked, also `removeParticipant` that user from any live SFU call (hook into `auth.hooks.ts` next to the socket disconnect).
- **Screen share leaks:** sharing a whole screen can show notifications or other chats. The web UI suggests sharing a window or tab, and the share is always clearly marked to the sharer.

## Open questions

None blocking. Agreed 2026-10-18: groups with up to 16 members ring everyone; calls hold at most 50 participants by default; the platform admin can open recordings.
