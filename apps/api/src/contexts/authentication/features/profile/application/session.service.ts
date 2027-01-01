import { Injectable } from "@nestjs/common";
import { LoginChanges } from "@/shared/authentication/login-changes.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { SessionNotFoundError } from "../domain/session.errors.js";
import {
  type OwnSession,
  SessionRepository,
} from "./ports/session.repository.js";

/** Where somebody is logged in, and how they end that. */
@Injectable()
export class SessionService {
  constructor(
    private readonly sessions: SessionRepository,
    private readonly uow: UnitOfWork,
    private readonly changes: LoginChanges,
  ) {}

  /** The one that asks comes first, then the one that was used last. */
  async list(
    userId: string,
    currentId: string | undefined,
  ): Promise<OwnSession[]> {
    const all = await this.uow.run(async () => this.sessions.list(userId));
    return [
      ...all.filter(({ id }) => id === currentId),
      ...all.filter(({ id }) => id !== currentId),
    ];
  }

  /** @throws SessionNotFoundError when it ended already, or is somebody else's. */
  async end(userId: string, sessionId: string): Promise<void> {
    const hasEnded = await this.uow.run(async () =>
      this.sessions.end(userId, sessionId),
    );
    if (!hasEnded) throw new SessionNotFoundError();
    await this.changes.tell({ userId });
  }

  async endOthers(userId: string, currentId: string): Promise<void> {
    await this.uow.run(async () => this.sessions.endAllBut(userId, currentId));
    await this.changes.tell({ userId });
  }

  /** What has ended is of no use to anybody, and says where people were. */
  async deleteEnded(): Promise<void> {
    await this.uow.run(async () => this.sessions.deleteEnded());
  }
}
