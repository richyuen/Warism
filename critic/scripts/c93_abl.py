# Critic run 93 (R93-B1's cause and a draft of a cure): two copies of 17b43be8's code (run 93's HEAD) under critic/wtb, one change each in src/sim/ai/operational.ts.
#   ablA: R257a's held sectors off (every sector as before R257; R257b, c and d stay).
#   ablB: a held sector counts and mans only those of its front cells a supply network reaches (cells.supply != 0); one with none is left
#         unmanned (no weight, not given one, its formations not kept in it), its formations free for other sectors.
# Usage: python critic/scripts/c93_abl.py   (after: cd critic/wtb/ablA && SEED=1938 ../../../node_modules/.bin/tsx critic/scripts/c93_hunger.ts none 1942 1 12 GER,ITA,ROM,HUN,SOV 4)
import io, os, subprocess, shutil, glob
R = r'C:\Git\Warism'
os.chdir(R)
def make(name):
    d = os.path.join('critic', 'wtb', name)
    if os.path.isdir(os.path.join(d, 'src')): shutil.rmtree(os.path.join(d, 'src'))
    os.makedirs(os.path.join(d, 'critic', 'scripts'), exist_ok=True)
    a = subprocess.run(['git', 'archive', '17b43be81960cd10b47efdf040554b2ed02df7fe', 'src', 'data', 'public/data/earth', 'public/data/scenarios', 'tools', 'tests/helpers', 'tests/unit', 'package.json', 'tsconfig.json', 'tsconfig.base.json'], capture_output=True, check=True)
    import tarfile
    tarfile.open(fileobj=io.BytesIO(a.stdout)).extractall(d)
    for f in glob.glob('critic/scripts/c92_*.ts') + glob.glob('critic/scripts/c93_*.ts'): shutil.copy(f, os.path.join(d, 'critic', 'scripts'))
    return os.path.join(d, 'src', 'sim', 'ai', 'operational.ts')
def patch(f, reps):
    t = io.open(f, encoding='utf-8', newline='').read()
    crlf = '\r\n' in t
    t = t.replace('\r\n', '\n')
    for a, b in reps:
        assert t.count(a) == 1, (t.count(a), a)
        t = t.replace(a, b)
    if crlf: t = t.replace('\n', '\r\n')
    io.open(f, 'w', encoding='utf-8', newline='').write(t)
A = make('ablA')
patch(A, [('const attackable = world.steered ? (m: number): boolean => enemyOf[m] === 1 && pass.ok[m] === 1 : enemy;\n  const held = new Uint8Array(world.steered ? sn : 0);',
           'const attackable = enemy;\n  const held = new Uint8Array(0);')])
B = make('ablB')
patch(B, [('  /** What sector i weighs among those with no threat to share by: 1 + threat/THREAT_UNIT; a held one its cells. */\n  const weightOf = (i: number): number => (held[i] === 1 ? list[i]!.count : 1 + list[i]!.threat / THREAT_UNIT);',
           '  const fedCells = new Uint16Array(held.length);\n  for (let i = 0; i < held.length; i++) if (held[i] === 1) for (const cells of list[i]!.cells) for (const c of cells) if (world.cells.supply[c] !== 0) fedCells[i]!++;\n  const weightOf = (i: number): number => (held[i] === 1 ? fedCells[i]! : 1 + list[i]!.threat / THREAT_UNIT);'),
          ('      if (counts[k]! > 0) continue;\n      let j = -1;', '      if (counts[k]! > 0) continue;\n      if (held[front[k]!] === 1 && fedCells[front[k]!] === 0) continue;\n      let j = -1;'),
          ('    if (held[gi] === 1) {\n      manHeld(world, s, pass);\n      continue;\n    }', '    if (held[gi] === 1) {\n      if (fedCells[gi]! > 0) manHeld(world, s, pass);\n      continue;\n    }'),
          ('  for (const cells of s.cells) for (const c of cells) load.set(c, 0);\n  const each', '  for (const cells of s.cells) for (const c of cells) if (world.cells.supply[c] !== 0) load.set(c, 0);\n  const each')])
print('ok')
