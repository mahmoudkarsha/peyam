import {
  Navigate,
  useLocation,
  useParams,
  type RouteObject,
} from "react-router";

// The addresses of the version before: bookmarks, links in emails and notifications that are still around lead to the new
// ones. Every destination begins with a fixed path of this app, so none can lead to another website.

/** The pages of the administration that kept their names. Everything else of it leads to its overview. */
const SAME_NAMES = ["members", "invitations", "settings"];

/** To another address, with what was asked after the `?`. */
function MovedTo({ path }: { path: string }) {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: path, search, hash }} replace />;
}

/** `/login?next=…` is `/sign-in?redirect=…`. The login itself takes only a page of this app from it. */
function OldLogin() {
  const query = new URLSearchParams(useLocation().search);
  const next = query.get("next");
  if (next !== null) {
    query.delete("next");
    query.set("redirect", next);
  }
  return (
    <Navigate to={{ pathname: "/sign-in", search: query.toString() }} replace />
  );
}

function OldAdministration() {
  const page = useParams()["*"]?.replace(/\/$/, "") ?? "";
  if (page === "recordings") return <MovedTo path="/recordings" />;
  const name = SAME_NAMES.includes(page) ? `/${page}` : "";
  return <MovedTo path={`/administration${name}`} />;
}

function OldChat() {
  const id = useParams()["conversationId"] ?? "";
  return <MovedTo path={`/chats/${encodeURIComponent(id)}`} />;
}

/** The routes of the old addresses. */
export const OLD_ADDRESSES: RouteObject[] = [
  { path: "login", Component: OldLogin },
  { path: "admin/*", Component: OldAdministration },
  { path: "c/:conversationId", Component: OldChat },
];
