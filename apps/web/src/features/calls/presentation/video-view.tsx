import { cn } from "cn";
import { useEffect, useRef } from "react";
import type { Picture } from "../domain/media";

/** Moving pictures without sound: the sound of a call is played apart from them. */
export function VideoView({
  picture,
  label,
  isMirrored = false,
  isWhole = false,
}: {
  picture: Picture;
  label: string;
  /** The own camera, as in a mirror. */
  isMirrored?: boolean;
  /** Nothing is cut off: for a screen. */
  isWhole?: boolean;
}) {
  const element = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (element.current) return picture.attach(element.current);
    return undefined;
  }, [picture]);
  return (
    // oxlint-disable-next-line jsx-a11y/media-has-caption -- live pictures of a call have no captions
    <video
      ref={element}
      autoPlay
      playsInline
      muted
      aria-label={label}
      className={cn(
        "size-full",
        isWhole ? "object-contain" : "object-cover",
        isMirrored && "-scale-x-100",
      )}
    />
  );
}
