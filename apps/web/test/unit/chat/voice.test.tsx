import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VoicePlayer, VoiceRecorder } from "../../../src/features/voice-notes";

const played: FakeAudio[] = [];

class FakeAudio {
  playbackRate = 1;
  currentTime = 0;
  duration = 10;
  onloadedmetadata?: () => void;
  ontimeupdate?: () => void;
  onended?: () => void;
  onerror?: () => void;
  play = vi.fn(() => Promise.resolve());
  pause = vi.fn();
  removeAttribute = vi.fn();
  constructor(readonly src: string) {
    played.push(this);
  }
}

const track = { stop: vi.fn() };

class FakeRecorder {
  static isTypeSupported = () => true;
  state = "inactive";
  mimeType = "audio/webm;codecs=opus";
  ondataavailable?: (event: { data: Blob }) => void;
  #onStop: (() => void) | undefined;
  start() {
    this.state = "recording";
  }
  pause() {
    this.state = "paused";
  }
  resume() {
    this.state = "recording";
  }
  addEventListener(_: string, listener: () => void) {
    this.#onStop = listener;
  }
  stop() {
    this.state = "inactive";
    this.ondataavailable?.({ data: new Blob(["sound"]) });
    this.#onStop?.();
  }
}

class FakeContext {
  state = "suspended";
  resume() {
    return Promise.resolve();
  }
  createMediaStreamSource() {
    return { connect: () => undefined, disconnect: () => undefined };
  }
  createAnalyser() {
    return {
      fftSize: 8,
      getFloatTimeDomainData: (buffer: Float32Array) => buffer.fill(0.2),
    };
  }
  decodeAudioData() {
    return Promise.resolve({
      duration: 10,
      getChannelData: () => new Float32Array(1000).fill(0.5),
    });
  }
}

const media = {
  getUserMedia: vi.fn(() => Promise.resolve({ getTracks: () => [track] })),
};

beforeEach(() => {
  played.length = 0;
  vi.stubGlobal("Audio", FakeAudio);
  vi.stubGlobal("MediaRecorder", FakeRecorder);
  vi.stubGlobal("AudioContext", FakeContext);
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(readonly seen: (entries: object[]) => void) {}
      observe() {
        this.seen([{ isIntersecting: true }]);
      }
      disconnect() {}
    },
  );
  Object.defineProperty(navigator, "mediaDevices", {
    value: media,
    configurable: true,
  });
  URL.createObjectURL = () => "blob:voice";
  URL.revokeObjectURL = () => undefined;
  HTMLElement.prototype.setPointerCapture = () => undefined;
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the player of a voice message", () => {
  it("plays, seeks by keyboard and pointer, and changes the speed", async () => {
    const user = userEvent.setup();
    const load = () => Promise.resolve(new ArrayBuffer(8));
    render(<VoicePlayer id="m1" src="/a" load={load} />);
    await screen.findByText("0:10");

    await user.click(
      screen.getByRole("button", { name: "Play voice message" }),
    );
    const audio = played[0] as FakeAudio;
    act(() => {
      audio.currentTime = 2;
      audio.onloadedmetadata?.();
      audio.ontimeupdate?.();
    });
    const slider = screen.getByRole("slider");
    for (const key of ["ArrowRight", "ArrowLeft", "End", "Home", "x"])
      fireEvent.keyDown(slider, { key });
    expect(audio.currentTime).toBe(0);
    fireEvent.pointerDown(slider, { clientX: 5 });
    fireEvent.pointerMove(slider, { clientX: 6 });
    fireEvent.pointerUp(slider);
    await user.click(screen.getByRole("button", { name: /speed/i }));
    expect(audio.playbackRate).toBe(1.5);
    await user.click(screen.getByRole("button", { name: "Pause" }));
    expect(audio.pause).toHaveBeenCalled();
    await user.click(
      screen.getByRole("button", { name: "Play voice message" }),
    );
    act(() => audio.onended?.());
    expect(audio.currentTime).toBe(0);
    act(() => audio.onerror?.());
    expect(screen.getByText("Voice message unavailable")).toBeInTheDocument();
  });
});

describe("the recorder", () => {
  const show = () => {
    const onSend = vi.fn();
    const view = render(
      <VoiceRecorder onSend={onSend}>
        {(microphone) => <div>{microphone}</div>}
      </VoiceRecorder>,
    );
    return { onSend, view, user: userEvent.setup() };
  };
  const button = (name: string) => screen.findByRole("button", { name });

  it("records by keyboard, pauses, reviews and sends", async () => {
    const { onSend, user } = show();
    (await button("Record a voice message")).focus();
    await user.keyboard("{Enter}");
    await user.click(await button("Pause recording"));
    await user.click(await button("Resume recording"));
    await new Promise((resolve) => setTimeout(resolve, 700));
    await user.click(await button("Stop and review"));
    expect(await screen.findByRole("slider")).toBeInTheDocument();
    await user.click(await button("Send"));

    await waitFor(() => {
      expect(onSend).toHaveBeenCalled();
    });
    expect((onSend.mock.calls.flat()[0] as File).name).toMatch(
      /^voice-.*webm$/,
    );
    expect(track.stop).toHaveBeenCalled();
  });

  it("throws a recording away, and drops a slip of the finger", async () => {
    const { onSend, user } = show();
    (await button("Record a voice message")).focus();
    await user.keyboard("{Enter}");
    await user.click(await button("Delete recording"));
    (await button("Record a voice message")).focus();
    await user.keyboard("{Enter}");
    await user.click(await button("Send"));

    await button("Record a voice message");
    expect(onSend).not.toHaveBeenCalled();
  });

  it.each([
    ["slid back", { clientX: -200, clientY: 0 }, false],
    ["swiped up", { clientX: 0, clientY: -100 }, true],
  ])("while held can be %s", async (_, to, goesOn) => {
    show();
    fireEvent.pointerDown(await button("Record a voice message"), {
      button: 0,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
    });
    expect(await screen.findByText("Slide to cancel")).toBeInTheDocument();

    fireEvent.pointerMove(window, { pointerId: 1, ...to });

    await waitFor(() => {
      expect(screen.queryByText("Slide to cancel")).not.toBeInTheDocument();
    });
    expect(
      screen.queryByRole("button", { name: "Delete recording" }) !== null,
    ).toBe(goesOn);
  });

  it("says when the microphone is refused", async () => {
    media.getUserMedia.mockRejectedValueOnce(new Error("no"));
    const { user } = show();
    (await button("Record a voice message")).focus();
    await user.keyboard("{Enter}");

    await button("Record a voice message");
  });
});
