import { Checkbox } from "@peyam/ui/primitives/checkbox";
import { useTranslation } from "react-i18next";
import type { Person } from "../data/types";
import { useContactActions, useContacts } from "../data/contacts";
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
  const people = (contacts.data ?? []).filter(
    ({ userId }) => !exclude.includes(userId),
  );
  const toggle = (id: string, isChosen: boolean) => {
    onChange(
      isChosen
        ? [...selected.filter((each) => each !== id), id]
        : selected.filter((each) => each !== id),
    );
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
      {people.length === 0 && (
        <p className="text-sm text-muted-foreground">{t("contacts.empty")}</p>
      )}
      <Choices people={people} selected={selected} onToggle={toggle} />
      <p aria-live="polite" className="text-xs text-muted-foreground">
        {t("groups.selected", { count: selected.length })}
      </p>
    </fieldset>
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
        <bdi className="min-w-0 flex-1 truncate text-sm">{person.name}</bdi>
      </label>
    </li>
  );
}
