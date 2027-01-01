# Profile

A user's own account: who they are, where they are logged in, and how they prove it.

## Responsibilities

- Telling a logged-in user who they are and which organizations they belong to.
- The own name and language, and the list of sessions.
- Proving an email address, passwords and the second factor.

Not responsible for: who may sign up (registration), members and roles (`organizations`).

## Public API

None.

## Business rules

1. A logged-in user can read their account: ID, email, name, language, their organizations by name with their role, the active organization (missing while none is chosen), whether they are a super admin and whether their second factor is on. No organization or permission is needed. With an active one they also read whether they may make groups in it.
2. They can change their name (1 to 100 characters) and their language (`ku`, `ar`, `tr`, `en`), also while their organization is suspended.
3. They see where they are logged in: device, address, since when and when last, to about a day. The session that asks comes first. The secret of a session is in no answer.
4. They can end one session, or all others. Ending an unknown one, or one of somebody else, is `SESSION_NOT_FOUND`.
5. The own address can't be changed.
6. An account is usable only after its email address is proven.
7. Confirming an address takes one click in the browser that signed up. Anywhere else the link leads to choosing a new password first, so an account that a stranger made with somebody's address becomes the owner's alone. The link still works after it was only opened.
8. A sign-up with an address that already waits for confirmation gets a new link; its password replaces the earlier one and earlier links stop working. The answer is the same as for a new address. An account in use gets no email.
9. Resetting the password of an unconfirmed account confirms it and removes everything else: the old password, sessions, the second factor. The same for an account that only an admin vouches for; it needs no other password afterwards. This happens before the login library writes the new password: when the app stops in between, nobody has the old access, and the owner of the mailbox tries again.
10. Every password reset by email ends all sessions: one of them may be stolen. A session ends after 30 days without use.
11. A password has 12 to 128 characters.
12. Whoever is logged in has five wrong tries in 15 minutes for the password, over everything that asks for it: changing it and the second factor. They are counted for the person, not for the computer.
13. The second factor (authenticator app and backup codes) is each user's own choice, with two exceptions: a super admin always needs it, and so does everybody in an organization whose owner requires it. Until they have it and have logged in with it, they reach only their own account (`SECOND_STEP_REQUIRED`). They can't switch it off. Switching it on ends all of their other sessions, and a session counts only when it was made with the code.
14. A super admin gets no session from the link of an email: only from the password, and the second factor.
15. Every hour a job (`delete-ended-sessions`) deletes the sessions whose time is over, and the links and codes that nobody can use any more.

## Data

The login tables: `users`, `sessions`, `accounts`, `two_factors`, `verifications`, and `members` to read.

Personal data: name, email, password hash, language, second-factor secret, devices and addresses of sessions, to log the user in; kept until the account is deleted, and a session until it ends.

## Dependencies

- The login library (`shared/authentication`).
- `organizations`: whether somebody may make groups (`People`).
