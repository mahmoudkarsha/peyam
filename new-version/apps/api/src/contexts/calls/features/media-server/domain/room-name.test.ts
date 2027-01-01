import { expect, it } from "vitest";
import { placeOfRoom, roomNameOf } from "./room-name.js";

const PLACE = {
  organizationId: "0192f4a1-0000-7000-8000-000000000001",
  callId: "0192f4a1-0000-7000-8000-000000000002",
};

it("names a room so that an event says whose it is", () => {
  expect(placeOfRoom(roomNameOf(PLACE))).toEqual(PLACE);
});

it.each([
  "",
  "lobby",
  PLACE.callId,
  `${roomNameOf(PLACE)}.x`,
  `x${roomNameOf(PLACE)}`,
  `${PLACE.organizationId}.${PLACE.callId.toUpperCase()}X`,
])("doesn't know the room %j", (name) => {
  expect(placeOfRoom(name)).toBeUndefined();
});
