/** The organization itself and its members, for the export. */
export abstract class ExportedOrganization {
  abstract nameOf(organizationId: string): Promise<string>;
  /** Each as the contract describes a member, in the order of their IDs. An empty part is the end. */
  abstract members(
    organizationId: string,
    limit: number,
    after?: string,
  ): Promise<readonly ({ readonly userId: string } & object)[]>;
}
