import { PILLAR_MAP, type PillarId } from '../../engine/pillars';

interface LiveSchematicPreviewProps {
  activePillar: PillarId;
  captionCode: string;
  captionTitle: string;
  captionMeta: string;
  compact?: boolean;
}

const PREVIEW_BRICKS: Array<{
  id: string;
  pillarId: PillarId;
  code: string;
  label: string;
  ms: string;
  x: number;
  y: number;
}> = [
  { id: 'b1', pillarId: 'P1', code: 'MCP-GW', label: 'Stateless MCP v2', ms: '18ms', x: 36, y: 58 },
  { id: 'b2', pillarId: 'P2', code: 'L25-RED', label: 'Law 25 Redactor', ms: '24ms', x: 256, y: 58 },
  { id: 'b3', pillarId: 'P4', code: 'ERP-BUS', label: 'ERP System Bus', ms: '42ms', x: 476, y: 58 },
  { id: 'b4', pillarId: 'P5', code: 'PHI-VLT', label: 'Privacy Vault', ms: '19ms', x: 146, y: 184 },
  { id: 'b5', pillarId: 'P3', code: 'CML-GRD', label: 'CaMeL Guard', ms: '21ms', x: 366, y: 184 },
  { id: 'b6', pillarId: 'P6', code: 'EVL-MTR', label: 'TokenOps Proof', ms: '27ms', x: 586, y: 184 },
];

export function LiveSchematicPreview({
  activePillar,
  captionCode,
  captionTitle,
  captionMeta,
  compact = false,
}: LiveSchematicPreviewProps) {
  const accent = PILLAR_MAP[activePillar].colorHex;

  return (
    <div
      className={`relative w-full overflow-hidden border-2 border-[#090B0E] bg-[#0E1F18] ${
        compact ? 'max-h-[38vh]' : ''
      }`}
      style={{ outline: `1px solid ${accent}66` }}
    >
      <span className="corner-tick corner-tick--tl" aria-hidden="true" />
      <span className="corner-tick corner-tick--tr" aria-hidden="true" />
      <span className="corner-tick corner-tick--bl" aria-hidden="true" />
      <span className="corner-tick corner-tick--br" aria-hidden="true" />

      {/* Live Scaled RaftSlab Silicon Bricks & Orthogonal Buses SVG */}
      <div className="pcb-floor-grid relative w-full">
        <svg
          viewBox="0 0 790 295"
          className={`block w-full ${compact ? 'max-h-[30vh]' : 'h-auto'}`}
          role="img"
          aria-label="Live RaftSlab six-pillar silicon brick schematic"
        >
          {/* Orthogonal Bus Traces */}
          <g fill="none" strokeLinecap="square" strokeLinejoin="miter">
            {/* P1 -> P2 */}
            <path d="M 206 94 L 256 94" stroke="#090B0E" strokeWidth="8" />
            <path d="M 206 94 L 256 94" stroke="#00D8F0" strokeWidth="3.5" className="bus-pulse-flow" />

            {/* P2 -> P4 */}
            <path d="M 426 94 L 476 94" stroke="#090B0E" strokeWidth="8" />
            <path d="M 426 94 L 476 94" stroke="#E03CC0" strokeWidth="3.5" className="bus-pulse-flow" />

            {/* P5 -> P2 (Vertical Law-25 Redaction Bridge) */}
            <path d="M 231 184 L 231 154 L 341 154 L 341 130" stroke="#090B0E" strokeWidth="8" />
            <path d="M 231 184 L 231 154 L 341 154 L 341 130" stroke="#34C759" strokeWidth="3.5" className="bus-pulse-flow" />

            {/* P4 -> P3 -> P6 */}
            <path d="M 561 130 L 561 154 L 451 154 L 451 184" stroke="#090B0E" strokeWidth="8" />
            <path d="M 561 130 L 561 154 L 451 154 L 451 184" stroke="#C47B2B" strokeWidth="3.5" className="bus-pulse-flow" />

            <path d="M 536 220 L 586 220" stroke="#090B0E" strokeWidth="8" />
            <path d="M 536 220 L 586 220" stroke="#E6D35C" strokeWidth="3.5" className="bus-pulse-flow" />
          </g>

          {/* Bus Telemetry Plates */}
          <g fontFamily="JetBrains Mono, monospace" fontSize="9" fontWeight="700">
            <rect x="208" y="68" width="46" height="16" fill="#090B0E" stroke="#00D8F0" strokeWidth="1" />
            <text x="231" y="79" fill="#00D8F0" textAnchor="middle">MCP/v2</text>

            <rect x="427" y="68" width="48" height="16" fill="#090B0E" stroke="#E03CC0" strokeWidth="1" />
            <text x="451" y="79" fill="#E03CC0" textAnchor="middle">LAW-25</text>

            <rect x="538" y="194" width="46" height="16" fill="#090B0E" stroke="#E6D35C" strokeWidth="1" />
            <text x="561" y="205" fill="#E6D35C" textAnchor="middle">SEALED</text>
          </g>

          {/* 6 Retro-Silicon Hardware Bricks */}
          {PREVIEW_BRICKS.map((b) => {
            const p = PILLAR_MAP[b.pillarId];
            const isActive = b.pillarId === activePillar;
            return (
              <g key={b.id} transform={`translate(${b.x}, ${b.y})`}>
                {/* Hard offset shadow */}
                <rect x="4" y="4" width="170" height="72" fill="#090B0E" />
                {/* Brick body */}
                <rect
                  x="0"
                  y="0"
                  width="170"
                  height="72"
                  fill="#13151B"
                  stroke={isActive ? p.colorHex : '#090B0E'}
                  strokeWidth={isActive ? '2.5' : '2'}
                />
                {/* Pillar Header Band */}
                <rect x="1" y="1" width="168" height="22" fill={p.colorHex} />
                <text
                  x="8"
                  y="15"
                  fill="#090B0E"
                  fontFamily="JetBrains Mono, monospace"
                  fontSize="10"
                  fontWeight="800"
                >
                  {b.pillarId} · {b.code}
                </text>
                <rect x="128" y="5" width="36" height="14" fill="#090B0E" />
                <text
                  x="146"
                  y="15"
                  fill="#FFFFFF"
                  fontFamily="JetBrains Mono, monospace"
                  fontSize="8.5"
                  fontWeight="700"
                  textAnchor="middle"
                >
                  {b.ms}
                </text>
                {/* Brick Title & Stud Labels */}
                <text
                  x="10"
                  y="42"
                  fill="#F4F6F5"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                  fontSize="11.5"
                  fontWeight="700"
                >
                  {b.label}
                </text>
                <text
                  x="10"
                  y="59"
                  fill="rgba(255,255,255,0.55)"
                  fontFamily="JetBrains Mono, monospace"
                  fontSize="8.5"
                >
                  {p.domainTag.toUpperCase()}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Dedicated Non-Overlapping Caption Strip Below Schematic */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/15 bg-[#090B0E] px-4 py-2.5">
        <div className="min-w-0 flex-1">
          <div
            className="font-mono-tech text-[10px] font-bold uppercase tracking-widest"
            style={{ color: accent }}
          >
            {captionCode}
          </div>
          <div className="truncate text-xs font-semibold text-white sm:text-sm">
            {captionTitle}
          </div>
        </div>
        <span className="font-mono-tech shrink-0 border border-white/20 bg-white/5 px-2 py-0.5 text-[11px] text-white/80">
          {captionMeta}
        </span>
      </div>
    </div>
  );
}
