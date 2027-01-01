import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { Activity } from "../../../application/ports/activity.js";

const MESSAGES = `(select count(*)::int from chat.messages
          where organization_id = current_setting('app.organization_id')::uuid and created_at >= $1) as messages`;

/** Reads the tables of the conversations. Only the messages of the asked time are counted, with an index for it. */
@Injectable()
export class DbActivity extends Activity {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async since(
    from: Date,
  ): Promise<{ conversations: number; messages: number }> {
    const [row] = await this.uow.query<{
      conversations: number;
      messages: number;
    }>(
      `select
         (select count(*)::int from chat.conversations
          where organization_id = current_setting('app.organization_id')::uuid and deleted_at is null) as conversations,
         ${MESSAGES}`,
      [from.toISOString()],
    );
    return row ?? { conversations: 0, messages: 0 };
  }

  async messagesSince(from: Date): Promise<number> {
    const [row] = await this.uow.query<{ messages: number }>(
      `select ${MESSAGES}`,
      [from.toISOString()],
    );
    return row?.messages ?? 0;
  }
}
