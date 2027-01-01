import type { QueryClient } from "@tanstack/react-query";
import { clearActivity, setFailed } from "@/features/conversations";
import { USER_KEY } from "@/features/authentication";
import { reportIfUnexpected } from "@/shared/errors/report-if-unexpected";
import { askForSecondStep } from "@/shared/errors/second-step";
import { ApiError, type Person } from "@/shared/http";
import { openLiveConnection, type LiveState } from "@/shared/live/connection";
import { emitLiveEvent, liveState, setLive } from "@/shared/live/live";
import { localStore } from "@/shared/live/local-store";
import type { EndReason, ServerEvent } from "@/shared/live/messages";
import {
  clearOutbox,
  pauseOutbox,
  pump,
  startOutbox,
  watchOutbox,
} from "./outbox";
import { arrived, catchUp, takeEvent, type SyncContext } from "./sync";

/** What the page does when something arrives or the server ends the connection. */
export interface SessionHandlers {
  onNewMessage: SyncContext["onNewMessage"];
  onPoke: (person: Person) => void;
  onSignedOut: (reason: EndReason) => void;
}

const SIGNED_OUT: ReadonlySet<EndReason> = new Set([
  "SIGNED_OUT",
  "SIGNED_IN_ELSEWHERE",
  "SIGNED_OUT_BY_ADMIN",
  "ACCOUNT_BLOCKED",
  "MEMBERSHIP_ENDED",
]);

/** Everything that the browser keeps of the chat goes. */
export async function forgetChat(): Promise<void> {
  clearOutbox();
  clearActivity();
  await localStore.wipe();
}

function ended(
  client: QueryClient,
  reason: EndReason,
  handlers: SessionHandlers,
): void {
  const askAgain = () => void client.invalidateQueries({ queryKey: USER_KEY });
  if (!SIGNED_OUT.has(reason)) {
    askAgain();
    return;
  }
  handlers.onSignedOut(reason);
  void forgetChat().then(askAgain);
}

function stateChanged(
  client: QueryClient,
  state: LiveState,
  handlers: SessionHandlers,
): void {
  liveState.set(state);
  // Both lead to the page that sets up the second step.
  if (
    (state.status === "ended" && state.reason === "SECOND_STEP_REQUIRED") ||
    (state.status === "refused" && state.code === "SECOND_STEP_REQUIRED")
  )
    askForSecondStep(client);
  if (state.status === "ended") ended(client, state.reason, handlers);
  if (state.status === "refused")
    void client.invalidateQueries({ queryKey: USER_KEY });
}

const LEADS_AWAY = new Set([
  "FORBIDDEN",
  "ORGANIZATION_SUSPENDED",
  "NO_ORGANIZATION",
]);

/**
 * A 401, a suspended organization or a changed role: asking who is signed in again leads to the right page. It hears the
 * refusals of every page, not only those of the chat.
 */
function watchRefusals(client: QueryClient): () => void {
  const check = (error: unknown, isSaid: boolean) => {
    if (!(error instanceof ApiError)) return;
    if (error.code === "ORGANIZATION_SUSPENDED")
      liveState.set({ status: "refused", code: error.code, isSaid });
    if (error.status === 401 || LEADS_AWAY.has(error.code))
      void client.invalidateQueries({ queryKey: USER_KEY });
  };
  const queries = client.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "error") return;
    // Not the question itself: its refusal would ask it again, for ever.
    if ((event.query.queryKey as readonly unknown[])[0] !== USER_KEY[0])
      check(event.action.error, false);
  });
  const mutations = client.getMutationCache().subscribe((event) => {
    if (event.type === "updated" && event.action.type === "error")
      // Who asked for a change shows why it was refused.
      check(event.action.error, true);
  });
  return () => {
    queries();
    mutations();
  };
}

/** Connects, sends what waits and takes over what arrives, until it is stopped. */
export function startSession(
  client: QueryClient,
  me: string,
  handlers: SessionHandlers,
): () => void {
  const context: SyncContext = {
    client,
    me,
    onNewMessage: handlers.onNewMessage,
  };
  const onEvent = (event: ServerEvent) => {
    if (event.type === "READY") void catchUp(context).catch(reportIfUnexpected);
    else if (event.type === "POKED") handlers.onPoke(event.body.person);
    else takeEvent(context, event);
    emitLiveEvent(event);
  };
  const unwatchOutbox = watchOutbox((waiting) => {
    setFailed(
      new Set(
        waiting
          .filter(({ status }) => status === "failed")
          .map(({ conversationId }) => conversationId),
      ),
    );
  });
  const unwatchRefusals = watchRefusals(client);
  void startOutbox((message) => {
    arrived(context, message);
  });
  const connection = openLiveConnection({
    onState: (state) => {
      stateChanged(client, state, handlers);
    },
    onEvent,
  });
  setLive(connection);
  window.addEventListener("online", pump);
  return () => {
    window.removeEventListener("online", pump);
    connection.stop();
    setLive(undefined);
    pauseOutbox();
    // The next organization starts with an empty list of what waits.
    clearOutbox();
    clearActivity();
    unwatchOutbox();
    unwatchRefusals();
  };
}
