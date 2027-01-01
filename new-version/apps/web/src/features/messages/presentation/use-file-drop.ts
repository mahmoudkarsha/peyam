import { useRef, useState, type DragEvent } from "react";

const hasFiles = (event: DragEvent) =>
  event.dataTransfer.types.includes("Files");

/** Files that are dragged anywhere over the conversation. Without `onFiles` nothing is taken. */
export function useFileDrop(
  onFiles: ((files: Iterable<File>) => void) | undefined,
) {
  const [isOver, setOver] = useState(false);
  const depth = useRef(0);
  const handlers = {
    onDragEnter: (event: DragEvent) => {
      if (!onFiles || !hasFiles(event)) return;
      depth.current += 1;
      setOver(true);
    },
    onDragOver: (event: DragEvent) => {
      if (onFiles && hasFiles(event)) event.preventDefault();
    },
    onDragLeave: () => {
      depth.current = Math.max(0, depth.current - 1);
      if (depth.current === 0) setOver(false);
    },
    onDrop: (event: DragEvent) => {
      if (!onFiles) return;
      event.preventDefault();
      depth.current = 0;
      setOver(false);
      onFiles(event.dataTransfer.files);
    },
  };
  return { isOver, handlers };
}
