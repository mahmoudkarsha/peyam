import { Button } from "@newstarters/talk-ui/primitives/button";
import { Input } from "@newstarters/talk-ui/primitives/input";
import { Label } from "@newstarters/talk-ui/primitives/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@newstarters/talk-ui/primitives/select";
import { XIcon } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ListAddress } from "./list-address";
import { PersonFilter } from "./person-filter";

const ALL = "ALL";

/** Which recordings the list shows: by day, state, person and conversation. All of it stands in the address. */
export function RecordingFilters({ address }: { address: ListAddress }) {
  const { t } = useTranslation();
  const { value, change } = address;
  // The name isn't in the address, which ends up in the history of the browser.
  const [person, setPerson] = useState<{ id: string; name: string }>();
  const userId = value("userId");
  return (
    <div className="mb-4 flex flex-wrap items-end gap-3">
      <DayFilter address={address} name="from" label={t("recordings.from")} />
      <DayFilter address={address} name="to" label={t("recordings.to")} />
      <StatusFilter address={address} />
      {userId === undefined ? (
        <PersonFilter
          onChoose={(id, name) => {
            setPerson({ id, name });
            change("userId", id);
          }}
        />
      ) : (
        <Chosen
          label={
            person?.id === userId
              ? t("recordings.onlyPerson", { name: person.name })
              : t("recordings.onlyPersonUnnamed")
          }
          onRemove={() => {
            change("userId", undefined);
          }}
        />
      )}
      {value("conversationId") !== undefined && (
        <Chosen
          label={t("recordings.onlyConversation")}
          onRemove={() => {
            change("conversationId", undefined);
          }}
        />
      )}
    </div>
  );
}

function DayFilter({
  address: { value, change },
  name,
  label,
}: {
  address: ListAddress;
  name: "from" | "to";
  label: string;
}) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="date"
        className="w-40"
        value={value(name) ?? ""}
        onChange={(event) => {
          change(name, event.target.value);
        }}
      />
    </div>
  );
}

function StatusFilter({ address }: { address: ListAddress }) {
  const { t } = useTranslation();
  const choices = {
    [ALL]: t("recordings.all"),
    RECORDING: t("recordings.statuses.RECORDING"),
    READY: t("recordings.statuses.READY"),
    FAILED: t("recordings.statuses.FAILED"),
  };
  return (
    <Select
      items={choices}
      value={address.value("status") ?? ALL}
      onValueChange={(status) => {
        address.change(
          "status",
          status === ALL ? undefined : (status ?? undefined),
        );
      }}
    >
      <SelectTrigger aria-label={t("recordings.status")} className="min-w-40">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {Object.entries(choices).map(([status, text]) => (
          <SelectItem key={status} value={status}>
            {text}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** A filter that is on. Pressing it takes it away. */
export function Chosen({
  label,
  onRemove,
}: {
  label: string;
  onRemove: () => void;
}) {
  return (
    <Button
      variant="secondary"
      className="max-w-full"
      aria-pressed
      onClick={onRemove}
    >
      <span className="truncate">{label}</span>
      <XIcon aria-hidden data-icon="inline-end" />
    </Button>
  );
}
