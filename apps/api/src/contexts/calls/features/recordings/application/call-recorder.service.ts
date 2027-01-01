import { randomUUID, randomUUIDv7 } from "node:crypto";
import { Injectable, Logger } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { Outbox } from "@/shared/messaging/outbox.js";
import {
  MediaServerUnavailableError,
  Recorder,
  type RecorderReport,
} from "../../media-server/index.js";
import {
  CallClients,
  CallMembers,
  CallMessages,
  CallStorage,
} from "../../neighbours/index.js";
import {
  RecordingSpaceFullError,
  RecordingUnavailableError,
} from "../domain/recording.errors.js";
import { Recording, type RecordingState } from "../domain/recording.js";
import { isFull } from "../domain/recording-space.js";
import { RecordingFiles } from "./ports/recording-files.js";
import { RecordingSpace } from "./ports/recording-space.js";
import { RecordingRepository } from "./ports/recording.repository.js";
import { DELETE_RECORDING_FILE } from "./recording-keeper.service.js";

/** The job that tells an owner by email that a call wasn't recorded. */
export const SEND_RECORDING_FAILED = "send-recording-failed";
/** The job that says in the message of a call that there is a recording. */
export const MARK_CALL_RECORDED = "mark-call-recorded";
/** The job that asks the recorder what became of a recording, when no event said it. */
export const CHECK_RECORDING = "check-recording";

/** How long after a call nobody has to ask the recorder: it says by itself when the file is there. */
const CHECK_MS = 10 * 60_000;
/** Two hours more than the longest call. A recorder that isn't done by then never will be. */
const LONGEST_MS = 6 * 60 * 60_000;

/** The call whose recording it is. */
export type RecordedCall = Omit<
  Parameters<typeof Recording.prepare>[0],
  "id" | "storageKey"
>;

/** Whose recording is meant. */
export interface RecordingOf {
  readonly organizationId: string;
  readonly callId: string;
}

/** What became of it with a report. */
type Outcome = "BEGAN" | "READY" | "FAILED" | undefined;

/** Records calls, for the feature `calls`. */
@Injectable()
export class CallRecorder {
  private readonly logger = new Logger(CallRecorder.name);

  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly recordings: RecordingRepository,
    private readonly recorder: Recorder,
    private readonly files: RecordingFiles,
    private readonly space: RecordingSpace,
    private readonly clients: CallClients,
    private readonly members: CallMembers,
    private readonly messages: CallMessages,
    private readonly storage: CallStorage,
    private readonly outbox: Outbox,
    private readonly uow: UnitOfWork,
  ) {}

  /**
   * Whether a call can be recorded now.
   *
   * @throws RecordingUnavailableError without a recorder.
   * @throws RecordingSpaceFullError
   */
  async refuseWithoutSpace(): Promise<void> {
    if (!this.recorder.isThere) throw new RecordingUnavailableError();
    const space = await this.space.measure();
    if (!isFull(space)) return;
    this.logger.error(
      { ...space },
      "a call that must be recorded was refused: the disk is too full",
    );
    throw new RecordingSpaceFullError();
  }

  /** Notes that there will be one. Inside the transaction that makes the call. */
  async prepare(call: RecordedCall): Promise<void> {
    await this.recordings.add(
      Recording.prepare({
        ...call,
        id: randomUUIDv7(),
        // It says nothing about the call, the people or the organization.
        storageKey: `recordings/${randomUUID()}.mp4`,
      }),
    );
  }

  /**
   * Starts the recorder. No transaction is open.
   *
   * @throws RecordingUnavailableError when it doesn't start: the call can't be held then.
   */
  async start(of: RecordingOf): Promise<void> {
    const key = await this.uow.runFor(
      of.organizationId,
      async () =>
        (await this.recordings.lockOfCall(of.callId))?.state.storageKey,
    );
    if (key === undefined) throw new RecordingUnavailableError();
    try {
      const reference = await this.recorder.start({
        place: of,
        storageKey: key,
      });
      await this.change(of, (recording) => {
        recording.isMadeBy(reference);
        return Promise.resolve(undefined);
      });
    } catch (error) {
      if (!(error instanceof MediaServerUnavailableError)) throw error;
      throw new RecordingUnavailableError({ cause: error });
    }
  }

  /** Whether there is a recording that an owner can play. */
  async isReady({ organizationId, callId }: RecordingOf): Promise<boolean> {
    const recording = await this.uow.runFor(organizationId, async () =>
      this.recordings.lockOfCall(callId),
    );
    return recording?.state.status === "READY";
  }

  /** Says it in the message of the call. */
  async markCall({ organizationId, callId }: RecordingOf): Promise<void> {
    await this.messages.markRecorded(organizationId, callId);
  }

  /** Who has been in the call until now. Inside its transaction. */
  async setPeople(
    { callId }: RecordingOf,
    participantIds: readonly string[],
  ): Promise<void> {
    const recording = await this.recordings.lockOfCall(callId);
    if (recording === undefined) return;
    recording.has(participantIds);
    await this.recordings.save(recording);
  }

  /** The call never took place, or nobody answered: there is nothing that somebody would want to hear. */
  async discard(of: RecordingOf): Promise<void> {
    const reference = await this.uow.runFor(of.organizationId, async () => {
      const recording = await this.recordings.lockOfCall(of.callId);
      if (recording === undefined) return undefined;
      const bytes = await this.recordings.hide(recording.state.id);
      // The recorder may have been done before anybody gave up waiting.
      if (bytes > 0) await this.storage.count(of.organizationId, -bytes);
      await this.outbox.add({
        kind: "job",
        name: DELETE_RECORDING_FILE,
        subject: recording.state.id,
        data: {},
        // The recorder still writes for a moment after it was stopped.
        sendAt: new Date(Date.now() + CHECK_MS),
      });
      return recording.state.reference;
    });
    if (reference !== undefined) await this.recorder.stop(reference);
  }

  /** The call is over. The recorder says by itself when the file is whole, and a job asks it in case it doesn't. */
  async stop(of: RecordingOf): Promise<void> {
    const reference = await this.uow.runFor(of.organizationId, async () => {
      const recording = await this.recordings.lockOfCall(of.callId);
      if (recording === undefined || recording.isSettled) return undefined;
      await this.checkLater(of.callId);
      return recording.state.reference;
    });
    if (reference !== undefined) await this.recorder.stop(reference);
  }

  /**
   * Asks the recorder how it goes, and takes what it says like an event.
   *
   * @param isCallOver - Then it has to come to an end: a recorder that doesn't know it any more has failed.
   */
  async check(
    of: RecordingOf,
    { isCallOver }: { readonly isCallOver: boolean },
  ): Promise<void> {
    const state = await this.uow.runFor(of.organizationId, async () => {
      const recording = await this.recordings.lockOfCall(of.callId);
      if (recording === undefined || recording.isSettled) return undefined;
      if (isCallOver) await this.checkLater(of.callId);
      return recording.state;
    });
    if (state === undefined) return;
    const { reference, startedAt } = state;
    const isTooOld = Date.now() - startedAt.getTime() > LONGEST_MS;
    const report =
      reference === undefined || isTooOld
        ? undefined
        : await this.recorder.ask(reference, isCallOver ? undefined : of);
    await this.report(of, reference, report ?? { state: "FAILED" });
  }

  /** What the recorder says. The same report again changes nothing. */
  async report(
    of: RecordingOf,
    reference: string | undefined,
    report: RecorderReport,
  ): Promise<void> {
    const outcome = await this.change(of, async (recording) =>
      recording.state.reference === reference
        ? this.take(recording, report)
        : undefined,
    );
    if (outcome === undefined) return;
    const { organizationId, callId } = of;
    const { conversationId } = outcome.state;
    await this.clients.toConversation(organizationId, conversationId, {
      type: "CALL_RECORDING_CHANGED",
      body: { callId, active: outcome.kind === "BEGAN" },
    });
    if (outcome.kind !== "FAILED") return;
    // Which call it was is for its owners only.
    this.logger.error("the recorder failed");
    const owners = await this.members.ownersOf(organizationId);
    await this.clients.toPeople(
      organizationId,
      owners.map(({ userId }) => userId),
      { type: "RECORDING_FAILED", body: { callId, conversationId } },
    );
  }

  private async take(
    recording: Recording,
    report: RecorderReport,
  ): Promise<Outcome> {
    if (recording.isSettled || report.state === "STARTING") return undefined;
    const now = new Date();
    if (report.state === "RUNNING")
      return recording.begin(now) ? "BEGAN" : undefined;
    const { id, callId, storageKey } = recording.state;
    if (report.state === "DONE" && (await this.files.exists(storageKey))) {
      recording.finish(report, now);
      await this.storage.count(
        recording.state.organizationId,
        recording.state.sizeBytes ?? 0,
      );
      await this.addJob(MARK_CALL_RECORDED, callId);
      return "READY";
    }
    recording.fail(now);
    for (const { userId } of await this.members.ownersOf(
      recording.state.organizationId,
    ))
      // oxlint-disable-next-line no-await-in-loop -- one transaction has one connection
      await this.addJob(SEND_RECORDING_FAILED, id, { userId });
    return "FAILED";
  }

  /** Undefined when there is none, or `work` says that nothing happened. */
  private async change(
    { organizationId, callId }: RecordingOf,
    work: (recording: Recording) => Promise<Outcome>,
  ): Promise<
    { kind: NonNullable<Outcome>; state: RecordingState } | undefined
  > {
    return this.uow.runFor(organizationId, async () => {
      const recording = await this.recordings.lockOfCall(callId);
      if (recording === undefined) return undefined;
      const kind = await work(recording);
      await this.recordings.save(recording);
      return kind === undefined ? undefined : { kind, state: recording.state };
    });
  }

  private async checkLater(callId: string): Promise<void> {
    await this.outbox.add({
      kind: "job",
      name: CHECK_RECORDING,
      subject: callId,
      data: {},
      sendAt: new Date(Date.now() + CHECK_MS),
    });
  }

  private async addJob(
    name: string,
    subject: string,
    data: object = {},
  ): Promise<void> {
    await this.outbox.add({ kind: "job", name, subject, data });
  }
}
