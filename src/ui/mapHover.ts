/** A fortress under the mouse (ROADMAP R528): its own men and the days it holds out; with its siege, who leads it, the days it has gone on, the men before it and in it, and the days it has left (-1: too few are before it; -2: ships feed it, and no more are before it than in it; -3: ships feed it, and it stands in the sea). */
export interface FortHover {
  men: number;
  holds: number;
  /** It stands in the sea (ROADMAP R536). */
  sea?: true;
  siege?: { by: number; days: number; men: number; inside: number; left: number };
}

/** What is under the mouse on the map (PLAN 7.4f7, 7.4f13): its owner and holder, a city whose dot is there, the province, the client point. */
export interface MapHover {
  owner: number;
  holder: number;
  city: { name: string; capital: boolean; size: number; fort?: FortHover } | null;
  province: number;
  /** The cell's index (row-major; ROADMAP R17c: the hint of an order over the sea), -1 for none. */
  cell: number;
  x: number;
  y: number;
}
