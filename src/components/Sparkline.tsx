import { useId } from "react";

/** Render only collected samples; never invent a history while the reader warms up. */
export default function Sparkline({
  values,
  label,
  ceiling = 100,
}: {
  values: number[];
  label: string;
  ceiling?: number;
}) {
  const gradient = useId();
  const samples = values.slice(-30);
  const points = samples
    .map(
      (v, i) =>
        `${((30 - samples.length + i) / 29) * 260},${62 - Math.min(1, Math.max(0, v) / Math.max(1, ceiling)) * 56}`,
    )
    .join(" ");
  const start = ((30 - samples.length) / 29) * 260;
  return (
    <svg
      className="sparkline"
      viewBox="0 0 260 68"
      preserveAspectRatio="none"
      role="img"
      aria-label={label}
    >
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity=".55" />
          <stop offset="100%" stopColor="currentColor" stopOpacity=".02" />
        </linearGradient>
      </defs>
      <path d="M0 62 H260" className="chart-baseline" />
      {samples.length > 1 && (
        <>
          <polygon
            points={`${start},68 ${points} 260,68`}
            fill={`url(#${gradient})`}
          />
          <polyline
            points={points}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </>
      )}
    </svg>
  );
}
