import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import mongoose from 'mongoose';

/** Uniform JSON error body: { statusCode, error, message, issues? }. */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('HttpException');

  catch(exception: unknown, host: ArgumentsHost): void {
    if (host.getType() !== 'http') return;
    const res = host.switchToHttp().getResponse<Response>();
    if (res.headersSent) return;

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let body: Record<string, unknown> = { message: 'Internal server error' };

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const r = exception.getResponse();
      body = typeof r === 'string' ? { message: r } : { ...(r as Record<string, unknown>) };
    } else if (exception instanceof mongoose.Error.CastError) {
      status = HttpStatus.BAD_REQUEST;
      body = { message: `Invalid ${exception.path}` };
    } else if ((exception as { code?: number })?.code === 11000) {
      status = HttpStatus.CONFLICT;
      body = { message: 'Already exists' };
    } else {
      this.logger.error(exception);
    }

    res.status(status).json({ statusCode: status, error: HttpStatus[status] ?? 'Error', ...body });
  }
}
