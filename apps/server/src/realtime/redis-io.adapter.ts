import type { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { createAdapter } from '@socket.io/redis-streams-adapter';
import { Redis } from 'ioredis';
import type { Server, ServerOptions } from 'socket.io';
import type { Env } from '../config/env.js';
import { SOCKET_STREAM } from '../infra/tokens.js';

/**
 * Socket.IO server backed by the Redis streams adapter, so room broadcasts reach sockets
 * on every replica (horizontal-scaling rule 2). Uses a dedicated Redis connection because
 * the adapter issues blocking XREAD calls.
 */
export class RedisIoAdapter extends IoAdapter {
  private readonly redis: Redis;

  constructor(
    app: INestApplicationContext,
    private readonly env: Env,
  ) {
    super(app);
    this.redis = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });
  }

  override createIOServer(port: number, options?: ServerOptions): Server {
    const server: Server = super.createIOServer(port, {
      ...(options as ServerOptions),
      serveClient: false,
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      cors:
        this.env.NODE_ENV === 'production'
          ? undefined
          : { origin: [this.env.APP_URL, ...this.env.TRUSTED_ORIGINS], credentials: true },
      pingInterval: 20_000,
      pingTimeout: 20_000,
      maxHttpBufferSize: 1e6,
    });
    server.adapter(createAdapter(this.redis, { streamName: SOCKET_STREAM }));
    return server;
  }

  override async close(server: Server): Promise<void> {
    await super.close(server);
    await this.redis.quit().catch(() => undefined);
  }
}
