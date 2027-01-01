import { http, HttpResponse, type HttpHandler } from "msw";
import { SETTINGS } from "./administration";

const GIBIBYTE = 1024 ** 3;

/** The plan of Sahel, as its owners and admins see it. */
export const SUBSCRIPTION = {
  plan: { id: "88888888-8888-4888-8888-888888888888", name: "Team" },
  paidBy: "HAND",
  access: "FULL",
  paidUntil: "2099-03-01T23:59:59Z",
  readOnlyFrom: "2099-03-15T23:59:59Z",
  isCancelled: false,
  limits: { members: 10, storageBytes: 10 * GIBIBYTE, recording: false },
  usage: { members: 3, storageBytes: GIBIBYTE, storageLevel: "NORMAL" },
  contact: { email: "hello@example.test", phone: "+43 1 234567" },
};

export const OFFERED_PLAN = {
  id: "99999999-9999-4999-8999-999999999999",
  name: "Company",
  price: { amountMinor: 4900, currency: "EUR" },
  limits: { members: null, storageBytes: 100 * GIBIBYTE, recording: true },
};

/** What is asked for beside every page: they count unless a test says otherwise. */
export function planAnswers(): HttpHandler[] {
  return [
    http.get("*/v1/organization-settings", () => HttpResponse.json(SETTINGS)),
    http.get("*/v1/subscription", () => HttpResponse.json(SUBSCRIPTION)),
    http.get("*/v1/plans", () => HttpResponse.json({ items: [OFFERED_PLAN] })),
  ];
}
