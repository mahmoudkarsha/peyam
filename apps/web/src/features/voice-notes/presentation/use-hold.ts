import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";

const LOCK_DISTANCE = 70;
const CANCEL_DISTANCE = 110;
const TAP_MS = 300;

/** What a hold of the microphone can end in. */
export interface HoldActions {
  start: () => void;
  /** Let go after a while: send it. */
  release: () => void;
  /** Slid towards the start of the line. */
  cancel: () => void;
  /** A tap, or swiped up: go on without holding. */
  lock: () => void;
}

interface Press {
  pointerId: number;
  x: number;
  y: number;
  at: number;
  towardsStart: 1 | -1;
}

type Outcome = "cancel" | "lock" | "release" | undefined;

function outcomeOf(press: Press, event: PointerEvent): Outcome {
  const dx = (event.clientX - press.x) * press.towardsStart;
  const dy = event.clientY - press.y;
  if (event.type === "pointercancel" || dx < -CANCEL_DISTANCE) return "cancel";
  if (dy < -LOCK_DISTANCE) return "lock";
  if (event.type !== "pointerup") return undefined;
  const isTap =
    performance.now() - press.at < TAP_MS && Math.hypot(dx, dy) < 10;
  return isTap ? "lock" : "release";
}

/** Holding the microphone: release to send, slide back to cancel, swipe up to lock. */
export function useHold(actions: HoldActions) {
  const [isHeld, setHeld] = useState(false);
  const detach = useRef<() => void>(undefined);
  const latest = useRef(actions);
  useEffect(() => {
    latest.current = actions;
  });
  useEffect(() => () => detach.current?.(), []);

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const press: Press = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      at: performance.now(),
      towardsStart:
        getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1,
    };
    const follow = (next: PointerEvent) => {
      if (next.pointerId !== press.pointerId) return;
      const outcome = outcomeOf(press, next);
      if (!outcome) return;
      detach.current?.();
      setHeld(false);
      latest.current[outcome]();
    };
    const names = ["pointermove", "pointerup", "pointercancel"] as const;
    for (const name of names) window.addEventListener(name, follow);
    detach.current = () => {
      for (const name of names) window.removeEventListener(name, follow);
    };
    setHeld(true);
    latest.current.start();
  };

  return { isHeld, onPointerDown };
}
