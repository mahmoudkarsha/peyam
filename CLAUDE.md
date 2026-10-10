# CLAUDE.md

Guidance for Claude Code when working in this repository.

## What this is

An internal desktop messenger, written around 2022–2023, abandoned, and committed as a single "Initial Commit" in Nov 2024. It has two independent npm projects. There is no root package.json or workspace.

| Folder | What it is | Stack |
|---|---|---|
| `server/` | REST API + Socket.IO realtime server | Node, Express 4, Socket.IO 4, Mongoose 6 (MongoDB), JWT, multer |
| `desktop/` | Desktop client | Electron 22 via electron-react-boilerplate (ERB), React 18, react-router 6 (MemoryRouter), styled-components 5, Dexie (IndexedDB), socket.io-client, axios |

- Product name: being renamed to **Messenger**. The old names "Asayîş", `messenger-ewlwkari-2` and `ms-ewlekari` are being removed (see Plan.md).
- The UI strings are hardcoded Kurdish (Kurmanji, Latin script) and Arabic, with some English. There is no i18n layer. The moment.js `kr` locale is defined in `desktop/src/renderer/App.js`.
- The code style is mostly JavaScript (only the Electron main/preload are TS). Prettier uses single quotes. The server uses 4-space indentation and the desktop uses 2-space.

## Current state: the project does NOT run as-is

`Plan.md` is the source of truth for the roadmap and the decisions behind it. Read it before starting any work.

**Target direction:** turn this into **Messenger**, a multi-tenant **SaaS** communication system:
- **Better Auth** with the organization, admin and bearer plugins
- a shared MongoDB where every document is scoped by `orgId`
- the platform admin creates the orgs; members join by invitation; one user can belong to several orgs (org switcher)
- single-device login as a per-org policy that org owners can toggle
- **backend in NestJS 11** (TypeScript), with a Socket.IO gateway and Mongoose
- **web client** (React 19, Vite, PWA) that also hosts the admin consoles (`/admin` for org owners, `/platform` for the system admin). The Electron `desktop/` app is being retired after its React code is salvaged
- a **Flutter** mobile app later, so the API must stay language-neutral (OpenAPI plus AsyncAPI in `docs/api`)
- deployment with Docker Compose (Caddy, MongoDB replica set, coturn); domain, SMTP and secrets in `.env`
- UI in Kurmanji, Arabic and Turkish; no billing

We start fresh: no data migration is needed.

Rules for new code:
- Never take identity (`sender_number`, `orgId`) from request or socket payloads. Derive it from the authenticated session.
- Every query and every socket room must be scoped by tenant.
- The backend must **scale horizontally** (N stateless `api` replicas plus `worker` replicas). Never keep correctness-relevant state in process memory:
  - presence and other shared state go in Redis
  - cross-node socket delivery goes through the Socket.IO Redis adapter and room emits
  - files go to S3/MinIO, never local disk
  - background and scheduled jobs go to BullMQ workers
  - writes must be idempotent
  - See "Horizontal-scaling rules" in Plan.md.

The rest of this file describes the **legacy code as it exists today**.

- **`server/index.js` is not a server bootstrap.** It is a near-copy of `server/sockets/index.js` (a socket connection handler, with broken relative requires). Nothing creates the Express app, mounts `apis/router/router.js`, attaches Socket.IO, injects `req.io` (used by `createGroup`/`closeAllUsers`), registers `errorHandler`, or requires `database/functions/connect.js`. The real entry point has to be reconstructed.
- **`desktop/release/app/package.json` is missing.** ERB's `webpack.config.base.ts` imports it, so every webpack build, `npm start`, and `postinstall` fail.
- No `.gitignore` exists anywhere, and `server/.env` (with `SECRET`) is committed.
- The server expects `./uploads/` and `./profile_images/` (containing `default.png`) relative to the CWD. Neither exists.

## Architecture

### Server (`server/`)
- `apis/router/router.js` holds all REST routes. The client reaches them under the `/backendserver` prefix, which implies a reverse proxy (likely nginx) in production that strips it.
  - Auth: `POST /login`, `POST /register` (superadmin only), `POST /ensuretoken`, `GET /checkcontact?number=`.
  - Groups: `POST /creategroup` (needs `can_create_groups`), `/groups/addmembers` and `/groups/deletemember` (**empty stubs**).
  - Admin: `POST /closeall`, `GET /userslist`, `GET /usersstatus`.
  - Files: `POST /files` (multer memory storage, magic-byte sniffing via `file-type-cjs`), `GET /files/:id` (owner check), `GET /profileimages/:number` (no auth).
- `apis/controllers/auth.js` defines the middlewares `protect`, `protectAdminOnly` (role `superadmin`) and `restricted` (`can_create_groups`). `catchAsync` is copy-pasted into every controller.
- `apis/errHandler/` contains `AppError` and the Express error middleware (`MODE=dev` gives verbose output). `jwtErrorHandler.js` is empty.
- `sockets/index.js` is the per-connection handler. It authenticates with `handshake.query.token`, joins a room named after the user's `number`, and keeps an **in-memory** presence map `users` (status plus subscriber sets).
- `sockets/Functions/handleNewMsg.js` routes `message-to-server` events. 1:1 messages are saved to `Message` and pushed to the receiver's `offline_inbox`. Group messages only go to each member's `offline_inbox`.
- Models (`database/models/`):
  - `User` is a large document. It embeds the delivery queues `offline_inbox`, `require_recieved_acknow`, `offline_read_messages`, `require_read_acknow` and `offline_notifications`.
  - `Group`, `Message` and `File` are small.
- `database/functions/connect.js` hardcodes `mongodb://127.0.0.1:27017/messenger`.
- `database/functions/database.js` is a broken seeder. It requires the nonexistent `../models/schema` and writes plaintext passwords to a file.

### Desktop (`desktop/`)
- `src/main/main.ts` is the Electron main process. It uses a frameless window, a single-instance lock, auto-updater (placeholder URL `http://www.updater.com/version`), and a hardcoded `userData` path `c:/ms-ewlekari`. It **accepts all TLS certificate errors**.
  - IPC channels: `exit` (minimizes the window), `exit-se` (relaunches), `play-new-message-notification`.
- `src/main/preload.ts` is the ERB default `window.electron.ipcRenderer` bridge. Its type only lists `ipc-example`, and the channel list is not enforced.
- `src/renderer/Functions/methods/Server/server.js` holds `SERVER_URL`, **hardcoded** to `https://10.1.1.105`. The axios base is `SERVER_URL + '/backendserver'`. The socket connects to `SERVER_URL` directly.
- `src/renderer/Functions/hooks/useSocket.js` (about 1,100 lines) is the core of the client. It owns the socket lifecycle, all socket events, Dexie writes, conversation and contact state, and the call signaling handlers. `isEmni = true` disables sending contacts on connect.
- `src/renderer/Functions/methods/LocalDB/db.js` defines the Dexie DB `messengerArchive` v14 with the tables messages, conversations, users (the logged-in session, `active:'yes'`), contacts (**local only**, never synced), files (blob cache), profileimages and cache.
- `src/renderer/Components/Main/index.js` is the app shell. `Menu/*` holds the conversation, contact and group lists. `ChatArea/MessagesWrapper.js` is the message list. `SendArea/SendWrapper.js` is the composer (text, emoji, files, voice). `Call/` and `CallInterface/` contain the WebRTC calls (no STUN/TURN configured).
- `Components/Administrator/CreateGroup.js` and `Authentication/Register.js` are the admin pages. They are gated in the UI by a hardcoded `user.number === '1111'`.

### Socket protocol
The event names are spelled `recieve`/`acknow`. Keep them unchanged unless both sides are changed together.

- **Client → server:**
  - `message-to-server`, `client-recieved-message`, `client-recieved-message-acknowledge`, `client-read-message`, `client-recieved-message-read-acknowledge`
  - `client-deleted-message`, `client-deleted-message-acknow`, `typing`, `typing-stopped`, `poke`
  - `client-call`, `client-call-answer`, `candidate`, `call-ended`, `call-rejected`, `client-do-another-call` (no server handler)
  - `update-profile-image`, `update-profile-bio`
- **Server → client:**
  - `connection-succeeded` (the offline queues), `message-from-server`, `server-recieved-message`, `message-acknowledge`, `message-read-acknowledge`
  - `client-deleted-message`, `user-status-changed`, `added-to-new-group`, `close`, `USER_REGISTER_FAIL`
  - the call events above, `user-update-profile-img`, `user-update-profile-bio`

**Known protocol mismatches:**
- `connection-succeeded` sends `offline_read_messages` but the client reads `require_read_acknow`.
- `users_status` is an object, but the client checks `Array.isArray`.
- The client reads `all_users`, which the server never sends.

## Commands

The scripts are unverified because the project is currently broken. These are the intended ones:

```bash
# server (needs MongoDB on 127.0.0.1:27017 and server/.env with SECRET; MODE=dev for verbose errors)
cd server && npm install && npm start          # nodemon index.js

# desktop
cd desktop && npm install                      # postinstall builds the renderer DLL
cd desktop && npm start                        # webpack-dev-server on :1212 + electron
cd desktop && npm run package                  # electron-builder → release/build
cd desktop && npm run lint
cd desktop && npm test                         # jest; only src/__tests__/App.test.tsx exists
```

Local toolchain seen in Oct 2026: Node 24, npm 11, Docker available, no local MongoDB (use Docker). The old deps (Electron 22, bcrypt 5 native, ts-node 10, ERB 4.x) may not install cleanly on Node 24.

## Conventions and gotchas

- **Identity is client-asserted.** Socket handlers trust `sender_number` from the payload instead of the authenticated socket user. Fix this when touching any handler, and never add new handlers that trust it.
- Passwords are stored and compared **in plain text** (`User.hash = password`). `bcrypt` is a dependency but unused.
- JWTs expire after 3000 days. `login` pins a `session_id`, and no logout endpoint exists to clear it.
- Server `errorMessages.js` strings follow the format `Error:<code>:<english>:<arabic>`.
- `desktop/.github/workflows/*` never run because they live in a subfolder. They are ERB boilerplate.
- When you change a socket event or REST payload, update `server/sockets/*` or `server/apis/*` **and** `useSocket.js` and the calling component together.
- The Dexie schema will be reset (start fresh, Plan.md Phase 5). After the first release, never rename tables or lower the version; add migrations with `db.version(n+1)`.
