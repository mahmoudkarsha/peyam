import { randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import type { Person } from "../../../shared/person.js";
import { CallPeople, CallPolicies } from "../../neighbours/index.js";
import { RecordingNotFoundError } from "../domain/recording.errors.js";
import {
  expiryOf,
  fileNameOf,
  type Recording,
  type RecordingState,
} from "../domain/recording.js";
import {
  type AccessAction,
  type AccessQuery,
  type RecordingAccess,
  RecordingAccessRepository,
} from "./ports/recording-access.repository.js";
import {
  RecordingFiles,
  type RecordingLink,
  type RecordingUse,
} from "./ports/recording-files.js";
import {
  type RecordingQuery,
  RecordingRepository,
} from "./ports/recording.repository.js";
import { RecordingKeeper } from "./recording-keeper.service.js";

/** Playing the same one again within this time is the same access. */
const SAME_PLAY_MS = 10 * 60_000;

/** A recording with the people in it. */
export interface RecordingView {
  readonly state: RecordingState;
  readonly people: ReadonlyMap<string, Person>;
  readonly expiresAt?: Date | undefined;
}

/** An access, with who it was. */
export interface AccessView {
  readonly access: RecordingAccess;
  readonly people: ReadonlyMap<string, Person>;
}

/**
 * What owners do with the recordings of their organization. Only their permissions lead here (`recording:read`, `recording:delete`), and
 * nothing of the platform may ever call it (ADR 0006).
 */
@Injectable()
export class RecordingService {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly recordings: RecordingRepository,
    private readonly accesses: RecordingAccessRepository,
    private readonly files: RecordingFiles,
    private readonly keeper: RecordingKeeper,
    private readonly people: CallPeople,
    private readonly policies: CallPolicies,
    private readonly uow: UnitOfWork,
  ) {}

  /** One more than the limit, when there is a next page. */
  async list(
    { organizationId }: MemberCaller,
    query: RecordingQuery,
  ): Promise<RecordingView[]> {
    const found = await this.uow.runFor(organizationId, async () =>
      this.recordings.list({ ...query, limit: query.limit + 1 }),
    );
    return this.viewsOf(organizationId, found);
  }

  /** @throws RecordingNotFoundError */
  async get(
    { organizationId }: MemberCaller,
    id: string,
  ): Promise<RecordingView> {
    const found = await this.uow.runFor(organizationId, async () =>
      this.recordings.find(id),
    );
    const [view] = await this.viewsOf(
      organizationId,
      found === undefined ? [] : [found],
    );
    if (view === undefined) throw new RecordingNotFoundError();
    return view;
  }

  /**
   * Makes a link, and writes down who got it.
   *
   * @throws RecordingNotFoundError
   * @throws RecordingNotReadyError
   */
  async link(
    { organizationId, id: userId }: MemberCaller,
    id: string,
    use: RecordingUse,
  ): Promise<RecordingLink> {
    const state = await this.uow.runFor(organizationId, async () => {
      // Locked, so that two links at the same moment are one access.
      const recording = await this.held(id);
      recording.refuseUnlessReady();
      const since = new Date(Date.now() - SAME_PLAY_MS);
      if (
        use === "DOWNLOAD" ||
        !(await this.accesses.hasPlayed(id, userId, since))
      )
        await this.note(organizationId, {
          recordingId: id,
          userId,
          action: use,
        });
      return recording.state;
    });
    return this.files.linkTo(state.storageKey, use, fileNameOf(state));
  }

  /**
   * Deletes it for good. Who did it stays in the list of accesses, and not in the audit log: admins and super admins read that one.
   *
   * @throws RecordingNotFoundError
   * @throws RecordingNotReadyError while the call goes on.
   */
  async delete(
    { organizationId, id: userId }: MemberCaller,
    id: string,
  ): Promise<void> {
    await this.uow.runFor(organizationId, async () => {
      (await this.held(id)).refuseWhileRunning();
      await this.note(organizationId, {
        recordingId: id,
        userId,
        action: "DELETE",
      });
      await this.keeper.delete(organizationId, id);
    });
  }

  async listAccesses(
    { organizationId }: MemberCaller,
    query: AccessQuery,
  ): Promise<AccessView[]> {
    const found = await this.uow.runFor(organizationId, async () =>
      this.accesses.list({ ...query, limit: query.limit + 1 }),
    );
    const people = await this.people.of(
      organizationId,
      found.map(({ userId }) => userId),
    );
    return found.map((access) => ({ access, people }));
  }

  private async held(id: string): Promise<Recording> {
    const recording = await this.recordings.lock(id);
    if (recording === undefined) throw new RecordingNotFoundError();
    return recording;
  }

  private async note(
    organizationId: string,
    access: {
      readonly recordingId: string;
      readonly userId: string;
      readonly action: AccessAction;
    },
  ): Promise<void> {
    await this.accesses.add(organizationId, {
      ...access,
      id: randomUUIDv7(),
      createdAt: new Date(),
    });
  }

  private async viewsOf(
    organizationId: string,
    recordings: readonly Recording[],
  ): Promise<RecordingView[]> {
    const states = recordings.map(({ state }) => state);
    const [people, { recordingRetentionDays }] = await Promise.all([
      this.people.of(
        organizationId,
        states.flatMap(({ startedBy, participantIds }) => [
          startedBy,
          ...participantIds,
        ]),
      ),
      this.policies.of(organizationId),
    ]);
    return states.map((state) => ({
      state,
      people,
      expiresAt: expiryOf(state, recordingRetentionDays),
    }));
  }
}
