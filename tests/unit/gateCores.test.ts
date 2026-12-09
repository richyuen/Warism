import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { askMachine, KEPT_OFF, MACHINE, onPerformanceCores, parseCores, performanceMask, pinMask, probeShare, readCores, type Pinning } from '../../tools/gate/cores';

// ROADMAP R328 (ADR-1228's addendum): the gate's browser stage on the performance cores where the machine has both
// kinds of core and Windows is keeping the session's work off them, and anywhere else as before: nothing pinned, the
// stage run as it is.

/** Eight performance cores of two threads each, then eight efficiency cores: the machine the item was seen on. */
const HYBRID = [...Array.from({ length: 8 }, (_, i) => `1 0 ${3n << BigInt(i * 2)}`), ...Array.from({ length: 8 }, (_, i) => `0 0 ${1n << BigInt(16 + i)}`)].join('\n');

/** A pinning that records what was asked of it. */
function fake(mask: bigint | null, before: bigint | null, sets = true): { at: Pinning; log: string[] } {
  const log: string[] = [];
  let now = before;
  return {
    log,
    at: {
      mask: () => mask,
      get: () => {
        log.push('get');
        return now;
      },
      set: (m) => {
        log.push(`set ${m.toString(16)}`);
        if (sets) now = m;
        return sets;
      },
      tell: (line) => log.push(line),
    },
  };
}

describe('the gate on the performance cores (R328)', () => {
  it('reads the cores Windows reports and takes the logical processors of the highest class', () => {
    const cores = parseCores(HYBRID);
    expect(cores).toHaveLength(16);
    expect(cores[0]).toEqual({ cls: 1, group: 0, mask: 3n });
    expect(performanceMask(cores)).toBe(0xffffn);
    // Windows' line ends, a blank line and a line that is not a core.
    expect(parseCores('1 0 3\r\n\r\nAdd-Type : failed\r\n0 0 4\r\n')).toEqual([
      { cls: 1, group: 0, mask: 3n },
      { cls: 0, group: 0, mask: 4n },
    ]);
    // Three classes: the highest alone. A mask past 32 bits is whole.
    expect(performanceMask(parseCores('2 0 1\n1 0 6\n0 0 8'))).toBe(1n);
    expect(performanceMask(parseCores(`1 0 ${1n << 40n}\n0 0 1`))).toBe(1n << 40n);
  });

  it('has nothing to pin to with cores of one class, none read, or more than one processor group', () => {
    expect(performanceMask(parseCores('0 0 3\n0 0 12\n0 0 48'))).toBeNull();
    expect(performanceMask(parseCores('1 0 3\n1 0 12'))).toBeNull();
    expect(performanceMask([])).toBeNull();
    expect(performanceMask(parseCores(''))).toBeNull();
    expect(performanceMask(parseCores('1 0 3\n0 1 3'))).toBeNull();
    // Anywhere but on Windows no core is read, and nothing is asked of the system for it.
    expect(readCores('linux')).toEqual([]);
    expect(readCores('darwin')).toEqual([]);
  });

  it("pins only where the probe of the session's work was kept off the performance cores", () => {
    /** The probe's line: `on` counts seen on each of the sixteen performance threads, `off` on each of the other eight. */
    const seen = (on: number, off: number): string => `seen ${[...Array.from({ length: 16 }, () => on), ...Array.from({ length: 8 }, () => off), ...Array.from({ length: 40 }, () => 0)].join(' ')}`;
    const mask = 0xffffn;
    expect(probeShare(seen(10, 0), mask)).toBe(1);
    expect(probeShare(seen(0, 10), mask)).toBe(0);
    expect(probeShare(seen(1, 2), mask)).toBe(0.5);
    expect(probeShare('', mask)).toBeNull();
    expect(probeShare(seen(0, 0), mask)).toBeNull();
    expect(probeShare('seen 1 two 3', mask)).toBeNull();
    expect(KEPT_OFF).toBe(0.5);
    // Kept off them (the evening of the item: nothing of the probe on the performance cores): pinned.
    expect(pinMask(`${HYBRID}\n${seen(0, 10)}\n`)).toBe(mask);
    expect(pinMask(`${HYBRID}\n${seen(3, 10)}\n`)).toBe(mask);
    // On them as it should be, or half and half: nothing pinned, the session keeps every processor.
    expect(pinMask(`${HYBRID}\n${seen(10, 0)}\n`)).toBeNull();
    expect(pinMask(`${HYBRID}\n${seen(1, 2)}\n`)).toBeNull();
    // No probe, no cores, or cores of one class whatever the probe: nothing pinned.
    expect(pinMask(HYBRID)).toBeNull();
    expect(pinMask(seen(0, 10))).toBeNull();
    expect(pinMask(`0 0 3\n0 0 12\n${seen(0, 10)}`)).toBeNull();
    expect(pinMask('')).toBeNull();
    expect(askMachine('linux')).toBe('');
  });

  it('runs the stage pinned and puts the mask back after, whatever the stage did', () => {
    const a = fake(0xffffn, 0xffffffn);
    expect(onPerformanceCores(() => (a.log.push('stage'), 7), a.at)).toBe(7);
    expect(a.log).toEqual(['get', 'set ffff', 'gate: the browser stage on the performance cores (0xffff of 0xffffff)', 'stage', 'set ffffff']);
    const thrown = fake(0xffffn, 0xffffffn);
    expect(() =>
      onPerformanceCores(() => {
        throw new Error('the stage');
      }, thrown.at),
    ).toThrow('the stage');
    expect(thrown.log.at(-1)).toBe('set ffffff');
  });

  it('runs the stage as it is where there is nothing to pin to, or the mask cannot be read or set', () => {
    // Nothing to pin to: the process is not asked for its mask, nothing is set, nothing is said.
    const none = fake(null, 0xffn);
    expect(onPerformanceCores(() => 'ran', none.at)).toBe('ran');
    expect(none.log).toEqual([]);
    // The mask cannot be read: nothing set.
    const blind = fake(0xffffn, null);
    expect(onPerformanceCores(() => 'ran', blind.at)).toBe('ran');
    expect(blind.log).toEqual(['get']);
    // On the performance cores already (a gate started pinned): nothing set, nothing to put back.
    const there = fake(0xffffn, 0xffffn);
    expect(onPerformanceCores(() => 'ran', there.at)).toBe('ran');
    expect(there.log).toEqual(['get']);
    // The mask cannot be set: the stage runs all the same, and nothing is put back.
    const refused = fake(0xffffn, 0xffffffn, false);
    expect(onPerformanceCores(() => 'ran', refused.at)).toBe('ran');
    expect(refused.log).toEqual(['get', 'set ffff']);
  });

  // On the machine itself, where it has both kinds of core: what the stage starts is on the performance cores (a
  // process started inside reports its own mask, as a browser's would be), its exit code comes back, and the gate's own
  // mask is as it was after. The mask is given here whatever the probe says of this run (the gate may have been
  // started pinned). Anywhere else there is nothing to see: the cases above are the proof.
  const mask = performanceMask(readCores());
  const here: Pinning = { ...MACHINE, mask: () => mask, tell: () => {} };
  it.skipIf(mask === null)('on this machine a process the stage starts is on the performance cores, and the mask is put back', () => {
    const child = (): string => execFileSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', '[Console]::Out.Write((Get-Process -Id $PID).ProcessorAffinity.ToInt64())'], { encoding: 'utf8' });
    const before = MACHINE.get();
    expect(before).not.toBeNull();
    expect(BigInt(onPerformanceCores(child, here))).toBe(mask);
    expect(MACHINE.get()).toBe(before);
    // A stage that fails: its exit code is the stage's, and the mask is put back.
    let status = 0;
    try {
      onPerformanceCores(() => execFileSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', 'exit 3'], { stdio: 'ignore' }), here);
    } catch (e) {
      status = (e as { status: number }).status;
    }
    expect(status).toBe(3);
    expect(MACHINE.get()).toBe(before);
  });
});
