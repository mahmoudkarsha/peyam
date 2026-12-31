// The driver for the old version. It renames and rearranges, and never works anything out. Deleted with it.
import { randomBytes } from "node:crypto";
import { newestEmail } from "./mailpit.ts";
import { Receiver } from "./push-receiver.ts";
import { accountOf, membersOf } from "./old/account.ts";
import { daysPass } from "./old/backstage.ts";
import { callsOf, joined, recordingsOf } from "./old/calls.ts";
import { conversationsOf, filesOf, notificationsOf } from "./old/chat.ts";
import { OldDevice } from "./old/device.ts";
import { Session } from "./old/http.ts";
import { mediaServer } from "./old/media-server.ts";
import { operatorOf } from "./old/operator.ts";
import { APIS, MAILPIT, OPERATOR, ORIGIN } from "./old/settings.config.ts";
import type * as W from "./world.ts";

const PASSWORD = "Passw0rd!same-as-before";
const unique = (): string => randomBytes(5).toString("hex");

class OldWorld implements W.World {
  readonly mediaServer = mediaServer;
  readonly #open: { close: () => Promise<void> }[] = [];
  #operator: Promise<W.Operator> | undefined;
  readonly #readMail = new Set<string>();
  #turn = 0;

  operatorAs(person: W.Person): W.Operator {
    return operatorOf((person as W.Person & { session: Session }).session);
  }

  /** People are spread over the copies of the API, so that every live message crosses them. */
  #session(device: "browser" | "phone" = "browser"): Session {
    this.#turn += 1;
    return new Session(APIS[this.#turn % APIS.length] ?? "", device);
  }

  operator(): Promise<W.Operator> {
    this.#operator ??= (async () => {
      const session = this.#session();
      await session.call("POST", "/api/auth/sign-in/email", OPERATOR);
      return operatorOf(session);
    })();
    return this.#operator;
  }

  async #signedIn(
    session: Session,
    who: {
      name: string;
      email: string;
      password: string;
      organization: string;
    },
  ): Promise<W.Person & { session: Session }> {
    const account = accountOf(session);
    const { person } = await account.me();
    return {
      id: person,
      ...who,
      // Not part of the language: `operatorAs` needs it.
      session,
      connect: async () => {
        const device = new OldDevice(session, joined);
        this.#open.push({ close: () => device.disconnect() });
        return device.open(person);
      },
      ...account,
      ...membersOf(session),
      ...conversationsOf(session),
      ...filesOf(session),
      ...notificationsOf(session),
      ...callsOf(session),
      ...recordingsOf(session),
    };
  }

  async organization(name = "Acme") {
    const slug = `${name.toLowerCase()}-${unique()}`;
    const ownerEmail = `owner-${slug}@example.test`;
    const operator = await this.operator();
    const created = await operator.createCustomer({
      name: `${name} ${slug}`,
      slug,
      ownerEmail,
      ownerName: `Owner of ${slug}`,
    });
    const { link } = await this.email(ownerEmail, { link: "password" });
    const stranger = this.stranger();
    await stranger.choosePassword(link, PASSWORD);
    const session = this.#session();
    await session.call("POST", "/api/auth/sign-in/email", {
      email: ownerEmail,
      password: PASSWORD,
    });
    const owner = await this.#signedIn(session, {
      name: `Owner of ${slug}`,
      email: ownerEmail,
      password: PASSWORD,
      organization: created.id,
    });
    return { id: created.id, name: created.name, slug, owner };
  }

  async member(
    owner: W.Person,
    role: "admin" | "member" = "member",
  ): Promise<W.Person> {
    const tag = unique();
    const who = {
      name: `Member ${tag}`,
      email: `member-${tag}@example.test`,
      password: PASSWORD,
    };
    await owner.invite(who.email, role);
    const { link } = await this.email(who.email, { link: "invitation" });
    const session = this.#session();
    await session.call("POST", `/api/invitations/${link}/register`, {
      name: who.name,
      password: PASSWORD,
    });
    return this.#signedIn(session, {
      ...who,
      organization: owner.organization,
    });
  }

  async signIn(
    person: W.Person,
    device: "browser" | "phone" = "browser",
  ): Promise<W.Person> {
    const session = this.#session(device);
    const { name, email, password, organization } = person;
    await session.call("POST", "/api/auth/sign-in/email", { email, password });
    return this.#signedIn(session, { name, email, password, organization });
  }

  stranger(): W.Stranger {
    const session = this.#session();
    const post = async (path: string, body: unknown) => {
      await session.call("POST", path, body);
    };
    return {
      me: () => accountOf(session).me(),
      signIn: (email, password) =>
        post("/api/auth/sign-in/email", { email, password }),
      signUp: (email, password) =>
        post("/api/auth/sign-up/email", { email, password, name: "Somebody" }),
      askForNewPassword: (email) =>
        post("/api/auth/request-password-reset", {
          email,
          redirectTo: `${ORIGIN}/reset-password`,
        }),
      choosePassword: (token, newPassword) =>
        post("/api/auth/reset-password", { newPassword, token }),
      lookAtInvitation: async (link) => {
        type Old = Omit<
          W.Invitation,
          "organizationName" | "state" | "hasAccount"
        > & {
          orgName: string;
          status: W.Invitation["state"];
          userExists: boolean;
        };
        const old = await session.call<Old>("GET", `/api/invitations/${link}`);
        const { orgName, status, userExists, ...rest } = old;
        return {
          ...rest,
          organizationName: orgName,
          state: status,
          hasAccount: userExists,
        };
      },
      register: (link, name, password) =>
        post(`/api/invitations/${link}/register`, { name, password }),
      connect: async () => {
        await new OldDevice(session, joined).open("");
      },
      health: async () => {
        const live = await session.raw("GET", "/api/health/live");
        const ready = await session.raw("GET", "/api/health/ready");
        return { live: live.status === 200, ready: ready.status === 200 };
      },
    };
  }

  async email(
    to: string,
    about: Parameters<W.World["email"]>[1],
  ): Promise<W.Email> {
    const paths = { invitation: "/invite/", password: "reset-password" };
    const path = about.link === undefined ? undefined : paths[about.link];
    const found = await newestEmail(MAILPIT, to, {
      taken: this.#readMail,
      ...(path === undefined ? {} : { path }),
      ...(about.word === undefined ? {} : { word: about.word }),
      ...(about.since === undefined ? {} : { since: about.since }),
    });
    if (about.link === undefined) return found;
    const [secret = ""] = new URL(found.link).pathname.split("/").slice(-1);
    return { ...found, link: secret };
  }

  async pushReceiver(): Promise<W.PushReceiver> {
    const receiver = await new Receiver().open();
    this.#open.push({ close: () => receiver.close() });
    const wrapper = {
      receiver,
      next: async () => {
        type Old = {
          title: string;
          body: string;
          data: { conversationId: string };
        };
        const old = (await receiver.next()) as Old;
        return {
          title: old.title,
          body: old.body,
          conversation: old.data.conversationId,
        };
      },
      nothing: async () => {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        if (receiver.count() > 0) throw new Error("a push message arrived");
      },
      close: () => receiver.close(),
    };
    return wrapper;
  }

  daysPassFor(call: string, days: number): Promise<void> {
    return daysPass(call, days);
  }

  async close(): Promise<void> {
    await Promise.all(this.#open.splice(0).map((open) => open.close()));
  }
}

/** The old version of the product. */
export const oldVersion = (): W.World => new OldWorld();
