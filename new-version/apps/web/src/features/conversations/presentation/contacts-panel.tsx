import { ConfirmDialog } from "@peyam/ui/components/confirm-dialog";
import { LoadError } from "@peyam/ui/components/load-error";
import { LoadingView } from "@peyam/ui/components/loading-view";
import { Button } from "@peyam/ui/primitives/button";
import { Trash2Icon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { errorText } from "@/shared/errors/error-text";
import type { Person } from "../data/types";
import { useContactActions, useContacts } from "../data/contacts";
import { useOpenDirect } from "../data/conversation-actions";
import { usePresences } from "../data/member-queries";
import { AddByHandle } from "./add-by-handle";
import { PersonAvatar } from "./avatars";
import { useSayError } from "./use-say-error";

/** The own contacts: add one by handle, open the conversation, or remove it. */
export function ContactsPanel({ query }: { query: string }) {
  const { t } = useTranslation();
  const contacts = useContacts();
  const { addByHandle, remove } = useContactActions(useSayError());
  const presences = usePresences(
    (contacts.data ?? []).map(({ userId }) => userId),
  );
  const [removing, setRemoving] = useState<Person>();
  const wanted = query.trim().toLocaleLowerCase();
  const shown = (contacts.data ?? []).filter(({ name, handle }) =>
    `${name} ${handle ?? ""}`.toLocaleLowerCase().includes(wanted),
  );

  return (
    <div className="grid grid-cols-1 gap-2 px-2 pb-2">
      <AddByHandle
        onAdd={async (handle) => {
          const person = await addByHandle.mutateAsync(handle);
          toast.success(t("contacts.added", { name: person.name }));
        }}
      />
      <p className="px-1 text-xs text-muted-foreground">{t("contacts.hint")}</p>
      <Status contacts={contacts} isEmpty={shown.length === 0} />
      <ul>
        {shown.map((person) => (
          <Contact
            key={person.userId}
            person={person}
            isOnline={presences.data?.get(person.userId)?.online ?? false}
            onRemove={() => {
              setRemoving(person);
            }}
          />
        ))}
      </ul>
      <ConfirmDialog
        open={removing !== undefined}
        onOpenChange={() => {
          setRemoving(undefined);
        }}
        title={t("contacts.removeTitle", { name: removing?.name ?? "" })}
        confirmLabel={t("contacts.remove")}
        onConfirm={() => remove.mutateAsync(removing?.userId ?? "")}
      />
    </div>
  );
}

/** Loading, why it couldn't, or that there is nobody. */
function Status({
  contacts,
  isEmpty,
}: {
  contacts: ReturnType<typeof useContacts>;
  isEmpty: boolean;
}) {
  const { t } = useTranslation();
  if (contacts.isPending) return <LoadingView />;
  if (contacts.isError && !contacts.data)
    return (
      <LoadError
        error={contacts.error}
        onRetry={() => void contacts.refetch()}
      />
    );
  if (!isEmpty) return null;
  return (
    <p className="p-4 text-center text-sm text-muted-foreground">
      {t("contacts.empty")}
    </p>
  );
}

function Contact({
  person,
  isOnline,
  onRemove,
}: {
  person: Person;
  isOnline: boolean;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const open = useOpenDirect();
  const navigate = useNavigate();
  const start = () => {
    open.mutate(person.userId, {
      onSuccess: ({ id }) => void navigate(`/chats/${id}`),
      onError: (error) => toast.error(errorText(t, error)),
    });
  };
  return (
    <li className="flex items-center gap-1">
      <Button
        variant="ghost"
        onClick={start}
        disabled={open.isPending}
        className="h-auto min-w-0 flex-1 justify-start gap-3 py-2"
      >
        <PersonAvatar person={person} size="lg" isOnline={isOnline} />
        <span className="grid grid-cols-1 min-w-0 text-start">
          <bdi className="truncate">{person.name}</bdi>
          {person.handle !== undefined && (
            <bdi dir="ltr" className="truncate">
              @{person.handle}
            </bdi>
          )}
        </span>
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label={t("contacts.removeNamed", { name: person.name })}
        onClick={onRemove}
      >
        <Trash2Icon aria-hidden />
      </Button>
    </li>
  );
}
