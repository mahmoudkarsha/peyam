/** What a handle is made of: letters and digits of every script, `.`, `_` and `-`. */
export const HANDLE = /^[\p{L}\p{N}._-]+$/u;
/** A handle has at least so many characters. */
export const MIN_HANDLE = 2;
/** And at most so many. */
export const MAX_HANDLE = 32;
