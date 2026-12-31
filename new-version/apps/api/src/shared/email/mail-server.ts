/** Where the mail server is (DES-MAIL-02). */
export interface MailServer {
  readonly host: string;
  readonly port: number;
  /** Only the mail catcher on a developer's computer has no login. */
  readonly user?: string | undefined;
  readonly password?: string | undefined;
  /** Who the emails come from. */
  readonly sender: string;
  /** Typed into the operations console. Then it has to be a public one, as every address that somebody types (SEC-IO-06). */
  readonly isFromConsole: boolean;
}
