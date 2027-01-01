import { copyFileSync, statSync, utimesSync } from 'node:fs';

/** How a file is copied. */
export type Copy = (from: string, to: string) => void;

/**
 * Copies git's index at `from` to `to`, with its time (ROADMAP R517). Git takes a file for unchanged that has the size and the time its index has for it, unless that time is not before
 * the index's own: such a file was written in the second the index was, may have been changed after it, and is read again. A copy that has the time of the copying, as Linux makes it
 * (Windows keeps the original's), is later than every file: a change of the same second at the same size went unseen, and a step's key stayed where it was.
 */
export function copyIndex(from: string, to: string, copy: Copy = copyFileSync): void {
  // Its time first: an index written meanwhile only makes git read more.
  const { atime, mtime } = statSync(from);
  copy(from, to);
  utimesSync(to, atime, mtime);
}
