import { createServer, type Server, type Socket } from "node:net";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HttpCallError } from "@/shared/http-calls/http-call-error.js";
import { SmtpMail } from "./smtp-mail.js";

const EMAIL = {
  to: "somebody@example.test",
  subject: "Hello",
  text: "Hello",
  html: "<p>Hello</p>",
};

/** A mail server without encryption. It keeps the first word of every line that it hears. */
class PlainServer {
  readonly heard: string[] = [];
  private constructor(
    private readonly server: Server,
    readonly port: number,
  ) {}

  static async start(answers: Readonly<Record<string, string>> = {}) {
    const server = createServer();
    await new Promise<void>((ready) => {
      server.listen(0, "127.0.0.1", ready);
    });
    const { port } = server.address() as AddressInfo;
    const plain = new PlainServer(server, port);
    server.on("connection", (socket) => {
      plain.talk(socket, answers);
    });
    return plain;
  }

  stop(): void {
    this.server.close();
  }

  private talk(
    socket: Socket,
    answers: Readonly<Record<string, string>>,
  ): void {
    let isInEmail = false;
    socket.write("220 ready\r\n");
    socket.on("data", (data) => {
      for (const line of data.toString().split("\r\n").filter(Boolean)) {
        if (isInEmail && line !== ".") continue;
        const word = line.split(" ", 1)[0] ?? "";
        this.heard.push(word);
        isInEmail = word === "DATA";
        socket.write(
          `${answers[word] ?? (isInEmail ? "354 go" : "250 ok")}\r\n`,
        );
      }
    });
  }
}

let server: PlainServer | undefined;
afterEach(() => {
  server?.stop();
});

const mailServer = (more: object) => ({
  host: "127.0.0.1",
  port: server?.port ?? 1,
  sender: "Peyam <hello@example.test>",
  isFromConsole: false,
  ...more,
});
const toLocal = vi.fn(async () =>
  Promise.resolve([{ address: "127.0.0.1", family: 4 }]),
);

describe("the mail catcher of a developer's computer", () => {
  it("may be in our own network, and without encryption when it has no login", async () => {
    server = await PlainServer.start();

    await new SmtpMail(false).send(mailServer({}), EMAIL);

    expect(server.heard).toContain("DATA");
  });

  it("never hears a password without encryption", async () => {
    server = await PlainServer.start();
    const withLogin = mailServer({ user: "mailer", password: "secret" });

    const sending = new SmtpMail(false).send(withLogin, EMAIL);

    await expect(sending).rejects.toMatchObject({ problem: "NO_ENCRYPTION" });
    expect(server.heard).not.toContain("AUTH");
  });
});

describe("a mail server of the console", () => {
  it.each(["127.0.0.1", "10.1.2.3", "::1"])(
    "is never one of our own network: %s",
    async (host) => {
      server = await PlainServer.start();

      const sending = new SmtpMail(false).send(
        mailServer({ host, isFromConsole: true }),
        EMAIL,
      );

      await expect(sending).rejects.toMatchObject({
        problem: "HOST_NOT_ALLOWED",
      });
      expect(server.heard).toEqual([]);
    },
  );

  it("is looked up again for each email, so that a name can't move into our network later", async () => {
    const find = vi.fn(async () =>
      Promise.reject(new HttpCallError("URL_NOT_ALLOWED", "private")),
    );
    const mail = new SmtpMail(false, find);
    const moved = mailServer({ host: "mail.example.com", isFromConsole: true });

    await expect(mail.send(moved, EMAIL)).rejects.toMatchObject({
      problem: "HOST_NOT_ALLOWED",
    });
    await expect(mail.send(moved, EMAIL)).rejects.toThrow("HOST_NOT_ALLOWED");
    expect(find).toHaveBeenCalledTimes(2);
  });

  it("gets nothing without encryption, also when it has no login", async () => {
    server = await PlainServer.start();
    const plain = mailServer({ host: "mail.example.com", isFromConsole: true });

    const sending = new SmtpMail(false, toLocal).send(plain, EMAIL);

    await expect(sending).rejects.toMatchObject({ problem: "NO_ENCRYPTION" });
    expect(toLocal).toHaveBeenCalledWith("mail.example.com");
    expect(server.heard).not.toContain("MAIL");
  });

  it("may be anywhere on a developer's computer", async () => {
    server = await PlainServer.start();

    await new SmtpMail(true).send(mailServer({ isFromConsole: true }), EMAIL);

    expect(server.heard).toContain("DATA");
  });
});

describe("what went wrong", () => {
  it("is said without the words of the server", async () => {
    server = await PlainServer.start({
      MAIL: "550 somebody@example.test is on our list",
    });

    const error = await new SmtpMail(false)
      .send(mailServer({}), EMAIL)
      .catch((failure: unknown) => failure);

    expect(error).toMatchObject({
      problem: "SENDER_REFUSED",
      isWorthRepeating: false,
    });
    expect(String(error)).not.toContain("somebody");
  });

  it("is no connection when nobody listens there", async () => {
    const sending = new SmtpMail(false).send(mailServer({ port: 1 }), EMAIL);

    await expect(sending).rejects.toMatchObject({ problem: "NO_CONNECTION" });
  });

  it("is an unknown host when the name has no address", async () => {
    const mail = new SmtpMail(false, async () => Promise.resolve([]));
    const unknown = mailServer({ host: "nobody.example", isFromConsole: true });

    await expect(mail.send(unknown, EMAIL)).rejects.toMatchObject({
      problem: "HOST_NOT_FOUND",
    });
  });
});
