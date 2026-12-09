/**
 * The gate's browser stage on the performance cores (ROADMAP R328, ADR-1228's addendum).
 *
 * On a processor with performance and efficiency cores Windows may keep everything a background session starts on the
 * efficiency cores alone. The test pages keep their frames there and the sims' workers get what is left: the suite
 * took 27.6 min for its usual 9, seven tests red in the run and six of them green alone (8 December 2026). Confined to
 * the performance cores, eight pages at once run as they did.
 *
 * How the machine is told: Windows is asked for each core's efficiency class (`GetLogicalProcessorInformationEx`,
 * through PowerShell), and in the same second a probe is run: eight busy threads for 400 ms, each noting the logical
 * processor it is on. Cores of two classes in one processor group and under half the probe's work on the higher: the
 * stage runs with the gate's process confined to the logical processors of that class, which what it starts inherits,
 * and the gate's own mask is put back after. Anything else (cores of one class, the probe on the performance cores as
 * it should be, another system, more than 64 logical processors, the question unanswered, `GATE_PIN=off`): nothing is
 * pinned and the stage runs as it always did.
 */
import { execFileSync } from 'node:child_process';

/** A core as Windows reports it: its efficiency class (higher is faster), its processor group, its logical processors. */
export interface Core {
  cls: number;
  group: number;
  mask: bigint;
}

/** The cores of `text`: a line a core, "class group mask". A line that is not one is left out. */
export function parseCores(text: string): Core[] {
  const cores: Core[] = [];
  for (const line of text.split(/\r?\n/)) {
    const m = /^(\d+) (\d+) (\d+)$/.exec(line.trim());
    if (m) cores.push({ cls: Number(m[1]), group: Number(m[2]), mask: BigInt(m[3]!) });
  }
  return cores;
}

/**
 * The logical processors of the performance cores, or null where there is nothing to pin to: no core read, cores of
 * one class, or more than one processor group (a mask is one group's).
 */
export function performanceMask(cores: readonly Core[]): bigint | null {
  if (cores.length === 0 || cores.some((c) => c.group !== cores[0]!.group)) return null;
  const top = Math.max(...cores.map((c) => c.cls));
  if (cores.every((c) => c.cls === top)) return null;
  return cores.filter((c) => c.cls === top).reduce((m, c) => m | c.mask, 0n);
}

/** Asks Windows for each core: PROCESSOR_RELATIONSHIP's EfficiencyClass (byte 9) and its first group's mask (32, 40). */
const ASK = `
$src = @'
using System;
using System.Runtime.InteropServices;
public static class GateCores {
  [DllImport("kernel32.dll", SetLastError = true)]
  static extern bool GetLogicalProcessorInformationEx(int relationship, IntPtr buffer, ref int length);
  public static string Read() {
    int len = 0;
    GetLogicalProcessorInformationEx(0, IntPtr.Zero, ref len);
    IntPtr buf = Marshal.AllocHGlobal(len);
    try {
      if (!GetLogicalProcessorInformationEx(0, buf, ref len)) return "";
      var sb = new System.Text.StringBuilder();
      int at = 0;
      while (at < len) {
        IntPtr p = IntPtr.Add(buf, at);
        sb.Append(Marshal.ReadByte(p, 9)).Append(' ').Append(Marshal.ReadInt16(p, 40)).Append(' ').Append((ulong)Marshal.ReadInt64(p, 32)).Append('\\n');
        at += Marshal.ReadInt32(p, 4);
      }
      return sb.ToString();
    } finally { Marshal.FreeHGlobal(buf); }
  }
  [DllImport("kernel32.dll")]
  static extern uint GetCurrentProcessorNumber();
  // Eight threads busy for 400 ms, each noting the logical processor it is on: how many of each were seen.
  public static string Probe() {
    var seen = new long[64];
    var threads = new System.Threading.Thread[8];
    for (int t = 0; t < threads.Length; t++) {
      threads[t] = new System.Threading.Thread(() => {
        var clock = System.Diagnostics.Stopwatch.StartNew();
        double x = 1;
        while (clock.ElapsedMilliseconds < 400) {
          for (int i = 0; i < 20000; i++) x = Math.Sqrt(x + i);
          System.Threading.Interlocked.Increment(ref seen[GetCurrentProcessorNumber() & 63]);
        }
      });
      threads[t].Start();
    }
    foreach (var th in threads) th.Join();
    return "seen " + String.Join(" ", seen) + "\\n";
  }
}
'@
Add-Type -TypeDefinition $src
[Console]::Out.Write([GateCores]::Read())
[Console]::Out.Write([GateCores]::Probe())
`;

function powershell(script: string): string | null {
  try {
    return execFileSync('powershell', ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 30_000,
    });
  } catch {
    return null;
  }
}

/**
 * The share of the probe's work seen on the logical processors of `mask`, from its line ("seen" and a count a logical
 * processor), or null with no such line or no work seen.
 */
export function probeShare(text: string, mask: bigint): number | null {
  const line = text.split(/\r?\n/).find((l) => /^seen( \d+)+$/.test(l.trim()));
  if (line === undefined) return null;
  const seen = line.trim().split(' ').slice(1).map(Number);
  const all = seen.reduce((a, b) => a + b, 0);
  return all === 0 ? null : seen.reduce((a, n, i) => a + ((mask >> BigInt(i)) & 1n ? n : 0), 0) / all;
}

/** Under this share of the probe on the performance cores, the session is being kept off them. */
export const KEPT_OFF = 0.5;

/**
 * The mask to pin to: the performance cores' where the machine has both kinds and the probe's work was kept off them;
 * null where there is nothing to pin to, the probe ran on them as it should (a day Windows gives the session every
 * core: pinning would take eight of its 24 processors away), or it said nothing.
 */
export function pinMask(text: string): bigint | null {
  const mask = performanceMask(parseCores(text));
  if (mask === null) return null;
  const share = probeShare(text, mask);
  return share !== null && share < KEPT_OFF ? mask : null;
}

/** What Windows says of the machine and of the probe; nothing anywhere but on Windows, or when it does not answer. */
export function askMachine(platform: string = process.platform): string {
  return platform === 'win32' ? (powershell(ASK) ?? '') : '';
}

/** The machine's cores; none anywhere but on Windows, and none when Windows does not answer. */
export function readCores(platform: string = process.platform): Core[] {
  return parseCores(askMachine(platform));
}

/** What the pinning stands on: the machine's, or a test's. */
export interface Pinning {
  /** The mask to pin to, or null for none. */
  mask(): bigint | null;
  /** This process's mask now, or null when it cannot be read. */
  get(): bigint | null;
  /** Confines this process, and what it starts from now on, to `mask`; false when it could not. */
  set(mask: bigint): boolean;
  tell(line: string): void;
}

let asked: bigint | null | undefined;
/** The gate's own pinning. The machine is asked once a run. */
export const MACHINE: Pinning = {
  mask: () => (asked === undefined ? (asked = process.env['GATE_PIN'] === 'off' ? null : pinMask(askMachine())) : asked),
  get: () => {
    const out = powershell(`[Console]::Out.Write((Get-Process -Id ${process.pid}).ProcessorAffinity.ToInt64())`);
    return out !== null && /^\d+$/.test(out.trim()) ? BigInt(out.trim()) : null;
  },
  set: (mask) => powershell(`(Get-Process -Id ${process.pid}).ProcessorAffinity = [IntPtr][int64]${mask}`) !== null,
  tell: (line) => console.log(line),
};

/**
 * Runs `stage` with this process on the performance cores, where the machine has both kinds, and puts its mask back
 * after, whatever the stage did. Where there is nothing to pin to, or the mask cannot be read or set, `stage` runs as
 * it is; on the performance cores already, the same and nothing to put back.
 */
export function onPerformanceCores<T>(stage: () => T, at: Pinning = MACHINE): T {
  const mask = at.mask();
  if (mask === null) return stage();
  const before = at.get();
  if (before === null || before === mask || !at.set(mask)) return stage();
  at.tell(`gate: the browser stage on the performance cores (0x${mask.toString(16)} of 0x${before.toString(16)})`);
  try {
    return stage();
  } finally {
    at.set(before);
  }
}
