import {
  exceededIn,
  type ExtraLimits,
  isSmaller,
  limitsWith,
  type PlanLimits,
  type Usage,
} from "./limits.js";
import { type PaidTime, readOnlyFrom } from "./paid-time.js";
import { CustomerAbovePlanError, PlanRetiredError } from "./plan.errors.js";

/** A plan, as far as a subscription needs it. */
export interface SubscribedPlan {
  readonly id: string;
  readonly name: string;
  readonly limits: PlanLimits;
}

/** A plan that somebody wants. */
export interface WantedPlan extends SubscribedPlan {
  readonly retiredAt?: Date | undefined;
}

/** A smaller plan, which counts from this moment on. */
export interface NextPlan {
  readonly plan: SubscribedPlan;
  readonly at: Date;
}

/** What a customer has: the plan that counts now, until when, and what was agreed for this customer only. */
export interface Terms extends PaidTime {
  readonly plan: SubscribedPlan;
  readonly nextPlan?: NextPlan | undefined;
  readonly extraLimits: ExtraLimits;
  readonly note?: string | undefined;
}

/** What a super admin changes. What is missing stays. */
export interface TermsChanges {
  readonly plan?: WantedPlan | undefined;
  readonly paidUntil?: Date | undefined;
  readonly isCancelled?: boolean | undefined;
  readonly extraLimits?: ExtraLimits | undefined;
  readonly note?: string | undefined;
}

/** What a customer may use now. */
export function limitsOf({ plan, extraLimits }: Terms): PlanLimits {
  return limitsWith(plan.limits, extraLimits);
}

/** @throws CustomerAbovePlanError, PlanRetiredError */
export function changedTerms(
  before: Terms,
  changes: TermsChanges,
  { usage, now }: { usage: Usage; now: Date },
): Terms {
  const { nextPlan } = before;
  const endsAt = changes.paidUntil ?? before.endsAt;
  const terms: Terms = {
    ...before,
    endsAt,
    isCancelled: changes.isCancelled ?? before.isCancelled,
    extraLimits: changes.extraLimits ?? before.extraLimits,
    note: changes.note === undefined ? before.note : changes.note || undefined,
    // The smaller plan goes on waiting for the end, wherever that is now.
    nextPlan:
      nextPlan !== undefined && changes.paidUntil !== undefined
        ? { ...nextPlan, at: endsAt }
        : nextPlan,
  };
  return changes.plan === undefined
    ? terms
    : withPlan(terms, changes.plan, { usage, now, from: endsAt });
}

/**
 * A larger plan counts at once. A smaller one counts from the end of what is paid, and only for a customer who fits in it now.
 *
 * @param how - `from`: when a smaller plan begins. In the past it counts at once.
 * @throws CustomerAbovePlanError, PlanRetiredError
 */
export function withPlan(
  terms: Terms,
  wanted: WantedPlan,
  how: { usage: Usage; now: Date; from: Date },
): Terms {
  // Who has it keeps it. Choosing it again takes back a smaller one that waits.
  if (wanted.id === terms.plan.id) return { ...terms, nextPlan: undefined };
  const plan = { id: wanted.id, name: wanted.name, limits: wanted.limits };
  if (wanted.retiredAt !== undefined && wanted.id !== terms.nextPlan?.plan.id)
    throw new PlanRetiredError();
  const then = limitsWith(plan.limits, terms.extraLimits);
  if (!isSmaller(limitsOf(terms), then))
    return { ...terms, plan, nextPlan: undefined };
  const exceeded = exceededIn(then, how.usage);
  if (exceeded !== undefined) throw new CustomerAbovePlanError(exceeded);
  return how.from > how.now
    ? { ...terms, nextPlan: { plan, at: how.from } }
    : { ...terms, plan, nextPlan: undefined };
}

/** The same for the audit log: short values, and never the text of the note. */
export type TermsSummary = Readonly<
  Record<string, string | number | boolean | null>
>;

/** What differs, from what to what. Both are empty when nothing does. */
export function differenceOf(
  before: Terms,
  after: Terms,
): { before: TermsSummary; after: TermsSummary } {
  const [was, is] = [summaryOf(before), summaryOf(after)];
  const names = Object.keys(is).filter((name) => was[name] !== is[name]);
  const pick = (from: TermsSummary) =>
    Object.fromEntries(names.map((name) => [name, from[name] ?? null]));
  const isNoteChanged = before.note !== after.note;
  return {
    before: pick(was),
    after: { ...pick(is), ...(isNoteChanged ? { noteChanged: true } : {}) },
  };
}

function summaryOf(terms: Terms): TermsSummary {
  const { extraLimits: extra, nextPlan } = terms;
  const extraOf = (name: keyof PlanLimits) =>
    name in extra ? (extra[name] ?? "UNLIMITED") : "AS_PLAN";
  return {
    planId: terms.plan.id,
    plan: terms.plan.name,
    nextPlanId: nextPlan?.plan.id ?? null,
    nextPlan: nextPlan?.plan.name ?? null,
    nextPlanFrom: nextPlan?.at.toISOString() ?? null,
    paidBy: terms.paidBy,
    paidUntil: terms.endsAt.toISOString(),
    readOnlyFrom: readOnlyFrom(terms).toISOString(),
    isCancelled: terms.isCancelled,
    extraMembers: extraOf("members"),
    extraStorageBytes: extraOf("storageBytes"),
    extraRecording: extraOf("recording"),
  };
}
