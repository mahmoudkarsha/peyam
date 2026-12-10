import { HttpException, Logger, type OnApplicationShutdown } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  type OnGatewayConnection,
  type OnGatewayDisconnect,
  type OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { AllowAnonymous, AuthService } from '@thallesp/nestjs-better-auth';
import type { Server, Socket } from 'socket.io';
import type { z } from 'zod';
import {
  CALL_PROTOCOL_VERSION,
  CallAnswerPayload,
  CallIcePayload,
  CallIdPayload,
  CallInvitePayload,
  CallMutePayload,
  CallRemovePayload,
  CallScreenPayload,
  CallStartPayload,
  type ClientToServerEvents,
  DeleteMessagePayload,
  EditMessagePayload,
  PokePayload,
  PresenceQueryPayload,
  ReceiptPayload,
  SendMessagePayload,
  type ServerToClientEvents,
  TypingPayload,
  rooms,
} from '@messenger/shared';
import { ORG_ADMIN_ROLES, hasOrgRole } from '../auth/access.js';
import type { Auth } from '../auth/auth.factory.js';
import { AuthDbService } from '../auth/auth-db.service.js';
import { parseCallProtocol } from '../calls/call-policy.js';
import { type CallClient, CallsService } from '../calls/calls.service.js';
import { SfuCallsService } from '../calls/sfu-calls.service.js';
import { SocketDirectory } from '../calls/socket-directory.js';
import { RateLimitService } from '../common/rate-limit.service.js';
import type { Actor } from '../conversations/actor.js';
import { ConversationsService } from '../conversations/conversations.service.js';
import { MessagesService } from '../conversations/messages.service.js';
import { MemberProfilesService } from '../orgs/member-profiles.service.js';
import { OrgSettingsService } from '../orgs/org-settings.service.js';
import { PRESENCE_HEARTBEAT_MS, PresenceService } from '../presence/presence.service.js';

interface SocketData extends Actor {
  sessionId: string;
  /** handshake `auth.callProtocol` (1 = P2P-only clients) */
  callProtocol: number;
}
type ChatSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
type Result<T = unknown> = { ok: true; data?: T } | { ok: false; error: string; code?: string; callId?: string };

/**
 * Realtime entry point. Authenticates the handshake once (cookie for web, bearer token
 * for mobile), then joins tenant-scoped rooms. Membership checks for hot events use the
 * socket's rooms (no DB round trip).
 *
 * `@AllowAnonymous()` exempts the events from Better Auth's global HTTP guard: that guard only
 * reads the handshake headers, so it rejected every event from mobile clients (bearer token in
 * `auth`). Sockets are already authenticated by the handshake middleware in `afterInit`, and
 * revoked sessions are disconnected by the session hooks.
 */
@AllowAnonymous()
@WebSocketGateway()
export class ChatGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect, OnApplicationShutdown
{
  private readonly logger = new Logger(ChatGateway.name);
  @WebSocketServer() private server!: Server;
  private heartbeatTimer?: NodeJS.Timeout;

  constructor(
    private readonly auth: AuthService<Auth>,
    private readonly authDb: AuthDbService,
    private readonly orgSettings: OrgSettingsService,
    private readonly profiles: MemberProfilesService,
    private readonly convs: ConversationsService,
    private readonly messages: MessagesService,
    private readonly calls: CallsService,
    private readonly sfu: SfuCallsService,
    private readonly socketDirectory: SocketDirectory,
    private readonly presence: PresenceService,
    private readonly rateLimit: RateLimitService,
  ) {}

  afterInit(server: Server) {
    this.socketDirectory.attach(server);
    server.use((socket, next) => {
      this.authenticate(socket as ChatSocket).then(
        () => next(),
        (err: Error) => next(Object.assign(new Error(err.message), { data: { code: err.message } })),
      );
    });
    // Node-local timer that only refreshes this node's sockets in Redis.
    this.heartbeatTimer = setInterval(() => void this.heartbeat(), PRESENCE_HEARTBEAT_MS);
  }

  onApplicationShutdown() {
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
  }

  private async authenticate(socket: ChatSocket) {
    const headers = new Headers();
    const { cookie } = socket.handshake.headers;
    if (cookie) headers.set('cookie', cookie);
    const auth = socket.handshake.auth as { token?: string; callProtocol?: unknown } | undefined;
    const token = auth?.token;
    if (token) headers.set('authorization', `Bearer ${token}`);

    const s = await this.auth.api.getSession({ headers });
    if (!s) throw new Error('UNAUTHORIZED');
    const orgId = s.session.activeOrganizationId as string | null | undefined;
    if (!orgId) throw new Error('NO_ACTIVE_ORG');
    const member = await this.authDb.findMember(orgId, s.user.id);
    if (!member) throw new Error('NOT_MEMBER');
    if ((await this.orgSettings.get(orgId)).suspended) throw new Error('ORG_SUSPENDED');

    socket.data = {
      userId: s.user.id,
      orgId,
      role: member.role,
      isOrgAdmin: hasOrgRole(member.role, ORG_ADMIN_ROLES),
      sessionId: s.session.id,
      callProtocol: parseCallProtocol(auth?.callProtocol),
    };
  }

  async handleConnection(socket: ChatSocket) {
    const { userId, orgId, sessionId } = socket.data;
    if (!userId) return;
    const convIds = await this.convs.listConversationIdsForUser(orgId, userId);
    await socket.join([
      rooms.user(userId),
      rooms.orgUser(orgId, userId),
      rooms.org(orgId),
      rooms.session(sessionId),
      ...convIds.map(rooms.conversation),
      // SFU rings only reach clients that can join SFU calls.
      ...(socket.data.callProtocol >= CALL_PROTOCOL_VERSION ? [rooms.orgUserSfu(orgId, userId)] : []),
    ]);
    if (await this.presence.connect(userId, socket.id)) {
      this.server.to(rooms.org(orgId)).emit('presence', { userId, online: true, lastSeen: null });
    }
  }

  async handleDisconnect(socket: ChatSocket) {
    const { userId, orgId } = socket.data ?? {};
    if (!userId) return;
    try {
      await this.calls.onSocketGone(userId, socket.id);
      const lastSeen = await this.presence.disconnect(userId, socket.id);
      if (lastSeen) {
        this.server.to(rooms.org(orgId)).emit('presence', { userId, online: false, lastSeen });
        await this.profiles.setLastSeen(userId, [orgId], new Date(lastSeen));
      }
    } catch (err) {
      this.logger.warn(`disconnect cleanup failed: ${(err as Error).message}`);
    }
  }

  private async heartbeat() {
    try {
      const sockets = await this.server.local.fetchSockets();
      await this.presence.heartbeat(
        sockets
          .filter((s) => (s.data as SocketData)?.userId)
          .map((s) => ({ userId: (s.data as SocketData).userId, socketId: s.id })),
      );
    } catch (err) {
      this.logger.warn(`presence heartbeat failed: ${(err as Error).message}`);
    }
  }

  // ---------------------------------------------------------------------------
  // helpers
  // ---------------------------------------------------------------------------

  private async run<T>(
    socket: ChatSocket,
    schema: z.ZodType,
    payload: unknown,
    fn: (p: never) => Promise<T>,
    limit?: { key: string; max: number; window: number },
  ): Promise<Result<T>> {
    try {
      if (limit && !(await this.rateLimit.hit(`${limit.key}:${socket.data.userId}`, limit.max, limit.window))) {
        return { ok: false, error: 'Too many requests', code: 'RATE_LIMITED' };
      }
      const parsed = schema.safeParse(payload);
      if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid payload', code: 'INVALID' };
      const data = await fn(parsed.data as never);
      return { ok: true, data };
    } catch (err) {
      if (err instanceof HttpException) {
        const r = err.getResponse() as { message?: string; code?: string; callId?: string } | string;
        return typeof r === 'string'
          ? { ok: false, error: r }
          : { ok: false, error: r.message ?? err.message, code: r.code, ...(r.callId ? { callId: r.callId } : {}) };
      }
      this.logger.error(err);
      return { ok: false, error: 'Internal error', code: 'INTERNAL' };
    }
  }

  private inConversation(socket: ChatSocket, conversationId: string) {
    return socket.rooms.has(rooms.conversation(conversationId));
  }

  // ---------------------------------------------------------------------------
  // messages
  // ---------------------------------------------------------------------------

  @SubscribeMessage('message:send')
  async onSend(@ConnectedSocket() socket: ChatSocket, @MessageBody() payload: unknown) {
    const res = await this.run(socket, SendMessagePayload, payload, (p: z.infer<typeof SendMessagePayload>) =>
      this.messages.send(socket.data, p),
      { key: 'msg', max: 60, window: 10 },
    );
    return res.ok ? { ok: true, message: res.data } : res;
  }

  @SubscribeMessage('message:delete')
  onDelete(@ConnectedSocket() socket: ChatSocket, @MessageBody() payload: unknown) {
    return this.run(socket, DeleteMessagePayload, payload, (p: z.infer<typeof DeleteMessagePayload>) =>
      this.messages.remove(socket.data, p.messageId).then(() => undefined),
    );
  }

  @SubscribeMessage('message:edit')
  onEdit(@ConnectedSocket() socket: ChatSocket, @MessageBody() payload: unknown) {
    return this.run(socket, EditMessagePayload, payload, (p: z.infer<typeof EditMessagePayload>) =>
      this.messages.edit(socket.data, p).then(() => undefined),
    );
  }

  @SubscribeMessage('receipt:delivered')
  async onDelivered(@ConnectedSocket() socket: ChatSocket, @MessageBody() payload: unknown) {
    await this.run(socket, ReceiptPayload, payload, (p: z.infer<typeof ReceiptPayload>) =>
      this.messages.receipt(socket.data, p.conversationId, p.seq, 'delivered'),
      { key: 'rcpt', max: 300, window: 10 },
    );
  }

  @SubscribeMessage('receipt:read')
  async onRead(@ConnectedSocket() socket: ChatSocket, @MessageBody() payload: unknown) {
    await this.run(socket, ReceiptPayload, payload, (p: z.infer<typeof ReceiptPayload>) =>
      this.messages.receipt(socket.data, p.conversationId, p.seq, 'read'),
      { key: 'rcpt', max: 300, window: 10 },
    );
  }

  @SubscribeMessage('typing')
  async onTyping(@ConnectedSocket() socket: ChatSocket, @MessageBody() payload: unknown) {
    const p = TypingPayload.safeParse(payload);
    if (!p.success || !this.inConversation(socket, p.data.conversationId)) return;
    if (!(await this.rateLimit.hit(`typing:${socket.data.userId}`, 40, 10))) return;
    socket.to(rooms.conversation(p.data.conversationId)).emit('typing', {
      conversationId: p.data.conversationId,
      userId: socket.data.userId,
      typing: p.data.typing,
    });
  }

  @SubscribeMessage('poke')
  onPoke(@ConnectedSocket() socket: ChatSocket, @MessageBody() payload: unknown) {
    return this.run(
      socket,
      PokePayload,
      payload,
      async (p: z.infer<typeof PokePayload>) => {
        const { conv } = await this.convs.requireMembership(socket.data, p.conversationId);
        if (conv.type !== 'direct' || !conv.directKey) return;
        const other = conv.directKey.split(':').find((id) => id !== socket.data.userId);
        if (other) {
          this.server
            .to(rooms.orgUser(socket.data.orgId, other))
            .emit('poke', { conversationId: p.conversationId, fromUserId: socket.data.userId });
        }
      },
      { key: 'poke', max: 5, window: 60 },
    );
  }

  @SubscribeMessage('presence:query')
  onPresenceQuery(@ConnectedSocket() socket: ChatSocket, @MessageBody() payload: unknown) {
    return this.run(socket, PresenceQueryPayload, payload, async (p: z.infer<typeof PresenceQueryPayload>) => {
      const members = await this.authDb.findMembers(socket.data.orgId, p.userIds);
      return this.presence.status(members.map((m) => m.userId));
    });
  }

  // ---------------------------------------------------------------------------
  // calls
  // ---------------------------------------------------------------------------

  @SubscribeMessage('call:invite')
  onCallInvite(@ConnectedSocket() socket: ChatSocket, @MessageBody() payload: unknown) {
    return this.run(
      socket,
      CallInvitePayload,
      payload,
      (p: z.infer<typeof CallInvitePayload>) => this.calls.invite(socket.data, socket.id, p, socket.data.callProtocol),
      { key: 'call', max: 10, window: 60 },
    );
  }

  @SubscribeMessage('call:answer')
  onCallAnswer(@ConnectedSocket() socket: ChatSocket, @MessageBody() payload: unknown) {
    return this.run(socket, CallAnswerPayload, payload, (p: z.infer<typeof CallAnswerPayload>) =>
      this.calls.answer(socket.data, socket.id, p.callId, p.sdp),
    );
  }

  @SubscribeMessage('call:ice')
  async onCallIce(@ConnectedSocket() socket: ChatSocket, @MessageBody() payload: unknown) {
    await this.run(
      socket,
      CallIcePayload,
      payload,
      (p: z.infer<typeof CallIcePayload>) => this.calls.ice(socket.data, socket.id, p),
      { key: 'ice', max: 200, window: 10 },
    );
  }

  @SubscribeMessage('call:reject')
  async onCallReject(@ConnectedSocket() socket: ChatSocket, @MessageBody() payload: unknown) {
    await this.run(socket, CallIdPayload, payload, (p: z.infer<typeof CallIdPayload>) =>
      this.calls.reject(socket.data, p.callId),
    );
  }

  @SubscribeMessage('call:end')
  async onCallEnd(@ConnectedSocket() socket: ChatSocket, @MessageBody() payload: unknown) {
    await this.run(socket, CallIdPayload, payload, (p: z.infer<typeof CallIdPayload>) =>
      this.calls.hangup(socket.data, p.callId),
    );
  }

  private client(socket: ChatSocket): CallClient {
    return { sessionId: socket.data.sessionId, socketId: socket.id, protocol: socket.data.callProtocol };
  }

  /** Entry point for new clients: the server picks P2P or SFU (CallJoinResponse ack). */
  @SubscribeMessage('call:start')
  onCallStart(@ConnectedSocket() socket: ChatSocket, @MessageBody() payload: unknown) {
    return this.run(
      socket,
      CallStartPayload,
      payload,
      (p: z.infer<typeof CallStartPayload>) => this.calls.start(socket.data, this.client(socket), p),
      { key: 'call-start', max: 20, window: 60 },
    );
  }

  @SubscribeMessage('call:join')
  onCallJoin(@ConnectedSocket() socket: ChatSocket, @MessageBody() payload: unknown) {
    return this.run(
      socket,
      CallIdPayload,
      payload,
      (p: z.infer<typeof CallIdPayload>) => this.calls.join(socket.data, this.client(socket), p.callId),
      { key: 'call-join', max: 20, window: 60 },
    );
  }

  /** P2P screen share on/off, relayed to the peer (SFU shares are LiveKit tracks). */
  @SubscribeMessage('call:screen')
  onCallScreen(@ConnectedSocket() socket: ChatSocket, @MessageBody() payload: unknown) {
    return this.run(
      socket,
      CallScreenPayload,
      payload,
      (p: z.infer<typeof CallScreenPayload>) => this.calls.screen(socket.data, socket.id, p),
      { key: 'call-screen', max: 30, window: 10 },
    );
  }

  @SubscribeMessage('call:mute')
  onCallMute(@ConnectedSocket() socket: ChatSocket, @MessageBody() payload: unknown) {
    return this.run(socket, CallMutePayload, payload, (p: z.infer<typeof CallMutePayload>) => this.sfu.mute(socket.data, p), {
      key: 'call-mod',
      max: 60,
      window: 60,
    });
  }

  @SubscribeMessage('call:remove')
  onCallRemove(@ConnectedSocket() socket: ChatSocket, @MessageBody() payload: unknown) {
    return this.run(
      socket,
      CallRemovePayload,
      payload,
      (p: z.infer<typeof CallRemovePayload>) => this.sfu.remove(socket.data, p.callId, p.userId),
      { key: 'call-mod', max: 60, window: 60 },
    );
  }

  @SubscribeMessage('call:end-all')
  onCallEndAll(@ConnectedSocket() socket: ChatSocket, @MessageBody() payload: unknown) {
    return this.run(socket, CallIdPayload, payload, (p: z.infer<typeof CallIdPayload>) => this.sfu.endAll(socket.data, p.callId));
  }
}
