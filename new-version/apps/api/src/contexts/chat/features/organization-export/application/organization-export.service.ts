import { Injectable } from "@nestjs/common";
import { AuditLog } from "@/shared/audit/audit-log.js";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  ForbiddenError,
  RateLimitedError,
} from "@/shared/errors/shared-errors.js";
import { RateLimiter } from "@/shared/rate-limits/rate-limiter.js";
import { ChatExport } from "../../export/index.js";
import { ExportRights } from "./ports/export-rights.js";
import { ExportedOrganization } from "./ports/exported-organization.js";

/** So many things are read and held at once. */
const PART = 200;
/** An export reads everything that an organization has. */
const PER_HOUR = 5;
const HOUR_MS = 60 * 60_000;

/** One line of the file, as the contract describes it. */
export type ExportRecord =
  | {
      readonly kind: "ORGANIZATION";
      readonly organization: {
        readonly id: string;
        readonly name: string;
        readonly exportedAt: string;
      };
    }
  | { readonly kind: "MEMBER"; readonly member: object }
  | { readonly kind: "CONVERSATION"; readonly conversation: object }
  | { readonly kind: "MESSAGE"; readonly message: object }
  | { readonly kind: "END" };

/**
 * Everything of an organization for its owner, as lines that are read while they are sent. Recordings aren't in it, and nothing says where one is
 * (ADR 0006).
 */
@Injectable()
export class OrganizationExport {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly organization: ExportedOrganization,
    private readonly chat: ChatExport,
    private readonly rights: ExportRights,
    private readonly limiter: RateLimiter,
    private readonly audit: AuditLog,
    private readonly uow: UnitOfWork,
  ) {}

  /**
   * Notes the export, and gives its lines. Nothing was sent until then, so whoever asks too often still gets an error.
   *
   * @throws RateLimitedError after 5 in an hour for the organization.
   */
  async start(
    caller: MemberCaller,
    now = new Date(),
  ): Promise<AsyncGenerator<ExportRecord>> {
    const { organizationId } = caller;
    const { hits, endsInMs } = await this.limiter.count(
      `organization-export:${organizationId}`,
      HOUR_MS,
    );
    if (hits > PER_HOUR) throw new RateLimitedError(Math.ceil(endsInMs / 1000));
    const name = await this.organization.nameOf(organizationId);
    await this.uow.runFor(organizationId, async () =>
      this.audit.record({
        action: "organization.exported",
        target: { type: "organization", id: organizationId },
      }),
    );
    return this.records(caller, {
      id: organizationId,
      name,
      exportedAt: now.toISOString(),
    });
  }

  /**
   * Every part has a transaction of its own: a slow reader must not keep one open.
   *
   * @throws ForbiddenError before the next part, when whoever asked may not have it any more.
   */
  private async *records(
    caller: MemberCaller,
    organization: {
      readonly id: string;
      readonly name: string;
      readonly exportedAt: string;
    },
  ): AsyncGenerator<ExportRecord> {
    const { id } = organization;
    const refuse = async () => {
      if (!(await this.rights.mayGoOn(caller))) throw new ForbiddenError();
    };
    yield { kind: "ORGANIZATION", organization };
    const members = inParts(
      refuse,
      async (after) => this.organization.members(id, PART, after),
      ({ userId }) => userId,
    );
    for await (const member of members) yield { kind: "MEMBER", member };
    const conversations = inParts(
      refuse,
      async (after) => this.chat.conversations(id, PART, after),
      (conversation) => conversation.id,
    );
    for await (const conversation of conversations)
      yield { kind: "CONVERSATION", conversation };
    const messages = inParts(
      refuse,
      async (after) => this.chat.messages(id, PART, after),
      (message) => message.id,
    );
    for await (const message of messages) yield { kind: "MESSAGE", message };
    yield { kind: "END" };
  }
}

/** One after the other, and the next part only when somebody wants it and still may have it. */
async function* inParts<Item>(
  refuse: () => Promise<void>,
  read: (after?: string) => Promise<readonly Item[]>,
  idOf: (item: Item) => string,
): AsyncGenerator<Item> {
  await refuse();
  let part = await read();
  while (part.length > 0) {
    yield* part;
    const last = part.at(-1);
    if (last === undefined) return;
    // oxlint-disable-next-line no-await-in-loop -- each part begins after the last one
    await refuse();
    // oxlint-disable-next-line no-await-in-loop
    part = await read(idOf(last));
  }
}
