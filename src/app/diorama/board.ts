/**
 * The field as a board on the war-room table (ROADMAP R459, ADR-1386): the picture seen in a wooden frame on the game's
 * felt. The canvas stays the window's size, so its camera, its fitting and the hand-over from the map are as they were;
 * what lies past the frame is clipped away (`#scene` in `diorama.html`), and takes no press. While the camera is still
 * the map's, and as the battle is left for it, there is no frame: the picture is the whole window's.
 */

/** The felt beside the frame, the frame's wood, and how far the frame reaches up under the cards, px: a desk's, a phone's. */
const DESK = { felt: 12, wood: 8, under: 6, gap: 8 } as const;
const HAND = { felt: 3, wood: 4, under: 4, gap: 3 } as const;
/** A phone, as `diorama.html`'s media rule has it. */
const PHONE = '(max-height: 460px), (max-width: 560px)';

/** The frame's inside, px from the window's edges. */
export interface BoardInset {
  top: number;
  side: number;
  bottom: number;
  wood: number;
}

/**
 * The board between the cards and the rails: `cards` the feet of the cards at the top, `rails` the tops of the rails at
 * the foot, px down a window `height` high. It begins under the card that ends first, and the taller lie over it.
 */
export function boardInset(cards: readonly number[], rails: readonly number[], height: number, phone: boolean): BoardInset {
  const m = phone ? HAND : DESK;
  const top = cards.length > 0 ? Math.max(m.felt, Math.min(...cards) - m.under) : m.felt;
  const foot = rails.length > 0 ? Math.min(height - m.felt, Math.min(...rails) - m.gap) : height - m.felt;
  return { top: top + m.wood, side: m.felt + m.wood, bottom: height - foot + m.wood, wood: m.wood };
}

let watched: ResizeObserver | null = null;
let fit: (() => void) | null = null;

/** Lays the board between the bars in `hud`, and keeps it there as they and the window change. */
export function layBoard(hud: HTMLElement): void {
  watched?.disconnect();
  if (fit) window.removeEventListener('resize', fit);
  const bottom = hud.querySelector('.bottom');
  const seen = (selector: string): DOMRect[] => [...hud.querySelectorAll(selector)].map((el) => el.getBoundingClientRect()).filter((r) => r.height > 0);
  // Laid out, not turned: a card's tilt does not move the board.
  const foot = (el: Element): number => (el as HTMLElement).offsetTop + (el as HTMLElement).offsetHeight;
  fit = (): void => {
    const phone = matchMedia(PHONE).matches;
    // A phone's open drawer lies over the field, and the board stays where it was.
    if (phone && bottom?.classList.contains('drawer')) return;
    const at = boardInset([...hud.querySelectorAll('.top > *')].map(foot), seen('.orders, .controls, .quick').map((r) => r.top), window.innerHeight, phone);
    const style = document.documentElement.style;
    style.setProperty('--board-top', `${Math.round(at.top)}px`);
    style.setProperty('--board-side', `${at.side}px`);
    style.setProperty('--board-bottom', `${Math.round(at.bottom)}px`);
    style.setProperty('--wood', `${at.wood}px`);
  };
  watched = new ResizeObserver(fit);
  for (const el of hud.querySelectorAll('.top, .top > *, .orders, .controls, .quick')) watched.observe(el);
  window.addEventListener('resize', fit);
  fit();
  document.body.classList.add('framed');
}

/** Whether the camera is still the map's (`CameraRig.mapShare`): no frame then. */
export function boardAloft(share: number): void {
  document.body.classList.toggle('aloft', share > 0.6);
}
