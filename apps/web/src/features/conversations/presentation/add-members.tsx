import { Button } from "@newstarters/talk-ui/primitives/button";
import { UserRoundPlusIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { errorText } from "@/shared/errors/error-text";
import { useMembershipActions } from "../data/conversation-actions";
import { useMembers } from "../data/member-queries";
import { MemberPicker } from "./member-picker";

/** Brings more people into a group. */
export function AddMembers({ conversationId }: { conversationId: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const { add } = useMembershipActions(conversationId);
  const members = useMembers(conversationId);
  const present = (members.data?.pages ?? []).flatMap((page) =>
    page.items.map(({ userId }) => userId),
  );
  return (
    <div className="grid gap-2">
      <Button
        variant="outline"
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
        }}
      >
        <UserRoundPlusIcon aria-hidden /> {t("groups.addMembers")}
      </Button>
      {open && (
        <>
          <MemberPicker
            selected={chosen}
            onChange={setChosen}
            exclude={present}
          />
          {add.error && (
            <p role="alert" className="text-destructive">
              {errorText(t, add.error)}
            </p>
          )}
          <Button
            disabled={chosen.length === 0 || add.isPending}
            onClick={() => {
              add.mutate(chosen, {
                onSuccess: () => {
                  setChosen([]);
                  setOpen(false);
                },
              });
            }}
          >
            {t("groups.add")}
          </Button>
        </>
      )}
    </div>
  );
}
