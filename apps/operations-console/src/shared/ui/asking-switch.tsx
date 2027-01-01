import { ConfirmDialog } from "@newstarters/talk-ui/components/confirm-dialog";
import { Label } from "@newstarters/talk-ui/primitives/label";
import { Switch } from "@newstarters/talk-ui/primitives/switch";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { errorText } from "@/shared/errors/error-text";

/** Props of {@link AskingSwitch}. */
export interface AskingSwitchProps {
  label: string;
  hint: string;
  /** What is asked before it is switched off. */
  offTitle: string;
  offText: string;
  isOn: boolean;
  onChange: (on: boolean) => Promise<unknown>;
}

/** A switch that counts at once. Switching off closes a door for people, so that asks first. */
export function AskingSwitch(props: AskingSwitchProps) {
  const { label, hint, offTitle, offText, isOn, onChange } = props;
  const { t } = useTranslation();
  const id = useId();
  const [isAsking, setAsking] = useState(false);
  const change = async (on: boolean) => {
    try {
      await onChange(on);
      toast.success(t("settings.saved"));
    } catch (error) {
      toast.error(errorText(t, error));
      throw error;
    }
  };
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0 space-y-1">
        <Label htmlFor={id}>{label}</Label>
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      </div>
      <Switch
        id={id}
        aria-describedby={`${id}-hint`}
        checked={isOn}
        onCheckedChange={(on) => {
          if (on) void change(true).catch(() => {});
          else setAsking(true);
        }}
      />
      <ConfirmDialog
        open={isAsking}
        onOpenChange={setAsking}
        title={offTitle}
        description={offText}
        onConfirm={() => change(false)}
      />
    </div>
  );
}
