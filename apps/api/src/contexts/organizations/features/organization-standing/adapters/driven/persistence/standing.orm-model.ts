import { Entity, PrimaryKey, Property } from "@mikro-orm/decorators/legacy";

/** A row of `organizations.organization_standings`. */
@Entity({ schema: "organizations", tableName: "organization_standings" })
export class StandingOrmModel {
  @PrimaryKey({ type: "uuid" })
  id!: string;

  @Property({ type: "uuid" })
  organizationId!: string;

  @Property({ type: "timestamptz", nullable: true })
  suspendedAt?: Date | null;

  @Property({ type: "text", nullable: true })
  suspendedReason?: string | null;

  /** Saving fails when somebody else saved first (DATA-SCH-07). */
  @Property({ type: "integer", version: true })
  version!: number;

  @Property({ type: "timestamptz" })
  createdAt!: Date;

  @Property({ type: "timestamptz", onUpdate: () => new Date() })
  updatedAt!: Date;
}
