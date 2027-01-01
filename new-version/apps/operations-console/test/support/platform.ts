import { http, HttpResponse, type HttpHandler } from "msw";

const AT = "2026-12-01T08:00:00Z";
export const CUSTOMER_ID = "11111111-1111-4111-8111-111111111111";
export const ORGANIZATION_ID = "22222222-2222-4222-8222-222222222222";

export const CUSTOMER = {
  id: CUSTOMER_ID,
  name: "Sahel Trading",
  maxOrganizations: 2,
  organizationCount: 1,
  switches: { loginEnabled: true, registrationEnabled: true },
  owner: {
    userId: "u2",
    name: "Rojda Aram",
    email: "rojda@example.test",
    status: "INVITED",
  },
  organizations: [
    { id: ORGANIZATION_ID, name: "Sahel", slug: "sahel", members: 3 },
  ],
  createdAt: AT,
};

export const ORGANIZATION = {
  id: ORGANIZATION_ID,
  customerId: CUSTOMER_ID,
  name: "Sahel",
  slug: "sahel",
  createdAt: AT,
  members: [
    {
      userId: "u2",
      name: "Rojda Aram",
      email: "rojda@example.test",
      role: "OWNER",
      banned: false,
      createdAt: AT,
    },
  ],
};

export const USER = {
  id: "u3",
  name: "Dilan Ferat",
  email: "dilan@example.test",
  emailVerified: true,
  role: "USER",
  banned: false,
  twoFactorEnabled: false,
  createdAt: AT,
};

export const PLAN_ID = "33333333-3333-4333-8333-333333333333";

export const PLAN = {
  id: PLAN_ID,
  name: "Team",
  description: "For a small office.",
  price: { amountMinor: 1999, currency: "EUR" },
  trialDays: 14,
  limits: { members: 10, storageBytes: 10 * 1024 ** 3, recording: true },
  isVisible: true,
  isDefault: false,
  customerCount: 2,
  version: 3,
};

export const SUBSCRIPTION = {
  customer: { id: CUSTOMER_ID, name: "Sahel Trading" },
  plan: { id: PLAN_ID, name: "Team" },
  paidBy: "HAND",
  access: "FULL",
  paidUntil: "2099-03-01T23:59:59Z",
  readOnlyFrom: "2099-03-15T23:59:59Z",
  isCancelled: false,
  limits: PLAN.limits,
  extraLimits: {},
  usage: { members: 3, storageBytes: 1024 ** 3, storageLevel: "NORMAL" },
};

export const PAYMENT = {
  id: "44444444-4444-4444-8444-444444444444",
  customer: { id: CUSTOMER_ID, name: "Sahel Trading" },
  plan: { id: PLAN_ID, name: "Team" },
  months: 3,
  amountMinor: 5997,
  currency: "EUR",
  receivedOn: "2026-12-01",
  paidFrom: "2026-12-01T00:00:00Z",
  paidUntil: "2027-03-01T00:00:00Z",
  recordedByName: "Azad Demir",
  createdAt: AT,
};

const list =
  (...items: unknown[]) =>
  () =>
    HttpResponse.json({ items });
const one = (body: object) => () => HttpResponse.json(body);

/** What the pages of the console ask for. */
export function platformAnswers(): HttpHandler[] {
  return [
    http.get(
      "*/v1/operations/overview",
      one({
        organizations: 3,
        users: 12,
        messageCountLastDay: 4321,
        redis: "DOWN",
        queues: [
          { name: "mail", waiting: 1, active: 0, failed: 2, delayed: 0 },
        ],
      }),
    ),
    http.get("*/v1/operations/customers", list(CUSTOMER)),
    http.get("*/v1/operations/customers/:id", one(CUSTOMER)),
    http.get("*/v1/operations/plans", list(PLAN)),
    http.get("*/v1/operations/subscriptions", list(SUBSCRIPTION)),
    http.get("*/v1/operations/customers/:id/subscription", one(SUBSCRIPTION)),
    http.get("*/v1/operations/payments", list(PAYMENT)),
    http.get(
      "*/v1/operations/organizations",
      list({
        id: ORGANIZATION_ID,
        customerId: CUSTOMER_ID,
        name: "Sahel",
        slug: "sahel",
        members: 3,
        createdAt: AT,
      }),
    ),
    http.get("*/v1/operations/organizations/:id", one(ORGANIZATION)),
    http.get("*/v1/operations/users", list(USER)),
    http.get(
      "*/v1/operations/account-invitations",
      list({
        id: "i1",
        email: "nu@example.test",
        locale: "en",
        status: "PENDING",
        invitedBy: { id: "u1", name: "Azad Demir" },
        expiresAt: AT,
        createdAt: AT,
      }),
    ),
    http.get(
      "*/v1/operations/platform-settings",
      one({ loginEnabled: true, registrationEnabled: false }),
    ),
    http.get(
      "*/v1/operations/limits",
      one({
        addressRequestsPerMinute: {
          value: 600,
          defaultValue: 300,
          minimum: 60,
          maximum: 10_000,
          changed: true,
        },
      }),
    ),
    http.get(
      "*/v1/operations/mail-settings",
      one({
        source: "CONSOLE",
        current: {
          host: "smtp.example.test",
          port: 587,
          username: "acme",
          sender: "hello@example.test",
          passwordSet: true,
        },
        updatedAt: AT,
      }),
    ),
    http.get(
      "*/v1/operations/job-queues",
      list({ name: "mail", failedJobs: 2 }),
    ),
    http.get(
      "*/v1/operations/failed-jobs",
      list({
        id: "j1",
        queue: "mail",
        name: "send-email",
        errorCode: "INTERNAL_ERROR",
        attemptsMade: 3,
        createdAt: AT,
      }),
    ),
    http.get(
      "*/v1/operations/audit-log-entries",
      list({
        id: "a1",
        actorType: "USER",
        actorEmail: "azad@example.test",
        action: "customer.created",
        targetType: "customer",
        ip: "192.0.2.1",
        createdAt: AT,
      }),
    ),
  ];
}
