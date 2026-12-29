/**
 * Autosave to IndexedDB (PLAN 1.27). The app asks the sim worker for its save bytes, gzips them
 * and keeps one record per slot in database `warsim`, store `saves`. Autosaves run every
 * AUTOSAVE_SECONDS of real time while the game is running, and when the page is hidden. Booting
 * with `?continue=1` restores the autosave of the same scenario; the title screen offers it as
 * Continue (PLAN 1.43b).
 */
import type { GameOptions } from '../shared/gameOptions';
import { packSaveInPieces, unpackSave } from '../shared/saveCodec';
import { sameStateFormat, STATE_FORMAT } from '../shared/saveFormat';
import type { ScenarioId } from '../shared/protocol';
import { geometryOf } from '../shared/scenarios';
import { getRecord, putRecord } from './saveDb';
import type { SimClient } from './simClient';

export const AUTOSAVE_SECONDS = 60;
const SLOT = 'autosave';

/** The seed and new-game options of a game: with its scenario, what its URL carries. */
export interface GameSetup {
  seed: number;
  options: GameOptions;
}

export interface SaveRecord extends Partial<GameSetup> {
  slot: string;
  scenario: ScenarioId;
  tick: number;
  /** The state format it was written in (PLAN 7.152a, `saveFormat.ts`); absent before the field. */
  format?: number;
  /** Wall-clock time of the save (app side; never enters the sim). */
  savedAt: number;
  /** The map it is on (ROADMAP R532); absent in a game kept before a scenario had another than its first. */
  map?: string;
  bytes: Uint8Array;
}

/** An autosave unpacked, and what its record says of it. */
export interface StoredGame {
  tick: number;
  bytes: Uint8Array;
  of: Omit<SaveRecord, 'bytes'>;
}

/** The stored autosave, if any. It needs no running game (the title screen reads it). */
export function readAutosave(): Promise<SaveRecord | undefined> {
  return getRecord<SaveRecord>(SLOT);
}

/** Until the next frame has had its turn; null on a page nobody sees, which may be on its way out: its save is made at once. */
const rest = (): Promise<void> | null => (document.visibilityState === 'hidden' ? null : new Promise((done) => setTimeout(done, 8)));

export class Autosave {
  private timer: ReturnType<typeof setInterval> | null = null;
  /** The saves begun, and the last of them written: one overtaken by a later one is not put over it. */
  private begun = 0;
  private written = 0;
  /** Last successful autosave (for tests and the UI). */
  last: { tick: number; bytes: number } | null = null;

  /** `setup` gives the game's seed and options at the time of a save (they go into the record). */
  constructor(
    private readonly sim: SimClient,
    private readonly scenario: ScenarioId,
    private readonly setup: () => GameSetup,
  ) {}

  /** Saves now; resolves with the record's tick. */
  async saveNow(): Promise<number> {
    const n = ++this.begun;
    const { bytes: raw, status } = await this.sim.saveWithStatus();
    const bytes = await packSaveInPieces(raw, rest);
    if (n < this.written) return status.tick;
    this.written = n;
    const rec: SaveRecord = { slot: SLOT, scenario: this.scenario, tick: status.tick, format: STATE_FORMAT, savedAt: Date.now(), map: geometryOf(this.scenario, this.setup().options.size).map, bytes, ...this.setup() };
    await putRecord(rec);
    this.last = { tick: status.tick, bytes: bytes.length };
    return status.tick;
  }

  /** The stored autosave, if any. */
  read(): Promise<SaveRecord | undefined> {
    return readAutosave();
  }

  /**
   * The stored autosave unpacked, if it belongs to this scenario. One of another state format is refused before the sim
   * sees it (PLAN 7.152a): it throws.
   */
  async stored(): Promise<StoredGame | null> {
    const rec = await this.read();
    if (!rec || rec.scenario !== this.scenario) return null;
    if (!sameStateFormat(rec.format)) throw new Error(`the autosave is of state format ${rec.format ?? 0}; this version reads ${STATE_FORMAT}`);
    const { bytes, ...of } = rec;
    return { tick: rec.tick, bytes: await unpackSave(bytes), of };
  }

  /** Loads the stored autosave into the sim, or `from` where it has been read already; returns its tick, null where there is none. */
  async restore(from = this.stored()): Promise<number | null> {
    const save = await from;
    if (save) await this.sim.load(save.bytes, false, undefined, false);
    return save?.tick ?? null;
  }

  /** Periodic autosaves while `running()` is true, plus one when the page is hidden. */
  start(running: () => boolean): void {
    this.timer ??= setInterval(() => {
      if (running()) void this.saveNow().catch(() => {});
    }, AUTOSAVE_SECONDS * 1000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') void this.saveNow().catch(() => {});
    });
  }
}
