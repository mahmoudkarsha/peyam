// The driver for the new version. It renames and rearranges, and never works anything out. What was decided to be
// different is in `new/decided.ts`, and nowhere else.
import { randomBytes } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { newestEmail } from "./mailpit.ts";
import { accountOf, me, membersOf, signIn, state } from "./new/account.ts";
import { daysPass } from "./new/backstage.ts";
import { callsOf, recordingsOf } from "./new/calls.ts";
import { conversationsOf, notificationsOf } from "./new/chat.ts";
import { NewDevice } from "./new/device.ts";
import { filesOf } from "./new/files.ts";
import { Session } from "./new/http.ts";
import { mediaServer } from "./new/media-server.ts";
import { operatorOf } from "./new/operator.ts";
import { codeOf } from "./new/second-step.ts";
import * as settings from "./new/settings.config.ts";
import { lower, notSaid } from "./new/shapes.ts";
import { Receiver } from "./push-receiver.ts";
import type * as W from "./world.ts";

const PASSWORD = "Passw0rd!same-as-before";
const unique = (): string => randomBytes(5).toString("hex");

type Known = Pick<W.Person, "name" | "email" | "password" | "organization">;

class NewWorld implements W.World {
  readonly mediaServer = mediaServer;
  readonly #open: { close: () => Promise<void> }[] = [];
  #operator: Promise<W.Operator> | undefined;
  readonly #readMail = new Set<string>();
  /** The owner of each organization of this test. */
  readonly #owners = new Map<string, Session>();
  /** The IDs that the new version gave to registrations for push messages, and to recordings. */
  readonly #pushIds = new Map<string, string>();
  readonly #recordingIds = new Map<string, string>();
  #turn = 0;

  operatorAs(person: W.Person): W.Operator {
    const { session } = person as W.Person & { session: Session };
    return operatorOf(session, (id) => this.#owners.get(id));
  }

  /** People are spread over the copies of the API. Their live connection is at the other one (`new-stack/start.sh`). */
  #session(device: "browser" | "phone" = "browser", origin?: string): Session {
    this.#turn += 1;
    const { APIS } = settings;
    return new Session(APIS[this.#turn % APIS.length] ?? "", device, origin);
  }

  operator(): Promise<W.Operator> {
    this.#operator ??= (async () => {
      const { email, password, secret } = settings.OPERATOR;
      const session = this.#session("browser", settings.CONSOLE_ORIGIN);
      await session.call("POST", "/api/auth/sign-in/email", {
        email,
        password,
      });
      const code = codeOf(secret);
      await session.call("POST", "/api/auth/two-factor/verify-totp", { code });
      return operatorOf(session, (id) => this.#owners.get(id));
    })();
    return this.#operator;
  }

  async #signedIn(
    session: Session,
    who: Known,
  ): Promise<W.Person & { session: Session }> {
    await signIn(session, who.email, who.password);
    const { person } = await me(session);
    return {
      id: person,
      ...who,
      // Not part of the language: `operatorAs` needs it.
      session,
      connect: async () => {
        const device = await NewDevice.open(session);
        this.#open.push({ close: () => device.disconnect() });
        return device;
      },
      ...accountOf(session),
      ...membersOf(session),
      ...conversationsOf(session),
      ...filesOf(session),
      ...notificationsOf(session, this.#pushIds),
      ...callsOf(session),
      ...recordingsOf(session, this.#recordingIds),
    };
  }

  async organization(name = "Acme") {
    const slug = `${name.toLowerCase()}-${unique()}`;
    const ownerEmail = `owner-${slug}@example.test`;
    const ownerName = `Owner of ${slug}`;
    const operator = await this.operator();
    const created = await operator.createCustomer({
      name: `${name} ${slug}`,
      slug,
      ownerEmail,
      ownerName,
    });
    const { link } = await this.email(ownerEmail, { link: "password" });
    await this.stranger().choosePassword(link, PASSWORD);
    const session = this.#session();
    const owner = await this.#signedIn(session, {
      name: ownerName,
      email: ownerEmail,
      password: PASSWORD,
      organization: created.id,
    });
    this.#owners.set(created.id, session);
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
    await this.stranger().register(link, who.name, PASSWORD);
    // Registering doesn't sign in any more.
    return this.#signedIn(this.#session(), {
      ...who,
      organization: owner.organization,
    });
  }

  signIn(
    person: W.Person,
    device: "browser" | "phone" = "browser",
  ): Promise<W.Person> {
    const { name, email, password, organization } = person;
    return this.#signedIn(this.#session(device), {
      name,
      email,
      password,
      organization,
    });
  }

  stranger(): W.Stranger {
    return strangerWith(this.#session());
  }

  async email(
    to: string,
    about: Parameters<W.World["email"]>[1],
  ): Promise<W.Email> {
    const paths = { invitation: "/invite/", password: "reset-password" };
    const path = about.link === undefined ? undefined : paths[about.link];
    const found = await newestEmail(settings.MAILPIT, to, {
      taken: this.#readMail,
      ...(path === undefined ? {} : { path }),
      ...(about.word === undefined ? {} : { word: about.word }),
      ...(about.since === undefined ? {} : { since: about.since }),
    });
    if (about.link === undefined) return found;
    const link = new URL(found.link);
    const [last = ""] = link.pathname.split("/").slice(-1);
    return { ...found, link: link.searchParams.get("token") ?? last };
  }

  async pushReceiver(): Promise<W.PushReceiver> {
    const receiver = await new Receiver().open();
    this.#open.push({ close: () => receiver.close() });
    const wrapper = {
      receiver,
      next: async () => {
        type Said = {
          title: string;
          body: string;
          data: { conversationId: string };
        };
        const { title, body, data } = (await receiver.next()) as Said;
        return { title, body, conversation: data.conversationId };
      },
      nothing: async () => {
        await sleep(1500);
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

function strangerWith(session: Session): W.Stranger {
  const post = async (path: string, body: unknown) => {
    await session.call("POST", path, body);
  };
  return {
    me: () => me(session),
    signIn: (email, password) => signIn(session, email, password),
    signUp: (email, password) =>
      post("/api/auth/sign-up/email", { email, password, name: "Somebody" }),
    askForNewPassword: (email) =>
      post("/api/auth/request-password-reset", {
        email,
        redirectTo: `${settings.ORIGIN}/reset-password`,
      }),
    choosePassword: (token, newPassword) =>
      post("/api/auth/reset-password", { newPassword, token }),
    lookAtInvitation: (token) => inspected(session, token),
    register: (token, name, password) =>
      post("/v1/organization-invitations/sign-up", {
        token,
        name,
        password,
        locale: "ku",
      }),
    connect: async () => {
      await (await NewDevice.open(session)).disconnect();
    },
    health: async () => {
      const live = await session.raw("GET", "/health/live");
      const ready = await session.raw("GET", "/health/ready");
      return { live: live.status === 200, ready: ready.status === 200 };
    },
  };
}

async function inspected(
  session: Session,
  token: string,
): Promise<W.Invitation> {
  type Inspected = {
    organizationName: string;
    email: string;
    role: "ADMIN" | "MEMBER";
    status: string;
    expiresAt: string;
    accountExists: boolean;
  };
  const said = await session.call<Inspected>(
    "POST",
    "/v1/organization-invitations/inspect",
    { token },
  );
  return {
    id: notSaid,
    email: said.email,
    organizationName: said.organizationName,
    role: lower(said.role),
    state: state(said.status),
    expiresAt: said.expiresAt,
    hasAccount: said.accountExists,
  };
}

/** The new version of the product. */
export const newVersion = (): W.World => new NewWorld();
