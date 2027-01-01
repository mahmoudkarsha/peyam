/** Closing a whole customer, which the area `organizations` does. */
export abstract class CustomerClosing {
  /**
   * Inside the transaction. All organizations of the customer are closed, and the entry of the audit log is written.
   *
   * @throws DomainError with `CUSTOMER_NOT_FOUND`, `CUSTOMER_DELETED` or `CUSTOMER_NAME_WRONG`
   */
  abstract delete(
    customerId: string,
    name: string,
  ): Promise<{
    readonly organizationIds: readonly string[];
    readonly userIds: readonly string[];
  }>;
  /**
   * Opens what was closed with it.
   *
   * @throws DomainError with `CUSTOMER_NOT_FOUND`, `CUSTOMER_NOT_DELETED` or `CUSTOMER_ERASED`
   */
  abstract restore(customerId: string): Promise<readonly string[]>;
  /** After the transaction, so that the next request of each organization sees it. */
  abstract forgetStandings(organizationIds: readonly string[]): Promise<void>;
}

/** The logins of people, which the area `authentication` keeps. */
export abstract class PeopleSessions {
  /** Signs everybody out everywhere. Inside the transaction. */
  abstract endSessionsOf(userIds: readonly string[]): Promise<void>;
}
