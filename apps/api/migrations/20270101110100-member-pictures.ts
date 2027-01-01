import { Migration } from "@mikro-orm/migrations";

/** The picture of a member. */
export class MemberPictures extends Migration {
  override up(): void {
    this.addSql(`
      alter table organizations.member_profiles add column picture_file_id uuid;
      comment on column organizations.member_profiles.picture_file_id is
        'A file of the area chat. No foreign key leaves an area: files knows who uses it, and keeps it until the picture changes';
    `);
  }
}
