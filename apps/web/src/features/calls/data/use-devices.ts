import { useEffect, useState } from "react";
import { listDevices, type Device, type DeviceKind } from "./devices";

/** The devices that can be chosen, looked up while the choice is open and again when one is plugged in. */
export function useDevices(
  isOpen: boolean,
): Record<DeviceKind, Device[]> | undefined {
  const [devices, setDevices] = useState<Record<DeviceKind, Device[]>>();
  useEffect(() => {
    if (!isOpen) return;
    let isOver = false;
    const look = () => {
      void listDevices().then((found) => {
        if (!isOver) setDevices(found);
      });
    };
    look();
    const all = navigator.mediaDevices as MediaDevices | undefined;
    all?.addEventListener("devicechange", look);
    return () => {
      isOver = true;
      all?.removeEventListener("devicechange", look);
    };
  }, [isOpen]);
  return devices;
}
