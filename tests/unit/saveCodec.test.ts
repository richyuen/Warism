import { describe, expect, it } from 'vitest';
import { isGzip, PACK_PIECE, packSave, packSaveInPieces, unpackSave } from '../../src/shared/saveCodec';
import { Sim } from '../../src/sim/sim';

// PLAN 1.27: save files are gzip-compressed sim bytes; raw bytes stay loadable.

describe('save codec (PLAN 1.27)', () => {
  it('gzip round trip is exact and smaller; raw bytes pass through', async () => {
    const s = new Sim({ scenario: 'toy', seed: 4 });
    s.step(500);
    const raw = s.save();
    const packed = await packSave(raw);
    expect(isGzip(packed)).toBe(true);
    expect(packed.length).toBeLessThan(raw.length / 2);
    expect(Buffer.from(await unpackSave(packed)).equals(Buffer.from(raw))).toBe(true);
    expect(Buffer.from(await unpackSave(raw)).equals(Buffer.from(raw))).toBe(true);
    const t = new Sim({ scenario: 'toy', seed: 0 });
    t.load(await unpackSave(packed));
    expect(t.hash()).toBe(s.hash());
  });

  // ROADMAP R504: a late world's autosave compressed in one go held the page's thread for 0.2 s, once a minute.
  it('in pieces: the same save, with rests between; with nobody to wait for, the same again', async () => {
    const raw = new Uint8Array(PACK_PIECE * 120 + 17);
    for (let i = 0; i < raw.length; i++) raw[i] = (i * i * 31 + (i >> 7)) & 255;
    let rests = 0;
    const packed = await packSaveInPieces(raw, () => (rests++, new Promise((done) => setTimeout(done, 0))));
    expect(isGzip(packed)).toBe(true);
    expect(rests).toBeGreaterThan(3);
    expect(Buffer.from(await unpackSave(packed)).equals(Buffer.from(raw))).toBe(true);
    expect(Buffer.from(await unpackSave(await packSaveInPieces(raw, () => null))).equals(Buffer.from(raw))).toBe(true);
    expect((await unpackSave(await packSaveInPieces(new Uint8Array(0), () => null))).length).toBe(0);
  });
});
