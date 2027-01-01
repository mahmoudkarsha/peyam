import { cn } from "cn";

/** The mark of the platform: a speech bubble on a tile in the main colour. */
export function LogoMark({ size = 32 }: { size?: 32 | 40 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="40" height="40" rx="10" className="fill-primary" />
      <path
        d="M10 12.5a3.75 3.75 0 0 1 3.75-3.75h12.5A3.75 3.75 0 0 1 30 12.5v8.75A3.75 3.75 0 0 1 26.25 25h-6.9l-5.6 5v-5A3.75 3.75 0 0 1 10 21.25z"
        className="fill-primary-foreground"
      />
      {[15.5, 20, 24.5].map((x) => (
        <circle key={x} cx={x} cy="16.9" r="1.4" className="fill-primary" />
      ))}
    </svg>
  );
}

const SIZES = {
  md: { mark: 32, text: "text-base", gap: "gap-2" },
  lg: { mark: 40, text: "text-xl", gap: "gap-3" },
} as const;

/** Props of {@link Wordmark}. */
export interface WordmarkProps {
  /** What the platform is called: `PLATFORM_NAME`. */
  name: string;
  size?: keyof typeof SIZES;
}

/** The mark with the platform's name beside it. */
export function Wordmark({ name, size = "md" }: WordmarkProps) {
  const { mark, text, gap } = SIZES[size];
  return (
    <span className={cn("flex min-w-0 items-center", gap)}>
      <LogoMark size={mark} />
      <span className={cn("truncate font-semibold tracking-tight", text)}>
        {name}
      </span>
    </span>
  );
}
