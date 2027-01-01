import { Injectable } from "@nestjs/common";
import type { OpenPath } from "./open-paths.js";

/** A request to an address of the login library. */
export interface LoginPathRequest {
  readonly path: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: Readonly<Record<string, unknown>>;
  readonly query: Readonly<Record<string, unknown>>;
  readonly cookie: (name: string) => string | null;
  /** Who is logged in. Missing on the addresses that need no login, such as `/sign-in/email`. */
  readonly userId?: string;
  /** The login that the request came with. Missing when `userId` is. */
  readonly sessionId?: string;
  /** Whether they have to choose a password of their own now. */
  readonly hasTemporaryPassword?: boolean;
}

/** What the login library answers. */
export interface LoginPathAnswer {
  /** Whether the library did what was asked. */
  readonly isOk: boolean;
  /** What it answers, or the refusal. */
  readonly body: unknown;
  /** Gives the browser a cookie that scripts can't read. */
  readonly setCookie: (
    name: string,
    value: string,
    maxAgeSeconds: number,
  ) => void;
}

/** Sends the browser somewhere else, instead of letting the library answer. */
export interface Redirect {
  readonly redirectTo: string;
}

/** Runs before the library. Throws a `DomainError` to refuse the request. */
export type BeforePath = (
  request: LoginPathRequest,
) => Promise<Redirect | undefined>;

/** Runs after the library, also when it refused. */
export type AfterPath = (
  request: LoginPathRequest,
  answer: LoginPathAnswer,
) => Promise<void>;

/**
 * Lets features add their rules to the addresses of the login library, such as what a sign-up with an address that isn't proven gets. They
 * get plain values, so no feature knows the library (AUTHN-02b). Without a feature, only the checks of this folder count.
 */
@Injectable()
export class LoginPaths {
  private readonly beforeHooks = new Map<string, BeforePath[]>();
  private readonly afterHooks = new Map<string, AfterPath[]>();

  /** Called in `onModuleInit` of a feature. */
  before(path: OpenPath, hook: BeforePath): void {
    this.beforeHooks.set(path, [...(this.beforeHooks.get(path) ?? []), hook]);
  }

  /** Called in `onModuleInit` of a feature. */
  after(path: OpenPath, hook: AfterPath): void {
    this.afterHooks.set(path, [...(this.afterHooks.get(path) ?? []), hook]);
  }

  /** One after the other. The first one that sends the browser away is the last one. */
  async runBefore(request: LoginPathRequest): Promise<Redirect | undefined> {
    for (const hook of this.beforeHooks.get(request.path) ?? []) {
      // oxlint-disable-next-line no-await-in-loop -- a refusal stops the others
      const redirect = await hook(request);
      if (redirect !== undefined) return redirect;
    }
    return undefined;
  }

  async runAfter(
    request: LoginPathRequest,
    answer: LoginPathAnswer,
  ): Promise<void> {
    for (const hook of this.afterHooks.get(request.path) ?? [])
      // oxlint-disable-next-line no-await-in-loop -- in the order in which they were added
      await hook(request, answer);
  }
}
