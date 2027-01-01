import { afterEach, describe, expect, it, vi } from "vitest";
import { uploadFile } from "../../../src/features/messages/data/upload";
import * as api from "../../../src/shared/http";

vi.mock("../../../src/shared/http", async (original) => ({
  ...(await original<typeof api>()),
  createFile: vi.fn(),
  createFileUpload: vi.fn(),
  completeFileUpload: vi.fn(),
}));

const file = { id: "f1", name: "a.bin" };
const signal = () => new AbortController().signal;

/** A request whose end the test chooses. */
function aRequest(end: "load" | "error" | "abort", status = 200) {
  const headers: string[] = [];
  class Request {
    upload: { onprogress?: (event: object) => void } = {};
    status = status;
    onload?: () => void;
    onerror?: () => void;
    onabort?: () => void;
    open() {}
    setRequestHeader(name: string, value: string) {
      headers.push(`${name}: ${value}`);
    }
    abort() {}
    send() {
      this.upload.onprogress?.({ lengthComputable: true, loaded: 1, total: 2 });
      this[`on${end}`]?.();
    }
  }
  vi.stubGlobal("XMLHttpRequest", Request);
  return headers;
}

const large = { blob: { size: 30 * 1024 * 1024 } as Blob, name: "a.bin" };
const send = (onProgress = vi.fn()) =>
  uploadFile(
    { ...large, contentType: "video/mp4" },
    { signal: signal(), onProgress },
  );

afterEach(() => {
  vi.unstubAllGlobals();
  vi.mocked(api.createFileUpload).mockResolvedValue({
    file,
    uploadUrl: "https://storage.test/put",
  } as never);
});

describe("the upload of a file", () => {
  it("sends a small one through the API", async () => {
    vi.mocked(api.createFile).mockResolvedValue(file as never);
    const blob = new Blob(["abc"]);

    await expect(
      uploadFile(
        { blob, name: "a.txt", contentType: "text/plain" },
        { signal: signal(), onProgress: vi.fn() },
      ),
    ).resolves.toBe(file);
  });

  it("sends a large one to the storage, says how far it is, and completes it", async () => {
    vi.mocked(api.createFileUpload).mockResolvedValue({
      file,
      uploadUrl: "https://storage.test/put",
    } as never);
    const headers = aRequest("load");
    const onProgress = vi.fn();

    await expect(send(onProgress)).resolves.toBe(file);

    expect(onProgress).toHaveBeenCalledWith(0.5);
    expect(headers).toEqual(["Content-Type: video/mp4"]);
    expect(api.completeFileUpload).toHaveBeenCalledWith(
      "f1",
      expect.anything(),
    );
  });

  it("fails when the storage refuses, can't be reached or it is stopped", async () => {
    aRequest("load", 500);
    await expect(send()).rejects.toMatchObject({ code: "INTERNAL_ERROR" });
    aRequest("error");
    await expect(send()).rejects.toMatchObject({ code: "NO_CONNECTION" });
    aRequest("abort");
    await expect(send()).rejects.toMatchObject({ name: "AbortError" });
  });
});
