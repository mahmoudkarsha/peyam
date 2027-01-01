import { Injectable } from "@nestjs/common";
import { PictureNotUsableError } from "../domain/member-profile.errors.js";

/** What this feature asks whoever keeps the files. Each call joins the transaction of the profile. */
export interface PictureFiles {
  /**
   * The file is the picture of the person from now on.
   *
   * @throws DomainError with `FILE_NOT_USABLE` when it isn't a picture of this person, and `FILE_NOT_READY` when it isn't checked.
   */
  use(organizationId: string, userId: string, fileId: string): Promise<void>;
  /** It isn't any more. */
  release(organizationId: string, fileId: string): Promise<void>;
}

/** The pictures of people. Files come after this area, so they answer this when the app starts. Until then no file is a picture. */
@Injectable()
export class MemberPictures {
  private files: PictureFiles | undefined;

  /** Called once, in `onModuleInit` of the feature that keeps the files. */
  answerWith(files: PictureFiles): void {
    if (this.files !== undefined)
      throw new Error("Somebody answers for the pictures of members already");
    this.files = files;
  }

  async use(
    organizationId: string,
    userId: string,
    fileId: string,
  ): Promise<void> {
    if (this.files === undefined) throw new PictureNotUsableError();
    await this.files.use(organizationId, userId, fileId);
  }

  async release(organizationId: string, fileId: string): Promise<void> {
    await this.files?.release(organizationId, fileId);
  }
}
