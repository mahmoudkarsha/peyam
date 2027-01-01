# Data Access

Part of [Tech Stack](index.md).

## TECH-DATA-01 The domain style picks the library

The app's `domain` in `project.yml` ([DES-DOM-01](../../choices/domain/index.md))
decides how it talks to the database, so nobody chooses per feature:

| Stack | `rich`, `ddd` (load, change through methods, save) | `simple` (transaction scripts, queries) | Migrations |
|---|---|---|---|
| NestJS | **MikroORM** (unit of work, identity map) | **Drizzle** (SQL in TypeScript) | MikroORM Migrator / drizzle-kit |
| FastAPI | SQLAlchemy 2 ORM (async) | SQLAlchemy 2 (`select()` statements, ORM or Core) | Alembic |
| Spring Boot | Spring Data JPA (Hibernate) | Spring Data JPA, with projections for reads | Flyway |

For MongoDB (DATA-MONGO-01), the libraries are in
DATA-MONGO-05.

- **TECH-DATA-01a** One data access library per database, never two for the same one. Two libraries means two migration
  histories and two connection pools against one database. The one exception is Better Auth, which only reads and writes its own tables: it gets a small pool of its own (`max: 5`) that nothing else uses (AUTHN-IN-02e), and its
  tables are in the same migrations (AUTHN-IN-03).
- **TECH-DATA-01b** Read-heavy queries in a `rich` or `ddd` app (lists, reports) use the same
  library's query builder or plain SQL in a read repository in `infrastructure/`, not a second
  library.

## TECH-DATA-02 The ORM stays out of the domain

With `rich` and `ddd`, ORM entities (MikroORM entities, SQLAlchemy models, JPA entities) live in
the persistence layer and are mapped to domain objects (STR-07b, DES-DOM-03h). ORM decorators,
base classes and annotations never appear in `domain/`.

## TECH-DATA-03 Migrations are the only way to change the schema

- **TECH-DATA-03a** Every schema change is a migration file, committed with the code that needs it
  and run by the release step (DEP-MIG-*).
- **TECH-DATA-03b** Automatic schema sync is off everywhere except a throwaway local database:
  no MikroORM `schema:update`, no `drizzle-kit push`, no SQLAlchemy `create_all()` outside tests,
  and Hibernate runs with `spring.jpa.hibernate.ddl-auto=validate`.
- **TECH-DATA-03c** Migrations are generated from the model diff where the tool can
  (MikroORM, drizzle-kit, Alembic autogenerate), then read and corrected by hand before commit.
  Flyway migrations are written as SQL.

## TECH-DATA-04 NestJS with MikroORM

- **TECH-DATA-04a** `@mikro-orm/nestjs` registers MikroORM in `shared/database/`, and its request
  context gives each request its own `EntityManager`.
- **TECH-DATA-04b** The `UnitOfWork` from `shared/database/` (NEST-LAY-02) runs the work in
  `em.transactional()`. Repositories use the injected `EntityManager`; inside the transaction
  MikroORM resolves it to the transaction's own fork, so every repository in a use case shares
  one transaction.
- **TECH-DATA-04c** MikroORM entities live in the persistence folder next to the repository that
  maps them (`infrastructure/order.orm-model.ts`).

It is [mikro-orm-unit-of-work.ts](templates/nestjs/database/mikro-orm-unit-of-work.ts) (TECH-DATA-06).

## TECH-DATA-05 NestJS with Drizzle

- **TECH-DATA-05a** Tables are declared with `pgTable` in the feature's `data/` folder
  (`data/orders.table.ts`, DES-VSA-01), and the Drizzle client is a provider in
  `shared/database/`.
- **TECH-DATA-05b** The `DrizzleUnitOfWork` ([template](templates/nestjs/database/drizzle-unit-of-work.ts)) runs the work in `db.transaction()` and hands the slice the
  transaction (`tx`) to query with (NEST-VSA-03).

```ts
const order = await this.uow.run(async (tx) => {
  const [order] = await tx
    .select()
    .from(orders)
    .where(eq(orders.id, request.orderId))
    .for("update"); // nobody else can change it until this is done (DATA-SCH-07)
  if (!order) throw new OrderNotFoundError(request.orderId);
  if (order.status === "SHIPPED") throw new OrderAlreadyShippedError(order.id);
  const [cancelled] = await tx
    .update(orders)
    .set({ status: "CANCELLED" })
    .where(eq(orders.id, order.id))
    .returning();
  return cancelled;
});
```

## TECH-DATA-06 One unit of work for everything

A use case, the message about it, a job and the counter of a limit often have to be saved **together**. They come from different folders, and none
of them should have to know the others' library. So the app has one `UnitOfWork`, and whoever is called inside it takes part by itself:

```ts
await this.uow.run(async () => {
  const order = await this.orders.get(id);
  order.cancel();
  await this.orders.save(order);
  await this.outbox.add({ kind: "event", name: "order-cancelled", subject: id, data: { orderId: id } });
});
```

- **TECH-DATA-06a** The app uses the templates, copied to `src/shared/database/`: [unit-of-work.ts](templates/nestjs/database/unit-of-work.ts), and the one for its
  library. The database module provides it once, as `UnitOfWork`.
- **TECH-DATA-06b** `run(work)` is for work that belongs to no organization, `runFor(organizationId, work)` for one organization's data
  ([TENANT-04](../../choices/multitenancy/index.md)).
- **TECH-DATA-06c** Called inside another one, it **joins** that transaction. So a use case can be called by a controller, and also by the receiver of a message, whose
  note "done" is then saved with it. An error always goes through to the outermost one: whoever catches it halfway would save half of the work.
- **TECH-DATA-06d** SQL of our own that has to be in the transaction uses `uow.query("… $1", [value])`. Outside of a transaction it throws, and also when an `await`
  is missing and the transaction has ended already.

| Stack | The same |
|---|---|
| Spring Boot | `@Transactional`: called inside another one, it joins it (`REQUIRED`, the default) |
| FastAPI | The `UnitOfWork` of the request or the message, passed to everything that takes part. Only the outermost one commits |

*Checked (2026-12-25) with MikroORM 7.2 and Drizzle 0.45 on Postgres 17: work inside work, an error after the inner one, 200 at once for two organizations, a missing `await`, and
pg-boss in the same transaction.*
