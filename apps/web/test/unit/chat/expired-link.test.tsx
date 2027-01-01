import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { Attachment } from "../../../src/features/messages/presentation/attachment";

const load = vi.fn();
const play = vi.fn(() => Promise.resolve());
beforeEach(() => {
  vi.restoreAllMocks();
  load.mockClear();
  play.mockClear();
  HTMLMediaElement.prototype.load = load;
  HTMLMediaElement.prototype.play = play;
});

/** A film in a chat that is played, and somebody jumps in it. */
function playedTo(seconds: number): HTMLVideoElement {
  const file = {
    id: "f1",
    name: "trip.mp4",
    contentType: "video/mp4",
    sizeBytes: 9,
  };
  const message = { id: "m1", type: "VIDEO", file } as unknown as Parameters<
    typeof Attachment
  >[0]["message"];
  render(<Attachment message={message} />);
  const video = screen.getByLabelText<HTMLVideoElement>("trip.mp4");
  fireEvent.loadedMetadata(video);
  Object.defineProperty(video, "paused", { value: false });
  video.playbackRate = 1.5;
  video.currentTime = seconds;
  return video;
}

it("loads a film again when its link ended, and goes on at the same place", () => {
  const video = playedTo(400);
  vi.spyOn(Date, "now").mockReturnValue(Date.now() + 301_000);

  fireEvent.error(video);
  // What loading again does to an element.
  video.currentTime = 0;
  video.playbackRate = 1;
  fireEvent.loadedMetadata(video);

  expect(load).toHaveBeenCalledTimes(1);
  expect(video.currentTime).toBe(400);
  expect(video.playbackRate).toBe(1.5);
  expect(play).toHaveBeenCalledTimes(1);
});

it("doesn't ask for ever when the film is broken", () => {
  const video = playedTo(1);

  fireEvent.error(video);
  vi.spyOn(Date, "now").mockReturnValue(Date.now() + 301_000);
  fireEvent.error(video);
  fireEvent.error(video);

  expect(load).toHaveBeenCalledTimes(1);
});
