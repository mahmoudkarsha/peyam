import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import type { Device } from "../../neighbours/index.js";
import { CallNotFoundError } from "../domain/call.errors.js";
import type { Call } from "../domain/call.js";
import { CallAftermath } from "./call-aftermath.js";
import { CallAnnouncer } from "./call-announcer.js";
import { CallRepository } from "./ports/call.repository.js";

/** A call, and whose it is. */
export interface CallOf {
  readonly organizationId: string;
  readonly callId: string;
}

/**
 * The only way to change a call: one at a time over all copies of the app, saved together with what follows from it, and told when it is
 * saved. It never joins a transaction that is open, because nobody may hear of something that can still be undone.
 */
@Injectable()
export class CallChanges {
  constructor(
    private readonly calls: CallRepository,
    private readonly aftermath: CallAftermath,
    private readonly announcer: CallAnnouncer,
    private readonly uow: UnitOfWork,
  ) {}

  /** A transaction of its own for the data of this organization. */
  async inOrganization<Result>(
    organizationId: string,
    work: () => Promise<Result>,
  ): Promise<Result> {
    return this.uow.outside(async () => this.uow.runFor(organizationId, work));
  }

  /**
   * @param work - Inside the transaction. When it throws, nothing has happened.
   * @param device - Who did it, and knows it already.
   * @returns The call as it is now.
   * @throws CallNotFoundError when it is over.
   */
  async change(
    { organizationId, callId }: CallOf,
    work: (call: Call) => Promise<void> | void,
    device?: Device,
  ): Promise<Call> {
    const { call, changes } = await this.inOrganization(
      organizationId,
      async () => {
        const found = await this.calls.lock(callId);
        if (found === undefined) throw new CallNotFoundError();
        await work(found);
        const happened = found.takeChanges();
        await this.calls.save(found);
        await this.aftermath.follow(found, happened);
        return { call: found, changes: happened };
      },
    );
    await this.uow.outside(async () =>
      this.announcer.tell(call, changes, device),
    );
    return call;
  }

  /** The same for work that nobody waits for: a call that is over is none of its business. */
  async changeIfThere(
    of: CallOf,
    work: (call: Call) => Promise<void> | void,
  ): Promise<Call | undefined> {
    try {
      return await this.change(of, work);
    } catch (error) {
      if (error instanceof CallNotFoundError) return undefined;
      throw error;
    }
  }
}
