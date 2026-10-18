import { HttpException, HttpStatus } from '@nestjs/common';

/** Stable call error codes (socket ack `code`, REST body `code`) and their HTTP status. */
const STATUS: Record<string, number> = {
  CALLS_DISABLED: HttpStatus.FORBIDDEN,
  VIDEO_DISABLED: HttpStatus.FORBIDDEN,
  CALLS_NOT_ALLOWED: HttpStatus.FORBIDDEN,
  GROUP_CALLS_DISABLED: HttpStatus.FORBIDDEN,
  SCREEN_SHARE_DISABLED: HttpStatus.FORBIDDEN,
  FORBIDDEN: HttpStatus.FORBIDDEN,
  CALL_REMOVED: HttpStatus.FORBIDDEN,
  SFU_UNAVAILABLE: HttpStatus.SERVICE_UNAVAILABLE,
  RECORDING_UNAVAILABLE: HttpStatus.SERVICE_UNAVAILABLE,
  CLIENT_UPGRADE_REQUIRED: 426,
  SFU_REQUIRED: HttpStatus.CONFLICT,
  CALL_IN_PROGRESS: HttpStatus.CONFLICT,
  ALREADY_IN_CALL: HttpStatus.CONFLICT,
  BUSY: HttpStatus.CONFLICT,
  CALL_FULL: HttpStatus.CONFLICT,
  CALL_NOT_FOUND: HttpStatus.NOT_FOUND,
  NOT_IN_CALL: HttpStatus.NOT_FOUND,
};

const MESSAGES: Record<string, string> = {
  CALLS_DISABLED: 'Calls are disabled',
  VIDEO_DISABLED: 'Video calls are disabled',
  CALLS_NOT_ALLOWED: 'Calls are not available in channels',
  GROUP_CALLS_DISABLED: 'Group calls are disabled',
  SCREEN_SHARE_DISABLED: 'Screen sharing is disabled',
  FORBIDDEN: 'Not allowed',
  CALL_REMOVED: 'You were removed from this call',
  SFU_UNAVAILABLE: 'Group calls are not available on this server',
  RECORDING_UNAVAILABLE: 'Call recording is not available on this server',
  CLIENT_UPGRADE_REQUIRED: 'Please update the app to join this call',
  SFU_REQUIRED: 'This call must be started with call:start',
  CALL_IN_PROGRESS: 'A call is already in progress in this conversation',
  ALREADY_IN_CALL: 'Already in a call',
  BUSY: 'User is busy',
  CALL_FULL: 'The call is full',
  CALL_NOT_FOUND: 'Call not found',
  NOT_IN_CALL: 'That person is not in the call',
};

export function callError(code: string, extra: Record<string, unknown> = {}): HttpException {
  return new HttpException({ message: MESSAGES[code] ?? code, code, ...extra }, STATUS[code] ?? HttpStatus.BAD_REQUEST);
}
