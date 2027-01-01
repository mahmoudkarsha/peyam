import { once } from "node:events";
import {
  type AddressInfo,
  connect,
  createServer,
  type Server,
  type Socket,
} from "node:net";
import { REDIS } from "../databases.js";

/** A way to Redis that a test can close: for the app, Redis is away then. All others still reach it. */
export class DoorToRedis {
  private readonly open = new Set<Socket>();
  private isShut = false;

  private constructor(private readonly server: Server) {}

  static async start(): Promise<DoorToRedis> {
    const server = createServer();
    const door = new DoorToRedis(server);
    server.on("connection", (client) => {
      door.pass(client);
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    return door;
  }

  /** The address for the app. */
  get url(): string {
    const url = new URL(REDIS);
    url.host = `127.0.0.1:${(this.server.address() as AddressInfo).port}`;
    return url.href;
  }

  /** Ends every connection, and lets no new one through. */
  shut(): void {
    this.isShut = true;
    for (const socket of this.open) socket.destroy();
  }

  reopen(): void {
    this.isShut = false;
  }

  stop(): void {
    this.shut();
    this.server.close();
  }

  private pass(client: Socket): void {
    if (this.isShut) {
      client.destroy();
      return;
    }
    const { hostname, port } = new URL(REDIS);
    const redis = connect(Number(port), hostname);
    for (const [socket, other] of [
      [client, redis],
      [redis, client],
    ] as const) {
      this.open.add(socket);
      socket.on("error", () => undefined);
      socket.on("close", () => {
        this.open.delete(socket);
        other.destroy();
      });
      socket.pipe(other);
    }
  }
}
