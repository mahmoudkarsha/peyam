# Customers and the Audit Log

Part of [Operations console](index.md). Payments by card use these tables too, also without the console.

## How it works

A **customer** is the company that pays. It has one or more organizations. These tables say who the customers are, what they may do, and who changed that.
Without the console, `platform_settings` and the three columns with `_enabled` are left out, and "the console" below is a script or the app itself.

## OPS-05 The audit log

Every change made in the console, and by the script, adds a row: who, what, about which customer, and the values before and after.

- **OPS-05a** The row is written in the same transaction as the change, when both are in our own tables. When Better Auth makes the change, the row is written
  right after it.
- **OPS-05b** The app can add rows and read them. It can't change or delete them:
  `revoke update, delete on audit_log from shop_app;` is in the migration that makes the table.
- **OPS-05c** It has IDs, not names or email addresses. Passwords and links are never in it.

## OPS-06 The tables

They describe the customers, and hold none of their data. So they have no row-level security, and are exceptions in the test of
[TENANT-SHARED-04](../multitenancy/shared-tables.md).

```sql
create table customers (
  id uuid primary key,
  name text not null,
  max_organizations integer not null default 1 check (max_organizations >= 1),
  organization_count integer not null default 0 check (organization_count between 0 and max_organizations),
  login_enabled boolean not null default true,
  registration_enabled boolean not null default true,
  api_enabled boolean not null default true,
  created_at timestamptz not null default now()
);
-- One row: the switches for everybody.
create table platform_settings (
  id boolean primary key default true check (id),
  login_enabled boolean not null default true,
  registration_enabled boolean not null default true,
  api_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
insert into platform_settings default values;
create table audit_log (
  id uuid primary key,
  created_at timestamptz not null default now(),    -- an entry never changes, so it has no updated_at
  user_id uuid,
  action text not null,
  about_type text not null,
  about_id uuid,
  before jsonb,
  after jsonb
);
```

- **OPS-06a** `organizations` has a `customer_id` (Better Auth: `additionalFields` of the organization plugin).
- **OPS-06b** When the product is a shop that has customers itself, those have another name in the code, such as `buyers`.
