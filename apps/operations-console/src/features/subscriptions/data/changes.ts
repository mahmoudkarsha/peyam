import { GIBIBYTE } from "@newstarters/talk-ui/format/storage";
import type {
  CustomerSubscription,
  CustomerSubscriptionChanges,
  ExtraLimits,
} from "@/shared/http";

/** How a limit of one customer stands against the one of their plan. */
export type LimitChoice = "PLAN" | "OWN" | "UNLIMITED";
/** Recording for one customer, against their plan. */
export type RecordingChoice = "PLAN" | "ON" | "OFF";

/** The form of the plan of one customer. Days are "2027-01-31". */
export interface SubscriptionValues {
  planId: string;
  paidUntil: string;
  isCancelled: boolean;
  membersChoice: LimitChoice;
  members?: number | undefined;
  storageChoice: LimitChoice;
  storage?: number | undefined;
  recordingChoice: RecordingChoice;
  note?: string | undefined;
}

const choiceOf = (own: number | null | undefined): LimitChoice => {
  if (own === undefined) return "PLAN";
  return own === null ? "UNLIMITED" : "OWN";
};

/** What the form starts with. */
export function subscriptionValues({
  plan,
  nextPlan,
  paidUntil,
  isCancelled,
  extraLimits,
  note,
}: CustomerSubscription): SubscriptionValues {
  const { members, storageBytes, recording } = extraLimits;
  return {
    planId: (nextPlan ?? plan).id,
    paidUntil: paidUntil.slice(0, 10),
    isCancelled,
    membersChoice: choiceOf(members),
    members: members ?? undefined,
    storageChoice: choiceOf(storageBytes),
    storage:
      typeof storageBytes === "number" ? storageBytes / GIBIBYTE : undefined,
    recordingChoice:
      recording === undefined ? "PLAN" : recording ? "ON" : "OFF",
    note: note ?? "",
  };
}

function extraLimitsOf(values: SubscriptionValues): ExtraLimits {
  const { membersChoice, members, storageChoice, storage, recordingChoice } =
    values;
  return {
    ...(membersChoice === "UNLIMITED" ? { members: null } : {}),
    ...(membersChoice === "OWN" && members !== undefined ? { members } : {}),
    ...(storageChoice === "UNLIMITED" ? { storageBytes: null } : {}),
    ...(storageChoice === "OWN" && storage !== undefined
      ? { storageBytes: Math.round(storage * GIBIBYTE) }
      : {}),
    ...(recordingChoice === "PLAN"
      ? {}
      : { recording: recordingChoice === "ON" }),
  };
}

const same = (first: object, second: object) =>
  JSON.stringify(first) === JSON.stringify(second);

/**
 * Only what differs from before, so that the API doesn't take an unchanged day or plan for a new one.
 *
 * @returns `undefined` when nothing changed.
 */
export function subscriptionChanges(
  values: SubscriptionValues,
  before: CustomerSubscription,
): CustomerSubscriptionChanges | undefined {
  const was = subscriptionValues(before);
  const limits = extraLimitsOf(values);
  const changes = {
    ...(values.planId === was.planId ? {} : { planId: values.planId }),
    // The last second of the day that was chosen.
    ...(values.paidUntil === was.paidUntil
      ? {}
      : { paidUntil: `${values.paidUntil}T23:59:59Z` }),
    ...(values.isCancelled === was.isCancelled
      ? {}
      : { isCancelled: values.isCancelled }),
    ...(same(limits, extraLimitsOf(was)) ? {} : { extraLimits: limits }),
    ...((values.note ?? "") === was.note ? {} : { note: values.note ?? "" }),
  };
  // The contract asks for at least one field, which its type can't say of what was left out.
  return Object.keys(changes).length === 0
    ? undefined
    : (changes as CustomerSubscriptionChanges);
}
