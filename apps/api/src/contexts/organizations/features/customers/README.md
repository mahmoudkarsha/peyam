# Customers

The customers and the organizations of the whole platform, for the operations console.

## Responsibilities

- Finding customers and organizations across all of them.
- Making a customer with its first organization and the owner's membership.
- Changing what a customer may do.
- Giving each new customer its subscription ([subscriptions](../subscriptions/README.md)).
- That a person is in the organizations of one customer only.

Not responsible for: whether a super admin asks and may, the rules of a change, and the audit log (`operations`); the organizations that people make themselves ([organization-creation](../organization-creation/README.md)); suspending ([organization-standing](../organization-standing/README.md)).

## Public API

| Name                                                      | Kind    | Purpose                                                    |
| --------------------------------------------------------- | ------- | ---------------------------------------------------------- |
| `Customers.list`, `find`                                  | Service | Customers with their owner and organizations               |
| `Customers.findAndHold`, `change`                         | Service | A change, for which others wait until the transaction ends |
| `Customers.madeWith`, `make`                              | Service | A new customer, once for each key                          |
| `OrganizationsOfPlatform.list`, `find`, `people`, `count` | Service | Organizations across all customers, never what they keep   |
| `OrganizationsOfPlatform.idsInUse`                        | Service | For work that goes through all of them, one after another  |
| `OrganizationsOfPlatform.rename`                          | Service | Another name, with its entry in the audit log              |
| `OneCustomer.enter`, `enterOrganization`                  | Service | Before a membership is made, in the same transaction       |
| `OneCustomer.refuseAddress`                               | Service | Only looks, before somebody is invited                     |

## Business rules

1. Each call joins the transaction of the caller, so that a change and its entry in the audit log are saved together.
2. Nothing here reads the data of an organization, only its name, its slug and who is in it. Those tables have no row-level security, because the login reads them before it knows the organization.
3. A customer, its organization, the owner's account and the membership are made together or not at all. The organization comes before the account, because it vouches for the address.
4. The first owner stays the owner of the customer (`customers.owner_user_id`), whoever owns the organization later. The field is empty once that account is deleted.
5. The same key gives the same customer for 24 hours. Whoever sends it at the same moment waits.
6. The lists are newest first, and no sign in a search is a wildcard. They have deleted organizations too, until their data is removed. The count leaves them out.
7. **One person belongs to one customer** (`ACCOUNT_IN_OTHER_CUSTOMER`). Whoever makes a membership calls `OneCustomer` first: it holds a lock on the person until the transaction ends, so of two customers at the same moment one is refused. Memberships of deleted organizations count until their data is removed.

8. A customer is never without a subscription: it is made in the same transaction.
9. A deleted customer stays in the list until it is erased, with the day. [Data deletion](../data-deletion/README.md) deletes it.

## Data

`customers`, `organizations` and `members` of the login library.

Personal data: which person a customer was made with, to help them get in; kept until the account is deleted.

## Dependencies

- [member-profiles](../member-profiles/README.md): the profile of the first owner.
- `operations` gives it the function that makes the owner's account.
