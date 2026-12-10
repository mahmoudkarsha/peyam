import type { ReactNode } from 'react';

/** Centered date / notice pill between messages. */
export function DayPill({ children, sticky }: { children: ReactNode; sticky?: boolean }) {
  return (
    <div className={sticky ? 'sticky top-2 z-[1] my-3 flex justify-center' : 'my-3 flex justify-center'}>
      <span className="rounded-full border bg-background/90 px-3 py-1 text-xs font-medium text-muted-foreground shadow-xs backdrop-blur">
        {children}
      </span>
    </div>
  );
}

/** Three bouncing dots for "typing…". */
export function TypingDots() {
  return (
    <span className="inline-flex items-center gap-0.5" aria-hidden>
      {[0, 150, 300].map((d) => (
        <span key={d} className="size-1 animate-bounce rounded-full bg-current" style={{ animationDelay: `${d}ms` }} />
      ))}
    </span>
  );
}
