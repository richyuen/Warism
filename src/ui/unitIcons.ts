import type { TemplateInfo } from '../shared/protocol';
import { type Worn, wornBy } from '../shared/unitLooks';

/**
 * The icons of the units (`UnitIcon.tsx`; the user's request, ADR-765): a small side-view silhouette each, on a glossy tile in
 * its branch's colour (land olive, sea navy, air sky), as Cities' tool tiles. Our own drawings, in
 * a 24 × 24 box, white with a dark shadow from the style sheet (`.unit-icon`).
 */
type Icon = 'infantry' | 'mountain' | 'cavalry' | 'garrison' | 'truck' | 'halftrack' | 'tank' | 'battleship' | 'destroyer' | 'carrier' | 'submarine' | 'freighter' | 'fighter' | 'bomber' | 'heavyBomber' | 'diver' | 'torpedoBomber' | 'parachute' | keyof typeof EARLIER;

/**
 * Those of 1848 (ROADMAP R524) and 1805 (R537), by what a formation's first battalions or ships are drawn as (`TemplateInfo.look`): foot in bicornes, shakos or felt hats, ships of
 * sail and steam; and in the hats of some nations (R557). Their cavalry and mountaineers take the others' horse and peaks.
 */
const EARLIER = {
  bicorne:
    'M3.8 3.9C5.4 4 6.6 3 7.7 1.8 8.6.8 9.6.4 11 .4s2.4.4 3.3 1.4c1.1 1.2 2.3 2.2 3.9 2.1-1.8 1.8-4.4 2.3-7.2 2.3S5.6 5.7 3.8 3.9zM13.2 2.5a.8.8 0 1 0 0 1.6.8.8 0 0 0 0-1.6zM8.9 6.7h4.2a2.1 1.9 0 0 1-4.2 0zM8 9h6l1.6 5.8h-2.2l-.8 7.2h-2.1l-.5-5-.5 5H7.4l-.3-7.2H5.4zM18.8 6.6l.3-3 .9 2.6 1.5 8.6-1.3.4z',
  shako:
    'M8.8.8h4.4l.5 3.4H8.3zM7.9 4.5h6.3l.9 1H7.9zM8.9 5.6h4.2v.5a2.1 2.1 0 0 1-4.2 0zM8 8.8h6l1.6 6h-2.2l-.8 7.2h-2.1l-.5-5-.5 5H7.4l-.3-7.2H5.4zM15.5 3.4l.4-2.8.8 2.5 3 10.7-1.3.4z',
  feltHat:
    'M9 1.7c1.3-.8 2.7-.8 4 0l.4 2H8.6zM6 3.6c3.3 1 6.7 1 10 0l.2 1.1c-3.4 1.2-7 1.2-10.4 0zM12.9 2.2c.5-1.4 1.4-2 2.6-2-.1 1.3-.9 2.3-2.3 2.8zM8.9 5.6h4.2v.5a2.1 2.1 0 0 1-4.2 0zM8 8.8h6l1.6 6h-2.2l-.8 7.2h-2.1l-.5-5-.5 5H7.4l-.3-7.2H5.4zM15.5 3.4l.4-2.8.8 2.5 3 10.7-1.3.4z',
  spikedHelmet:
    'M10.7 0h.6l.4 1.7h-1.4zM8.2 4.6c0-1.9 1.1-2.8 2.8-2.8s2.8.9 2.8 2.8zM7.6 4.8h7.5v.8H7.6zM8.9 5.8h4.2v.3a2.1 2.1 0 0 1-4.2 0zM8 8.8h6l1.6 6h-2.2l-.8 7.2h-2.1l-.5-5-.5 5H7.4l-.3-7.2H5.4zM15.5 3.4l.4-2.8.8 2.5 3 10.7-1.3.4z',
  crestedHelmet:
    'M7 3.6C6.7 1.4 8.7 0 11 .2c1.7.1 2.8.8 3.2 2-.9-.5-1.9-.7-3-.6-1.9 0-3 .8-4.2 2zM8.3 4.6c0-1.6 1-2.4 2.8-2.4s2.7.8 2.7 2.4zM7.6 4.8h7.3v.8H7.6zM8.9 5.8h4.2v.3a2.1 2.1 0 0 1-4.2 0zM8 8.8h6l1.6 6h-2.2l-.8 7.2h-2.1l-.5-5-.5 5H7.4l-.3-7.2H5.4zM15.5 3.4l.4-2.8.8 2.5 3 10.7-1.3.4z',
  fez:
    'M9.3 1.2h3.4l.8 4H8.5zM9.2.9 7.1 1.7l-.7 3.2h.9l.5-2.5 1.2-.5zM8.9 5.5h4.2v.6a2.1 2.1 0 0 1-4.2 0zM8 8.8h6l1.6 6h-2.2l-.8 7.2h-2.1l-.5-5-.5 5H7.4l-.3-7.2H5.4zM15.5 3.4l.4-2.8.8 2.5 3 10.7-1.3.4z',
  feltCap:
    'M8.9 5.2 9 1.3c.5-1 3.3-1.2 4 0l.2 3.9zM8.7 1C7 1.5 6 3.2 5.6 6.9l1.8.3c.1-2.6.5-4 1.1-4.7zM8.9 5.5h4.2v.6a2.1 2.1 0 0 1-4.2 0zM8 8.8h6l1.6 6h-2.2l-.8 7.2h-2.1l-.5-5-.5 5H7.4l-.3-7.2H5.4zM15.5 3.4l.4-2.8.8 2.5 3 10.7-1.3.4z',
  furHat:
    'M8.3 5.1C7.8 3.6 7.8 1.7 8.6 1c1-.9 3.8-.9 4.8 0 .8.7.8 2.6.3 4.1-1.5.4-3.9.4-5.4 0zM8.9 5.5h4.2v.6a2.1 2.1 0 0 1-4.2 0zM8 8.8h6l1.6 6h-2.2l-.8 7.2h-2.1l-.5-5-.5 5H7.4l-.3-7.2H5.4zM15.5 3.4l.4-2.8.8 2.5 3 10.7-1.3.4z',
  lineShip:
    'M1.2 14.6h2.4v1.5h15.6l1.4-1.7h2l-2 6.2H4.2zM21.2 14.2l2.4-2 .3.5-2.1 2.3zM5.3 3.4h.7v12.4h-.7zM11.5 1.2h.8v14.6h-.8zM17.6 3.4h.7v12.4h-.7zM4 4.2h3.2l.4 2.6h-4zM3.5 7.4h4.2l.4 2.9H3.1zM3 10.9h5.2l.2 2.8H2.8zM10.1 2.2h3.6l.5 3H9.6zM9.6 5.8h4.7l.4 3.4H9.2zM9.1 9.9h5.7l.2 3.8H8.9zM16.3 4.2h3.2l.4 2.6h-4zM15.8 7.4H20l.4 2.9h-5zM15.3 10.9h5.2l.2 2.8h-5.6z',
  frigate:
    'M1.4 16.2h2v.9h16.2l1.2-1.4h1.8l-2.2 4.4H4.4zM21 15.6l2.6-1.9.3.5-2.3 2.1zM5.6 6h.6v11h-.6zM11.6 4h.7v13h-.7zM17.7 6h.6v11h-.6zM4.2 6.8h3.4l.5 3.6H3.7zM3.6 11.1h4.6l.3 3.3H3.3zM10.1 4.8h3.7l.6 4.4H9.5zM9.4 10h5.1l.3 4.4H9.1zM16.3 6.8h3.4l.5 3.6h-4.4zM15.7 11.1h4.6l.3 3.3h-5.2z',
  troopship:
    'M1.4 13.6h3.2v1.3h14.2l1.6-1.5h2l-1.9 6.4H4zM20.8 13.4l2.7-2.3.3.5-2.3 2.6zM7.2 3.6h.8v11.2h-.8zM15.6 3.6h.8v11.2h-.8zM5.4 4.4h4.4l.6 3.7H4.8zM4.7 8.8h5.8l.3 3.9H4.4zM13.8 4.4h4.4l.6 3.7h-5.6zM13.1 8.8h5.8l.3 3.9h-6.4z',
  steamer:
    'M1 14.4h2v1.4h16.6l1.6-1.8h1.6l-2 5.6H3.6zM10.9 7h2v8.4h-2zM10.4 12.6a3.9 3.9 0 0 1 3 6.4 3.9 3.9 0 0 1-6 0 3.9 3.9 0 0 1 3-6.4zM10.4 15.2a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6zM11.4 5.6c-1.8.2-2.6-1-4-.8-1.6.2-2.4-1-4.4-.8.8-1.6 2.6-2 4-1.4 1.4-1 3.4-.4 3.9 1 .6.4.8 1.2.5 2zM5.1 6.6h.6v8.4h-.6zM17.3 5.6h.6v9.4h-.6zM18.2 6.4l3.4 6.4h-3.4zM5.9 7.6l2.6 3.4H5.9z',
  ironclad:
    'M.8 14.2h20.6l2.2 5.4-2.8.8H3.2zM8.2 7.6h1.9v5.6H8.2zM12.6 7.6h1.9v5.6h-1.9zM5.2 6h.6v7.4h-.6zM17.6 5h.6v8.4h-.6zM4 8h3v.5H4zM16.3 7.4h3.2v.5h-3.2zM8.9 6.6c-1.5.1-2.2-.9-3.4-.7-1.4.2-2-.8-3.7-.6.7-1.4 2.2-1.7 3.4-1.2 1.2-.9 2.9-.4 3.3.8.5.4.7 1.1.4 1.7z',
} as const;

export const PATHS: Readonly<Record<Icon, string>> = {
  ...EARLIER,
  infantry:
    'M11 2.6a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM7.3 4.6h7.4l-.9 1.2H8.2zM8 8.6h6l1.6 6.2h-2.2l-.8 7.2h-2.1l-.5-5-.5 5H7.4l-.3-7.2H5.4zM15.4 2.4l1.3-.5 3.1 11.2-1.3.4z',
  mountain: 'M1 21 8.2 8l3.3 5.4L14.4 9 23 21zM8.2 8l-2.1 3.8 2.1-1 2 1.2zM14.4 9l-1.7 2.8 1.7-.8 1.8 1.1z',
  cavalry: 'M6.5 21.5h11.5v-2.3c0-4.6-1.2-8.3-3.4-10.8l1.2-4.4-3.3 2.3C9.3 5.8 6 8.3 4.4 12.2l1.9 1.5 2.9-2.1.9 1.6c-1.7 1.8-3.3 3.8-3.6 6.6z',
  garrison: 'M3.5 21.5V9.5h3V6h2.2v3.5h2.2V6h2.2v3.5h2.2V6h2.2v3.5h3v12h-6.3v-5.2a2.2 2.2 0 0 0-4.4 0v5.2z',
  truck: 'M1.5 6.5h11.5v9.5H1.5zM13.8 9.5h4.6l3.4 3.9v3.6h-8zM6 15.3a2.4 2.4 0 1 1 0 4.8 2.4 2.4 0 0 1 0-4.8zM17.6 15.3a2.4 2.4 0 1 1 0 4.8 2.4 2.4 0 0 1 0-4.8z',
  halftrack: 'M1.5 9.5h12.3l2.3 3h4.2l1.8 3.3V17H1.5zM2 16.8h10.8a2.2 2.2 0 0 1 0 4.4H4.2a2.2 2.2 0 0 1 0-4.4zM18.6 15.8a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM5 7.5h5.5v2H5z',
  tank: 'M2.5 15h19l-2.6 5H5.1zM4.5 11.4h14.8l1.7 3.2H2.9zM7.6 7.6h7.2l1.7 3.4H6.4zM15.6 8.3h7.6v1.5h-7.6z',
  battleship: 'M.8 15.2h22.4l-2.6 4.6H3.6zM6.5 12.6h3V10h2V6.4h1.6V10h2.4v2.6h3v2.2H6.5zM2.2 13.4h4v1.1h-4zM17.8 13.4h4v1.1h-4zM9.8 8.2h1.5V10H9.8z',
  destroyer: 'M.5 15.8h23l-3.2 3.8H2.6zM8 13h7.5v2.4H8zM10 10.2h1.6V13H10zM12.8 10.8h1.4V13h-1.4zM16.5 14h4.5v1.1h-4.5zM3 14h3.6v1.1H3z',
  carrier: 'M.6 11.6h22.8v2.2l-2.7 5.6H3.4l-2.8-5.6zM15 7.2h3.2v4.4H15zM16 5.2h1.2v2H16z',
  submarine: 'M1.6 15.2c0-2.2 3.4-3.4 10.4-3.4s10.4 1.2 10.4 3.4-3.4 3.4-10.4 3.4S1.6 17.4 1.6 15.2zM9.4 8.6h3.6l1.2 3.4H8.6zM11 5.2h1v3.6h-1zM21.6 13.6l1.6-1.6v6.4l-1.6-1.6z',
  freighter: 'M.8 14.6h22.4l-2.6 5.2H3.4zM2.4 10.6h4.2v4h-4.2zM8 11.4h9v3.2H8zM17.6 9.2h3.6v5.4h-3.6zM12 5.2h1.2v6.2H12zM8.2 6.4l4.4-1.2.3 1.1-4.4 1.2z',
  fighter:
    'M12 1.8c.9 0 1.4 1.2 1.4 3.1v4.6l8.8 3.3v2.1l-8.8-1.7v5.2l3.1 2v1.6L12 21.2l-4.5.8V20.4l3.1-2v-5.2l-8.8 1.7v-2.1l8.8-3.3V4.9c0-1.9.5-3.1 1.4-3.1z',
  bomber: 'M11 1.8h2l.8 3.2v3.8h8.8v3.4h-8.8v6.2l3.4 1.6V22H6.8v-2l3.4-1.6v-6.2H1.4V8.8h8.8V5zM4.8 6.6h2.2v5.6H4.8zM17 6.6h2.2v5.6H17z',
  heavyBomber:
    'M11 1.8h2l.8 3.2v3.8h8.8v3.4h-8.8v6.2l3.4 1.6V22H6.8v-2l3.4-1.6v-6.2H1.4V8.8h8.8V5zM3 7h1.8v4.8H3zM6.8 7h1.8v4.8H6.8zM15.4 7h1.8v4.8h-1.8zM19.2 7H21v4.8h-1.8z',
  diver:
    'M4.4 3.4c.6-.6 1.9-.1 3.2 1.2l3.3 3.3 9-3.8 1.5 1.5-7.4 5.1 3.7 3.7 3.6-.7 1.1 1.1-4.3 1.8-1.8 4.3-1.1-1.1.7-3.6-3.7-3.7-5.1 7.4L5.6 18.6l3.8-9-3.3-3.3C4.8 5 4.1 3.9 4.4 3.4zM3 19.6l2.2-2.2 1.4 1.4-2.2 2.2z',
  torpedoBomber:
    'M11 1.4h2l.8 3v3.4h8.8v3.2h-8.8v5.2l3.4 1.5v1.8H6.8v-1.8l3.4-1.5V11H1.4V7.8h8.8V4.4zM4.8 5.8h2.2v5H4.8zM17 5.8h2.2v5H17zM1 21.4c2-1.6 3.6-1.6 5.5 0s3.5 1.6 5.5 0 3.6-1.6 5.5 0 3.5 1.6 5.5 0v1.4c-2 1.5-3.6 1.5-5.5 0s-3.5-1.5-5.5 0-3.6 1.5-5.5 0-3.5-1.5-5.5 0z',
  parachute:
    'M12 1.6c5.6 0 9.8 3.6 10.2 8.4-1.2-1-2.4-1-3.4 0-1-1-2.4-1-3.4 0-1-1-2.4-1-3.4 0-1-1-2.4-1-3.4 0-1-1-2.2-1-3.4 0C2.2 5.2 6.4 1.6 12 1.6zM2.4 10.4l1-.6 7.4 7.6-.8.6zM21.6 10.4l-1-.6-7.4 7.6.8.6zM11.4 10h1.2v7.4h-1.2zM9 16.8h6v5.4H9z',
};

/** Each template's icon by its id (`template.<id>`); one not here takes its look's (`EARLIER`), its symbol's or its domain's. */
const BY_ID: Readonly<Record<string, Icon>> = {
  mountain_div: 'mountain',
  cavalry_div: 'cavalry',
  cavalry_brigade: 'cavalry',
  garrison_brigade: 'garrison',
  motorised_div: 'truck',
  light_mech_div: 'halftrack',
  mech_div: 'halftrack',
  battle_squadron: 'battleship',
  cruiser_squadron: 'battleship',
  carrier_group: 'carrier',
  destroyer_flotilla: 'destroyer',
  submarine_flotilla: 'submarine',
  transport_group: 'freighter',
  fighter_group: 'fighter',
  tactical_bomber_group: 'bomber',
  strategic_bomber_group: 'heavyBomber',
  close_support_group: 'diver',
  naval_bomber_group: 'torpedoBomber',
  air_transport_group: 'parachute',
  mountain_band: 'mountain',
};

const BY_SYMBOL: Readonly<Record<TemplateInfo['symbol'], Icon>> = {
  infantry: 'infantry',
  armour: 'tank',
  motorised: 'truck',
  cavalry: 'cavalry',
  mountain: 'mountain',
  garrison: 'garrison',
  fleet: 'battleship',
};

/** The icon a template is drawn with, of a nation whose foot wears `worn` (ROADMAP R557). */
export function iconOf(tp: Pick<TemplateInfo, 'nameKey' | 'symbol' | 'domain' | 'look'>, worn?: Worn): Icon {
  const id = tp.nameKey.startsWith('template.') ? tp.nameKey.slice('template.'.length) : tp.nameKey;
  const own = BY_ID[id];
  if (own) return own;
  const look = wornBy(tp.look, worn);
  if (look !== undefined && look in EARLIER) return look as keyof typeof EARLIER;
  return tp.domain === 2 ? 'fighter' : (BY_SYMBOL[tp.symbol] ?? 'infantry');
}
