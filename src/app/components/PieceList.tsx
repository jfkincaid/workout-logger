import type { JSX } from 'preact';
import type { CardioPiece } from '../../core/model/types';

/** `2:00`, or `1:02:03` from an hour. */
export function durationText(seconds: number): string {
  const two = (n: number): string => String(n).padStart(2, '0');
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return h > 0 ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

/** Rounded so that sums don't show float noise. */
const distanceText = (miles: number): string => `${Math.round(miles * 1000) / 1000} mi`;

/** At least one decimal, as treadmills show speed: `6.0`, `3.25`. */
const speedText = (mph: number): string =>
  `${Number.isInteger(mph * 10) ? mph.toFixed(1) : String(mph)} mph`;

/** `2:00 · 0.15 mi · 6.0 mph · 2% · effort 8`, leaving out what wasn't recorded. */
export function pieceText(piece: CardioPiece): string {
  return [
    durationText(piece.seconds),
    piece.distance !== null ? distanceText(piece.distance) : null,
    piece.speed !== null ? speedText(piece.speed) : null,
    piece.incline !== null ? `${piece.incline}%` : null,
    piece.level !== null ? `level ${piece.level}` : null,
    piece.effort !== null ? `effort ${piece.effort}` : null,
  ]
    .filter((part) => part !== null)
    .join(' · ');
}

/** `25:00 · 1.8 mi` summed over the pieces; distance left out when none was recorded. */
export function totalsText(pieces: readonly CardioPiece[]): string {
  const time = durationText(pieces.reduce((sum, p) => sum + p.seconds, 0));
  const distances = pieces.flatMap((p) => (p.distance !== null ? [p.distance] : []));
  if (distances.length === 0) return time;
  return `${time} · ${distanceText(distances.reduce((sum, d) => sum + d, 0))}`;
}

/** The pieces logged so far, in order, with a total on top once there are two. */
export function PieceList({ pieces }: { pieces: readonly CardioPiece[] }): JSX.Element | null {
  if (pieces.length === 0) return null;
  return (
    <div class="piece-list">
      {pieces.length > 1 ? <p class="piece-list__total">Total {totalsText(pieces)}</p> : null}
      <ol class="piece-list__items" aria-label="Logged time">
        {pieces.map((p) => (
          <li key={p.id} class="piece-list__item">
            {pieceText(p)}
          </li>
        ))}
      </ol>
    </div>
  );
}
