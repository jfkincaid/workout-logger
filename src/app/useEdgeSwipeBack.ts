import type { RefObject } from 'preact';
import { useEffect } from 'preact/hooks';
import { goBack, type BackTarget } from './back';

// Defaults, not research findings; kept here so a later task can tune them.
/** The touch must start this close to the left edge of the screen. */
export const EDGE_PX = 20;
/** The finger must end at least this far to the right of where it started. */
export const DISTANCE_PX = 80;
/** Up-or-down movement may be at most this share of the rightward movement. */
export const MAX_SLANT = 0.5;
/** After this much movement the gesture is judged a swipe or a scroll. */
const DECIDE_PX = 10;

const SKIP = 'input, textarea, select, [contenteditable], [role="dialog"]';

function capture(el: Element, pointerId: number, on: boolean): void {
  try {
    if (on) el.setPointerCapture(pointerId);
    else el.releasePointerCapture(pointerId);
  } catch {
    // Not supported or the pointer is already gone: the swipe still works without it.
  }
}

interface Gesture {
  id: number;
  x: number;
  y: number;
  hash: string;
  decided: boolean;
}

/**
 * Swiping in from the left edge goes back, once, when the finger lifts.
 * Does nothing while `target` is null. Never prevents default and never moves anything on screen.
 */
export function useEdgeSwipeBack(
  ref: RefObject<HTMLElement | null>,
  target: BackTarget | null,
): void {
  useEffect(() => {
    const el = ref.current;
    if (!el || !target) return;
    let g: Gesture | null = null;

    const end = (e: PointerEvent): void => {
      if (g) capture(el, e.pointerId, false);
      g = null;
    };
    const onDown = (e: PointerEvent): void => {
      if (!e.isPrimary || e.clientX > EDGE_PX) return;
      const t = e.target instanceof Element ? e.target : null;
      if (t?.closest(SKIP)) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      g = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        hash: window.location.hash,
        decided: false,
      };
    };
    const onMove = (e: PointerEvent): void => {
      if (!g || g.id !== e.pointerId || g.decided) return;
      const dx = e.clientX - g.x;
      const dy = e.clientY - g.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < DECIDE_PX) return;
      if (dx <= 0 || Math.abs(dy) > dx) {
        g = null;
        return;
      }
      g.decided = true;
      capture(el, e.pointerId, true);
    };
    const onUp = (e: PointerEvent): void => {
      const cur = g;
      if (!cur || cur.id !== e.pointerId) return;
      end(e);
      const dx = e.clientX - cur.x;
      const dy = Math.abs(e.clientY - cur.y);
      if (dx >= DISTANCE_PX && dy <= dx * MAX_SLANT && window.location.hash === cur.hash) {
        goBack(target);
      }
    };

    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', end);
    return () => {
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', end);
    };
  }, [ref, target?.fallback, target?.useHistory]);
}
