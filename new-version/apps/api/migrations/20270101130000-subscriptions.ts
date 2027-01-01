import { Migration } from "@mikro-orm/migrations";

/**
 * Plans, the subscription of each customer, payments, and what the plan's storage is measured with. They belong to customers and not to
 * organizations, so they have no row-level security. Like the other tables of this area they refer to no table outside it: whoever
 * removes a customer removes its subscription, and a payment stays with the name of the customer.
 */
export class Subscriptions extends Migration {
  override up(): void {
    this.addPlans();
    this.addSubscriptions();
    this.addPayments();
    this.addFirstPlans();
    this.addSql(`
      alter table customers add column deleted_at timestamptz;
      comment on column customers.deleted_at is 'Since then it is closed. 30 days later it is erased';
      create index customers_deleted_at_idx on customers (deleted_at) where deleted_at is not null;
      alter table organizations add column deleted_with_customer boolean not null default false;
      comment on column organizations.deleted_with_customer is 'It comes back with its customer. One that an owner deleted before does not';
      -- Here and not with the other settings: the login asks for it before it works for an organization.
      alter table organizations add column second_step_required boolean not null default false;
      comment on column organizations.second_step_required is 'Nobody works in it without a second step at the login';
      alter table sessions add column second_step boolean not null default false;
      comment on column sessions.second_step is 'This login was made with a code, or goes on from one that was';
    `);
  }

  private addPlans(): void {
    this.addSql(`
      create table organizations.plans (
        id uuid constraint plans_pkey primary key,
        name text not null constraint plans_name_check check (char_length(name) between 1 and 60),
        description text constraint plans_description_check check (char_length(description) <= 300),
        price_amount bigint constraint plans_price_amount_check check (price_amount >= 0),
        price_currency text constraint plans_price_currency_check check (price_currency ~ '^[A-Z]{3}$'),
        trial_days integer not null constraint plans_trial_days_check check (trial_days between 0 and 365),
        members_limit integer constraint plans_members_limit_check check (members_limit >= 1),
        storage_bytes_limit bigint constraint plans_storage_bytes_limit_check check (storage_bytes_limit >= 1),
        recording_included boolean not null,
        visible boolean not null,
        default_plan boolean not null default false,
        retired_at timestamptz,
        first_used_at timestamptz,
        idempotency_key text constraint plans_idempotency_key_key unique,
        version integer not null default 1,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        constraint plans_price_check check ((price_amount is null) = (price_currency is null)),
        constraint plans_default_plan_check check (not (default_plan and retired_at is not null))
      );
      comment on column organizations.plans.members_limit is 'Missing: unlimited';
      comment on column organizations.plans.storage_bytes_limit is 'Missing: unlimited';
      comment on column organizations.plans.first_used_at is 'Since a customer had it, it can only be retired';
      create unique index plans_name_key on organizations.plans (lower(name));
      create unique index plans_default_plan_key on organizations.plans (default_plan) where default_plan;
    `);
  }

  private addSubscriptions(): void {
    this.addSql(`
      create table organizations.subscriptions (
        id uuid constraint subscriptions_pkey primary key,
        customer_id uuid not null constraint subscriptions_customer_id_key unique,
        plan_id uuid not null constraint subscriptions_plan_id_fkey references organizations.plans (id),
        next_plan_id uuid constraint subscriptions_next_plan_id_fkey references organizations.plans (id),
        next_plan_at timestamptz,
        paid_by text not null constraint subscriptions_paid_by_check check (paid_by in ('TRIAL', 'HAND')),
        ends_at timestamptz(3) not null,
        cancelled_at timestamptz,
        extra_limits jsonb not null default '{}',
        note text constraint subscriptions_note_check check (char_length(note) <= 500),
        reminded_days integer,
        storage_warned text not null default 'NORMAL'
          constraint subscriptions_storage_warned_check check (storage_warned in ('NORMAL', 'NEARLY_FULL', 'FULL')),
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        constraint subscriptions_next_plan_check check ((next_plan_id is null) = (next_plan_at is null))
      );
      comment on column organizations.subscriptions.ends_at is 'Until then it is paid, or the trial goes on';
      comment on column organizations.subscriptions.extra_limits is 'What counts instead of the limits of the plan. null: unlimited';
      comment on column organizations.subscriptions.reminded_days is 'The last reminder of this end was for so many days before it';
      comment on column organizations.subscriptions.storage_warned is 'The last line of the storage for which emails were sent';
      create index subscriptions_plan_id_idx on organizations.subscriptions (plan_id);
      create index subscriptions_next_plan_id_idx on organizations.subscriptions (next_plan_id);
      create index subscriptions_ends_at_id_idx on organizations.subscriptions (ends_at, id);

      -- One number for each organization, because the limit counts for all organizations of a customer together.
      create table organizations.storage_usages (
        id uuid constraint storage_usages_pkey primary key,
        organization_id uuid not null constraint storage_usages_organization_id_key unique,
        customer_id uuid not null,
        used_bytes bigint not null constraint storage_usages_used_bytes_check check (used_bytes >= 0),
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      create index storage_usages_customer_id_idx on organizations.storage_usages (customer_id);
    `);
  }

  private addPayments(): void {
    this.addSql(`
      create table organizations.payments (
        id uuid constraint payments_pkey primary key,
        customer_id uuid not null,
        customer_name text not null,
        plan_id uuid not null constraint payments_plan_id_fkey references organizations.plans (id),
        plan_name text not null,
        months integer not null constraint payments_months_check check (months between 1 and 36),
        paid_amount bigint not null constraint payments_paid_amount_check check (paid_amount >= 0),
        paid_currency text not null constraint payments_paid_currency_check check (paid_currency ~ '^[A-Z]{3}$'),
        received_date date not null,
        starts_at timestamptz not null,
        ends_at timestamptz not null,
        note text constraint payments_note_check check (char_length(note) <= 500),
        recorded_by_user_id uuid,
        before jsonb not null,
        cancelled_at timestamptz,
        idempotency_key text constraint payments_idempotency_key_key unique,
        created_at timestamptz(3) not null default now(),
        updated_at timestamptz not null default now()
      );
      comment on table organizations.payments is 'They stay when the customer is erased, without anything about people';
      comment on column organizations.payments.before is 'What the subscription was before it, for when it is taken back';
      create index payments_created_at_id_idx on organizations.payments (created_at desc, id desc);
      create index payments_customer_id_idx on organizations.payments (customer_id, created_at desc, id desc);
      create index payments_plan_id_idx on organizations.payments (plan_id);
    `);
  }

  /** What a new installation begins with. Super admins change all of it in the console. Customers that exist begin their trial now. */
  private addFirstPlans(): void {
    this.addSql(`
      insert into organizations.plans
        (id, name, trial_days, members_limit, storage_bytes_limit, recording_included, visible, default_plan)
      values
        ('0193a000-0000-7000-8000-000000000001', 'Starter', 14, 10, 10737418240, true, true, true),
        ('0193a000-0000-7000-8000-000000000002', 'Business', 14, 50, 107374182400, true, true, false),
        ('0193a000-0000-7000-8000-000000000003', 'Enterprise', 14, null, 1099511627776, true, true, false);
      insert into organizations.subscriptions (id, customer_id, plan_id, paid_by, ends_at)
        select gen_random_uuid(), c.id, p.id, 'TRIAL', now() + p.trial_days * interval '1 day'
        from customers c cross join organizations.plans p where p.default_plan;
      update organizations.plans p set first_used_at = now()
        where exists (select 1 from organizations.subscriptions s where s.plan_id = p.id);
    `);
  }
}
