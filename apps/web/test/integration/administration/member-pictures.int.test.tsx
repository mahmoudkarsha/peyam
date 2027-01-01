import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { administrationAnswers, member } from "../../support/administration";
import { openApp } from "../../support/open-app";
import { server } from "../../support/server";
import { asUser } from "../../support/world";

/** jsdom loads no picture, and an avatar shows one only once it is there. */
class LoadedImage extends EventTarget {
  complete = true;
  naturalWidth = 1;
  onload: (() => void) | null = null;
  set src(_: string) {
    queueMicrotask(() => {
      this.onload?.();
      this.dispatchEvent(new Event("load"));
    });
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the pictures in the list of members", () => {
  it("are shown", async () => {
    vi.stubGlobal("Image", LoadedImage);
    asUser();
    server.use(...administrationAnswers());
    server.use(
      http.get("*/v1/members", () =>
        HttpResponse.json({ items: [member({ pictureFileId: "picture-1" })] }),
      ),
    );
    openApp("/administration/members");
    await screen.findByText("Dilan Ferat");
    await waitFor(() => {
      expect(
        document.querySelector('img[src*="/files/picture-1/content"]'),
      ).not.toBeNull();
    });
  });
});
