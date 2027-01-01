import { createHmac } from "node:crypto";
import { ConfigService } from "@nestjs/config";
import { describe, expect, it } from "vitest";
import { CoturnRelay } from "./coturn-relay.js";

const SECRET = "test-only-secret-with-enough-characters";
const UNTIL = new Date("2027-01-01T11:00:00Z");
const relayWith = (settings: Readonly<Record<string, string>>) =>
  new CoturnRelay(new ConfigService(settings));

describe("the login for the relay", () => {
  it("is for one person until one moment, and never has the secret", () => {
    const server = relayWith({
      TURN_URLS: "turn:relay.test:3478?transport=udp,turns:relay.test:5349",
      TURN_SECRET: SECRET,
    }).loginFor("ana", UNTIL);
    const username = "1798801200:ana";

    expect(server).toEqual({
      urls: ["turn:relay.test:3478?transport=udp", "turns:relay.test:5349"],
      username,
      credential: createHmac("sha1", SECRET).update(username).digest("base64"),
    });
    expect(JSON.stringify(server)).not.toContain(SECRET);
  });

  it("isn't there without a relay", () => {
    expect(relayWith({}).loginFor("ana", UNTIL)).toBeUndefined();
  });
});
