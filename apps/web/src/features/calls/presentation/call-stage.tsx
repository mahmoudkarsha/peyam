import { cn } from "cn";
import type { CallState } from "../domain/call-state";
import { columnsFor } from "../domain/grid";
import {
  speakerView,
  tilesOf,
  type MediaView,
  type Tile,
} from "../domain/media";
import { PersonTile } from "./person-tile";

const NARROW = { 1: "grid-cols-1", 2: "grid-cols-2" } as const;
const WIDE = {
  1: "sm:grid-cols-1",
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-3",
  4: "sm:grid-cols-4",
} as const;

/** The pictures of the call: a shared screen large with the people beside it, two who talk, a group, or who speaks in a large one. */
export function CallStage({
  call,
  media,
}: {
  call: CallState;
  media: MediaView;
}) {
  const { screen, people } = tilesOf(call, media);
  if (screen) return <LargeStage large={screen} beside={people} />;
  if (!call.target.isGroup && people.length === 2)
    return <PairStage people={people} />;
  const large = speakerView(people);
  if (large) return <LargeStage large={large.speaker} beside={large.rest} />;
  const { narrow, wide } = columnsFor(people.length);
  return (
    <div
      className={cn(
        "grid min-h-0 flex-1 auto-rows-fr gap-2 overflow-y-auto p-1",
        NARROW[narrow],
        WIDE[wide],
      )}
    >
      {people.map((tile) => (
        <PersonTile key={tile.key} tile={tile} />
      ))}
    </div>
  );
}

function LargeStage({
  large,
  beside,
}: {
  large: Tile;
  beside: readonly Tile[];
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 p-1">
      <PersonTile tile={large} className="min-h-0 flex-1" />
      <div className="flex shrink-0 gap-2 overflow-x-auto p-1">
        {beside.map((tile) => (
          <PersonTile key={tile.key} tile={tile} className="w-36 shrink-0" />
        ))}
      </div>
    </div>
  );
}

/** The other one large, and the user small in the corner when their camera is on. */
function PairStage({ people }: { people: readonly Tile[] }) {
  const [other, mine] = people;
  return (
    <div className="relative flex min-h-0 flex-1 p-1">
      {other && <PersonTile tile={other} className="flex-1" />}
      {mine?.picture && (
        <PersonTile
          tile={mine}
          className="absolute end-3 top-3 h-32 w-24 sm:h-36 sm:w-52"
        />
      )}
    </div>
  );
}
