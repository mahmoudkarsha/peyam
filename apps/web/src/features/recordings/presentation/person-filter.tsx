import { SearchInput } from "@newstarters/talk-ui/components/search-input";
import { Button } from "@newstarters/talk-ui/primitives/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@newstarters/talk-ui/primitives/popover";
import { UserSearchIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useFoundMembers } from "../data/recording-queries";

/** Only calls that one person was in: a search among the members. */
export function PersonFilter({
  onChoose,
}: {
  onChoose: (userId: string, name: string) => void;
}) {
  const { t } = useTranslation();
  const [isOpen, setOpen] = useState(false);
  return (
    <Popover open={isOpen} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="outline" />}>
        <UserSearchIcon aria-hidden data-icon="inline-start" />
        {t("recordings.searchPerson")}
      </PopoverTrigger>
      <PopoverContent
        align="start"
        aria-label={t("recordings.searchPerson")}
        className="max-w-[calc(100vw-2rem)]"
      >
        <FoundPeople
          onChoose={(userId, name) => {
            setOpen(false);
            onChoose(userId, name);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

function FoundPeople({
  onChoose,
}: {
  onChoose: (userId: string, name: string) => void;
}) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const people = useFoundMembers(search).data?.items;
  return (
    <>
      <SearchInput
        label={t("recordings.searchPerson")}
        value={search}
        onSearch={setSearch}
      />
      <p role="status" className="sr-only">
        {people && t("list.rows", { count: people.length })}
      </p>
      {people?.length === 0 && (
        <p className="p-2 text-muted-foreground">
          {t("recordings.nobodyFound")}
        </p>
      )}
      <ul className="grid max-h-60 overflow-y-auto">
        {people?.map(({ userId, name }) => (
          <li key={userId} className="grid">
            <Button
              variant="ghost"
              className="h-11 justify-start"
              onClick={() => {
                onChoose(userId, name);
              }}
            >
              <span className="truncate">
                <bdi>{name}</bdi>
              </span>
            </Button>
          </li>
        ))}
      </ul>
    </>
  );
}
