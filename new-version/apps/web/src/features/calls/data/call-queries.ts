import { useQuery, type QueryClient } from "@tanstack/react-query";
import {
  endCall,
  getGetOrganizationSettingsQueryKey,
  listCalls,
  listConversations,
  listMessages,
  muteParticipant,
  removeParticipant,
  useGetConversation,
  useGetOrganizationSettings,
} from "@/shared/http";
import type { ServerEvent } from "@/shared/live/messages";
import type { CallTarget, KnownCall, Source } from "../domain/call";
import { callsOf, type PastCall } from "../domain/history";
import { withCall, withoutCall, withParticipants } from "../domain/ongoing";
import type { Call, Conversation } from "./types";

const ONGOING_KEY = ["calls", "ongoing"] as const;
const HISTORY_KEY = ["calls", "history"] as const;

/** The calls that go on or ring in the user's conversations. The live connection keeps the list fresh. */
export function useOngoingCalls() {
  return useQuery({
    queryKey: ONGOING_KEY,
    queryFn: async ({ signal }): Promise<KnownCall[]> =>
      (await listCalls({ limit: 100 }, { signal })).items.map(withoutOffer),
  });
}

/** Nothing but the answer needs the description of the caller, which has their addresses. */
function withoutOffer(call: Call): KnownCall {
  const { offer: _, ...known } = call;
  return known;
}

/** Keeps the lists as the server tells. */
export function keepListsFresh(queries: QueryClient, event: ServerEvent): void {
  const change = (update: (calls: readonly KnownCall[]) => KnownCall[]) => {
    queries.setQueryData<KnownCall[]>(
      ONGOING_KEY,
      (calls) => calls && update(calls),
    );
  };
  switch (event.type) {
    case "READY":
      void queries.invalidateQueries({ queryKey: ["calls"] });
      break;
    case "CALL_RINGING":
    case "CALL_STARTED": {
      const call = withoutOffer(event.body.call);
      change((calls) => withCall(calls, call));
      break;
    }
    case "CALL_PARTICIPANTS_CHANGED": {
      const { callId, participants } = event.body;
      change((calls) => withParticipants(calls, callId, participants));
      break;
    }
    case "CALL_ENDED":
      change((calls) => withoutCall(calls, event.body.callId));
      // It can go on without the user: "over for you" isn't over.
      if (event.body.reason !== "ENDED")
        void queries.invalidateQueries({ queryKey: ONGOING_KEY });
      break;
    case "MESSAGE_CREATED":
      if (event.body.message.call)
        void queries.invalidateQueries({ queryKey: HISTORY_KEY });
      break;
    case "ORGANIZATION_SETTINGS_CHANGED":
      queries.setQueryData(
        getGetOrganizationSettingsQueryKey(),
        event.body.settings,
      );
      break;
    default:
  }
}

/** What the organization allows. */
export function useCallSettings() {
  return useGetOrganizationSettings({ query: { staleTime: 60_000 } });
}

/** The conversation of the running call: it says whether the user is an admin there. */
export function useConversationOfCall(conversationId: string | undefined) {
  return useGetConversation(conversationId ?? "", {
    query: { enabled: conversationId !== undefined, staleTime: 60_000 },
  });
}

/** Switches off what somebody else sends. */
export function muteSomebody(
  callId: string,
  userId: string,
  source: Source,
): Promise<void> {
  return muteParticipant(callId, { userId, source });
}

/** Takes somebody out of the call, for five minutes. */
export function removeSomebody(callId: string, userId: string): Promise<void> {
  return removeParticipant(callId, userId);
}

/** Ends the call for everybody. */
export function endForAll(callId: string): Promise<void> {
  return endCall(callId);
}

/** How many of the last active conversations are looked through, and how many messages of each. */
const CONVERSATIONS = 20;
const MESSAGES = 100;
const AT_ONCE = 4;

/**
 * The calls that are over. The API has no list of them, so they are picked from the newest messages of the last active
 * conversations: an older call may be missing. With a list of its own, only this function changes.
 */
export function useCallHistory(me: string, unknownName: string) {
  return useQuery({
    queryKey: [...HISTORY_KEY, me],
    staleTime: 60_000,
    queryFn: async ({ signal }): Promise<PastCall[]> => {
      const { items } = await listConversations(
        { limit: CONVERSATIONS },
        { signal },
      );
      const waiting = items.filter(({ type }) => type !== "CHANNEL");
      const found: PastCall[] = [];
      const work = async () => {
        for (let one = waiting.shift(); one; one = waiting.shift()) {
          const messages = await listMessages(
            one.id,
            { limit: MESSAGES },
            { signal },
          );
          found.push(
            ...callsOf(
              targetOfConversation(one, unknownName),
              messages.items,
              me,
            ),
          );
        }
      };
      await Promise.all(Array.from({ length: AT_ONCE }, work));
      return found;
    },
  });
}

/** Whom a call in this conversation goes to. */
export function targetOfConversation(
  { id, type, name, otherMember }: Conversation,
  unknownName: string,
): CallTarget {
  return {
    conversationId: id,
    title: name ?? otherMember?.name ?? unknownName,
    isGroup: type !== "DIRECT",
    ...(otherMember && { other: otherMember }),
  };
}
