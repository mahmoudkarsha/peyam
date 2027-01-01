/**
 * "Name: what they wrote", in one line. It reads in the direction of the name, whatever the app speaks, so that a name and
 * a text in Latin letters don't fall apart in an Arabic page. The text keeps its own direction inside.
 */
export function NamedLine({
  name,
  text,
}: {
  /** Missing where it needs none: then the line has the direction of the text. */
  name: string | undefined;
  text: string;
}) {
  if (name === undefined) return <bdi>{text}</bdi>;
  return (
    <span dir="auto">
      {name}: <bdi>{text}</bdi>
    </span>
  );
}
