import React from "react";

interface CapsuleVisualizerProps {
  seedKey: string;
  accentColor: string;
  isFused?: boolean;
  isPaused?: boolean;
}

type VisualizerKind = "oscilloscope" | "orbital" | "bars" | "lattice";

function pickKind(seedKey: string): VisualizerKind {
  const lower = seedKey.toLowerCase();
  if (/trace|live|gps|track|health|telemetry|latency|monitor/.test(lower)) return "oscilloscope";
  if (/pay|escrow|payout|money|budget|spend|split|bill/.test(lower)) return "orbital";
  if (/trust|verify|guard|dispute|stop|kill|receipt|audit/.test(lower)) return "lattice";
  return "bars";
}

/**
 * Isolated lightweight living micro-visualizer rendered inside Slot A of a modular capsule.
 * Pure SVG + CSS (zero JS animation timers); automatically pauses when minimized or reduced-motion.
 */
export const CapsuleVisualizer: React.FC<CapsuleVisualizerProps> = ({
  seedKey,
  accentColor,
  isFused = false,
  isPaused = false,
}) => {
  const kind = pickKind(seedKey);
  const animClass = isPaused ? "" : "motion-safe:animate-pulse";

  if (kind === "oscilloscope") {
    return (
      <svg
        viewBox="0 0 180 28"
        className="w-full h-7 overflow-visible select-none pointer-events-none"
        aria-hidden="true"
      >
        <line x1="0" y1="14" x2="180" y2="14" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
        <polyline
          fill="none"
          stroke={accentColor}
          strokeWidth={isFused ? "1.8" : "1.3"}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={isFused ? 0.95 : 0.72}
          points="0,15 18,15 28,6 38,22 48,11 60,15 82,15 92,4 102,24 112,12 126,15 148,15 158,8 168,18 180,14"
          className={animClass}
        />
        <circle
          cx="180"
          cy="14"
          r={isFused ? "3" : "2.2"}
          fill={accentColor}
          className={animClass}
        />
      </svg>
    );
  }

  if (kind === "orbital") {
    return (
      <div className="flex items-center justify-between gap-2 h-7 select-none pointer-events-none" aria-hidden="true">
        <svg viewBox="0 0 180 28" className="w-full h-7 overflow-visible">
          <rect x="2" y="12" width="176" height="4" rx="2" fill="rgba(255,255,255,0.08)" />
          <rect
            x="2"
            y="12"
            width={isFused ? "144" : "108"}
            height="4"
            rx="2"
            fill={accentColor}
            opacity={isFused ? 0.92 : 0.72}
          />
          <circle cx="38" cy="14" r="3.5" fill="#0B1218" stroke={accentColor} strokeWidth="1.5" />
          <circle cx="110" cy="14" r="3.5" fill="#0B1218" stroke={accentColor} strokeWidth="1.5" />
          <circle
            cx={isFused ? "146" : "110"}
            cy="14"
            r="4.5"
            fill={accentColor}
            opacity="0.35"
            className={animClass}
          />
        </svg>
      </div>
    );
  }

  if (kind === "lattice") {
    return (
      <svg
        viewBox="0 0 180 28"
        className="w-full h-7 overflow-visible select-none pointer-events-none"
        aria-hidden="true"
      >
        <path
          d="M12 14 L54 6 L96 20 L138 8 L168 14"
          fill="none"
          stroke={accentColor}
          strokeWidth={isFused ? "1.6" : "1.15"}
          strokeDasharray={isFused ? "none" : "3 3"}
          opacity={isFused ? 0.9 : 0.65}
        />
        {[
          [12, 14],
          [54, 6],
          [96, 20],
          [138, 8],
          [168, 14],
        ].map(([cx, cy], idx) => (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r={idx === 2 && isFused ? "3.6" : "2.4"}
            fill={idx % 2 === 0 ? accentColor : "#0B1218"}
            stroke={accentColor}
            strokeWidth="1.3"
            className={idx === 2 ? animClass : ""}
          />
        ))}
      </svg>
    );
  }

  // Default: sleek 9-bar telemetry pulse
  const heights = [9, 16, 12, 22, 14, 19, 11, 24, 15];
  return (
    <svg
      viewBox="0 0 180 28"
      className="w-full h-7 overflow-visible select-none pointer-events-none"
      aria-hidden="true"
    >
      {heights.map((h, i) => (
        <rect
          key={i}
          x={6 + i * 19}
          y={26 - h}
          width="10"
          height={h}
          rx="1.5"
          fill={accentColor}
          opacity={isFused ? 0.45 + (i % 3) * 0.2 : 0.28 + (i % 3) * 0.18}
          className={i === 7 ? animClass : ""}
        />
      ))}
    </svg>
  );
};
