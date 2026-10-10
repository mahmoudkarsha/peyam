import { Inject, Injectable } from '@nestjs/common';
import { Emitter } from '@socket.io/redis-streams-emitter';
import type { Redis } from 'ioredis';
import { rooms, type ServerToClientEvents } from '@messenger/shared';
import { REDIS, SOCKET_STREAM } from '../infra/tokens.js';

type EventName = keyof ServerToClientEvents;
type EventArgs<E extends EventName> = Parameters<ServerToClientEvents[E]>;

/**
 * Cluster-wide Socket.IO emitter (Redis streams). Usable from any process (api or worker)
 * and from REST handlers: it reaches sockets connected to ANY replica.
 * Horizontal-scaling rule 2: emit to rooms only.
 */
@Injectable()
export class RealtimeService {
  private readonly emitter: Emitter;

  constructor(@Inject(REDIS) redis: Redis) {
    // Must match the adapter's stream (see RedisIoAdapter).
    this.emitter = new Emitter(redis, { streamName: SOCKET_STREAM });
  }

  toRooms<E extends EventName>(roomNames: string | string[], event: E, ...args: EventArgs<E>) {
    const list = Array.isArray(roomNames) ? roomNames : [roomNames];
    if (list.length === 0) return;
    let op = this.emitter.to(list[0]!);
    for (const r of list.slice(1)) op = op.to(r);
    op.emit(event, ...(args as unknown[]));
  }

  /** Emit to `room` excluding sockets in `except` (e.g. a specific socket id). */
  toRoomExcept<E extends EventName>(room: string, except: string, event: E, ...args: EventArgs<E>) {
    this.emitter.to(room).except(except).emit(event, ...(args as unknown[]));
  }

  toUser<E extends EventName>(userId: string, event: E, ...args: EventArgs<E>) {
    this.toRooms(rooms.user(userId), event, ...args);
  }

  toOrgUser<E extends EventName>(orgId: string, userId: string, event: E, ...args: EventArgs<E>) {
    this.toRooms(rooms.orgUser(orgId, userId), event, ...args);
  }

  toConversation<E extends EventName>(conversationId: string, event: E, ...args: EventArgs<E>) {
    this.toRooms(rooms.conversation(conversationId), event, ...args);
  }

  toOrg<E extends EventName>(orgId: string, event: E, ...args: EventArgs<E>) {
    this.toRooms(rooms.org(orgId), event, ...args);
  }

  /** Make every socket in `room` (on any node) join `targets`. */
  joinRooms(room: string, targets: string | string[]) {
    this.emitter.in(room).socketsJoin(targets);
  }

  leaveRooms(room: string, targets: string | string[]) {
    this.emitter.in(room).socketsLeave(targets);
  }

  disconnect(room: string) {
    this.emitter.in(room).disconnectSockets(true);
  }
}
