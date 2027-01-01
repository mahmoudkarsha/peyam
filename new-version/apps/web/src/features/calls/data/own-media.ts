import { codeOfRefusal } from "./refusals";
import type { Source } from "../domain/call";
import { isRunning } from "../domain/call-state";
import { MediaProblem, problemOf } from "../domain/media-problem";
import { chosenDevices, type DeviceKind } from "./devices";
import { pictureOf } from "./picture";
import { currentRun, tellScreen, type Run } from "./run";
import { callStore, changeMedia, mediaStore } from "./stores";

/**
 * Opens a device for the call, without sending it yet. The one that was chosen may be gone: then the usual one.
 *
 * @throws MediaProblem
 */
export async function openDevice(
  run: Run,
  source: "MICROPHONE" | "CAMERA",
): Promise<MediaStreamTrack> {
  const { microphone, camera } = chosenDevices.get();
  const wanted = source === "MICROPHONE" ? microphone : camera;
  let track: MediaStreamTrack;
  try {
    track = await run.media.open(source, { deviceId: wanted });
  } catch (error) {
    const isGone = error instanceof MediaProblem && error.trouble === "MISSING";
    if (wanted === undefined || !isGone) throw error;
    track = await run.media.open(source);
  }
  changeMedia(
    source === "MICROPHONE"
      ? { microphone: true }
      : { camera: pictureOf(track) },
  );
  return track;
}

/** Shows why a device doesn't work. That the person changed their mind is no problem. */
export function showProblem(source: Source, error: unknown): void {
  const { trouble } = problemOf(source, error);
  if (trouble !== "CANCELLED") changeMedia({ problem: { source, trouble } });
}

const OFF = {
  MICROPHONE: { microphone: false },
  CAMERA: { camera: undefined },
  SCREEN: { screen: undefined },
} as const;

/** One after the other: two quick clicks would overtake each other. */
async function change(
  source: Source,
  work: (run: Run) => Promise<void>,
): Promise<void> {
  const run = currentRun();
  if (!run || !isRunning(callStore.get())) return;
  if (mediaStore.get().opening !== undefined) return;
  changeMedia({
    opening: source,
    problem: undefined,
    refusal: undefined,
    switchedOff: undefined,
  });
  try {
    await work(run);
  } catch (error) {
    if (run.isOver) return;
    run.media.close(source);
    changeMedia(OFF[source]);
    if (source === "SCREEN") {
      // Half of it may be on its way already: the picture, or its sound.
      void run.link?.send(source, undefined).catch(() => undefined);
      void tellScreen(false).catch(() => undefined);
    }
    const code = codeOfRefusal(error);
    if (code === undefined) showProblem(source, error);
    else changeMedia({ refusal: code });
  } finally {
    if (!run.isOver) changeMedia({ opening: undefined });
  }
}

/** Mutes the microphone, or switches it on. */
export function toggleMicrophone(): Promise<void> {
  return change("MICROPHONE", async (run) => {
    const isOn = !mediaStore.get().microphone;
    const track = run.media.get("MICROPHONE");
    if (isOn && !track) {
      await run.link?.send("MICROPHONE", await openDevice(run, "MICROPHONE"));
      return;
    }
    // Quiet first, whatever the connection answers.
    if (!isOn) changeMedia(OFF.MICROPHONE);
    if (track) track.enabled = isOn;
    await run.link?.setMicrophone(isOn);
    if (isOn) changeMedia({ microphone: true });
  });
}

/** Switches the camera on or off. Off means closed: its light goes out. */
export function toggleCamera(): Promise<void> {
  return change("CAMERA", async (run) => {
    if (mediaStore.get().camera) {
      run.media.close("CAMERA");
      changeMedia(OFF.CAMERA);
      await run.link?.send("CAMERA", undefined);
      return;
    }
    await run.link?.send("CAMERA", await openDevice(run, "CAMERA"));
  });
}

/** Shares the screen or a window that the person picks in the browser, or stops. */
export function toggleScreen(): Promise<void> {
  return mediaStore.get().screen ? stopScreen() : change("SCREEN", share);
}

async function share(run: Run): Promise<void> {
  // Between two browsers there is a place for one sound only, and that is the voice.
  const withSound = callStore.get()?.route === "MEDIA_SERVER";
  const track = await run.media.open("SCREEN", { withSound });
  const sound = run.media.screenSound();
  // Asked before anything is sent: the organization may not allow it.
  await tellScreen(true);
  await run.link?.send("SCREEN", track, sound);
  changeMedia({
    screen: { ...pictureOf(track), hasSound: sound !== undefined },
  });
}

/** Stops sharing, also when somebody else's screen took its place. */
export async function stopScreen(): Promise<void> {
  const run = currentRun();
  if (!run) return;
  run.media.close("SCREEN");
  changeMedia(OFF.SCREEN);
  await run.link?.send("SCREEN", undefined).catch(() => undefined);
  await tellScreen(false).catch(() => undefined);
}

/** Takes another device from now on, also in the running call. */
export async function chooseDevice(
  kind: DeviceKind,
  deviceId: string,
): Promise<void> {
  chosenDevices.set({ ...chosenDevices.get(), [kind]: deviceId });
  const run = currentRun();
  if (!run) return;
  if (kind === "speaker") {
    await run.speakers.useDevice(deviceId);
    return;
  }
  const source = kind === "microphone" ? "MICROPHONE" : "CAMERA";
  // What is off opens with the new device when it is switched on.
  const isOn = mediaStore.get()[kind];
  if (!isOn) {
    run.media.close(source);
    await run.link?.send(source, undefined).catch(() => undefined);
    return;
  }
  await change(source, async () => {
    await run.link?.send(source, await openDevice(run, source));
  });
}

/** Plays the sound that the browser held back until somebody pressed something. */
export function unlockSound(): void {
  currentRun()?.speakers.unlock();
}
