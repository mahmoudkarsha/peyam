import { CheckIcon } from "lucide-react";

/** Props of {@link BrandPanel}. */
export interface BrandPanelProps {
  headline: string;
  text: string;
  /** Short points, each with a check mark. */
  points: readonly string[];
  /** The line at the bottom. */
  footer?: string;
}

/** What the platform is, beside the form. Phones and tablets leave it out. */
export function BrandPanel({
  headline,
  text,
  points,
  footer,
}: BrandPanelProps) {
  return (
    <aside className="hidden flex-col bg-muted p-10 lg:flex">
      <div className="my-auto flex max-w-md flex-col gap-4">
        <p className="text-3xl font-semibold tracking-tight text-balance">
          {headline}
        </p>
        <p className="text-base text-muted-foreground">{text}</p>
        <ul className="mt-4 flex flex-col gap-3">
          {points.map((point) => (
            <li key={point} className="flex items-center gap-3 text-sm">
              <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <CheckIcon className="size-3" strokeWidth={3} aria-hidden />
              </span>
              {point}
            </li>
          ))}
        </ul>
      </div>
      {footer !== undefined && (
        <p className="text-xs text-muted-foreground">{footer}</p>
      )}
    </aside>
  );
}
