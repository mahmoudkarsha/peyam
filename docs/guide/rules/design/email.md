# Email

Part of [Design](index.md). Confirming an address, a forgotten password, a receipt: how a project sends email.

## How it works

Every company that sends emails, and every mail server, speaks the same language: **SMTP**. So the app knows only an address, a login and a sender. Another provider
is another value in the settings, never other code.

```mermaid
flowchart LR
  app["api"] -->|"SMTP"| which{"SMTP_HOST"}
  which -->|"on your computer"| catcher["The mail catcher:<br/>shows it, sends nothing"]
  which -->|"on a server"| provider["A mail provider"] --> inbox["Somebody's inbox"]
```

Three things make email different from other calls:

- **It is slow and often fails.** Nobody should wait for it, and the order is placed also when the receipt isn't sent.
- **It gives something away.** An answer that takes longer for a known address tells strangers who has an account. And a link that sets a password *is* the password.
- **Sent isn't arrived.** The provider takes the email, and the inbox may still throw it away as spam.

## DES-MAIL-01 SMTP, behind one interface

- **DES-MAIL-01a** Emails go out over SMTP. The special API of a provider needs an ADR.
- **DES-MAIL-01b** The code knows only an interface, `EmailSender`, in `shared/email/`. One class behind it knows SMTP.

| Stack | Library | Note |
|---|---|---|
| NestJS | [nodemailer](https://nodemailer.com) | Templates: [templates/nestjs/email/](templates/nestjs/email/smtp-email-sender.ts), copied to `src/shared/email/` |
| FastAPI | [aiosmtplib](https://aiosmtplib.readthedocs.io), with Python's own `EmailMessage` | Below |
| Spring Boot | `spring-boot-starter-mail` (`JavaMailSender`) | Below |

## DES-MAIL-02 The settings

| Variable | On your computer | On a server |
|---|---|---|
| `SMTP_HOST` | `localhost`, the mail catcher | The provider's address |
| `SMTP_PORT` | `1025` | `587` when it isn't set. Or `465` |
| `SMTP_USER`, `SMTP_PASSWORD` | Not set | From the provider. The password is a secret ([SEC-SECRET](../security/secrets.md)) |
| `MAIL_FROM` | `shop@example.test` | An address of the project's own domain |

`guide` writes them into `.env.example` and into the Compose files, for every backend of a project with a login.

- **DES-MAIL-02a** They are separate, not one `SMTP_URL`. In an address, a password with a `/` or `@` has to be written in another way, and that goes wrong. Most
  libraries want them separate anyway.
- **DES-MAIL-02b** With a login, the connection is encrypted, or nothing is sent. Several libraries only *try* encryption, and else send the password readable. `587` begins
  readable and switches (STARTTLS), `465` is encrypted from the start.
- **DES-MAIL-02c** There is a timeout: 5 seconds to connect, 10 for an answer ([DES-CALL-01](calls-to-other-systems.md)). nodemailer's own is 2 minutes, Spring has none.

## DES-MAIL-03 Nobody waits for an email

- **DES-MAIL-03a** With [jobs](../../choices/async/index.md), each email is one job. It is saved together with what it is about, and repeated by itself.
- **DES-MAIL-03b** Without jobs, the app starts sending and doesn't wait. The error is caught there, or it could stop the whole app:

  ```ts
  emails.send(email).catch((error: unknown) => {
    logger.error({ err: error, userId, email: "verify-email" }, "an email wasn't sent");
  });
  ```

- **DES-MAIL-03c** An email that must not get lost, such as an invoice, needs jobs. Without them, a restart at the wrong moment loses it.

## DES-MAIL-04 When it fails

- **DES-MAIL-04a** Worth repeating: no connection, no answer, and answers that begin with 4 ("later"). Not worth it: answers that begin with 5 ("never"), such as an address
  that doesn't exist. The template's `EmailError` says which it is.
- **DES-MAIL-04b** Sending is safe to repeat only because twice the same email does little harm. The text says nothing that is wrong the second time.
- **DES-MAIL-04c** The user can ask for the email again, for example with the button "Send it again". Without jobs, that is the only second try.
- **DES-MAIL-04d** Failing emails are visible: every failure is one log line with the kind of email, the user's ID and the code. An alert or a daily look finds them.

## DES-MAIL-05 What is in it, and what isn't logged

- **DES-MAIL-05a** Every email has a text and an HTML version with the same content, made from the same data. Values are escaped in the HTML, because a user may be called `<b>Bo</b>`.
- **DES-MAIL-05b** The address, the text and the link are never logged ([OBS-LOG-06a](../observability/logging.md)). Also not with the error: a mail server repeats the address in its answer.
- **DES-MAIL-05c** A job with a link in it is a secret in the database. It is deleted soon after it is done, and a failed one too.
- **DES-MAIL-05d** Links begin with an address from the settings, never with the request's `Host`. Whoever sends the request chooses that one.
- **DES-MAIL-05e** The email is in the user's language, from the same kind of files as the app's other texts.

## DES-MAIL-06 On your computer, a mail catcher

[Mailpit](https://mailpit.axllent.org) takes every email, and shows it in the browser. It sends none, so no test ever reaches a real person.

| Started with | The emails |
|---|---|
| `scripts/dev-up.sh` | `http://localhost:8025` |
| `scripts/up.sh` | `http://localhost:8125` |

- **DES-MAIL-06a** Only this computer reaches it, and no server ever has it: the links in the emails open accounts.
- **DES-MAIL-06b** It keeps nothing. After a restart it is empty.

## DES-MAIL-07 On a server

- **DES-MAIL-07a** The domain of `MAIL_FROM` says who may send for it: the DNS entries **SPF**, **DKIM** and **DMARC**. The provider shows what to write. Without them, most inboxes take our emails for
  spam.
- **DES-MAIL-07b** Somebody reads what comes back to `MAIL_FROM`, or it forwards to somebody.
- **DES-MAIL-07c** Staging has a login of its own, best with a provider's test inbox. It has test users, and must not write to real people.

## DES-MAIL-08 Tests

- **DES-MAIL-08a** Integration tests put a `FakeEmailSender` in the place of the interface: a list of the emails, and nothing is sent.

  ```ts
  /** Keeps emails instead of sending them. */
  export class FakeEmailSender extends EmailSender {
    readonly sent: Email[] = [];

    send(email: Email): Promise<void> {
      this.sent.push(email);
      return Promise.resolve();
    }

    /** The link in the last email to this address. */
    linkFor(address: string): string {
      const email = this.sent.findLast(({ to }) => to === address);
      return /https?:\/\/\S+/.exec(email?.text ?? "")?.[0] ?? "";
    }
  }
  ```

- **DES-MAIL-08b** E2E tests read the real email in the mail catcher ([TEST-E2E-03](../testing/e2e.md)).

## Setup: FastAPI

```python
# src/myapp/shared/email/smtp_email_sender.py
class SmtpEmailSender(EmailSender):
    """Sends emails over SMTP."""

    def __init__(self, settings: MailSettings) -> None:
        self._settings = settings

    async def send(self, email: Email) -> None:
        settings = self._settings
        message = EmailMessage()
        message["From"], message["To"], message["Subject"] = settings.mail_from, email.to, email.subject
        message.set_content(email.text)
        message.add_alternative(email.html, subtype="html")
        has_login = settings.smtp_user is not None
        is_encrypted = settings.smtp_port == 465
        try:
            await aiosmtplib.send(
                message, hostname=settings.smtp_host, port=settings.smtp_port, timeout=10,
                username=settings.smtp_user, password=settings.smtp_password,
                use_tls=is_encrypted, start_tls=has_login and not is_encrypted,
            )
        except aiosmtplib.SMTPResponseException as error:
            raise EmailError(error.code) from None  # its text has the address in it
        except (aiosmtplib.SMTPException, OSError, ValueError) as error:
            raise EmailError(type(error).__name__) from None
```

`start_tls` is always given: aiosmtplib alone only tries encryption (DES-MAIL-02b). The HTML is made with Jinja2 and `autoescape=True`.

## Setup: Spring Boot

```yaml
spring:
  mail:
    host: ${SMTP_HOST}
    port: ${SMTP_PORT:587}
    username: ${SMTP_USER:}
    password: ${SMTP_PASSWORD:}
    properties:
      mail.smtp.connectiontimeout: 5000
      mail.smtp.timeout: 10000
      mail.smtp.writetimeout: 10000
```

With a user, the profile of the servers also sets `mail.smtp.auth`, `mail.smtp.starttls.enable` and `mail.smtp.starttls.required` to `true`; for port 465 `mail.smtp.ssl.enable` instead of the last
two. Sending is `MimeMessageHelper(message, true)` with `setText(text, html)`, in a method with `@Async` or a job. `JavaMailSender` is behind our interface, as in the other stacks.

## Checked with

nodemailer 11.1.0 with NestJS 12.7, aiosmtplib 5.1.5 with Python 3.14, and Mailpit 1.34.1 (2026-12-25): text and HTML arrived, with a `<b>` in the text that stayed text. With a login and a server without
encryption, both sent nothing. A malformed address, and a server that is off, gave the errors above, without the address in them. Not checked: a real provider, port 465, and Spring Boot.
