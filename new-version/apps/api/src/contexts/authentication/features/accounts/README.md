# Accounts

Accounts that somebody else makes.

## Responsibilities

- Making the account of somebody who is added to an organization, who comes with the link of an invitation, or who owns a new customer.

Not responsible for: signing up ([registration](../registration/README.md)), the membership (`organizations`).

## Public API

| Name                                           | Kind    | Purpose                                              |
| ---------------------------------------------- | ------- | ---------------------------------------------------- |
| `AccountDirectory.makeAdded`                   | Service | With a first password that somebody else chose       |
| `AccountDirectory.makeInvited`                 | Service | For somebody who has the link of an invitation       |
| `AccountDirectory.makeWithoutPassword`         | Service | For somebody who gets a link to choose the first one |
| `AccountDirectory.hashPassword`, `tellCreated` | Service | Before that transaction, and after it                |

## Business rules

1. An account that an organization adds is only **vouched for**: nobody has proven the address. Resetting the password by email proves it, removes the mark, and ends everything that somebody else may have put into the account ([profile](../profile/README.md)).
2. A password that somebody else chose has to be changed before anything else (`PASSWORD_CHANGE_REQUIRED`).
3. Nobody joins an organization without their own yes. An address that has an account can't be added (`ACCOUNT_EXISTS`), and the answer says nothing about that person.
4. An account that nobody confirmed is replaced when the address is added: its password was chosen by somebody unknown.
5. The account has the language that whoever made it said, until the person chooses another one.
6. Whoever comes with the link of an invitation read it in their mailbox: the address is proven, and the password is their own.
7. When a customer is erased, the accounts of its people go (`PeopleLeftBehind`), as with the script `delete-account`. Whoever is in an organization by then keeps theirs, and so does a super admin.

## Data

- `users` and `accounts` of the login library.
- `authentication.vouched_accounts`: accounts that only an organization vouches for, and which one that was.

Personal data: that an organization made the account of somebody; kept until they prove the address or the account is deleted.

## Dependencies

- `shared/authentication`: hashing passwords, and telling others of new accounts.
