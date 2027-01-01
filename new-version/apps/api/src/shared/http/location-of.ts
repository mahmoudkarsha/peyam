import {
  type CallHandler,
  type ExecutionContext,
  mixin,
  type NestInterceptor,
  UseInterceptors,
} from "@nestjs/common";
import type { Response } from "express";
import { type Observable, tap } from "rxjs";

/** An answer with the ID of what was made, in the field with this name. */
type Made = Readonly<Record<string, unknown>>;

/**
 * For a `POST` that creates something: its answer has a `Location`, this address with the ID of what it made (API-DES-04). The ID is in
 * `id`, or in the field that is named here.
 */
export const LocationOf = (address: string, field = "id"): MethodDecorator => {
  class LocationInterceptor implements NestInterceptor<Made> {
    intercept(
      context: ExecutionContext,
      next: CallHandler<Made>,
    ): Observable<Made> {
      const response = context.switchToHttp().getResponse<Response>();
      return next.handle().pipe(
        tap((made) => {
          response.location(`${address}/${String(made[field])}`);
        }),
      );
    }
  }
  return UseInterceptors(mixin(LocationInterceptor));
};
