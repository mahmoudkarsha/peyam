import { Injectable, type OnModuleInit } from "@nestjs/common";
import { MemberPictures } from "@/contexts/organizations/index.js";
import { FileUses } from "../../../application/file-uses.js";

/** Tells the area of the members, which can't ask this one, which files can be the picture of a person. */
@Injectable()
export class MemberPictureFiles implements OnModuleInit {
  constructor(
    private readonly pictures: MemberPictures,
    private readonly uses: FileUses,
  ) {}

  onModuleInit(): void {
    this.pictures.answerWith({
      use: async (organizationId, userId, fileId) => {
        const person = { organizationId, userId };
        await this.uses.take(person, fileId, "MEMBER_PICTURE");
      },
      release: async (organizationId, fileId) =>
        this.uses.release(organizationId, [fileId]),
    });
  }
}
