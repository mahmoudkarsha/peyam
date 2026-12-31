import { randomUUIDv7 } from "node:crypto";
import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import type { Pool } from "pg";
import { AppModule } from "@/app.module.js";
import { commandSettings } from "@/config/command.config.js";
import { AUTH_POOL } from "@/shared/authentication/auth.js";
import { LoginLibrary } from "@/shared/authentication/login-library.js";
import {
  EXAMPLE_MEMBERS,
  EXAMPLE_ORGANIZATION,
  EXAMPLE_PASSWORD,
  EXAMPLE_SUPER_ADMIN,
} from "./seed-data.js";
import { requireThisComputer } from "./seed-guard.js";

/**
 * Fills the local database (DATA-SEED-02). It can run again: what is there already stays as it is. Every area adds its data here, through
 * its use cases.
 */
const settings = commandSettings();
// Before anything connects: the app opens its connections as it starts.
requireThisComputer({
  ENVIRONMENT: settings.get("ENVIRONMENT", { infer: true }),
  DATABASE_URL: settings.get("DATABASE_URL", { infer: true }),
  MEMORY_CACHE_URL: settings.get("MEMORY_CACHE_URL", { infer: true }),
  MEMORY_STORE_URL: settings.get("MEMORY_STORE_URL", { infer: true }),
});
const app = await NestFactory.createApplicationContext(AppModule, {
  logger: ["error"],
});
const auth = app.get(LoginLibrary).auth;
const pool = app.get<Pool>(AUTH_POOL);
await addOrganization();
await addPerson({ ...EXAMPLE_SUPER_ADMIN, role: "super-admin" });
for (const { role, ...person } of EXAMPLE_MEMBERS)
  await addMember(await addPerson({ ...person, role: "user" }), role);
await app.close();
process.stdout.write("The local database has its example data.\n");

async function addOrganization(): Promise<void> {
  const { customerId, id, name, slug } = EXAMPLE_ORGANIZATION;
  await pool.query(
    "insert into customers (id, name, organization_count) values ($1, $2, 1) on conflict do nothing",
    [customerId, name],
  );
  await pool.query(
    "insert into organizations (id, customer_id, name, slug) values ($1, $2, $3, $4) on conflict do nothing",
    [id, customerId, name, slug],
  );
}

async function addPerson(person: {
  name: string;
  email: string;
  role: "user" | "super-admin";
}): Promise<string> {
  const { internalAdapter } = await auth.$context;
  const known = await internalAdapter.findUserByEmail(person.email);
  if (known !== null) return known.user.id;
  const { user } = await auth.api.createUser({
    body: {
      ...person,
      password: EXAMPLE_PASSWORD,
      data: { emailVerified: true },
    },
  });
  return user.id;
}

async function addMember(userId: string, role: string): Promise<void> {
  await pool.query(
    "insert into members (id, organization_id, user_id, role) values ($1, $2, $3, $4) on conflict do nothing",
    [randomUUIDv7(), EXAMPLE_ORGANIZATION.id, userId, role],
  );
}
