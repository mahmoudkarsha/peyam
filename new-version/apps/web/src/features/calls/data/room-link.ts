import type {
  Participant,
  RemoteParticipant,
  RemoteTrack,
  Room,
  Track,
  TrackPublication,
} from "livekit-client";
import type { Source } from "../domain/call";
import type { CallEnd } from "../domain/call-state";
import type { OtherMedia, Picture } from "../domain/media";
import type { CallLink, LinkEvents } from "./call-link";
import type { MediaServerAccess } from "./types";

type LiveKit = typeof import("livekit-client");

/** The media server can't be reached. */
export class MediaServerError extends Error {
  override readonly name = "MediaServerError";
}

/**
 * Enters the room of a call on the media server (LiveKit). People are known there by the ID of their account.
 *
 * @throws MediaServerError when it can't be reached.
 */
export async function openRoomLink(
  access: MediaServerAccess,
  events: LinkEvents,
): Promise<CallLink> {
  // Only who calls loads it.
  const kit = await import("livekit-client");
  // It would write addresses and IDs to the console, and from there they get into error reports.
  kit.setLogLevel("silent");
  const room = new kit.Room({
    // Small pictures for small places, and nothing for hidden ones.
    adaptiveStream: true,
    dynacast: true,
  });
  followPeople(kit, room, events);
  try {
    await room.connect(access.url, access.token);
  } catch {
    // Its error has the address.
    room.removeAllListeners();
    void room.disconnect();
    throw new MediaServerError("The media server can't be reached.");
  }
  followConnection(kit, room, events);
  for (const person of room.remoteParticipants.values())
    tell(kit, person, events);
  events.onConnected();
  return linkOf(kit, room);
}

function linkOf(kit: LiveKit, room: Room): CallLink {
  const sources = {
    MICROPHONE: kit.Track.Source.Microphone,
    CAMERA: kit.Track.Source.Camera,
    SCREEN: kit.Track.Source.ScreenShare,
  } as const;
  const me = room.localParticipant;
  const change = async (source: Track.Source, track?: MediaStreamTrack) => {
    const sent = me.getTrackPublication(source)?.track;
    // The devices belong to the call, which stops them.
    if (sent) await me.unpublishTrack(sent, false);
    if (track) await me.publishTrack(track, { source });
  };
  return {
    async send(source, track, sound) {
      await Promise.all([
        change(sources[source], track),
        source === "SCREEN" && change(kit.Track.Source.ScreenShareAudio, sound),
      ]);
    },
    async setMicrophone(isOn) {
      const sent = me.getTrackPublication(sources.MICROPHONE);
      await (isOn ? sent?.unmute() : sent?.mute());
    },
    end() {
      room.removeAllListeners();
      void room.disconnect();
    },
  };
}

/** Recorders and other helpers of the media server are no people. */
const isPerson = (kit: LiveKit, person: Participant): boolean =>
  person.kind === kit.ParticipantKind.STANDARD;

/** One for each track, so that an element isn't filled anew each time that somebody mutes. */
const pictures = new WeakMap<Track, Picture>();

function picture(
  publication: TrackPublication | undefined,
): Picture | undefined {
  const track =
    publication?.isMuted === false ? publication.videoTrack : undefined;
  if (!track) return undefined;
  const made = pictures.get(track) ?? draw(track);
  pictures.set(track, made);
  return made;
}

function draw(track: Track): Picture {
  return {
    id: track.sid ?? track.mediaStreamTrack.id,
    // Through the library, which looks how large the element is.
    attach(element) {
      track.attach(element);
      return () => {
        track.detach(element);
      };
    },
  };
}

function tell(
  kit: LiveKit,
  person: RemoteParticipant,
  events: LinkEvents,
): void {
  if (!isPerson(kit, person)) return;
  const { Source: Kind } = kit.Track;
  const camera = picture(person.getTrackPublication(Kind.Camera));
  const screen = picture(person.getTrackPublication(Kind.ScreenShare));
  const media: OtherMedia = { microphone: person.isMicrophoneEnabled };
  if (camera) media.camera = camera;
  if (screen) media.screen = screen;
  events.onOther(person.identity, media);
}

function followPeople(kit: LiveKit, room: Room, events: LinkEvents): void {
  const { RoomEvent, Track } = kit;
  const again = (person: RemoteParticipant) => {
    tell(kit, person, events);
  };
  const sound = (track: RemoteTrack, isThere: boolean) => {
    if (track.kind === Track.Kind.Audio)
      events.onSound(
        track.sid ?? track.mediaStreamTrack.id,
        isThere ? track.mediaStreamTrack : undefined,
      );
  };
  const muted = (publication: TrackPublication, person: Participant) => {
    if (!person.isLocal) again(person as RemoteParticipant);
    else if (publication.isMuted) switchedOff(kit, publication, events);
  };
  room
    .on(RoomEvent.ParticipantConnected, again)
    .on(RoomEvent.ParticipantDisconnected, (person) => {
      events.onOther(person.identity, undefined);
    })
    .on(RoomEvent.TrackSubscribed, (track, _, person) => {
      sound(track, true);
      again(person);
    })
    .on(RoomEvent.TrackUnsubscribed, (track, _, person) => {
      sound(track, false);
      again(person);
    })
    .on(RoomEvent.TrackPublished, (_, person) => {
      again(person);
    })
    .on(RoomEvent.TrackUnpublished, (_, person) => {
      again(person);
    })
    .on(RoomEvent.TrackMuted, muted)
    .on(RoomEvent.TrackUnmuted, muted)
    .on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
      events.onSpeaking(speakers.map(({ identity }) => identity));
    });
}

function switchedOff(
  { Track }: LiveKit,
  { source }: TrackPublication,
  events: LinkEvents,
): void {
  const sources: Partial<Record<string, Source>> = {
    [Track.Source.Microphone]: "MICROPHONE",
    [Track.Source.Camera]: "CAMERA",
    [Track.Source.ScreenShare]: "SCREEN",
  };
  const mine = sources[source];
  if (mine) events.onSwitchedOff(mine);
}

function followConnection(
  { RoomEvent, DisconnectReason }: LiveKit,
  room: Room,
  events: LinkEvents,
): void {
  const reasons: Partial<Record<number, CallEnd>> = {
    [DisconnectReason.DUPLICATE_IDENTITY]: { kind: "over", reason: "MOVED" },
    [DisconnectReason.PARTICIPANT_REMOVED]: { kind: "over", reason: "REMOVED" },
    [DisconnectReason.ROOM_DELETED]: { kind: "over", reason: "ENDED" },
    [DisconnectReason.ROOM_CLOSED]: { kind: "over", reason: "ENDED" },
  };
  room
    .on(RoomEvent.Reconnecting, events.onInterrupted)
    .on(RoomEvent.SignalReconnecting, events.onInterrupted)
    .on(RoomEvent.Reconnected, events.onConnected)
    .on(RoomEvent.Disconnected, (reason) => {
      events.onEnded(
        (reason === undefined ? undefined : reasons[reason]) ?? {
          kind: "over",
          reason: "FAILED",
        },
      );
    });
}
