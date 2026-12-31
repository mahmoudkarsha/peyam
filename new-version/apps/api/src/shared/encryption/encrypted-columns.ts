/** A column that holds values of `SecretBox`. Its table has a column `id`, a `uuid` or a text. */
export interface EncryptedColumn {
  /** With its schema, as in the `Place` of its values. */
  readonly table: string;
  readonly column: string;
  /** The table has an `organization_id`, under row-level security, and its values are bound to it. */
  readonly isPerOrganization: boolean;
}

/**
 * Every encrypted column of the database. A feature that adds one adds it here, or a new key never reaches its rows: a test
 * compares this list with the columns whose names end in `_ciphertext` or `_encrypted`.
 */
export const ENCRYPTED_COLUMNS: readonly EncryptedColumn[] = [
  {
    table: "public.mail_settings",
    column: "password_ciphertext",
    isPerOrganization: false,
  },
];
