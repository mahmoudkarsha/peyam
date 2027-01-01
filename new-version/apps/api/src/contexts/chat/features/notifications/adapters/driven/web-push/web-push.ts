import { once } from "node:events";
import { type ClientRequest, request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { isIP } from "node:net";
import { Injectable, Logger } from "@nestjs/common";
import { bulkhead, BulkheadRejectedError } from "cockatiel";
import * as webPush from "web-push";
import { isBlockedAddress } from "@/shared/http-calls/blocked-addresses.js";
import {
  anyAddresses,
  type FindAddresses,
  lookupWith,
  publicAddresses,
} from "@/shared/http-calls/host-lookup.js";
import { HttpCallError } from "@/shared/http-calls/http-call-error.js";
import {
  isBrowserKeys,
  type VapidKeys,
} from "@/shared/push-keys/vapid-keys.js";
import { BrowserPush } from "../../../application/ports/push-channel.js";
import {
  type Delivery,
  deliveryOfStatus,
  secondsUntil,
} from "../../../domain/delivery.js";
import type { PushNotice } from "../../../domain/push-notice.js";
import type {
  BrowserKeys,
  PushRegistration,
} from "../../../domain/push-registration.js";

/** For the lookup, the connection and the answer together (DES-CALL-01). */
const TIMEOUT_MS = 5000;
/** At the same time, and waiting for a place (DES-CALL-04). */
const AT_ONCE = 20;
const WAITING = 2000;

/** What {@link WebPush} works with. */
export interface WebPushOptions {
  /** Without them, it is off. */
  readonly keys?: VapidKeys | undefined;
  /** Only for a developer's computer and tests, where the push service is there too. */
  readonly allowsPrivateNetwork?: boolean;
  readonly find?: FindAddresses;
  readonly timeoutMs?: number;
}

/** An encrypted notification on its way. */
interface Sealed {
  readonly headers: Record<string, string>;
  readonly body: Buffer;
}

/**
 * Sends to the push services of browsers. Their addresses come from people, so every one is checked: only https on its usual port, only public
 * addresses, no redirect, and nothing of the answer is read (SEC-IO-06).
 */
@Injectable()
export class WebPush extends BrowserPush {
  private readonly logger = new Logger(WebPush.name);
  private readonly places = bulkhead(AT_ONCE, WAITING);
  private readonly find: FindAddresses;

  constructor(private readonly options: WebPushOptions) {
    super();
    this.find =
      options.find ??
      (options.allowsPrivateNetwork === true ? anyAddresses : publicAddresses);
  }

  get isOn(): boolean {
    return this.options.keys !== undefined;
  }

  get publicKey(): string | undefined {
    return this.options.keys?.publicKey;
  }

  mayReach(endpoint: string): boolean {
    if (!URL.canParse(endpoint)) return false;
    const url = new URL(endpoint);
    if (this.options.allowsPrivateNetwork === true)
      return url.protocol === "https:" || url.protocol === "http:";
    const host = hostOf(url);
    return (
      url.protocol === "https:" &&
      url.port === "" &&
      url.username === "" &&
      url.password === "" &&
      !(isIP(host) !== 0 && isBlockedAddress(host))
    );
  }

  canEncryptFor({ publicKey, secret }: BrowserKeys): boolean {
    return isBrowserKeys(publicKey, secret);
  }

  async send(
    registration: PushRegistration,
    notice: PushNotice,
  ): Promise<Delivery> {
    const { address } = registration;
    // An address that we may not reach, and keys that nothing can be encrypted for, never get better.
    if (!this.mayReach(address)) return "GONE";
    const sealed = this.seal(registration, notice);
    if (sealed === undefined) return "GONE";
    try {
      const status = await this.places.execute(async () =>
        this.post(new URL(address), sealed),
      );
      const delivery = deliveryOfStatus(status);
      if (delivery === "REFUSED")
        this.logger.warn({ status }, "a push service refused a notification");
      return delivery;
    } catch (error) {
      if (error instanceof HttpCallError && error.problem === "URL_NOT_ALLOWED")
        return "GONE";
      // Without the error itself: it names the host, and the address is a secret.
      this.logger.warn(
        { reason: reasonOf(error) },
        "a push service can't be reached",
      );
      return "LATER";
    }
  }

  /** Only the browser can read it (RFC 8291). Undefined when its keys are wrong. */
  private seal(
    { address, keys }: PushRegistration,
    { data, shown, tag, until, isUrgent }: PushNotice,
  ): Sealed | undefined {
    const { keys: vapid } = this.options;
    if (vapid === undefined || keys === undefined) return undefined;
    try {
      const { headers, body } = webPush.generateRequestDetails(
        {
          endpoint: address,
          keys: { p256dh: keys.publicKey, auth: keys.secret },
        },
        JSON.stringify({ ...shown, tag, data }),
        {
          TTL: secondsUntil(until),
          urgency: isUrgent ? "high" : "normal",
          vapidDetails: {
            subject: vapid.subject,
            publicKey: vapid.publicKey,
            privateKey: vapid.privateKey,
          },
          ...topicOf(data),
        },
      );
      return { headers: textsOf(headers), body };
    } catch {
      return undefined;
    }
  }

  /** The status of the answer. */
  private async post(url: URL, { headers, body }: Sealed): Promise<number> {
    const send = url.protocol === "http:" ? httpRequest : httpsRequest;
    const request: ClientRequest = send(url, {
      method: "POST",
      headers,
      lookup: lookupWith(this.find),
      signal: AbortSignal.timeout(this.options.timeoutMs ?? TIMEOUT_MS),
    });
    request.end(body);
    const [response] = (await once(request, "response")) as [
      { statusCode?: number; destroy: () => void },
    ];
    response.destroy();
    return response.statusCode ?? 0;
  }
}

/** A repeated notification about the same message replaces the one that waits (RFC 8030). Exactly 32 letters are allowed. */
function topicOf(data: PushNotice["data"]): { topic?: string } {
  return data.type === "MESSAGE_CREATED"
    ? { topic: data.messageId.replaceAll("-", "") }
    : {};
}

function textsOf(headers: object): Record<string, string> {
  return Object.fromEntries(
    Object.entries(headers).map(([name, value]) => [name, String(value)]),
  );
}

/** Without the brackets of an IPv6 address. */
function hostOf({ hostname }: URL): string {
  return hostname.replace(/^\[|\]$/g, "");
}

function reasonOf(error: unknown): string {
  if (error instanceof BulkheadRejectedError) return "TOO_MANY_AT_ONCE";
  if (error instanceof HttpCallError) return error.problem;
  const { name, code } = error as { name?: string; code?: unknown };
  if (name === "AbortError" || name === "TimeoutError") return "TIMEOUT";
  return typeof code === "string" ? code : "NETWORK_ERROR";
}
