import { cn } from "cn";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Avatar, AvatarFallback, AvatarImage } from "../primitives/avatar";

/**
 * Pale grounds with letters in the deep shade of the same colour. They lie on the colour of the page, whatever is around them:
 * on a chosen row, the letters would have too little contrast.
 */
const TINTS = [
  "bg-primary/10 text-primary",
  "bg-success/10 text-success",
  "bg-warning/10 text-warning",
  "bg-destructive/10 text-destructive",
  "bg-muted text-muted-foreground",
] as const;

const SIZES = {
  sm: "size-6 text-xs",
  md: "size-8 text-xs",
  lg: "size-10 text-sm",
} as const;

/** Props of {@link UserAvatar}. */
export interface UserAvatarProps {
  name: string;
  /** Picks the colour, so that somebody keeps theirs when the name changes: an ID. The name when it is missing. */
  seed?: string;
  /** The address of a picture. Without one, or until it is there, the initials show. */
  image?: string | undefined;
  size?: keyof typeof SIZES;
  /** A person is round, an organization or a group is a tile. */
  shape?: "person" | "tile";
  /** Stands in the place of the initials while there is no picture, such as for a group. */
  icon?: ReactNode;
  /** Shows a green dot, and tells screen readers what it means. */
  isOnline?: boolean;
}

/** Somebody's picture, or their initials. The name stands beside it, so screen readers skip it. */
export function UserAvatar({
  name,
  seed = name,
  image,
  size = "md",
  shape = "person",
  icon,
  isOnline = false,
}: UserAvatarProps) {
  const { t } = useTranslation();
  const corner = shape === "tile" ? "rounded-lg after:rounded-lg" : "";
  return (
    <span className="relative inline-flex shrink-0">
      <Avatar aria-hidden className={cn("bg-background", SIZES[size], corner)}>
        {image !== undefined && (
          <AvatarImage src={image} alt="" className="rounded-[inherit]" />
        )}
        <AvatarFallback
          className={cn("rounded-[inherit] font-medium", tintOf(seed))}
        >
          {icon ?? initialsOf(name)}
        </AvatarFallback>
      </Avatar>
      {isOnline && (
        <span className="absolute end-0 bottom-0 size-2.5 rounded-full bg-online ring-2 ring-background">
          <span className="sr-only">{t("avatar.online")}</span>
        </span>
      )}
    </span>
  );
}

function tintOf(seed: string): string {
  let hash = 0;
  for (const letter of seed)
    hash = (hash * 31 + (letter.codePointAt(0) ?? 0)) >>> 0;
  return TINTS[hash % TINTS.length] ?? TINTS[0];
}

/** Up to two initials: "Rojda Aram" gives "RA". */
function initialsOf(name: string): string {
  return name
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => (Array.from(word)[0] ?? "").toLocaleUpperCase())
    .join("");
}
