# Changelog

What changed in each version, for the people who use it. The newest version is at the top.

## [Unreleased]

### Changed

- The product is called Newstarters Talk. It was called Peyam before.

## [2.0.0] - 2027-01-01

**Everybody signs in again after this update.** The phone app of the version before doesn't work with it: install the new one.

### Added

- Customers: each one has its own organization, and the platform can allow more than one.
- Plans with a limit for people and storage, and with or without recording. Owners and admins see what they use and until when it is paid.
- After a plan has ended, everything still works for 14 days. Then the organization can read everything, and change nothing, until the next payment.
- Owners add people by an invitation or with a temporary password, which is changed at the first sign-in.
- A second step at the sign-in, with an authenticator app. Owners can ask for it from everybody in their organization.
- Recordings are deleted after a time that the owner chooses. Without one they stay.
- A list of past calls with the missed ones, also of calls from long ago.
- Every file is checked for viruses before anybody gets it.
- Owners get an email when the storage of their plan is nearly full, and when it is full.
- The phone app for iPhone.
- Owners get an email when somebody else becomes an owner.
- Owners can delete their organization. It is closed at once, and erased after 30 days.
- An operations console of its own for the platform: customers, plans, payments, users, settings, the mail server, jobs and a log of what was changed.
- People can sign up on their own, when the platform allows it. It is off at first.
- A call that rings in the browser is also shown as a notification while the app is behind other windows.

### Changed

- A new look, in light and dark.
- The first language is the one of the browser or phone, when it is Kurmanji, Arabic, Turkish or English. Otherwise it is English.
- One email address belongs to one customer.
- A call that must be recorded doesn't start when it can't be recorded.
- Photos lose their hidden data, such as the place where they were taken, before others see them.
- A deleted customer is closed at once, and erased after 30 days. Until then it can be brought back.
- The name of the platform is a setting, also in emails and notifications.
- A call that nobody answered leaves no recording.

### Removed

- The platform can no longer sign in as somebody else.
- Office files of the old kind, such as `.doc` and `.xls`, can't be sent any more. The newer ones can.

### Fixed

- After signing out, a browser gets no more notifications.
- A group always has an admin, also when its last one leaves the organization.
- With calls in groups switched off, nobody can start one, also when recording is on.

### Security

- Only the owners of an organization reach its recordings. The platform sees how much storage they take, and nothing else.
- A reply never shows a message from before somebody joined the group.

## [1.0.0] - 2026-12-10

First version of Peyam, a multi-tenant chat, voice and video system for
organizations. It replaces the earlier Electron/Express prototype, which is
removed (it remains in git history before commit `16d3b61`).

### Added

#### Organizations and accounts

- Multi-tenant organizations: every conversation, message, file and socket room
  belongs to one organization, and a user can belong to several and switch
  between them.
- Invite-only onboarding: the platform admin creates organizations with their
  owner, and owners and admins invite members by email link. Public sign-up is
  disabled.
- Sign-in with email and password (Better Auth), with cookie sessions on the web
  and bearer tokens on mobile, sign-in rate limits, and password reset.
- Optional single-device policy per organization: signing in on a new device
  signs out the old one.
- Profiles with display name, bio, handle and avatar.

#### Chat

- Direct chats, groups and channels (only admins post), with group management
  (members, roles, rename, leave, remove).
- Contacts found and verified by `@handle`.
- Text messages with links, replies, edit and delete, and large emoji for
  emoji-only messages.
- Files, images and videos, stored in S3-compatible storage.
- Voice notes:
  - Recording: hold to record and release to send, slide to cancel, swipe up
    to lock, or tap for hands-free recording, with a live waveform, timer,
    pause and resume, a 10-minute limit and a preview before sending.
  - Playback: a seekable waveform with duration and 1×, 1.5× and 2× speed.
- Delivered and read ticks, typing indicators, online presence and last seen,
  and pokes.
- Day separators, a "beginning of conversation" marker, jump to latest, and
  chat export.
- Offline support on the web: a local cache and an outbox that sends queued
  messages after reconnecting.
- Push notifications: Web Push on the web, and Firebase Cloud Messaging on
  mobile (optional, enabled by configuration).

#### Calls

- 1:1 voice and video calls over WebRTC (peer to peer, with a TURN server).
- Group calls through a LiveKit SFU, with moderation (mute and remove) and
  screen sharing on both call paths.
- Call log messages in the chat (for example, missed calls).
- Call recording for organizations whose owner turns it on: calls go through the
  SFU and are recorded by LiveKit Egress, every member is told that calls are
  recorded, and recordings are available to owners and the platform admin with
  an access log and a retention period.
- Native incoming-call screen on mobile (CallKit), including when the app is
  woken by a push.

#### Web app

- React progressive web app with the chat, an organization admin console
  (`/admin`) and a platform console (`/platform`).
- Org admin console: overview stats, members and roles, invitations, policies
  (including the single-device policy and call recording), recordings, and an
  export of the organization's data (NDJSON).
- Platform console: organizations, users, stats and recordings, and
  impersonation with a visible banner.
- Built with Tailwind CSS v4 and shadcn/ui: a violet-indigo theme with light,
  dark and system modes, the Geist font with Noto Sans Arabic, and full
  right-to-left layouts.

#### Mobile app

- Flutter app for Android and iOS with the member features of the web app:
  chat, groups and channels, files, voice notes, calls, contacts, profile,
  organization switching and invitations.
- The same design as the web app (theme colors, Geist, Lucide icons), light,
  dark and system modes, an emoji panel and swipe to reply.
- Plays voice notes recorded on the web (WebM/Opus) on Android, with waveform
  and duration.
- A configurable server address.

#### Languages

- Kurmanji (Latin script), Arabic (right to left), Turkish and English on the
  web, on mobile and in emails.
- Message text follows its own direction, so English messages read correctly in
  the Arabic interface.

#### Server and deployment

- NestJS API and a separate BullMQ worker, both stateless and horizontally
  scalable: shared state is in Redis, real-time events are delivered across
  replicas, and files are streamed to S3.
- MongoDB (replica set), Redis, SeaweedFS (S3), LiveKit and coturn.
- Docker images for the API/worker and for the edge (Caddy serving the web app
  and load-balancing API replicas with health checks), plus a production
  compose file.
- Generated API contract in `docs/api` (OpenAPI for REST, AsyncAPI for
  Socket.IO events).
- CI: lint, typecheck, build, server end-to-end tests across two replicas,
  browser tests, an API contract drift check, Flutter analyze, test and APK
  build, and a mobile translation drift check.
- A k6 load test.

### Known issues

- iPhones cannot play voice notes recorded on the web (WebM/Opus). Android and
  web play every voice note.
- On mobile, messages waiting to be sent are kept only in memory: closing the
  app before it reconnects loses them.
- The mobile app's launch screen and icon still use the older blue design.
- Since the redesign, the browser test suites have not been run against the new
  web UI, and the mobile app has not been built for iOS.

[1.0.0]: https://github.com/mahmoudkarsha/peyam/releases/tag/v1.0.0
