// Without the letters and digits that look alike, because somebody reads it aloud or copies it by hand.
const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const LENGTH = 16;

/** A random password that works once: 16 characters in groups of four, from the browser's secure random numbers. */
export function temporaryPassword(): string {
  // Numbers above the last full multiple would make some letters likelier, so they are drawn again.
  const limit = 256 - (256 % ALPHABET.length);
  let password = "";
  const byte = new Uint8Array(1);
  while (password.length < LENGTH) {
    crypto.getRandomValues(byte);
    const value = byte[0] ?? limit;
    if (value < limit) password += ALPHABET.charAt(value % ALPHABET.length);
  }
  return password.match(/.{4}/g)?.join("-") ?? password;
}
