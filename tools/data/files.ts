// What the tools of the maps' files share: an asset's entry in a manifest, the packing and the sums.
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';

/** A file of a map's directory (`public/data/<map>/`), as its manifest has it. */
export interface MapAsset {
  path: string;
  kind: 'landmask' | 'shore' | 'elevation' | 'admin1-geometry' | 'admin1-meta' | 'provinces' | 'terrain';
  /** Raster width/height, or for admin-1 assets: province count × 1. */
  width: number;
  height: number;
  encoding: string;
  bytes: number;
  sha256: string;
}

export const sha256Of = (b: Uint8Array): string => createHash('sha256').update(b).digest('hex');

/** gzip with a fixed header (mtime 0, OS byte 255) so bytes are identical on every platform. */
export function pack(b: Uint8Array): Uint8Array {
  const z = gzipSync(b, { level: 9 });
  z[9] = 0xff;
  return z;
}
