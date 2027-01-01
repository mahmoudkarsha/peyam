import { externalStore } from "@/shared/live/external-store";
import { nextCall, type CallEvent, type CallState } from "../domain/call-state";
import { NO_MEDIA, type MediaView } from "../domain/media";

/** The one call of this tab, or none. */
export const callStore = externalStore<CallState | undefined>(undefined);

/** Its sound and pictures. */
export const mediaStore = externalStore<MediaView>(NO_MEDIA);

/** Tells the call that something happened. */
export function happened(event: CallEvent): void {
  callStore.set(nextCall(callStore.get(), event));
}

/** Changes a part of what is heard and seen. */
export function changeMedia(change: Partial<MediaView>): void {
  mediaStore.set({ ...mediaStore.get(), ...change });
}
