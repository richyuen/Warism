import { appendFileSync, readFileSync } from 'node:fs';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import path from 'node:path';

// ROADMAP R264 (ADR-1191 (5)): a change of the replay's timeline runs the unit files that read it
// (`tools/gate/timelineTests.json`), not all of them. A file that reads it and is not on that list fails here, in any
// run of it: the list cannot miss a new test. `setup.ts` installs it in every unit file, for both ways to the file:
// the module (`scenario1938h.ts`'s import, or a test's own) as it is looked into, and the disk.

const ROOT = path.resolve(import.meta.dirname, '../..');
const TIMELINE = path.join(ROOT, 'data/scenarios/1938h/timeline.json');
const LIST = 'tools/gate/timelineTests.json';

/** The file's bytes by the plain read: for a hash of the sim's inputs, which every checkpoint's key is and no test judges. */
export const rawRead = readFileSync;

const listed = new Set((JSON.parse(rawRead(path.join(ROOT, LIST), 'utf8')) as { tests: string[] }).tests);
/** The test files that read the timeline off the list, in this worker. */
const missed = new Set<string>();
let current = '';

/** A read of the timeline by `current`: an error unless it is listed. `TIMELINE_READERS`: a file every reader's name is added to. */
function seen(): void {
  if (current === '') return;
  const out = process.env['TIMELINE_READERS'];
  if (out !== undefined) {
    appendFileSync(out, `${current}\n`);
    return;
  }
  if (listed.has(current)) return;
  missed.add(current);
  throw new Error(`${current} reads the replay's timeline and is not on ${LIST}: add it there (ROADMAP R264)`);
}

/** The timeline's module with each key a getter that tells of the read. */
export function guarded<T extends object>(timeline: T): T {
  const out = {} as T;
  for (const key of Object.keys(timeline) as (keyof T)[])
    Object.defineProperty(out, key, {
      enumerable: true,
      get: () => {
        seen();
        return timeline[key];
      },
    });
  return out;
}

const isTimeline = (file: unknown): boolean => {
  if (file instanceof URL) return file.pathname.endsWith('/1938h/timeline.json');
  return typeof file === 'string' && file.endsWith('timeline.json') && path.resolve(file) === TIMELINE;
};

type Read = (file: unknown, ...rest: unknown[]) => unknown;
const telling =
  (read: Read): Read =>
  (file, ...rest) => {
    if (isTimeline(file)) seen();
    return read(file, ...rest);
  };

/** Installs the guard for the test file `testPath` (its full path). */
export function installTimelineGuard(testPath: string): void {
  current = path.relative(ROOT, testPath).split(path.sep).join('/');
  const g = globalThis as { __timelineGuard?: true };
  if (g.__timelineGuard) return;
  g.__timelineGuard = true;
  const f = fs as unknown as Record<string, Read> & { promises: Record<string, Read> };
  for (const name of ['readFileSync', 'readFile', 'openSync', 'open', 'createReadStream']) f[name] = telling(f[name]!);
  for (const name of ['readFile', 'open']) f.promises[name] = telling(f.promises[name]!);
  syncBuiltinESMExports();
}

/** What the file read and swallowed the error of: red all the same. */
export function timelineMissed(): string[] {
  return [...missed];
}
