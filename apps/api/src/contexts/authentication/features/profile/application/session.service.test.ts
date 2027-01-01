import { beforeEach, expect, it } from "vitest";
import { LoginChanges } from "@/shared/authentication/login-changes.js";
import { FakeUnitOfWork } from "../../../../../../test/support/fakes/fake-unit-of-work.js";
import { SessionNotFoundError } from "../domain/session.errors.js";
import {
  type OwnSession,
  SessionRepository,
} from "./ports/session.repository.js";
import { SessionService } from "./session.service.js";

/** Sessions by person, the last used first. */
class FakeSessions extends SessionRepository {
  readonly of = new Map([
    ["mia", ["phone", "laptop", "tablet"]],
    ["tom", ["desk"]],
  ]);

  list(userId: string): Promise<OwnSession[]> {
    const at = new Date(0);
    return Promise.resolve(
      this.idsOf(userId).map((id) => ({ id, createdAt: at, updatedAt: at })),
    );
  }

  end(userId: string, sessionId: string): Promise<boolean> {
    const before = this.idsOf(userId);
    this.of.set(
      userId,
      before.filter((id) => id !== sessionId),
    );
    return Promise.resolve(before.includes(sessionId));
  }

  endAllBut(userId: string, sessionId: string): Promise<void> {
    this.of.set(
      userId,
      this.idsOf(userId).filter((id) => id === sessionId),
    );
    return Promise.resolve();
  }

  deleteEnded(): Promise<void> {
    return Promise.reject(new Error("The real database decides what is old."));
  }

  private idsOf(userId: string): string[] {
    return this.of.get(userId) ?? [];
  }
}

let sessions: FakeSessions;
let service: SessionService;
beforeEach(() => {
  sessions = new FakeSessions();
  service = new SessionService(
    sessions,
    new FakeUnitOfWork(),
    new LoginChanges(),
  );
});

it("lists the session that asks first", async () => {
  const ids = (await service.list("mia", "laptop")).map(({ id }) => id);

  expect(ids).toEqual(["laptop", "phone", "tablet"]);
});

it("ends one of the person's own, and nobody else's", async () => {
  await service.end("mia", "phone");

  await expect(service.end("mia", "phone")).rejects.toBeInstanceOf(
    SessionNotFoundError,
  );
  await expect(service.end("mia", "desk")).rejects.toBeInstanceOf(
    SessionNotFoundError,
  );
  expect(sessions.of.get("tom")).toEqual(["desk"]);
});

it("ends all but the one that asks", async () => {
  await service.endOthers("mia", "laptop");

  expect(sessions.of.get("mia")).toEqual(["laptop"]);
});
