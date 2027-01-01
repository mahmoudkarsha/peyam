import { Injectable } from "@nestjs/common";
import { StorageRoom } from "@/contexts/chat/index.js";
import { CallStorage } from "../../../application/ports/call-storage.js";

/** The area `chat` counts what an organization stores: files and recordings together. */
@Injectable()
export class ChatCallStorage extends CallStorage {
  constructor(private readonly room: StorageRoom) {
    super();
  }

  async count(organizationId: string, bytes: number): Promise<void> {
    await this.room.countRecording(organizationId, bytes);
  }
}
