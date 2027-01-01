import { cn } from "cn";
import {
  useRef,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";

const STEP = 0.05;

/** The place of a key or a finger, from the start of the line, which is on the right in Arabic. */
function ratioOf(element: HTMLElement, clientX: number): number {
  const box = element.getBoundingClientRect();
  const isRtl = getComputedStyle(element).direction === "rtl";
  const from = isRtl ? box.right - clientX : clientX - box.left;
  return Math.min(1, Math.max(0, from / box.width));
}

function targetOf(event: KeyboardEvent<HTMLElement>, progress: number) {
  const isRtl = getComputedStyle(event.currentTarget).direction === "rtl";
  const steps: Record<string, number> = {
    [isRtl ? "ArrowLeft" : "ArrowRight"]: progress + STEP,
    [isRtl ? "ArrowRight" : "ArrowLeft"]: progress - STEP,
    ArrowUp: progress + STEP,
    ArrowDown: progress - STEP,
    Home: 0,
    End: 1,
  };
  const target = steps[event.key];
  return target === undefined ? undefined : Math.min(1, Math.max(0, target));
}

function useDrag(onSeek: (ratio: number) => void) {
  const isDragging = useRef(false);
  const seekAt = (event: ReactPointerEvent<HTMLDivElement>) => {
    onSeek(ratioOf(event.currentTarget, event.clientX));
  };
  return {
    onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      isDragging.current = true;
      seekAt(event);
    },
    onPointerMove: (event: ReactPointerEvent<HTMLDivElement>) => {
      if (isDragging.current) seekAt(event);
    },
    onPointerUp: () => {
      isDragging.current = false;
    },
  };
}

function Bars({ peaks, played }: { peaks: readonly number[]; played: number }) {
  return peaks.map((peak, index) => (
    <span
      // oxlint-disable-next-line react/no-array-index-key -- the bars have no identity but their place
      key={index}
      className={cn(
        "min-w-[2px] flex-1 rounded-full bg-current",
        index >= played && "opacity-35",
      )}
      style={{ height: `${String(Math.max(12, Math.round(peak * 100)))}%` }}
    />
  ));
}

/** The bars of a voice message: a slider that seeks by click, drag and arrow keys. */
export function Waveform({
  peaks,
  progress,
  onSeek,
  label,
  valueText,
}: {
  peaks: readonly number[];
  progress: number;
  onSeek: (ratio: number) => void;
  label: string;
  valueText: string;
}) {
  const drag = useDrag(onSeek);
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress * 100)}
      aria-valuetext={valueText}
      className="flex h-7 min-w-0 flex-1 cursor-pointer touch-none items-center gap-[2px] rounded outline-none focus-visible:ring-2 focus-visible:ring-ring"
      {...drag}
      onKeyDown={(event) => {
        const target = targetOf(event, progress);
        if (target === undefined) return;
        event.preventDefault();
        onSeek(target);
      }}
    >
      <Bars peaks={peaks} played={Math.round(progress * peaks.length)} />
    </div>
  );
}
