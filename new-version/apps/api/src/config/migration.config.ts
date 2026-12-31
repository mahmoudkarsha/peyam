/** The database, with the login of its owner. Only the migrations use it: `migrate` gets it as its DATABASE_URL (DEP-MIG-02). */
export const migrationDatabaseUrl = databaseUrl();

function databaseUrl(): string {
  const url = process.env["DATABASE_URL"];
  if (!url) throw new Error("Missing environment variable: DATABASE_URL");
  return url;
}
