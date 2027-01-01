import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Client } from "pg";
import { GenericContainer, Wait } from "testcontainers";
import type { TestProject } from "vitest/node";
import { runMigrations } from "../../src/db/run-migrations.js";
import { TEST_PASSWORD } from "./test-password.js";

/** Where the servers of this run are. Each worker of Vitest has a database of its own on them. */
export interface TestServers {
  /** `host:port` of Postgres. */
  postgres: string;
  /** `host:port` of Redis. */
  redis: string;
}

declare module "vitest" {
  interface ProvidedContext {
    servers: TestServers;
  }
}

const migrationsOfTheExample = fileURLToPath(
  new URL("example-area/migrations", import.meta.url),
);

/**
 * Starts Postgres and Redis once for the whole run (TEST-TOOL-02): the base images of the project's own, with their start scripts. So the
 * tests have the same logins with the same rights as a server, and no image is built for them. The migrations run as the owner.
 */
export default async function setup(
  project: TestProject,
): Promise<() => Promise<void>> {
  const [postgres, redis] = await Promise.all([startPostgres(), startRedis()]);
  const servers = {
    postgres: `${postgres.getHost()}:${postgres.getMappedPort(5432)}`,
    redis: `${redis.getHost()}:${redis.getMappedPort(6379)}`,
  };
  const owner = `postgresql://peyam_owner:${TEST_PASSWORD}@${servers.postgres}/peyam`;
  await runMigrations(owner);
  await runMigrations(owner, migrationsOfTheExample);
  await copyDatabase(servers.postgres, project.config.maxWorkers);
  project.provide("servers", servers);
  return async () => {
    await Promise.all([postgres.stop(), redis.stop()]);
  };
}

/** A script of `infra/docker/`, at the place where the project's image has it. */
const script = (source: string, target: string) => ({
  source: fileURLToPath(
    new URL(`../../../../infra/docker/${source}`, import.meta.url),
  ),
  target,
  mode: 0o755,
});

/** The base image of one of the project's own images, as its Dockerfile says it. */
export function baseOf(name: string): GenericContainer {
  const dockerfile = readFileSync(
    new URL(`../../../../infra/docker/${name}/Dockerfile`, import.meta.url),
    "utf8",
  );
  const image = /^FROM (\S+)/m.exec(dockerfile)?.[1];
  if (image === undefined) throw new Error(`${name} has no base image`);
  return new GenericContainer(image).withName(
    `peyam-base-test-${name}-${randomUUID().slice(0, 8)}`,
  );
}

async function startPostgres() {
  return baseOf("postgres")
    .withCopyFilesToContainer([
      script("postgres/add-app.sh", "/usr/local/bin/add-app"),
      script("postgres/add-viewer.sh", "/usr/local/bin/add-viewer"),
      script("postgres/init.sh", "/docker-entrypoint-initdb.d/init.sh"),
    ])
    .withEnvironment({
      POSTGRES_DB: "peyam",
      POSTGRES_PASSWORD: TEST_PASSWORD,
      DB_OWNER_PASSWORD: TEST_PASSWORD,
      DB_APP_PASSWORD: TEST_PASSWORD,
      DB_BACKUP_PASSWORD: TEST_PASSWORD,
    })
    .withExposedPorts(5432)
    .withTmpFs({ "/var/lib/postgresql/data": "rw" })
    .withWaitStrategy(
      // The first time is the server that only makes the logins.
      Wait.forLogMessage(/database system is ready to accept connections/, 2),
    )
    .start();
}

async function startRedis() {
  return baseOf("redis")
    .withCopyFilesToContainer([
      script("redis/start.sh", "/usr/local/bin/start"),
    ])
    .withEntrypoint(["start"])
    .withEnvironment({
      MEMORY_SERVER: "redis-server",
      MEMORY_USER: "redis",
      MEMORY_ROLE: "store",
      MEMORY_SIZE: "64mb",
      MEMORY_APPS: "api",
      MEMORY_API_PASSWORD: TEST_PASSWORD,
      MEMORY_ADMIN_PASSWORD: TEST_PASSWORD,
      MEMORY_BACKUP_PASSWORD: TEST_PASSWORD,
    })
    .withExposedPorts(6379)
    .withWaitStrategy(Wait.forLogMessage(/Ready to accept connections/))
    .start();
}

/**
 * `peyam_1`, `peyam_2` …: test files that run at the same time don't take each other's jobs. In them, everybody may sign up, or every test
 * of an account would have to switch that on first. `peyam` stays as a new installation is.
 */
async function copyDatabase(server: string, copies: number): Promise<void> {
  const admin = new Client({
    connectionString: `postgresql://postgres:${TEST_PASSWORD}@${server}/postgres`,
  });
  await admin.connect();
  for (let copy = 1; copy <= copies; copy += 1) {
    // One after the other: Postgres copies only a database that nobody uses.
    // oxlint-disable-next-line no-await-in-loop
    await admin.query(
      `create database peyam_${copy} template peyam owner peyam_owner`,
    );
    const inside = new Client({
      connectionString: `postgresql://postgres:${TEST_PASSWORD}@${server}/peyam_${copy}`,
    });
    // oxlint-disable no-await-in-loop
    await inside.connect();
    await inside.query(
      "update platform_settings set registration_enabled = true",
    );
    await inside.end();
    // oxlint-enable no-await-in-loop
  }
  await admin.end();
}
