import {
  ApiError,
  completeFileUpload,
  createFile,
  createFileUpload,
  type File as ApiFile,
} from "@/shared/http";

/** Above this a file doesn't go through the API, but to the storage itself (contract: `createFile`). */
const DIRECT_LIMIT = 20 * 1024 * 1024;

/** What is uploaded. */
export interface Content {
  blob: Blob;
  name: string;
  contentType: string;
}

interface Uploading {
  signal: AbortSignal;
  /** From 0 to 1. Only large files say it. */
  onProgress: (part: number) => void;
}

/** Sends a file for a message. It answers with the file, which may still have to pass the virus check. */
export async function uploadFile(
  { blob, name, contentType }: Content,
  { signal, onProgress }: Uploading,
): Promise<ApiFile> {
  if (blob.size <= DIRECT_LIMIT)
    return createFile(
      {
        purpose: "MESSAGE",
        file: new File([blob], name, { type: contentType }),
      },
      { signal },
    );
  const upload = await createFileUpload(
    { name, contentType, sizeBytes: blob.size },
    { signal },
  );
  await put(upload.uploadUrl, blob, contentType, { signal, onProgress });
  await completeFileUpload(upload.file.id, { signal });
  return upload.file;
}

/** `fetch` says nothing about what was sent, so this is an XMLHttpRequest. */
function put(
  url: string,
  blob: Blob,
  contentType: string,
  { signal, onProgress }: Uploading,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    const stop = () => {
      request.abort();
    };
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    };
    request.onload = () => {
      if (request.status < 300) resolve();
      else reject(new ApiError(request.status, "INTERNAL_ERROR"));
    };
    request.onerror = () => {
      reject(new ApiError(0, "NO_CONNECTION"));
    };
    request.onabort = () => {
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal.addEventListener("abort", stop, { once: true });
    request.open("PUT", url);
    request.setRequestHeader("Content-Type", contentType);
    request.send(blob);
  });
}
