import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import {
  addContact,
  ApiError,
  listContacts,
  listMemberProfiles,
  removeContact,
  type MemberProfile,
  type Person,
} from "@/shared/http";
import { localStore } from "@/shared/live/local-store";

// The contacts are at the server: they stay after a logout, and are the same on the phone.

const KEY = ["chat", "contacts"] as const;
const STORED = "contacts";
const PAGE = 100;

/** The part of a profile that names somebody. */
function toPerson({
  userId,
  name,
  handle,
  pictureFileId,
}: MemberProfile): Person {
  return {
    userId,
    name,
    ...(handle === undefined ? {} : { handle }),
    ...(pictureFileId === undefined ? {} : { pictureFileId }),
  };
}

async function loadAll(signal: AbortSignal): Promise<Person[]> {
  const people: Person[] = [];
  let cursor: string | undefined;
  do {
    const page = await listContacts(
      { limit: PAGE, ...(cursor === undefined ? {} : { cursor }) },
      { signal },
    );
    people.push(...page.items.map(toPerson));
    cursor = page.nextCursor;
  } while (cursor !== undefined);
  await localStore.set(STORED, people);
  return people;
}

/** The copy of the browser when no answer comes. */
async function loadOrRemember(signal: AbortSignal): Promise<Person[]> {
  try {
    return await loadAll(signal);
  } catch (error) {
    const kept = await localStore.get<Person[]>(STORED);
    if (error instanceof ApiError && error.status === 0 && kept) return kept;
    throw error;
  }
}

/** The own contacts, by name. */
export function useContacts() {
  return useQuery({
    queryKey: KEY,
    queryFn: ({ signal }) => loadOrRemember(signal),
    networkMode: "always",
    select: (people) => people.toSorted((a, b) => a.name.localeCompare(b.name)),
  });
}

/** Nobody of the organization has this handle. */
export class HandleNotFound extends Error {
  override readonly name = "HandleNotFound";
}

/** The member with this whole handle. */
export async function findByHandle(handle: string): Promise<Person> {
  const { items } = await listMemberProfiles({
    handle: handle.trim().replace(/^@/, ""),
  });
  const found = items[0];
  if (!found) throw new HandleNotFound();
  return toPerson(found);
}

function change(
  queries: QueryClient,
  edit: (people: Person[]) => Person[],
): void {
  const before = queries.getQueryData<Person[]>(KEY);
  if (!before) {
    void queries.invalidateQueries({ queryKey: KEY });
    return;
  }
  const after = edit(before);
  queries.setQueryData(KEY, after);
  void localStore.set(STORED, after);
}

const without = (userId: string) => (people: Person[]) =>
  people.filter((each) => each.userId !== userId);

/**
 * Keeps and removes contacts.
 *
 * @param say - Tells why `keep` or `remove` was refused, also when whoever asked is gone from the page.
 */
export function useContactActions(say: (error: unknown) => void) {
  const queries = useQueryClient();
  const add = async (person: Person) => {
    await addContact(person.userId);
    change(queries, (people) => [...without(person.userId)(people), person]);
    return person;
  };
  const keep = useMutation({ mutationFn: add, onError: say });
  // The field itself says why it didn't work.
  const addByHandle = useMutation({
    mutationFn: async (handle: string) => add(await findByHandle(handle)),
  });
  const remove = useMutation({
    mutationFn: async (userId: string) => {
      await removeContact(userId);
      change(queries, without(userId));
    },
    onError: say,
  });
  return { keep, addByHandle, remove };
}
