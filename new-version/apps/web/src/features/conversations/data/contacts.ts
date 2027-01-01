import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { listMemberProfiles, type Person } from "@/shared/http";
import { localStore } from "@/shared/live/local-store";

// The contacts are kept on the device, not on the server.

const KEY = ["chat", "contacts"] as const;
const STORED = "contacts";

async function load(): Promise<Person[]> {
  return (await localStore.get<Person[]>(STORED)) ?? [];
}

/** The contacts of this browser, by name. */
export function useContacts() {
  return useQuery({
    queryKey: KEY,
    queryFn: load,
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
  const { userId, name, pictureFileId } = found;
  return {
    userId,
    name,
    ...(found.handle === undefined ? {} : { handle: found.handle }),
    ...(pictureFileId === undefined ? {} : { pictureFileId }),
  };
}

/** Keeps and removes contacts. */
export function useContactActions() {
  const queries = useQueryClient();
  const save = async (change: (people: Person[]) => Person[]) => {
    const next = change(await load());
    await localStore.set(STORED, next);
    queries.setQueryData(KEY, next);
  };
  const keep = useMutation({
    mutationFn: async (person: Person) => {
      await save((people) => [
        ...people.filter(({ userId }) => userId !== person.userId),
        person,
      ]);
      return person;
    },
    networkMode: "always",
  });
  const addByHandle = useMutation({
    mutationFn: async (handle: string) =>
      keep.mutateAsync(await findByHandle(handle)),
  });
  const remove = useMutation({
    mutationFn: (userId: string) =>
      save((people) => people.filter((each) => each.userId !== userId)),
    networkMode: "always",
  });
  return { keep, addByHandle, remove };
}
