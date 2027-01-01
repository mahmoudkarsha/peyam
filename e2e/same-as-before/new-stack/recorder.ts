// Stands where the API expects LiveKit, and plays its recorder (Egress), which takes too much memory for a test. The new
// version starts a recorded call only when the recorder says yes, so without one there would be no such call at all.
// It records nothing: the driver says what became of a recording (`support/new/media-server.ts`). Everything that isn't
// about the recorder goes on to the real LiveKit.
// node recorder.ts <port> <address of LiveKit>
import {
  createServer,
  type IncomingMessage,
  request,
  type ServerResponse,
} from "node:http";

const EGRESS = "/twirp/livekit.Egress/";
const [, , port = "", mediaServer = ""] = process.argv;
const running = new Map<string, { egressId: string; roomName: string }>();

interface Asked {
  roomName?: string;
  room_name?: string;
  egressId?: string;
  egress_id?: string;
}

const server = createServer((asked, answer) => {
  const path = asked.url ?? "";
  if (path.startsWith(EGRESS))
    void play(path.slice(EGRESS.length), asked, answer);
  else passOn(asked, answer);
});
server.listen(Number(port), "127.0.0.1");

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

/** The room says which call it is, so the ID of the recorder is made from it: the driver knows it without asking. */
function egress(method: string, body: Asked): object | undefined {
  if (method === "StartRoomCompositeEgress") {
    const roomName = body.roomName ?? body.room_name ?? "";
    const egressId = `EG_${roomName.split(".").at(-1) ?? ""}`;
    running.set(egressId, { egressId, roomName });
    return { egressId, roomName, status: "EGRESS_STARTING" };
  }
  const found = running.get(body.egressId ?? body.egress_id ?? "");
  if (method === "ListEgress")
    return {
      items: found === undefined ? [] : [{ ...found, status: "EGRESS_ACTIVE" }],
    };
  return found === undefined
    ? undefined
    : { ...found, status: "EGRESS_ENDING" };
}

function passOn(asked: IncomingMessage, answer: ServerResponse): void {
  const { method = "GET", headers, url = "/" } = asked;
  const sent = request(mediaServer + url, { method, headers }, (got) => {
    answer.writeHead(got.statusCode ?? 502, got.headers);
    got.pipe(answer);
  });
  sent.on("error", () => answer.writeHead(502).end());
  asked.pipe(sent);
}
