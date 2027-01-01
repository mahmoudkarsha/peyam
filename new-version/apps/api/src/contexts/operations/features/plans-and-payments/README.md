# Plans and payments

Plans, what each customer has, and payments, for the operations console.

## Responsibilities

- Plans: making, changing, retiring and deleting them.
- Changing the subscription of a customer.
- Recording a payment, and taking the newest one back.

Not responsible for: the rules, which are in [subscriptions](../../../organizations/features/subscriptions/README.md).

## Public API

| Endpoint                                                        | Permission                            |
| --------------------------------------------------------------- | ------------------------------------- |
| `/v1/operations/plans`                                          | `plan:*`                              |
| `/v1/operations/subscriptions`, `…/customers/{id}/subscription` | `customerSubscription:read`, `update` |
| `/v1/operations/payments`                                       | `payment:*`                           |

[The contract](../../../../../../../contracts/paths/subscriptions.yaml) has all of them.

## Business rules

1. Only super admins. Their permission is `customerSubscription`: `subscription:read` is the one of owners and admins, for their own customer.
2. Everything here is about numbers: how many people, how many bytes, until when. Never what a customer keeps, and nothing about its recordings ([ADR 0006](../../../../../../../docs/adr/0006-recordings-belong-to-the-organization.md)).
3. A plan is changed with the `version` that somebody saw. Of two at the same moment the second one is refused.
4. Every change is in the audit log with its super admin. The feature that it belongs to writes it.

## Data

None of its own.

Personal data: None.

## Dependencies

- `Plans`, `Subscriptions` and `Payments` of `organizations`.
