import { apiUrl, getGetFileContentUrl } from "@/shared/http";
import type { Picture } from "../domain/media";

/** A track as a picture that an element can show. */
export function pictureOf(track: MediaStreamTrack): Picture {
  return {
    id: track.id,
    attach(element) {
      element.srcObject = new MediaStream([track]);
      return () => {
        element.srcObject = null;
      };
    },
  };
}

/** The address of somebody's picture, which fits into `src`. */
export function avatarUrl(fileId: string | undefined): string | undefined {
  if (fileId === undefined) return undefined;
  return new URL(getGetFileContentUrl(fileId, { size: "SMALL" }), apiUrl())
    .href;
}
