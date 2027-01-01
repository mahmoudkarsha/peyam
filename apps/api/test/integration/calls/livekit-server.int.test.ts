import { randomUUID } from "node:crypto";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import { type StartedTestContainer, Wait } from "testcontainers";
import { afterAll, beforeAll, expect, it } from "vitest";
import { LiveKitMediaEvents } from "@/contexts/calls/features/media-server/adapters/driven/livekit/livekit-media-events.js";
import { LiveKitMediaRooms } from "@/contexts/calls/features/media-server/adapters/driven/livekit/livekit-media-rooms.js";
import { roomNameOf } from "@/contexts/calls/features/media-server/domain/room-name.js";
import {
  LIVEKIT_KEY,
  LIVEKIT_SECRET,
  liveKitServer,
} from "../../support/calls/call-world.js";
import { baseOf } from "../../support/containers.js";

/** The real LiveKit of `infra`, with its start script. The recorder isn't here: its image has 3.8 GB. */
let container: StartedTestContainer;
let hooks: Server;
const received: {
  readonly body: Buffer;
  readonly authorization?: string | undefined;
  readonly type?: string | undefined;
}[] = [];
let url: string;

beforeAll(async () => {
  hooks = createServer((request, response) => {
    const parts: Buffer[] = [];
    request.on("data", (part: Buffer) => parts.push(part));
    request.on("end", () => {
      const { authorization, "content-type": type } = request.headers;
      received.push({ body: Buffer.concat(parts), authorization, type });
      response.end();
    });
  });
  await new Promise<void>((resolve) => {
    hooks.listen(0, "0.0.0.0", resolve);
  });
  const { port } = hooks.address() as AddressInfo;
  container = await baseOf("livekit")
    .withCopyFilesToContainer([
      {
        source: fileURLToPath(
          new URL(
            "../../../../../infra/docker/livekit/start.sh",
            import.meta.url,
          ),
        ),
        target: "/project/start.sh",
        mode: 0o755,
      },
    ])
    .withEntrypoint(["/project/start.sh"])
    .withExtraHosts([{ host: "app.test", ipAddress: "host-gateway" }])
    .withEnvironment({
      LIVEKIT_API_KEY: LIVEKIT_KEY,
      LIVEKIT_API_SECRET: LIVEKIT_SECRET,
      SERVER_PUBLIC_IP: "127.0.0.1",
      LIVEKIT_WEBHOOK_URL: `http://app.test:${String(port)}/`,
    })
    .withExposedPorts(7880)
    .withWaitStrategy(Wait.forHttp("/", 7880))
    .start();
  url = `http://${container.getHost()}:${String(container.getMappedPort(7880))}`;
}, 120_000);
afterAll(async () => {
  hooks.close();
  await container.stop();
});

it("makes our rooms, lets in who has our token, and signs its events", async () => {
  const account = liveKitServer({ LIVEKIT_URL: url });
  const rooms = new LiveKitMediaRooms(account);
  const place = { organizationId: randomUUID(), callId: randomUUID() };
  const userId = randomUUID();
  const { token } = await rooms.accessOf(place, userId, ["MICROPHONE"]);
  const entry = async () =>
    (await fetch(`${url}/rtc/validate?access_token=${token}`)).status;

  // A token alone makes no room.
  expect(await entry()).toBe(404);
  expect(await rooms.peopleIn(place)).toBeUndefined();
  await rooms.create(place, 3);
  expect(await entry()).toBe(200);
  expect(await rooms.peopleIn(place)).toEqual([]);
  await rooms.takeOut(place, userId);
  expect(await rooms.mute(place, userId, "CAMERA")).toBe("NOT_THERE");
  await rooms.close(place);
  await rooms.close(place);
  expect(await rooms.peopleIn(place)).toBeUndefined();

  await expect
    .poll(() => received.length, { timeout: 10_000 })
    .toBeGreaterThan(1);
  const events = new LiveKitMediaEvents(account);
  const read = await Promise.all(
    received.map(async ({ body, authorization }) =>
      events.read(body, authorization),
    ),
  );
  expect(received[0]?.type).toBe("application/webhook+json");
  expect(read.every(({ room }) => room === roomNameOf(place))).toBe(true);
  expect(read.map(({ event }) => event?.kind)).toContain("ROOM_CLOSED");
});
