import { Injectable } from '@nestjs/common';
import type { Server } from 'socket.io';

/**
 * Cluster-wide socket lookups (through the Redis adapter's fetchSockets). Attached by the
 * gateway in the api process; in the worker it is empty and lookups return null.
 */
@Injectable()
export class SocketDirectory {
  private server: Server | null = null;

  attach(server: Server) {
    this.server = server;
  }

  /** Number of sockets in a room on any replica, or null if unknown. */
  async count(room: string): Promise<number | null> {
    if (!this.server) return null;
    try {
      return (await this.server.in(room).fetchSockets()).length;
    } catch {
      return null;
    }
  }
}
