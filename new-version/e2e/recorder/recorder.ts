// Stands where the API expects LiveKit, and plays its recorder (Egress), which needs four processors and 4 GB. Everything that
// isn't about recording goes on to the real LiveKit. It records nothing: when the API stops a recording, a few bytes go into the
// storage with the key of Egress, and the API hears of it as from LiveKit. It runs in a container of infra/docker/compose.e2e.yml.
import { createHash, randomUUID } from "node:crypto";
import {
  createServer,
  type IncomingMessage,
  request,
  type ServerResponse,
} from "node:http";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { AccessToken } from "livekit-server-sdk";

const EGRESS = "/twirp/livekit.Egress/";
const MEDIA_SERVER = "http://livekit:7880";
const LISTENER = "http://api:3000/v1/media-server-events";
/** Egress opens a browser first. The API has written down the recording long before. */
const START_MS = 1000;

/** What the API asks for. */
interface Asked {
  roomName?: string;
  egressId?: string;
  file?: { filepath?: string };
  fileOutputs?: { filepath?: string }[];
}

interface Running {
  egressId: string;
  roomName: string;
  path: string;
}

/** The bucket for the files of the organizations: the only argument. */
const [, , bucket] = process.argv;

const running = new Map<string, Running>();
// The address, the region and the kind of address are those of EGRESS_CONFIG_BODY in compose.recording.yml.
const storage = new S3Client({
  endpoint: "http://seaweedfs:8333",
  region: "us-east-1",
  forcePathStyle: true,
});

createServer((asked, answer) => {
  const path = asked.url ?? "";
  if (path.startsWith(EGRESS))
    void play(path.slice(EGRESS.length), asked, answer);
  else passOn(asked, answer);
}).listen(7880);

async function play(
  method: string,
  asked: IncomingMessage,
  answer: ServerResponse,
): Promise<void> {
  const parts: Buffer[] = [];
  for await (const part of asked) parts.push(part as Buffer);
  const body = JSON.parse(Buffer.concat(parts).toString("utf8")) as Asked;
  const result = egress(method, body);
  answer.writeHead(result === undefined ? 404 : 200, {
    "content-type": "application/json",
  });
  answer.end(JSON.stringify(result ?? { code: "not_found", msg: "no egress" }));
}

function egress(method: string, asked: Asked): object | undefined {
  if (method === "StartRoomCompositeEgress") return start(asked);
  const found = running.get(asked.egressId ?? "");
  if (method === "ListEgress")
    return {
      items: found === undefined ? [] : [say(found, "EGRESS_ACTIVE")],
    };
  if (found === undefined) return undefined;
  running.delete(found.egressId);
  void finish(found);
  return say(found, "EGRESS_ENDING");
}

function start({ roomName = "", file, fileOutputs }: Asked): object {
  const path = file?.filepath ?? fileOutputs?.[0]?.filepath ?? "";
  const recording = { egressId: `EG_${randomUUID()}`, roomName, path };
  running.set(recording.egressId, recording);
  setTimeout(() => {
    void tell("egress_updated", say(recording, "EGRESS_ACTIVE"));
  }, START_MS);
  return say(recording, "EGRESS_STARTING");
}

const say = ({ egressId, roomName }: Running, status: string) => ({
  egressId,
  roomName,
  status,
});

async function finish(recording: Running): Promise<void> {
  // It names its file, so that a test finds these bytes wherever they turn up.
  const content = Buffer.from(`what was said, in ${recording.path}`);
  await storage.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: recording.path,
      Body: content,
      ContentType: "video/mp4",
    }),
  );
  await tell("egress_ended", {
    ...say(recording, "EGRESS_COMPLETE"),
    fileResults: [
      {
        filename: recording.path,
        size: String(content.length),
        duration: "61000000000",
      },
    ],
  });
}

/** Posts an event with the signature of LiveKit. */
async function tell(event: string, egressInfo: object): Promise<void> {
  const createdAt = String(Math.floor(Date.now() / 1000));
  const body = JSON.stringify({
    id: `EV_${randomUUID()}`,
    createdAt,
    event,
    egressInfo,
  });
  const token = new AccessToken(); // with LIVEKIT_API_KEY and LIVEKIT_API_SECRET
  token.sha256 = createHash("sha256").update(body).digest("base64");
  const answer = await fetch(LISTENER, {
    method: "POST",
    headers: {
      "content-type": "application/webhook+json",
      authorization: await token.toJwt(),
    },
    body,
  });
  if (!answer.ok) process.stderr.write(`${event}: ${String(answer.status)}\n`);
}

function passOn(asked: IncomingMessage, answer: ServerResponse): void {
  const { method = "GET", headers, url = "/" } = asked;
  const sent = request(MEDIA_SERVER + url, { method, headers }, (got) => {
    answer.writeHead(got.statusCode ?? 502, got.headers);
    got.pipe(answer);
  });
  sent.on("error", () => answer.writeHead(502).end());
  asked.pipe(sent);
}
