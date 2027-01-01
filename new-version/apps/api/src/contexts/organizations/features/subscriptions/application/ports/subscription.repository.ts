import type { Page } from "@/shared/http/page.js";
import type { Usage } from "../../domain/limits.js";
import type { StorageLevel } from "../../domain/storage-level.js";
import type { Terms } from "../../domain/subscription.js";

/** What a customer has, and uses. The plan is the one that counts at the moment of the question. */
export interface SubscriptionRecord extends Terms {
  readonly id: string;
  readonly customer: {
    readonly id: string;
    readonly name: string;
    readonly isDeleted: boolean;
  };
  readonly usage: Usage;
  /** So many days before the end was the last reminder. */
  readonly remindedDays?: number | undefined;
  /** The last line of the storage that emails were sent for. */
  readonly storageWarned: StorageLevel;
}

/** Which ones a super admin looks for. */
export type SubscriptionFilter = "ENDS_SOON" | "LATE" | "STORAGE_NEARLY_FULL";

/** Which part of the list. */
export interface SubscriptionQuery {
  readonly filter?: SubscriptionFilter | undefined;
  readonly limit: number;
  readonly after?: readonly [endsAt: Date, id: string] | undefined;
}

/** What is stored besides the terms. */
export type SubscriptionNotes = Pick<
  SubscriptionRecord,
  "remindedDays" | "storageWarned"
>;

/** The table `subscriptions`, one row for each customer. Every call is inside a transaction. */
export abstract class SubscriptionRepository {
  /** Undefined when there is no such customer. */
  abstract find(
    customerId: string,
    now: Date,
  ): Promise<SubscriptionRecord | undefined>;
  /**
   * Nobody else changes it, joins an organization of the customer, or takes storage there, until the transaction ends. So whoever counts
   * after this counts right.
   */
  abstract hold(customerId: string): Promise<void>;
  abstract customerOf(organizationId: string): Promise<string | undefined>;
  /** What the customer of an organization has, without counting what it uses: this is asked with every change. */
  abstract termsOf(
    organizationId: string,
    now: Date,
  ): Promise<Terms | undefined>;
  /** The smaller plans whose time has come. In the answer are the customers. */
  abstract beginNextPlans(now: Date): Promise<string[]>;
  /** Those that end first come first. Without deleted customers. */
  abstract list(
    query: SubscriptionQuery,
    now: Date,
  ): Promise<Page<SubscriptionRecord>>;
  abstract add(
    customerId: string,
    terms: Terms,
    notes: SubscriptionNotes,
  ): Promise<void>;
  abstract save(
    customerId: string,
    terms: Terms,
    notes: SubscriptionNotes,
  ): Promise<void>;
  /** Of a customer that is erased. */
  abstract remove(customerId: string): Promise<void>;
  /** Everybody, in no order, without deleted customers. */
  abstract customerIds(): Promise<string[]>;
  /** The organizations of a customer that nobody deleted. */
  abstract organizationIds(customerId: string): Promise<string[]>;
  /** Whether this person is in an organization of the customer that nobody deleted. */
  abstract isCounted(customerId: string, userId: string): Promise<boolean>;
  /** What the other organizations of this customer have stored, in bytes. */
  abstract usedByOthers(
    customerId: string,
    organizationId: string,
  ): Promise<number>;
  abstract noteStorage(
    customerId: string,
    organizationId: string,
    usedBytes: number,
  ): Promise<void>;
}
