import type {
  MailOverview,
  ShownMailServer,
} from "../../../application/mail-settings.service.js";

/** Never the password, only whether there is one. */
export function toMailResponse(overview: MailOverview) {
  const { source, current, updatedAt } = overview;
  return {
    source,
    current: current && toServerResponse(current),
    updatedAt,
  };
}

function toServerResponse(server: ShownMailServer) {
  const { host, port, username, sender, hasPassword } = server;
  return { host, port, username, sender, passwordSet: hasPassword };
}
