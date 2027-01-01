import { describe, expect, test } from "vitest";
import type { CallState } from "./call-state";
import {
  mainTile,
  NO_MEDIA,
  speakerView,
  tilesOf,
  type Picture,
} from "./media";

const ME = { userId: "me", name: "Rojda" };
const DILAN = { userId: "dilan", name: "Dilan" };
const AZAD = { userId: "azad", name: "Azad" };

const call = (change: Partial<CallState> = {}): CallState => ({
  phase: "active",
  way: "OUT",
  me: ME,
  target: { conversationId: "c", title: "Team", isGroup: true },
  video: true,
  recorded: false,
  route: "MEDIA_SERVER",
  participants: [ME, DILAN, AZAD],
  ...change,
});
const picture = (id: string): Picture => ({ id, attach: () => () => {} });

describe("who is drawn", () => {
  test("everybody, with or without a camera, the user last", () => {
    const { screen, people } = tilesOf(call(), {
      ...NO_MEDIA,
      others: { dilan: { camera: picture("d"), microphone: true } },
    });
    expect(screen).toBeUndefined();
    expect(people.map(({ key }) => key)).toEqual(["dilan", "azad", "me"]);
    expect(people[0]?.picture?.id).toBe("d");
    expect(people[1]?.picture).toBeUndefined();
  });

  test("also somebody whose name hasn't come yet", () => {
    const { people } = tilesOf(call({ participants: [ME] }), {
      ...NO_MEDIA,
      others: { azad: {} },
    });
    expect(people[0]?.person).toEqual({ userId: "azad", name: "" });
  });

  test("the shared screen apart from its person", () => {
    const { screen, people } = tilesOf(call({ screenSharedByUserId: "azad" }), {
      ...NO_MEDIA,
      others: {
        dilan: { screen: picture("old") },
        azad: { screen: picture("s"), camera: picture("a") },
      },
    });
    expect(screen).toMatchObject({ key: "azad/screen", isScreen: true });
    expect(people.find(({ key }) => key === "azad")?.picture?.id).toBe("a");
  });

  test("in a direct call the one picture is the screen while it is shared", () => {
    const direct = call({
      route: "DIRECT",
      participants: [ME, DILAN],
      screenSharedByUserId: "dilan",
    });
    const media = { ...NO_MEDIA, others: { dilan: { camera: picture("v") } } };
    const shared = tilesOf(direct, media);
    expect(shared.screen?.picture?.id).toBe("v");
    expect(shared.people[0]?.picture).toBeUndefined();
    const before = tilesOf({ ...direct, screenSharedByUserId: "me" }, media);
    expect(before.screen).toBeUndefined();
    expect(before.people[0]?.picture?.id).toBe("v");
  });

  test("muted is only said when it is known, and a muted one doesn't speak", () => {
    const { people } = tilesOf(call(), {
      ...NO_MEDIA,
      others: { dilan: {}, azad: { microphone: false } },
      speaking: ["dilan", "azad", "me"],
    });
    expect(people.map(({ isMuted }) => isMuted)).toEqual([false, true, true]);
    expect(people.map(({ isSpeaking }) => isSpeaking)).toEqual([
      true,
      false,
      false,
    ]);
  });
});

test("the small window shows the screen, who speaks, a camera, or anybody", () => {
  const media = {
    ...NO_MEDIA,
    others: { dilan: {}, azad: { camera: picture("a") } },
  };
  expect(mainTile(tilesOf(call(), media))?.key).toBe("azad");
  expect(
    mainTile(tilesOf(call(), { ...media, speaking: ["dilan"] }))?.key,
  ).toBe("dilan");
  expect(
    mainTile(tilesOf(call(), { ...media, screen: picture("s") }))?.key,
  ).toBe("me/screen");
  expect(mainTile(tilesOf(call(), NO_MEDIA))?.key).toBe("dilan");
  expect(mainTile(tilesOf(call({ participants: [ME] }), NO_MEDIA))?.key).toBe(
    "me",
  );
});

describe("with more than six people", () => {
  const six = [ME, DILAN, AZAD, ...["a", "b", "c"].map(named)];
  function named(userId: string) {
    return { userId, name: userId };
  }
  const view = (participants: typeof six, speaking: string[] = []) =>
    speakerView(
      tilesOf(call({ participants }), { ...NO_MEDIA, speaking }).people,
    );

  test("who speaks is large, never the user, and nobody is missing", () => {
    expect(view(six)).toBeUndefined();
    const seven = [...six, named("d")];
    const large = (...speaking: string[]) => view(seven, speaking)?.speaker.key;
    expect(large()).toBe("dilan");
    expect(large("b")).toBe("b");
    expect(large("me")).toBe("dilan");
    expect(large("me", "azad")).toBe("azad");
    expect(view(seven, ["b"])?.rest.map(({ key }) => key)).toEqual([
      "dilan",
      "azad",
      "a",
      "c",
      "d",
      "me",
    ]);
  });
});
