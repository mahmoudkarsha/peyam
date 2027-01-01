import { Injectable, Logger } from "@nestjs/common";
import {
  BrokenCircuitError,
  bulkhead,
  BulkheadRejectedError,
  circuitBreaker,
  ConsecutiveBreaker,
  handleAll,
  wrap,
} from "cockatiel";
import type { FirebaseAccount } from "@/shared/push-keys/firebase-account.js";
import { PhonePush } from "../../../application/ports/push-channel.js";
import { type Delivery, deliveryOfStatus } from "../../../domain/delivery.js";
import type { PushNotice } from "../../../domain/push-notice.js";
import type { PushRegistration } from "../../../domain/push-registration.js";
import { AccessToken, AccessTokenError } from "./access-token.js";
import { firebaseMessage } from "./firebase-message.js";

const FIREBASE = "https://fcm.googleapis.com";
/** For each request (DES-CALL-01). */
const TIMEOUT_MS = 5000;
/** At the same time, and waiting for a place (DES-CALL-04). */
const AT_ONCE = 20;
const WAITING = 2000;
/** After so many failures in a row nobody asks for a while (DES-CALL-03). */
const FAILURES = 5;
const PAUSE_MS = 10_000;

/** What {@link FirebasePush} works with. */
export interface FirebasePushOptions {
  /** Without it, it is off. */
  readonly account?: FirebaseAccount | undefined;
  /** Another server in tests. */
  readonly baseUrl?: string;
  readonly timeoutMs?: number;
}

/** Firebase can't work at the moment. It counts for the circuit breaker, and the notification is worth another try. */
class FirebaseAwayError extends Error {
  constructor(readonly status: number) {
    super(`Firebase answered with status ${String(status)}`);
    this.name = "FirebaseAwayError";
  }
}

/** What Firebase says in an error. */
interface FirebaseProblem {
  readonly error?: {
    readonly details?: readonly { readonly errorCode?: string }[];
  };
}

/** Sends to the apps on phones, with the HTTP v1 of Firebase. Google brings it to Android, and gives it to Apple for iOS. */
@Injectable()
export class FirebasePush extends PhonePush {
  private readonly logger = new Logger(FirebasePush.name);
  private readonly token: AccessToken | undefined;
  private readonly guarded = wrap(
    bulkhead(AT_ONCE, WAITING),
    circuitBreaker(handleAll, {
      halfOpenAfter: PAUSE_MS,
      breaker: new ConsecutiveBreaker(FAILURES),
    }),
  );

  constructor(private readonly options: FirebasePushOptions) {
    super();
    const { account } = options;
    this.token = account && new AccessToken(account, this.timeoutMs);
  }

  get isOn(): boolean {
    return this.token !== undefined;
  }

  async send(
    registration: PushRegistration,
    notice: PushNotice,
  ): Promise<Delivery> {
    const { account } = this.options;
    const { token } = this;
    if (account === undefined || token === undefined) return "REFUSED";
    const body = JSON.stringify({
      message: firebaseMessage(registration, notice),
    });
    try {
      return await this.guarded.execute(async () =>
        this.post(account.projectId, token, body),
      );
    } catch (error) {
      this.logger.warn(
        { reason: reasonOf(error) },
        "Firebase can't be reached",
      );
      return "LATER";
    }
  }

  private get timeoutMs(): number {
    return this.options.timeoutMs ?? TIMEOUT_MS;
  }

  /** @throws FirebaseAwayError, AccessTokenError, or the error of `fetch`. */
  private async post(
    projectId: string,
    token: AccessToken,
    body: string,
  ): Promise<Delivery> {
    const response = await fetch(
      `${this.options.baseUrl ?? FIREBASE}/v1/projects/${encodeURIComponent(projectId)}/messages:send`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${await token.get()}`,
          "Content-Type": "application/json",
        },
        body,
        redirect: "error",
        signal: AbortSignal.timeout(this.timeoutMs),
      },
    );
    const { status } = response;
    if (response.ok) {
      await response.body?.cancel();
      return "SENT";
    }
    const code = codeIn(await response.text());
    if (code === "UNREGISTERED" || code === "SENDER_ID_MISMATCH") return "GONE";
    // The token of Google ended early: the next try asks for a new one.
    if (status === 401) token.forget();
    if (status === 401 || deliveryOfStatus(status) === "LATER")
      throw new FirebaseAwayError(status);
    this.logger.warn({ status, code }, "Firebase refused a notification");
    return "REFUSED";
  }
}

/** The name of the problem. The rest of the answer can repeat what we sent, so nobody logs it. */
function codeIn(answer: string): string | undefined {
  try {
    const { error } = JSON.parse(answer) as FirebaseProblem;
    return error?.details?.find(({ errorCode }) => errorCode !== undefined)
      ?.errorCode;
  } catch {
    return undefined;
  }
}

function reasonOf(error: unknown): string {
  if (error instanceof BrokenCircuitError) return "PAUSED";
  if (error instanceof BulkheadRejectedError) return "TOO_MANY_AT_ONCE";
  if (error instanceof FirebaseAwayError || error instanceof AccessTokenError)
    return error.message;
  const { name } = error as { name?: string };
  return name === "TimeoutError" ? "TIMEOUT" : "NETWORK_ERROR";
}
