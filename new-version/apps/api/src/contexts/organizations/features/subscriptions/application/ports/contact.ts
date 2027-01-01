/** How a customer reaches whoever runs the platform. */
export interface Contact {
  readonly email?: string | undefined;
  readonly phone?: string | undefined;
}

/** Where that is set. */
export abstract class ContactSettings {
  abstract get(): Contact;
}
