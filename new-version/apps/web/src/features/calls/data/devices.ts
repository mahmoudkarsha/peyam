import { externalStore } from "@/shared/live/external-store";

/** A microphone, a camera or a loudspeaker. */
export type DeviceKind = "microphone" | "camera" | "speaker";

/** One device that can be chosen. */
export interface Device {
  id: string;
  /** Empty before the person allowed a device of this kind. */
  label: string;
}

const KINDS: Readonly<Record<MediaDeviceKind, DeviceKind>> = {
  audioinput: "microphone",
  videoinput: "camera",
  audiooutput: "speaker",
};

/** What was chosen in this tab. Nothing keeps it: the usual choice is the one of the computer. */
export const chosenDevices = externalStore<
  Readonly<Partial<Record<DeviceKind, string>>>
>({});

/** Every device that can be chosen now. Loudspeakers only where the browser lets a page choose one. */
export async function listDevices(): Promise<Record<DeviceKind, Device[]>> {
  const found: Record<DeviceKind, Device[]> = {
    microphone: [],
    camera: [],
    speaker: [],
  };
  const devices = navigator.mediaDevices as MediaDevices | undefined;
  for (const { kind, deviceId, label } of (await devices?.enumerateDevices()) ??
    [])
    // Without an ID it is only said that there is one.
    if (deviceId !== "") found[KINDS[kind]].push({ id: deviceId, label });
  if (!("setSinkId" in HTMLMediaElement.prototype)) found.speaker = [];
  return found;
}
