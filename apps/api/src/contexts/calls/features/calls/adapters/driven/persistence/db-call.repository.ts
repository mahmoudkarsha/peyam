import { randomUUIDv7 } from "node:crypto";
import { UniqueConstraintViolationException } from "@mikro-orm/core";
import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { uuidList } from "../../../../../shared/uuid-list.js";
import { CallRepository } from "../../../application/ports/call.repository.js";
import { CallAlreadyJoinedError } from "../../../domain/call.errors.js";
import type { Call, CallPerson } from "../../../domain/call.js";
import {
  type CallRow,
  callValues,
  personValues,
  SELECT_CALLS,
  toCall,
  WRITE_CALL,
  WRITE_PERSON,
} from "./call.mapper.js";

/** Keeps the calls in Postgres, so that they outlive a copy of the app, and all copies see the same. */
@Injectable()
export class DbCallRepository extends CallRepository {
  /** What was read in this transaction: only what changed since then is written. */
  private readonly read = new WeakMap<Call, readonly CallPerson[]>();

  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async hold(
    conversationId: string,
    userIds: readonly string[],
  ): Promise<void> {
    // Always in the same order, so that two of them never wait for each other.
    const keys = [
      `call-conversation:${conversationId}`,
      ...userIds.map((userId) => `call-person:${userId}`).sort(),
    ];
    for (const key of keys)
      // oxlint-disable-next-line no-await-in-loop -- one after the other is the point
      await this.uow.query(
        "select pg_advisory_xact_lock(hashtextextended($1, 0))",
        [key],
      );
  }

  async ofConversation(conversationId: string): Promise<string | undefined> {
    const [id] = await this.ids(
      "select id from calls.calls where conversation_id = $1 and status <> 'ENDED'",
      [conversationId],
    );
    return id;
  }

  async inCall(userIds: readonly string[]): Promise<ReadonlySet<string>> {
    return this.among(userIds, "state = 'JOINED'");
  }

  async busy(userIds: readonly string[]): Promise<ReadonlySet<string>> {
    return this.among(userIds, "state in ('JOINED', 'RINGING')");
  }

  async add(call: Call): Promise<void> {
    await this.save(call);
  }

  async lock(id: string): Promise<Call | undefined> {
    const [found] = await this.ids(
      "select id from calls.calls where id = $1 and status <> 'ENDED' for update",
      [id],
    );
    return found === undefined ? undefined : this.find(found);
  }

  async find(id: string): Promise<Call | undefined> {
    const [call] = await this.calls("where c.id = $1", [id]);
    return call;
  }

  async save(call: Call): Promise<void> {
    const { state } = call;
    const before = new Set(this.read.get(call));
    try {
      await this.uow.query(WRITE_CALL, callValues(state));
      for (const person of state.people)
        if (!before.has(person))
          // oxlint-disable-next-line no-await-in-loop -- one transaction has one connection
          await this.uow.query(
            WRITE_PERSON,
            personValues(randomUUIDv7(), state, person),
          );
    } catch (error) {
      // The only rule that the database alone can check: it also sees the calls of other organizations.
      if (error instanceof UniqueConstraintViolationException)
        throw new CallAlreadyJoinedError();
      throw error;
    }
    this.read.set(call, state.people);
  }

  async goingOn(): Promise<Call[]> {
    return this.calls(
      "where c.status in ('RINGING', 'ONGOING') order by c.id desc",
      [],
    );
  }

  async unfinished(userId?: string): Promise<string[]> {
    return this.ids(
      `select c.id from calls.calls c where c.status <> 'ENDED' and ($1::uuid is null or exists (
         select from calls.call_participants p where p.organization_id = c.organization_id and p.call_id = c.id
           and p.user_id = $1::uuid and p.state <> 'LEFT')) order by c.id`,
      [userId ?? null],
    );
  }

  async carriedBy(connection: string): Promise<string | undefined> {
    const [id] = await this.ids(
      "select id from calls.calls where status <> 'ENDED' and $1 in (caller_connection, callee_connection)",
      [connection],
    );
    return id;
  }

  async takeRound(id: string, round: number): Promise<boolean> {
    const taken = await this.ids(
      `update calls.calls set watch_round = watch_round + 1, updated_at = now()
       where id = $1 and watch_round = $2 and status <> 'ENDED' returning id`,
      [id, round],
    );
    return taken.length > 0;
  }

  async removeEnded(before: Date, limit: number): Promise<number> {
    const removed = await this.ids(
      `delete from calls.calls where id in (
         select id from calls.calls where ended_at < $1 order by ended_at limit $2) returning id`,
      [before.toISOString(), limit],
    );
    return removed.length;
  }

  private async among(
    userIds: readonly string[],
    condition: string,
  ): Promise<ReadonlySet<string>> {
    const rows = await this.uow.query<{ id: string }>(
      `select user_id as id from calls.call_participants where user_id = any($1::uuid[]) and ${condition}`,
      [uuidList(userIds)],
    );
    return new Set(rows.map(({ id }) => id));
  }

  private async calls(
    condition: string,
    values: readonly unknown[],
  ): Promise<Call[]> {
    const rows = await this.uow.query<CallRow>(
      `${SELECT_CALLS} ${condition}`,
      values,
    );
    return rows.map((row) => {
      const call = toCall(row);
      this.read.set(call, call.state.people);
      return call;
    });
  }

  private async ids(
    sql: string,
    values: readonly unknown[],
  ): Promise<string[]> {
    const rows = await this.uow.query<{ id: string }>(sql, values);
    return rows.map(({ id }) => id);
  }
}
