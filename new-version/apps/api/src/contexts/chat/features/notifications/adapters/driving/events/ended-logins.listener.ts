import { Injectable, type OnModuleInit } from "@nestjs/common";
import {
  AccountBlocked,
  SessionsEnded,
} from "@/contexts/authentication/index.js";
import { MemberLeft } from "@/contexts/organizations/index.js";
import { LoginChanges } from "@/shared/authentication/login-changes.js";
import { ListensTo } from "@/shared/events/listens-to.js";
import { EndedLogins } from "../../../application/ended-logins.js";

/** Hears of ended logins, as the live connections do. */
@Injectable()
export class EndedLoginsListener implements OnModuleInit {
  constructor(
    private readonly ended: EndedLogins,
    private readonly changes: LoginChanges,
  ) {}

  /** What somebody does with their own login: logging out, signing another device out, a new password. */
  onModuleInit(): void {
    this.changes.whenChanged(async ({ userId }) => this.ended.check([userId]));
  }

  @ListensTo(AccountBlocked)
  async accountBlocked({ userId }: AccountBlocked): Promise<void> {
    await this.ended.check([userId]);
  }

  @ListensTo(SessionsEnded)
  async sessionsEnded({ userIds }: SessionsEnded): Promise<void> {
    await this.ended.check(userIds);
  }

  @ListensTo(MemberLeft)
  async memberLeft({ userId }: MemberLeft): Promise<void> {
    await this.ended.check([userId]);
  }
}
