# Operator settings

What super admins change for the whole installation without the server and without a restart: limits and the mail server.

## Responsibilities

- Showing, changing and resetting the limits.
- Showing, saving, resetting and trying the mail server.
- Telling the super admins about a change of the mail server.

Not responsible for: storing and using the settings (`shared/operator-settings`, `shared/email`, `shared/rate-limits`), the switches ([customers](../customers/README.md)).

## Public API

None.

## Business rules

1. Everything is for super admins (`platformSettings:read`, `update`).
2. A limit is a whole number in its range, or `null` for the default. There is one: `addressRequestsPerMinute`, how many requests one address may send in a minute (100 to 100,000, 600 unless changed). Endpoints with a stricter limit of their own keep it.
3. The mail server is only here, never in a variable of the server. After a reset there is none, and nobody gets emails. On a developer's computer the mail catcher (`MAIL_CATCHER`) gets the emails while no mail server is stored: `source` says so.
4. Saving, resetting and trying the mail server needs the password and the code of the second factor. Without a second factor: `SECOND_FACTOR_NEEDED`. After 5 tries in 15 minutes the account waits, and nothing is accepted while that can't be counted.
5. No answer has the password, only whether there is one.
6. A stored password stays only for the same host, port and username, else `MAIL_PASSWORD_REQUIRED`. This also holds for a test email.
7. The host of a mail server must be public (`MAIL_HOST_NOT_ALLOWED`), looked up again at every connection. The connection is always encrypted.
8. Emails are in the language of who gets them. A test email goes only to the super admin who asks, and stores nothing. When it fails, `reason` says why in our own words.
9. A change is told to all super admins by email, through the mail server from before the change. When that fails, the change stands and it is logged.
10. Two changes at the same moment: the second one is refused (`CONCURRENT_CHANGE`).
11. Audit, with values before and after: `platform-limits.updated`, `mail-settings.updated`, `mail-settings.reset`. Of the password it says only `set`, `removed` or `unchanged`. Username and sender are left out, because they can be the address of a person.

## Data

`platform_limits` and `mail_settings`, by the stores of `shared/operator-settings`. The password is encrypted (`SecretBox`).

Personal data: username and sender of the mail server can be the address of a person, to send emails; kept until they are changed.

## Dependencies

- `authentication`: the addresses and languages of the super admins.
- `shared/authentication`: the password and the second factor.
- `shared/email`: the connection to a mail server.
