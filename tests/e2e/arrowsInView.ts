import type { Page } from '@playwright/test';
import type {} from '../../src/app/testApi';
import { OTHER_WIDE, arrowWidth } from '../../src/render/units/moveArrows';

/** How far inside the view an advancing formation stands to be asked for its arrow, CSS px (a group's lead starts within 44 of it). */
export const IN_VIEW_PX = 60;

export interface ArrowsInView {
  /** The advancing formations well inside the view (`IN_VIEW_PX`). */
  advancing: number;
  /** Those of them in no bold arrow of the frame. */
  lost: number[];
  /** The bold arrows whose men are not their formations' together, or whose width is not that of those men. */
  wrong: string[];
}

/**
 * ROADMAP R242 (ADR-1173): whether every advance in view is in a bold arrow of the frame, with its men in the arrow's
 * width. An arrow cut away by another of its nation it would cross was drawn nowhere until R242: on the replay's 14 May
 * 1940, 11 of the 82 advancing formations well inside the view at 400 m/px were in no arrow. Read from the view's own
 * fields (the formations' men as the snapshot sent them, the nation looked at), not from an accessor made for this.
 */
export async function arrowsInView(page: Page): Promise<ArrowsInView> {
  const r = await page.evaluate((margin) => {
    const v = window.__warsim!.view!;
    v.draw();
    const own = v as unknown as { formIds: Int32Array; formStrength: Uint32Array; canvas: HTMLCanvasElement; geo: { w: number } };
    const cam = v.controller.cam;
    const [vw, vh, w] = [own.canvas.clientWidth, own.canvas.clientHeight, own.geo.w];
    const menOf = new Map(Array.from(own.formIds, (id, i) => [id, own.formStrength[i]!]));
    const inside = v.formationIds().filter((id) => {
      if (!v.formationAdvancing(id)) return false;
      const [px, py] = v.formationPos(id)!;
      // The copy of the world nearest the camera.
      let dx = (((px - cam.cx) % w) + w) % w;
      if (dx > w / 2) dx -= w;
      const [x, y] = [dx * cam.scale + vw / 2, (py - cam.cy) * cam.scale + vh / 2];
      return x >= margin && x <= vw - margin && y >= margin && y <= vh - margin;
    });
    const bold = v.moveArrows.filter((a) => !a.faint);
    const drawnIds = new Set(bold.flatMap((a) => a.ids));
    return {
      advancing: inside.length,
      lost: inside.filter((id) => !drawnIds.has(id)),
      arrows: bold.map((a) => ({ nation: a.nation, ids: a.ids, men: a.men, width: a.width, sum: a.ids.reduce((t, id) => t + (menOf.get(id) ?? NaN), 0) })),
      looked: v.selectionNation || v.selected,
      size: v.unitScale,
    };
  }, IN_VIEW_PX);
  const wrong: string[] = [];
  for (const a of r.arrows) {
    const width = arrowWidth(a.sum) * r.size * (r.looked !== 0 && a.nation !== r.looked ? OTHER_WIDE : 1);
    if (a.men !== a.sum || Math.abs(a.width - width) > 1e-6) wrong.push(`nation ${a.nation} [${a.ids.join(',')}]: ${a.men} men, ${a.width.toFixed(3)} px wide; its formations ${a.sum} men, ${width.toFixed(3)} px`);
  }
  return { advancing: r.advancing, lost: r.lost, wrong };
}
