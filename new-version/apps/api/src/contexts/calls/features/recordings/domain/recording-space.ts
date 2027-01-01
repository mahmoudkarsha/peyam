/** How full the disk of the server is. */
export interface Space {
  readonly usedPercent: number;
  /** From here on it counts as full: `DISK_URGENT_PERCENT`. */
  readonly urgentPercent: number;
}

/** The last space of the disk is for the database (PROD-DISK-03). */
export const isFull = ({ usedPercent, urgentPercent }: Space): boolean =>
  usedPercent >= urgentPercent;
