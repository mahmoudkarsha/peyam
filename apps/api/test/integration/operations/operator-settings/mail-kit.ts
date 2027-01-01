import { type Admin, MAIL } from "../../../support/operations/admin.js";

/** The password that a mail server gets in these tests. */
export const SMTP_PASSWORD = "smtp-password-of-the-tests";

/** A mail server that the tests take for a public one. */
export const SERVER = {
  host: "mail.public.example",
  port: 587,
  username: "mailer@public.example",
  sender: "Example Chat <hello@public.example>",
};

/** Another one. */
export const OTHER_HOST = "other.public.example";

/** What a super admin does with the mail server. */
export const mailOf = (admin: Admin) => ({
  save: async (body: object = {}) =>
    admin.put(MAIL, { ...SERVER, confirmation: admin.proof(), ...body }),
  sendTest: async (body: object = {}) =>
    admin.post(`${MAIL}/send-test`, {
      ...SERVER,
      confirmation: admin.proof(),
      ...body,
    }),
  reset: async () =>
    admin.post(`${MAIL}/reset`, { confirmation: admin.proof() }),
});
