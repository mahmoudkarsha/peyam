# authorization

The roles of people and members, and what each may do.

## Install

```bash
pnpm install
```

## Usage

```ts
import { permissionsOfMember } from "@newstarters/talk-authorization";

permissionsOfMember("member").includes("message:create"); // true
```

A person's own role is `user` or `super-admin` (`src/permissions.ts`). What somebody may do in an organization comes from their membership: `member`, `admin` or `owner`
(`src/organization-permissions.ts`). The names are the ones that `contracts/` uses: a new permission is added to both together.

A super admin has no permission on what an organization writes, sends or records ([ADR 0006](../../docs/adr/0006-recordings-belong-to-the-organization.md)). Recordings belong to the owners alone. A test in `src/permissions.test.ts` holds both.

## Contributing

See [Contributing](../../README.md#contributing) in the root README.

## License

UNLICENSED
