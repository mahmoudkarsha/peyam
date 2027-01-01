// A group that calls, for the tests of group calls.
import type { Device, Joined, Media, Person, World } from "./world.ts";

/** All that somebody may send into a call. */
export const ALL_SOURCES = [
  "microphone",
  "camera",
  "screen_share",
  "screen_share_audio",
];

/** A group of the owner, an admin of the organization and a member, all connected. */
export async function huddle(world: World) {
  const { id: organization, owner } = await world.organization();
  const member = await world.member(owner);
  const admin = await world.member(owner, "admin");
  const group = (await owner.createGroup("Huddle", [member.id, admin.id])).id;
  const devices = {
    host: await owner.connect(),
    guest: await member.connect(),
    boss: await admin.connect(),
  };
  return { organization, owner, member, admin, group, ...devices };
}

/** The way to the media server of a call that has one. */
export function mediaOf(joined: Joined): Media {
  if (joined.media === null) throw new Error("the call has no media server");
  return joined.media;
}

/** The host starts the call, and these join it: the media server says so. */
export async function running(
  world: World,
  group: string,
  host: [Device, Person],
  ...others: [Device, Person][]
) {
  const started = await host[0].call(group, true);
  const media = mediaOf(started);
  await world.mediaServer.says(media, { joined: host[1].id });
  for (const [device, person] of others) {
    await device.join(started.call);
    await world.mediaServer.says(media, { joined: person.id });
  }
  return { call: started.call, media };
}
