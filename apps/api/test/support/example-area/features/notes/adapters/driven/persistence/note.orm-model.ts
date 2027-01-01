import { Entity, PrimaryKey, Property } from "@mikro-orm/decorators/legacy";
import type { NoteStatus } from "../../../domain/note.js";

/** A row of `example.notes`. */
@Entity({ schema: "example", tableName: "notes" })
export class NoteOrmModel {
  @PrimaryKey({ type: "uuid" })
  id!: string;

  @Property({ type: "uuid" })
  organizationId!: string;

  @Property({ type: "text" })
  title!: string;

  @Property({ type: "text" })
  status!: NoteStatus;

  @Property({ type: "integer" })
  readerCount!: number;

  @Property({ type: "text", nullable: true })
  idempotencyKey?: string | null;

  /** Saving fails when somebody else saved first (DATA-SCH-07). */
  @Property({ type: "integer", version: true })
  version!: number;

  @Property({ type: "timestamptz" })
  createdAt!: Date;

  @Property({ type: "timestamptz", onUpdate: () => new Date() })
  updatedAt!: Date;
}
