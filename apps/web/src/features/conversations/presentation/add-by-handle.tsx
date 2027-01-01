import { Button } from "@newstarters/talk-ui/primitives/button";
import { Input } from "@newstarters/talk-ui/primitives/input";
import { UserRoundPlusIcon } from "lucide-react";
import { useId, useState, type SyntheticEvent } from "react";
import { useTranslation } from "react-i18next";
import { errorText } from "@/shared/errors/error-text";
import { HandleNotFound } from "../data/contacts";

function useAdding(onAdd: (handle: string) => Promise<unknown>) {
  const { t } = useTranslation();
  const [handle, setHandle] = useState("");
  const [problem, setProblem] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function add() {
    if (handle.trim() === "") return;
    setBusy(true);
    setProblem(undefined);
    try {
      await onAdd(handle);
      setHandle("");
    } catch (error) {
      setProblem(
        error instanceof HandleNotFound
          ? t("contacts.notFound")
          : errorText(t, error),
      );
    }
    setBusy(false);
  }
  return { handle, setHandle, problem, busy, add };
}

/** One field for a whole handle. It says so when nobody has it. */
export function AddByHandle({
  onAdd,
  label,
}: {
  onAdd: (handle: string) => Promise<unknown>;
  label?: string;
}) {
  const { t } = useTranslation();
  const { handle, setHandle, problem, busy, add } = useAdding(onAdd);
  const problemId = useId();

  return (
    <form
      className="grid gap-1"
      onSubmit={(event: SyntheticEvent) => {
        event.preventDefault();
        // Also inside another form, which this one must not send.
        event.stopPropagation();
        void add();
      }}
    >
      <div className="flex gap-1">
        <Input
          aria-label={label ?? t("contacts.add")}
          placeholder={t("contacts.placeholder")}
          value={handle}
          maxLength={33}
          autoComplete="off"
          aria-invalid={problem !== undefined}
          aria-describedby={problem === undefined ? undefined : problemId}
          onChange={(event) => {
            setHandle(event.target.value);
          }}
        />
        <Button
          type="submit"
          size="icon"
          variant="secondary"
          disabled={busy || handle.trim() === ""}
          aria-label={t("contacts.add")}
        >
          <UserRoundPlusIcon aria-hidden />
        </Button>
      </div>
      {problem !== undefined && (
        <p id={problemId} role="alert" className="text-sm text-destructive">
          {problem}
        </p>
      )}
    </form>
  );
}
