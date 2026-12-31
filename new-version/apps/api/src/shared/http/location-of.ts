import {
  type CallHandler,
  type ExecutionContext,
  mixin,
  type NestInterceptor,
  UseInterceptors,
} from "@nestjs/common";
import type { Response } from "express";
import { type Observable, tap } from "rxjs";

/** For a `POST` that creates something: its answer has a `Location`, this address with the `id` of what it made (API-DES-04). */
export const LocationOf = (address: string): MethodDecorator => {
  class LocationInterceptor implements NestInterceptor<{ id: string }> {
    intercept(
      context: ExecutionContext,
      next: CallHandler<{ id: string }>,
    ): Observable<{ id: string }> {
      const response = context.switchToHttp().getResponse<Response>();
      return next.handle().pipe(
        tap(({ id }) => {
          response.location(`${address}/${id}`);
        }),
      );
    }
  }
  return UseInterceptors(mixin(LocationInterceptor));
};
