import { Button } from "@newstarters/talk-ui/primitives/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@newstarters/talk-ui/primitives/dropdown-menu";
import { Settings2Icon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useStore } from "@/shared/live/external-store";
import { chosenDevices, type Device, type DeviceKind } from "../data/devices";
import { chooseDevice } from "../data/own-media";
import { useDevices } from "../data/use-devices";

const KINDS: readonly DeviceKind[] = ["microphone", "camera", "speaker"];

/** The choice of microphone, camera and loudspeaker. */
export function DeviceMenu() {
  const { t } = useTranslation();
  const [isOpen, setOpen] = useState(false);
  const devices = useDevices(isOpen);
  const shown = KINDS.filter((kind) => devices?.[kind].length);
  return (
    <DropdownMenu open={isOpen} onOpenChange={setOpen}>
      <DropdownMenuTrigger
        render={
          <Button
            variant="secondary"
            className="size-12"
            aria-label={t("calls.devices")}
          />
        }
      >
        <Settings2Icon aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="center" className="max-w-80">
        {devices && shown.length === 0 && (
          <DropdownMenuGroup>
            <DropdownMenuLabel>{t("calls.noDevices")}</DropdownMenuLabel>
          </DropdownMenuGroup>
        )}
        {devices &&
          shown.map((kind) => (
            <DeviceChoice key={kind} kind={kind} devices={devices[kind]} />
          ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function DeviceChoice({
  kind,
  devices,
}: {
  kind: DeviceKind;
  devices: readonly Device[];
}) {
  const { t } = useTranslation();
  const chosen = useStore(chosenDevices)[kind] ?? devices[0]?.id;
  return (
    <DropdownMenuRadioGroup
      value={chosen}
      onValueChange={(id: string) => void chooseDevice(kind, id)}
    >
      <DropdownMenuLabel>{t(`calls.${kind}`)}</DropdownMenuLabel>
      {devices.map(({ id, label }, index) => (
        <DropdownMenuRadioItem key={id} value={id}>
          <bdi>{label || t("calls.deviceNumber", { number: index + 1 })}</bdi>
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  );
}
