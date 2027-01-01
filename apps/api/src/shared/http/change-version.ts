import { applyDecorators } from "@nestjs/common";
import {
  IsInt,
  IsPositive,
  registerDecorator,
  type ValidationArguments,
} from "class-validator";

/**
 * The `version` in the body of a `PATCH`: the one that the person saw (DATA-SCH-07). There has to be something to change besides it:
 * the contract says so with `minProperties: 2`.
 */
export const ChangeVersion = () =>
  applyDecorators(IsInt(), IsPositive(), BesidesChanges());

function BesidesChanges(): PropertyDecorator {
  return (target, property) => {
    registerDecorator({
      name: "besidesChanges",
      target: target.constructor,
      propertyName: String(property),
      validator: {
        validate: (
          _: unknown,
          { object, property: own }: ValidationArguments,
        ) =>
          Object.entries(object).some(
            ([name, value]) => name !== own && value !== undefined,
          ),
      },
    });
  };
}
