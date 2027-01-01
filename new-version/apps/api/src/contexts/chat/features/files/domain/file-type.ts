/** How a type of file is treated. */
interface Kind {
  /** The endings of its name. The first one is added when a name has none of them. */
  readonly endings: readonly string[];
  /** Types that programs mix up, because the same container holds both: a video without a picture is a voice message. */
  readonly family?: "ISO_MEDIA" | "OGG" | "WEBM";
  /** Other names that browsers and phones have for it. */
  readonly aliases?: readonly string[];
}

const OFFICE = "application/vnd.openxmlformats-officedocument";

/** Only text that is UTF-8 is taken, and a browser that isn't told so takes it for something else. */
export const PLAIN_TEXT = "text/plain; charset=utf-8";

/** What people can send (rule 1). Each name is the one that reading the content gives. */
const KINDS = {
  "image/jpeg": { endings: ["jpg", "jpeg"], aliases: ["image/jpg"] },
  "image/png": { endings: ["png"] },
  "image/webp": { endings: ["webp"] },
  "image/avif": { endings: ["avif"] },
  "image/gif": { endings: ["gif"] },
  "application/pdf": { endings: ["pdf"] },
  [PLAIN_TEXT]: { endings: ["txt"], aliases: ["text/plain"] },
  "video/mp4": {
    endings: ["mp4", "m4v"],
    family: "ISO_MEDIA",
    aliases: ["video/x-m4v"],
  },
  "video/quicktime": { endings: ["mov", "qt"], family: "ISO_MEDIA" },
  "audio/x-m4a": {
    endings: ["m4a"],
    family: "ISO_MEDIA",
    aliases: ["audio/mp4", "audio/m4a"],
  },
  "video/webm": {
    endings: ["webm"],
    family: "WEBM",
    aliases: ["audio/webm"],
  },
  "audio/ogg": {
    endings: ["ogg", "oga", "opus", "ogv"],
    family: "OGG",
    aliases: ["application/ogg", "audio/opus"],
  },
  "video/ogg": { endings: ["ogv", "ogg"], family: "OGG" },
  "audio/mpeg": { endings: ["mp3"], aliases: ["audio/mp3"] },
  "audio/wav": {
    endings: ["wav"],
    aliases: ["audio/x-wav", "audio/wave", "audio/vnd.wave"],
  },
  [`${OFFICE}.wordprocessingml.document`]: { endings: ["docx"] },
  [`${OFFICE}.spreadsheetml.sheet`]: { endings: ["xlsx"] },
  [`${OFFICE}.presentationml.presentation`]: { endings: ["pptx"] },
  "application/zip": {
    endings: ["zip"],
    aliases: ["application/x-zip-compressed"],
  },
  "application/x-rar-compressed": {
    endings: ["rar"],
    aliases: ["application/vnd.rar", "application/x-rar"],
  },
  "application/x-7z-compressed": { endings: ["7z"] },
} satisfies Record<string, Kind>;

const BY_TYPE: ReadonlyMap<string, Kind> = new Map(Object.entries(KINDS));
const BY_ALIAS: ReadonlyMap<string, string> = new Map(
  [...BY_TYPE].flatMap(([type, { aliases = [] }]) =>
    aliases.map((alias) => [alias, type] as const),
  ),
);

/** What is saved again in three sizes. A GIF isn't: its movement would be lost. */
const PHOTOS: ReadonlySet<string> = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

/** `type/subtype`, and maybe `; codecs=opus`. Only this can be a header. */
const WRITTEN = /^[\w.+-]+\/[\w.+-]+(\s*;\s*[\w-]+=("[\w., -]*"|[\w.,-]+))*$/;

/**
 * Our name for a type that a program or a library says.
 *
 * @returns Undefined when it isn't one that people can send.
 */
export function supportedType(said: string): string | undefined {
  if (!WRITTEN.test(said)) return undefined;
  const [bare = ""] = said.toLowerCase().split(";", 1);
  const type = bare.trim();
  return BY_TYPE.has(type) ? type : BY_ALIAS.get(type);
}

/** Whether it is saved again in three sizes. */
export const isPhoto = (type: string): boolean => PHOTOS.has(type);

/** Whether a picture, PDF, video or sound can be shown or played. Everything else is only downloaded. */
export const isViewable = (type: string): boolean =>
  /^(image|video|audio)\//.test(type) || type === "application/pdf";

/** Whether a player reads it piece by piece, for as long as somebody listens or watches. */
export const isPlayed = (type: string): boolean =>
  /^(video|audio)\//.test(type);

/** Whether the content is what was announced. Within a family, the content decides which of them it is. */
export function isSameKind(announced: string, found: string): boolean {
  const family = BY_TYPE.get(announced)?.family;
  return (
    announced === found ||
    (family !== undefined && family === BY_TYPE.get(found)?.family)
  );
}

/**
 * The name under which a file is saved: it always has an ending of its type. So `page.html` that is a PDF becomes `page.html.pdf`, and
 * nothing opens it as what it only claims to be.
 */
export function savedName(name: string, type: string): string {
  const [ending, ...others] = BY_TYPE.get(type)?.endings ?? [];
  if (ending === undefined) return name;
  const has = endingOf(name);
  return [ending, ...others].includes(has) ? name : `${name}.${ending}`;
}

/** Whether a name says that it is plain text, which has no first bytes to know it by. */
export const isNamedText = (name: string): boolean => endingOf(name) === "txt";

function endingOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot + 1).toLowerCase();
}
