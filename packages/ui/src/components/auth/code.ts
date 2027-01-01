/** A code of an authenticator app has six digits (RFC 6238). */
export const CODE_LENGTH = 6;

const ARABIC_ZERO = 0x0660;
const PERSIAN_ZERO = 0x06f0;

/** Only the digits, and those of an Arabic keyboard as 0 to 9. */
export function normalizeDigits(text: string): string {
  return text
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - ARABIC_ZERO))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - PERSIAN_ZERO))
    .replace(/\D/g, "");
}

/** "JBSWY3DPEHPK3PXP" becomes "JBSW Y3DP EHPK 3PXP", which is easier to type. */
export function groupKey(key: string): string {
  return key.replace(/(.{4})(?=.)/g, "$1 ");
}
