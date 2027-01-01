import { vi } from "vitest";
import type { CallPlace } from "@/contexts/calls/features/media-server/domain/room-name.js";
import { roomNameOf } from "@/contexts/calls/features/media-server/domain/room-name.js";
import type { TestApp } from "../app.js";
import { asOwner } from "../databases.js";
import type { Member } from "../people.js";
import type { CallWorld } from "./call-world.js";
import { MediaCalls } from "./media-calls.js";

/** What the database keeps of a recording. */
export interface RecordingRow {
  readonly id: string;
  readonly status: string;
  readonly key: string;
  readonly reference: string;
}

/** An organization that records its calls. */
export class RecordedCalls {
  readonly calls: MediaCalls;

  constructor(
    private readonly world: CallWorld,
    private readonly test: TestApp,
  ) {
    this.calls = new MediaCalls(world, test);
  }

  /** An owner and a colleague who talk to each other. */
  async office(): Promise<{
    owner: Member;
    colleague: Member;
    conversationId: string;
  }> {
    const owner = await this.test.people.member("owner");
    const colleague = await this.test.people.member("member", owner);
    this.world.policies.set(owner.organizationId, {
      recordingEnabled: true,
      recordingRetentionDays: 30,
    });
    const conversationId = this.world.conversations.add("DIRECT", [
      owner.id,
      colleague.id,
    ]);
    return { owner, colleague, conversationId };
  }

  async rowOf({ organizationId, callId }: CallPlace): Promise<RecordingRow> {
    const [row] = await asOwner<RecordingRow>(
      organizationId,
      "select id, status, storage_key as key, recorder_reference as reference from calls.recordings where call_id = $1",
      [callId],
    );
    if (row === undefined) throw new Error("There is no such recording");
    return row;
  }

  /** The recorder says how it went, as LiveKit sends it. */
  async report(
    place: CallPlace,
    status: string,
    fileResults: readonly object[] = [],
  ): Promise<void> {
    const { reference } = await this.rowOf(place);
    await this.calls.send({
      event: "egress_updated",
      egressInfo: {
        egressId: reference,
        roomName: roomNameOf(place),
        status,
        fileResults,
      },
    });
  }

  /** The file is in the storage, and the recorder says so. */
  async finish(place: CallPlace): Promise<void> {
    const { key } = await this.rowOf(place);
    this.world.storage.files.add(key);
    await this.report(place, "EGRESS_COMPLETE", [
      { filename: key, size: "4096", duration: "61000000000" },
    ]);
  }

  /** A call between the two that was recorded, and is over. */
  async recorded(): Promise<{
    owner: Member;
    colleague: Member;
    conversationId: string;
    place: CallPlace;
    id: string;
  }> {
    const office = await this.office();
    const { owner, colleague, conversationId } = office;
    const place = await this.calls.start(colleague, conversationId);
    await this.calls.join(owner, place);
    await this.report(place, "EGRESS_ACTIVE");
    await owner.post(`/v1/calls/${place.callId}/end`).expect(204);
    // The file is whole only after the recorder was stopped.
    const { reference } = await this.rowOf(place);
    await vi.waitUntil(() => this.world.recorder.stopped.includes(reference), {
      timeout: 10_000,
    });
    await this.finish(place);
    const { id } = await this.rowOf(place);
    return { ...office, place, id };
  }
}
