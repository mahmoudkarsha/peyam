import { expect, type Page } from "@playwright/test";
import { directChat, newGroup, openChat } from "./support/chats.ts";
import { test } from "./support/test.ts";

// A microphone that beeps and a camera with a moving picture, and nobody is asked for them.
test.use({
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});

/** The call over the whole page. */
const call = (page: Page) => page.getByRole("dialog");

/** Whether pictures of somebody else arrive: the camera of `name` is as wide as a picture, and its time goes on. */
async function expectPictureOf(page: Page, name: string): Promise<void> {
  const video = call(page)
    .getByLabel(/^Camera of/)
    .and(page.getByLabel(name));
  const moment = async () =>
    video.evaluate((element: HTMLVideoElement) =>
      element.videoWidth > 0 ? element.currentTime : 0,
    );
  await expect.poll(moment).toBeGreaterThan(0);
  const first = await moment();
  await expect.poll(moment).toBeGreaterThan(first);
}

test("two people call each other, and the call is among the past ones", async ({
  office: { owner, member },
}) => {
  const id = await directChat(owner.client, member.userId);
  await openChat(owner.page, id);
  await member.page.goto("/calls");

  await owner.page.getByRole("button", { name: "Video call" }).click();
  await expect(member.page.getByRole("alert")).toContainText("Rojda Owner");
  await member.page.getByRole("button", { name: "Accept" }).click();
  await expect(call(owner.page).getByRole("timer")).toBeVisible();
  await expect(call(member.page).getByRole("timer")).toBeVisible();
  await expectPictureOf(owner.page, "Mîrza Member");
  await expectPictureOf(member.page, "Rojda Owner");

  await call(owner.page)
    .getByRole("button", { name: "Leave the call" })
    .click();
  await expect(
    member.page.getByRole("region", { name: "Call with" }),
  ).toContainText("The call has ended");
  const past = member.page.getByRole("listitem").filter({ hasText: "Rojda" });
  await expect(past).toContainText("Video call");
});

test("a group calls through the media server", async ({
  office: { owner, member },
}) => {
  const id = await newGroup(owner.client, "Early shift", [member.userId]);
  await openChat(owner.page, id);
  await member.page.goto("/calls");

  await owner.page.getByRole("button", { name: "Video call" }).click();
  await member.page.getByRole("button", { name: "Accept" }).click();
  await expect(call(owner.page).getByRole("timer")).toBeVisible();
  await expect(call(member.page).getByRole("timer")).toBeVisible();
  await expectPictureOf(owner.page, "Mîrza Member");
  await expectPictureOf(member.page, "Rojda Owner");

  await call(owner.page)
    .getByRole("button", { name: "Leave the call" })
    .click();
  await call(member.page)
    .getByRole("button", { name: "Leave the call" })
    .click();
  const past = member.page.getByRole("listitem").filter({ hasText: "Early" });
  await expect(past).toContainText("Video call");
});
