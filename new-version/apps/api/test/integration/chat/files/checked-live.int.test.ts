import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { EICAR, pdf, sent } from "../../../support/chat/files.js";
import { connect } from "../../../support/live/live-client.js";
import { type LiveApp, startLiveApp } from "../../../support/live/live-app.js";

let test: LiveApp;
beforeAll(async () => {
  test = await startLiveApp();
});
afterAll(async () => test.app.close());

describe("FILE_CHECKED", () => {
  it.each([
    { what: "a clean file", content: pdf(), name: "a.pdf", status: "READY" },
    { what: "a virus", content: EICAR, name: "a.txt", status: "REJECTED" },
  ])("tells who sent $what, and nobody else", async (sending) => {
    const { content, name, status } = sending;
    const mia = await test.people.member("member");
    const tom = await test.people.member("owner", mia);
    const [hers, his] = [
      await connect(test.address, mia),
      await connect(test.address, tom),
    ];

    const { id } = await sent(mia, content, { name });

    const [said] = await hers.hears("FILE_CHECKED");
    expect(said).toMatchObject({ file: { id, name, status } });
    // Neither the name that the scanner gives a virus, nor a link.
    expect(JSON.stringify(said)).not.toMatch(/eicar|signature|https?:/i);
    expect(his.of("FILE_CHECKED")).toEqual([]);
    hers.leave();
    his.leave();
  });
});
