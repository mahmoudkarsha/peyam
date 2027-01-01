import { Checkbox } from "@newstarters/talk-ui/primitives/checkbox";
import { Input } from "@newstarters/talk-ui/primitives/input";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { Person } from "../data/types";
import { useContactActions, useContacts } from "../data/contacts";
import { matchingPeople } from "../domain/conversation";
import { AddByHandle } from "./add-by-handle";
import { PersonAvatar } from "./avatars";
import { useSayError } from "./use-say-error";

/** Choose people among the contacts, or find one by handle. */
export function MemberPicker({
  selected,
  onChange,
  exclude = [],
}: {
  selected: readonly string[];
  onChange: (userIds: string[]) => void;
  exclude?: readonly string[];
}) {
  const { t } = useTranslation();
  const contacts = useContacts();
  const { addByHandle } = useContactActions(useSayError());
  const [query, setQuery] = useState("");
  const people = (contacts.data ?? []).filter(
    ({ userId }) => !exclude.includes(userId),
  );
  const toggle = (id: string, isChosen: boolean) => {
    onChange(chosenWith(selected, id, isChosen));
  };

  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1 text-sm font-medium">
        {t("groups.members")}
      </legend>
      <AddByHandle
        onAdd={async (handle) => {
          const person = await addByHandle.mutateAsync(handle);
          if (!exclude.includes(person.userId)) toggle(person.userId, true);
        }}
      />
      {people.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("contacts.empty")}</p>
      ) : (
        <Filtered
          query={query}
          onQuery={setQuery}
          people={matchingPeople(people, query)}
          selected={selected}
          onToggle={toggle}
        />
      )}
      <p aria-live="polite" className="text-xs text-muted-foreground">
        {t("groups.selected", { count: selected.length })}
      </p>
    </fieldset>
  );
}

/** Those who are chosen, with this one added or taken away. */
function chosenWith(
  selected: readonly string[],
  userId: string,
  isChosen: boolean,
): string[] {
  const others = selected.filter((each) => each !== userId);
  return isChosen ? [...others, userId] : others;
}

/** A field that narrows the contacts, and those that are left. Who is chosen stays chosen while hidden. */
function Filtered({
  query,
  onQuery,
  ...choices
}: Parameters<typeof Choices>[0] & {
  query: string;
  onQuery: (query: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <Input
        type="search"
        aria-label={t("groups.searchPeople")}
        placeholder={t("groups.searchPeople")}
        value={query}
        onChange={(event) => {
          onQuery(event.target.value);
        }}
        // The picker stands in a form, which Enter here must not send.
        onKeyDown={(event) => {
          if (event.key === "Enter") event.preventDefault();
        }}
      />
      {choices.people.length === 0 ? (
        <p role="status" className="text-sm text-muted-foreground">
          {t("groups.nobodyFound")}
        </p>
      ) : (
        <Choices {...choices} />
      )}
    </>
  );
}

function Choices({
  people,
  selected,
  onToggle,
}: {
  people: readonly Person[];
  selected: readonly string[];
  onToggle: (userId: string, isChosen: boolean) => void;
}) {
  return (
    <ul className="max-h-48 overflow-y-auto">
      {people.map((person) => (
        <Choice
          key={person.userId}
          person={person}
          isChosen={selected.includes(person.userId)}
          onChoose={(isChosen) => {
            onToggle(person.userId, isChosen);
          }}
        />
      ))}
    </ul>
  );
}

function Choice({
  person,
  isChosen,
  onChoose,
}: {
  person: Person;
  isChosen: boolean;
  onChoose: (isChosen: boolean) => void;
}) {
  return (
    <li>
      <label className="flex min-h-11 items-center gap-3 rounded-lg p-1 hover:bg-muted">
        <Checkbox checked={isChosen} onCheckedChange={onChoose} />
        <PersonAvatar person={person} />
        <span className="min-w-0 flex-1">
          <bdi className="block truncate text-sm">{person.name}</bdi>
          {person.handle !== undefined && (
            <bdi
              dir="ltr"
              className="block truncate text-xs text-muted-foreground"
            >
              @{person.handle}
            </bdi>
          )}
        </span>
      </label>
    </li>
  );
}
