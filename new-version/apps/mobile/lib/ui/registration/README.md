# Registration

Gives a person an account or brings them into an organization.

## Responsibilities

- Sign-up when the platform allows it or somebody was invited to an account
- Invitations into an organization, from a link
- A pasted link

Not responsible for:

- Signing in (`ui/authentication`)

## Public API

| Name                                                       | Kind    | Purpose            |
| ---------------------------------------------------------- | ------- | ------------------ |
| `SignUpScreen`, `InvitationScreen`, `InvitationLinkScreen` | screens | Used by the router |

## Business rules

1. Without an open sign-up or an invitation there is no form.
2. An invitation is accepted only by the account with the invited address.
3. Somebody who signs in for an invitation is led back to it.

## Data

The sign-up offer and the invitation, loaded from the API and not kept.

Personal data: Name, email and password while the form is open; nothing is stored (SEC-PII-02).

## Dependencies

`data/repositories/registration` and `session`.
