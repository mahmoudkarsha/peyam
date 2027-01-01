import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { SentFiles } from "../../../application/ports/sent-files.js";

/** Looks at the messages and the pictures. */
@Injectable()
export class DbSentFiles extends SentFiles {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async isShownTo(userId: string, fileId: string): Promise<boolean> {
    const [row] = await this.uow.query<{ shown: boolean }>(
      `select exists (
         select from chat.messages m
         join chat.conversation_members me on me.organization_id = m.organization_id and me.conversation_id = m.conversation_id
         where m.file_id = $2 and me.user_id = $1 and m.number > me.joined_number
       ) or exists (
         select from chat.conversations c
         join chat.conversation_members me on me.organization_id = c.organization_id and me.conversation_id = c.id
         where c.picture_file_id = $2 and me.user_id = $1
       ) as shown`,
      [userId, fileId],
    );
    return row?.shown ?? false;
  }
}
