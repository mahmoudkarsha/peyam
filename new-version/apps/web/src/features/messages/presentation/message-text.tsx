import { linkParts } from "../domain/links";

/** The text of a user: never HTML, its own direction, and only web and email addresses as links. */
export function MessageText({ text }: { text: string }) {
  return (
    <p
      dir="auto"
      className="text-sm leading-relaxed [overflow-wrap:anywhere] whitespace-pre-wrap"
    >
      {linkParts(text).map((part, index) =>
        part.kind === "link" ? (
          <a
            // oxlint-disable-next-line react/no-array-index-key -- the parts of one text never move
            key={index}
            href={part.href}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2"
          >
            {part.text}
          </a>
        ) : (
          part.text
        ),
      )}
    </p>
  );
}
