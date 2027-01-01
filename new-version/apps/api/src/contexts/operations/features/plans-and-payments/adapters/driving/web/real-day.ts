import { applyDecorators } from "@nestjs/common";
import { IsISO8601, Matches } from "class-validator";

/** A day that exists, as `2027-01-31`. */
export const RealDay = () =>
  applyDecorators(Matches(/^\d{4}-\d{2}-\d{2}$/), IsISO8601({ strict: true }));
