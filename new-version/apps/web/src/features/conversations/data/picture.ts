import { apiUrl, getGetFileContentUrl, type PictureSize } from "@/shared/http";

/** The fixed address of a file's content, which fits into `src`. The browser sends the login cookie along. */
export function contentUrl(fileId: string, size?: PictureSize): string {
  return new URL(
    getGetFileContentUrl(fileId, size === undefined ? {} : { size }),
    apiUrl(),
  ).href;
}
