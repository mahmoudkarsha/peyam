/** The text of a query, with `?` for every value. MikroORM writes the values into the text, and they are personal data (OBS-TRC-01d). */
export function withoutValues(sql: string): string {
  return sql.replaceAll(
    /'(?:[^']|'')*(?:'|$)|(?<![\w$"])\d+(?:\.\d+)?\b/g,
    "?",
  );
}
