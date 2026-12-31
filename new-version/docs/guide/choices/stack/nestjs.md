# Stack: NestJS (TypeScript)

Applies on top of the general rules in [rules/structure](../../rules/structure/index.md).

## 1. Folder structure

```
api/
├── src/
│   ├── main.ts                         # bootstrap only: create app, global pipes, listen
│   ├── app.module.ts                   # imports config, shared and feature modules
│   ├── config/
│   │   ├── config.module.ts
│   │   ├── env.schema.ts               # validates environment variables at startup
│   │   └── database.config.ts
│   ├── shared/
│   │   ├── errors/                     # domain error base class, exception filter
│   │   ├── authentication/             # guard, current-user decorator (STYLE-NAME-10)
│   │   ├── authorization/              # guard that checks permissions
│   │   ├── http/                       # interceptors, pagination DTOs
│   │   └── database/                   # DB module, transaction helper
│   └── features/
│       └── orders/                     # inside: set by the architecture (below)
├── migrations/                         # database migrations
├── test/                               # rules/testing
│   ├── support/                        # fakes, builders
│   └── integration/
│       ├── orders/cancel-order.int.test.ts
│       └── contract/
├── nest-cli.json
├── tsconfig.json
├── oxlint.config.ts
└── package.json
```

The folders inside a feature depend on the app's architecture ([DES-ARCH-01](../architecture/index.md)). For `layered`, see layered/nestjs.md.
When a rule below and the architecture's page name different folders, the architecture's page wins.

### Rules

- **NEST-STR-01** One Nest module per feature, in the feature root: `<feature>.module.ts`.
- **NEST-STR-02** An interface that is injected (a repository, a gateway) is an **abstract class**: it works as DI
  token without extra string tokens. The feature module binds it:
  `{ provide: OrderRepository, useClass: DbOrderRepository }`. Which interfaces there are, and where they live, is on the
  architecture's page.
- **NEST-STR-03** Other features import `OrdersModule` and use only the providers listed in its
  `exports`, imported through `@/features/orders` (the feature's `index.ts`).
- **NEST-STR-04** Controllers only translate HTTP ↔ application: validate the request DTO, call
  one service method or use case, map the result to a response DTO.
- **NEST-STR-05** Request and response DTOs are separate classes. Domain entities and ORM models
  are never returned from a controller.
- **NEST-STR-06** Cross-cutting Nest pieces (filters, guards, interceptors, pipes) live in
  `shared/<purpose>/`, not in a feature, unless only that feature uses them.
- **NEST-STR-07** Tests follow [rules/testing](../../rules/testing/structure-and-naming.md): unit tests sit next to the file
  (`*.test.ts`, not Nest's default `*.spec.ts`); integration tests that boot the app live in
  `test/integration/<feature>/` (`*.int.test.ts`).

### Naming

| Thing | Convention | Example |
|---|---|---|
| Folders | kebab-case | `features/order-history/` |
| Files | kebab-case + role suffix; singular entity, plural feature (STYLE-NAME-08) | `order.controller.ts`, `order.service.ts`, `orders.module.ts` |
| Request / response DTOs | `<action>-<thing>.request.ts`, `<thing>.response.ts` | `create-order.request.ts` |
| ORM model | `<thing>.orm-model.ts` | `order.orm-model.ts` |
| Repository implementation | `<technology>-<entity>.repository.ts` | `db-order.repository.ts` |
| Classes | PascalCase + role suffix | `OrderController`, `CreateOrderRequest`, `OrdersModule` |
| Tests | `.test.ts` next to the file; `.int.test.ts` in `test/integration/` | `order.test.ts` |

- **NEST-STR-08** One alias, `@/` → `src/`. `nest build` turns it into real paths.

### Modules and settings

A new Nest app is an **ES module** (`"type": "module"`, `"module": "nodenext"`). So every import of our own files names the file, with `.js` although it is a `.ts`: `./order.js`, `@/features/orders/index.js`.

`tsconfig.json`: `strict`, `noUncheckedIndexedAccess` and `noImplicitOverride` (QUAL-LINT-01), `emitDecoratorMetadata` and `experimentalDecorators` for Nest, and

```json
"include": ["src", "test", "migrations"]
```

without the config files next to it. `oxlint.config.ts` imports a file outside the app, which `tsc` refuses. `tsconfig.build.json` has only `src`, without the tests, and `"rootDir": "./src"`.

Settings are read once, in `src/config/` (SEC-SECRET-05). Features and `shared/` import them from there, or get them from Nest's `ConfigService`. `domain/` does neither.

### The database's first day

`src/db/migrate.ts` is what `node dist/db/migrate.js` starts ([DEP-MIG-01](../../rules/migrations/index.md)). With MikroORM:

```ts
const orm = await MikroORM.init({
  clientUrl: migrationDatabaseUrl, // the owner's login (DEP-MIG-02)
  extensions: [Migrator],
  entities: [],
  discovery: { warnWhenNoEntities: false },
  migrations: { path: fileURLToPath(new URL("../../migrations", import.meta.url)), glob: "!(*.d).ts", snapshot: false },
});
try {
  await orm.migrator.up();
} finally {
  await orm.close();
}
```

- **NEST-MIG-01** A migration is `migrations/<time>-<what>.ts`: `20261225070000-login.ts`. MikroORM runs them in the order of their names.
- **NEST-MIG-02** They aren't compiled. In production, Node runs the `.ts` file and only leaves the types out. So a migration has no `enum`, no `namespace` and no constructor parameter with `private`: these need a compiler, and
  would fail on the server first. `"erasableSyntaxOnly": true` in a `tsconfig` of that folder finds them.

### Enforcement

- **NEST-STR-09** Layer and feature boundaries are enforced with `eslint-plugin-boundaries` in oxlint, in
  CI; file naming with `eslint-plugin-check-file`; circles with dependency-cruiser
  ([STR-DEP-04](../../rules/structure/dependencies.md)).

## 2. Code documentation

TSDoc syntax, following the rules in [rules/documentation/code-documentation.md](../../rules/documentation/code-documentation.md).

- **NEST-DOC-01** Controller methods and request/response DTOs get a one-line summary only. HTTP
  details (status codes, field meanings) are documented in the API contract, not repeated in code.
- **NEST-DOC-02** Constructor parameters that are injected dependencies are not documented.

```ts
/**
 * Places and cancels orders.
 *
 * Owns the order lifecycle. Payment is handled by the payments feature, which listens to
 * order events.
 */
@Injectable()
export class OrderService {
  constructor(private readonly orders: OrderRepository) {}

  /**
   * Places an order for a customer.
   *
   * @param customerId - Customer placing the order.
   * @param items - At least one item; quantities must be positive.
   * @returns The stored order with status `PENDING`.
   * @throws ProductNotFoundError when an item's product doesn't exist.
   */
  async place(customerId: string, items: OrderItemInput[]): Promise<Order> {}
}
```

**Enforcement (NEST-DOC-03):** same as React: `eslint-plugin-jsdoc` (`require-jsdoc`,
`publicOnly`) and `eslint-plugin-tsdoc`.

## 3. Libraries

Data access depends on the app's domain style: MikroORM for `rich` and `ddd`, Drizzle for `simple`
([TECH-DATA-01](../../rules/tech-stack/data-access.md)). Other libraries: [TECH-LIB-01](../../rules/tech-stack/libraries.md).

## 4. Testing

Structure, names and commands: [rules/testing](../../rules/testing/index.md). Tools: Vitest with SWC, Supertest, Testcontainers: [TEST-TOOL-03](../../rules/testing/tools.md).

## 5. Patterns

Set by the app's architecture ([choices/architecture](../architecture/index.md)). For `layered`:
layered/nestjs.md.
