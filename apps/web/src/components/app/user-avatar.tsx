import type { CSSProperties, ReactNode } from 'react';
import { cn } from 'cn';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '?') + (parts[1]?.[0] ?? '')).toUpperCase();
}

/** Stable hue (0-359) for a seed, so a person keeps their colour everywhere. */
export function hueFor(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return (h % 12) * 30 + 10;
}

/**
 * Avatar for a person, group or channel: photo when there is one, otherwise initials
 * (or `icon`) on a colour derived from `seed`. `online` adds a presence dot.
 */
export function UserAvatar({
  name,
  src,
  seed,
  size = 40,
  online,
  icon,
  className,
}: {
  name: string;
  src?: string | null;
  seed?: string;
  size?: number;
  online?: boolean;
  icon?: ReactNode;
  className?: string;
}) {
  const style = {
    width: size,
    height: size,
    fontSize: Math.max(10, Math.round(size * 0.38)),
    '--h': hueFor(seed ?? name),
  } as CSSProperties;
  return (
    <Avatar className={cn('size-auto after:hidden', className)} style={style} title={name}>
      {src && <AvatarImage src={src} alt="" loading="lazy" />}
      <AvatarFallback
        delayMs={src ? 400 : 0}
        className="bg-[oklch(0.93_0.05_var(--h))] font-semibold text-[oklch(0.42_0.14_var(--h))] dark:bg-[oklch(0.34_0.08_var(--h))] dark:text-[oklch(0.9_0.07_var(--h))] [&>svg]:size-[45%]"
      >
        {icon ?? initials(name)}
      </AvatarFallback>
      {online && (
        <span
          aria-hidden
          className="absolute end-0 bottom-0 z-10 size-[28%] min-h-2.5 min-w-2.5 rounded-full bg-online ring-2 ring-background"
        />
      )}
    </Avatar>
  );
}
