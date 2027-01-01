import { Injectable } from "@nestjs/common";
import { LiveSender } from "@/shared/live/live-sender.js";
import { toFileResponse } from "../../../application/file-message.js";
import { FileNotices } from "../../../application/ports/file-notices.js";
import type { StoredFile } from "../../../domain/file.js";

/** `FILE_CHECKED`, to all devices of who uploaded it. */
@Injectable()
export class LiveFileNotices extends FileNotices {
  constructor(private readonly live: LiveSender) {
    super();
  }

  async checked(file: StoredFile): Promise<void> {
    const { organizationId, uploadedBy } = file.state;
    await this.live.toPeople(organizationId, [uploadedBy], {
      type: "FILE_CHECKED",
      body: { file: toFileResponse(file) },
    });
  }
}
