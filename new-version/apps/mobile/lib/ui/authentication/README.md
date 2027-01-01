# Authentication

Lets a person get in: sign-in, the second step, and new passwords.

## Responsibilities

- Sign-in with email and password, and the code of an authenticator app or a recovery code
- A forgotten password, a new one from an emailed link, and replacing a temporary one
- The start: looking at the stored login

Not responsible for:

- Sign-up and invitations (`ui/registration`)
- Setting up the second step (`ui/second_step`)

## Public API

| Name                                                                                                                       | Kind    | Purpose            |
| -------------------------------------------------------------------------------------------------------------------------- | ------- | ------------------ |
| `SignInScreen`, `SecondStepScreen`, `ForgotPasswordScreen`, `NewPasswordScreen`, `TemporaryPasswordScreen`, `SplashScreen` | screens | Used by the router |

## Business rules

1. A new password has at least 12 characters and is typed twice.
2. With a temporary password nothing else opens until it is replaced.
3. A login that the API ends leads back to the sign-in, which says so.

## Data

The session of `SessionRepository`; the token is in the secure storage of the phone.

Personal data: The email address and the password while the form is open; the session token until sign-out (SEC-PII-02).

## Dependencies

Better Auth on the API; `data/repositories/session` and `registration`.
