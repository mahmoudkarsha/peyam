import type { CallPerson, Source } from "./call";
import type { CallState } from "./call-state";
import type { MediaTrouble } from "./media-problem";

/** Moving pictures that an element can show. */
export interface Picture {
  id: string;
  /** Of the own screen: its sound is sent too. */
  hasSound?: boolean;
  /** Shows them there, until the returned function is called. */
  attach: (element: HTMLVideoElement) => () => void;
}

/** What arrives from somebody else. */
export interface OtherMedia {
  camera?: Picture;
  screen?: Picture;
  /** Missing when it isn't known, as in a direct call. */
  microphone?: boolean;
}

/** Sound and pictures of the call. */
export interface MediaView {
  microphone: boolean;
  camera?: Picture;
  screen?: Picture;
  /** A device that is being opened: its button waits. */
  opening?: Source;
  others: Readonly<Record<string, OtherMedia>>;
  /** Who is heard now, also the user. */
  speaking: readonly string[];
  /** The browser plays no sound before somebody presses a button. */
  isSilent: boolean;
  problem?: { source: Source; trouble: MediaTrouble };
  /** The code of why the server didn't allow something. */
  refusal?: string;
  /** Somebody who may do it switched this off. */
  switchedOff?: Source;
}

/** Before a call and after it. */
export const NO_MEDIA: MediaView = {
  microphone: false,
  others: {},
  speaking: [],
  isSilent: false,
};

/** One person, or one screen, in the picture of the call. */
export interface Tile {
  key: string;
  person: CallPerson;
  isMe: boolean;
  isScreen: boolean;
  picture?: Picture;
  /** Only `true` when it is known. */
  isMuted: boolean;
  isSpeaking: boolean;
}

/** In a direct call, a screen comes in the place of the camera. */
function otherPictures(
  call: CallState,
  userId: string,
  { camera, screen }: OtherMedia,
): OtherMedia {
  if (call.route === "DIRECT" && call.screenSharedByUserId === userId)
    return camera ? { screen: camera } : {};
  return { ...(camera && { camera }), ...(screen && { screen }) };
}

/** Who is in the call, also somebody whom the media server shows before the list has their name. */
function everybody(call: CallState, media: MediaView): CallPerson[] {
  const known = new Set(call.participants.map(({ userId }) => userId));
  const others = Object.keys(media.others).filter((id) => !known.has(id));
  return [
    ...call.participants,
    ...others.map((userId) => ({ userId, name: "" })),
  ];
}

/** Who to draw: the shared screen for the stage, and everybody with or without a camera, the user last. */
export function tilesOf(
  call: CallState,
  media: MediaView,
): { screen?: Tile; people: Tile[] } {
  const screens: Tile[] = [];
  const people = everybody(call, media).map((person): Tile => {
    const isMe = person.userId === call.me.userId;
    const given = isMe ? media : (media.others[person.userId] ?? {});
    const { camera, screen } = isMe
      ? given
      : otherPictures(call, person.userId, given);
    const common = { person, isMe, isMuted: false, isSpeaking: false };
    if (screen)
      screens.push({
        ...common,
        key: `${person.userId}/screen`,
        isScreen: true,
        picture: screen,
      });
    return {
      ...common,
      key: person.userId,
      isScreen: false,
      ...(camera && { picture: camera }),
      isMuted: given.microphone === false,
      isSpeaking:
        media.speaking.includes(person.userId) && given.microphone !== false,
    };
  });
  const shown =
    screens.find(({ person }) => person.userId === call.screenSharedByUserId) ??
    screens[0];
  return {
    ...(shown && { screen: shown }),
    people: [
      ...people.filter(({ isMe }) => !isMe),
      ...people.filter(({ isMe }) => isMe),
    ],
  };
}

/** With more people, pictures of one size get too small. */
const MOST_IN_GRID = 6;

/** In a large group: who is large, which is who speaks or else the first of the others, and the rest beside them. */
export function speakerView(
  people: readonly Tile[],
): { speaker: Tile; rest: Tile[] } | undefined {
  if (people.length <= MOST_IN_GRID) return undefined;
  const others = people.filter(({ isMe }) => !isMe);
  const speaker = others.find(({ isSpeaking }) => isSpeaking) ?? others[0];
  return (
    speaker && { speaker, rest: people.filter((tile) => tile !== speaker) }
  );
}

/** Whom the small window shows: the screen, who speaks, or the first of the others. */
export function mainTile(tiles: {
  screen?: Tile;
  people: readonly Tile[];
}): Tile | undefined {
  const others = tiles.people.filter(({ isMe }) => !isMe);
  return (
    tiles.screen ??
    others.find(({ isSpeaking }) => isSpeaking) ??
    others.find(({ picture }) => picture !== undefined) ??
    others[0] ??
    tiles.people[0]
  );
}
