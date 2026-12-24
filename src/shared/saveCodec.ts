/**
 * Save files (PLAN 1.27): the sim's section bytes (SPEC §2.6; state + command log), gzip-compressed
 * with the platform's CompressionStream (browsers and Node 18+). `unpackSave` also accepts
 * uncompressed bytes (no gzip magic), so raw saves stay loadable.
 */

const GZIP_MAGIC = [0x1f, 0x8b] as const;

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

export function packSave(bytes: Uint8Array): Promise<Uint8Array> {
  return pipe(bytes, new CompressionStream('gzip'));
}

/** The bytes given to the compressor at once by `packSaveInPieces`: a millisecond or so of its work. */
export const PACK_PIECE = 64 * 1024;
/** What a run of pieces may take before the next waits, ms: a quarter of a frame. */
const PACK_RUN_MS = 4;

/**
 * As `packSave`, a piece at a time with `rest` awaited between runs of them (ROADMAP R504): a browser compresses on the thread
 * that asks, and a late world's 20 MB in one go held the page's for 0.2 s. `rest` gives null where there is nobody to wait for.
 */
export async function packSaveInPieces(bytes: Uint8Array, rest: () => Promise<void> | null): Promise<Uint8Array> {
  const gzip = new CompressionStream('gzip');
  const out = new Response(gzip.readable).arrayBuffer();
  const writer = gzip.writable.getWriter();
  const feed = async (): Promise<void> => {
    let since = performance.now();
    for (let i = 0; i < bytes.length; i += PACK_PIECE) {
      await writer.write(bytes.subarray(i, i + PACK_PIECE) as Uint8Array<ArrayBuffer>);
      if (performance.now() - since < PACK_RUN_MS) continue;
      await rest();
      since = performance.now();
    }
    await writer.close();
  };
  // Together: a stream that fails rejects both.
  const [packed] = await Promise.all([out, feed()]);
  return new Uint8Array(packed);
}

export function isGzip(bytes: Uint8Array): boolean {
  return bytes.length >= 2 && bytes[0] === GZIP_MAGIC[0] && bytes[1] === GZIP_MAGIC[1];
}

export async function unpackSave(bytes: Uint8Array): Promise<Uint8Array> {
  return isGzip(bytes) ? pipe(bytes, new DecompressionStream('gzip')) : bytes;
}
