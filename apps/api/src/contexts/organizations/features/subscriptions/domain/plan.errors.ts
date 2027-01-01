import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";
import type { PlanLimit } from "./limits.js";

/** There is no plan with this ID. */
export class PlanNotFoundError extends DomainError {
  constructor() {
    super(ErrorCode.PLAN_NOT_FOUND, "There is no such plan.");
  }
}

/** Another plan has the name, perhaps a retired one. */
export class PlanNameTakenError extends DomainError {
  constructor() {
    super(ErrorCode.PLAN_NAME_TAKEN, "Another plan has this name.");
  }
}

/** A customer has it, or had it once. */
export class PlanInUseError extends DomainError {
  constructor() {
    super(
      ErrorCode.PLAN_IN_USE,
      "A customer has or had this plan. Retire it instead.",
    );
  }
}

/** New customers get it, so it has to stay. */
export class PlanIsDefaultError extends DomainError {
  constructor() {
    super(
      ErrorCode.PLAN_IS_DEFAULT,
      "New customers get this plan. Make another one the default first.",
    );
  }
}

/** Nobody new gets it. */
export class PlanRetiredError extends DomainError {
  constructor() {
    super(ErrorCode.PLAN_RETIRED, "This plan is retired.");
  }
}

/** The customer uses more than the plan allows. */
export class CustomerAbovePlanError extends DomainError {
  constructor(private readonly planLimit: PlanLimit) {
    super(
      ErrorCode.CUSTOMER_ABOVE_PLAN,
      "The customer uses more than this plan allows.",
    );
  }

  override get extensions(): Readonly<Record<string, unknown>> {
    return { planLimit: this.planLimit };
  }
}

/** The customer has as much as the plan allows. */
export class PlanLimitReachedError extends DomainError {
  constructor(private readonly planLimit: PlanLimit) {
    super(
      ErrorCode.PLAN_LIMIT_REACHED,
      "The plan of this organization allows no more.",
    );
  }

  override get extensions(): Readonly<Record<string, unknown>> {
    return { planLimit: this.planLimit };
  }
}
