/** What a countryball of the title wears and where it looks (R287). */
export interface BallLook {
  prop: 'none' | 'helmet' | 'treads' | 'wheels' | 'hull';
  look: 1 | -1;
  /** Angry eyes (R302: the title's battle). */
  angry?: boolean;
  /** The eyes' height, a share of theirs (R303: squinting when hit). */
  open?: number;
}
/** The image of a nation's countryball, drawn as the map draws it; null for a tag with no flag. */
export type BallUrl = (tag: string, ball: BallLook) => string | null;
