import type { JSX } from 'preact';

const W = 100;
const H = 24;
const PAD = 3;

/**
 * One dot per value, joined left to right, scaled to fit. Shape only: no axis, no numbers.
 * The dates and sets next to it say the same in words, so it is hidden from screen readers.
 */
export function SparkLine({ values }: { values: readonly number[] }): JSX.Element {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo;
  const points = values.map((v, i) => ({
    x: PAD + (values.length === 1 ? (W - 2 * PAD) / 2 : (i * (W - 2 * PAD)) / (values.length - 1)),
    y: span === 0 ? H / 2 : H - PAD - ((v - lo) / span) * (H - 2 * PAD),
  }));
  return (
    <svg class="data__spark" viewBox={`0 0 ${W} ${H}`} aria-hidden="true" focusable="false">
      <polyline
        class="data__spark-line"
        fill="none"
        points={points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}
      />
      {points.map((p) => (
        <circle class="data__spark-dot" key={p.x} cx={p.x} cy={p.y} r="2" />
      ))}
    </svg>
  );
}
