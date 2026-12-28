import { useRef, useState, type PointerEvent } from 'react';
import {
  ArrowRight,
  Code2,
  Cpu,
  Eraser,
  Layers,
  MousePointer2,
  Pencil,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { PILLAR_MAP, type PillarId } from '../../engine/pillars';
import {
  MODULE_LIBRARY,
  createBrickFromTemplate,
  evaluateBusCompatibility,
  type CanvasBrick,
} from '../../engine/compatibility';
import { LiveSchematicPreview } from './LiveSchematicPreview';

interface LandingStickerStageProps {
  onEnterLobbies: (pillar?: PillarId) => void;
  onEnterCanvas: (preset: 'default' | 'fault-demo') => void;
}

interface FloatingSticker {
  id: string;
  pillarId: PillarId;
  templateId: string;
  label: string;
  badge: string;
  x: number;
  y: number;
  tiltDeg: number;
  brick: CanvasBrick;
}

interface SketchStroke {
  id: string;
  points: { x: number; y: number }[];
  color: string;
}

const STICKER_WIDTH = 188;
const STICKER_HEIGHT = 76;
const SNAP_DISTANCE_PX = 185; // Clean resting separation on arrival; snaps intentionally on drag!

function buildInitialStickers(): FloatingSticker[] {
  const specs: Array<{
    id: string;
    pillarId: PillarId;
    templateId: string;
    label: string;
    badge: string;
    x: number;
    y: number;
    tiltDeg: number;
  }> = [
    {
      id: 'st-p1',
      pillarId: 'P1',
      templateId: 'p1-cloud-llm-router',
      label: 'MCP + Cloud LLM',
      badge: 'OPEN_WAN · ZDR',
      x: 34,
      y: 44,
      tiltDeg: -3.5,
    },
    {
      id: 'st-p2',
      pillarId: 'P2',
      templateId: 'p2-law25-redactor',
      label: 'Law-25 Redactor',
      badge: 'DLP GATE · QC-L25',
      x: 68,
      y: 288,
      tiltDeg: 2.4,
    },
    {
      id: 'st-p3',
      pillarId: 'P3',
      templateId: 'p3-camel-guard',
      label: 'Sandbox Shield',
      badge: 'CAMEL · 60S POKE',
      x: 36,
      y: 534,
      tiltDeg: -2.6,
    },
    {
      id: 'st-p4',
      pillarId: 'P4',
      templateId: 'p4-erp-orchestrator',
      label: 'ERP System Bus',
      badge: 'PO MATCH · LEDGER',
      x: 996,
      y: 48,
      tiltDeg: 3.1,
    },
    {
      id: 'st-p5',
      pillarId: 'P5',
      templateId: 'p5-clinical-vault',
      label: 'Privacy Vault',
      badge: 'RAW PHI · LOCAL',
      x: 972,
      y: 292,
      tiltDeg: -2.5,
    },
    {
      id: 'st-p6',
      pillarId: 'P6',
      templateId: 'p6-tokenops-harness',
      label: 'Provenance Seal',
      badge: 'AI-MODEL · DCO',
      x: 996,
      y: 492,
      tiltDeg: 2.8,
    },
  ];

  return specs.map((s, idx) => {
    const tpl =
      MODULE_LIBRARY.find((m) => m.templateId === s.templateId) ?? MODULE_LIBRARY[0];
    return {
      ...s,
      brick: createBrickFromTemplate(tpl, s.x, s.y, 900 + idx),
    };
  });
}

function findStickerNearPoint(
  stickers: FloatingSticker[],
  x: number,
  y: number
): FloatingSticker | null {
  for (const st of stickers) {
    if (
      x >= st.x - 24 &&
      x <= st.x + STICKER_WIDTH + 24 &&
      y >= st.y - 24 &&
      y <= st.y + STICKER_HEIGHT + 24
    ) {
      return st;
    }
  }
  return null;
}

export function LandingStickerStage({
  onEnterLobbies,
  onEnterCanvas,
}: LandingStickerStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stickers, setStickers] = useState<FloatingSticker[]>(() => buildInitialStickers());
  const [activePreviewPillar, setActivePreviewPillar] = useState<PillarId>('P1');
  const [tool, setTool] = useState<'pointer' | 'pencil'>('pointer');
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [didDragMove, setDidDragMove] = useState(false);
  const [inspectedSticker, setInspectedSticker] = useState<FloatingSticker | null>(null);

  // Freehand Pencil Sketch-to-Intent state
  const [strokes, setStrokes] = useState<SketchStroke[]>([]);
  const [activeStroke, setActiveStroke] = useState<SketchStroke | null>(null);
  const [sketchedPairs, setSketchedPairs] = useState<Array<[string, string]>>([]);

  const activePillarSpec = PILLAR_MAP[activePreviewPillar];

  // Combine proximity-snapped pairs + Pencil Sketch-to-Intent pairs
  const pairSet = new Set<string>();
  const activeLinks: Array<{
    id: string;
    a: FloatingSticker;
    b: FloatingSticker;
    ok: boolean;
    code: string;
    reason: string;
  }> = [];

  const registerPair = (s1: FloatingSticker, s2: FloatingSticker) => {
    const key = [s1.id, s2.id].sort().join('::');
    if (pairSet.has(key)) return;
    pairSet.add(key);

    const [src, dst] =
      s2.brick.privacyLevel === 'RAW_PII_PHI' || s2.brick.allowsExternalEgress
        ? [s2, s1]
        : [s1, s2];
    const report = evaluateBusCompatibility(src.brick, dst.brick);
    activeLinks.push({
      id: key,
      a: src,
      b: dst,
      ok: report.ok,
      code: report.code,
      reason: report.reason,
    });
  };

  for (let i = 0; i < stickers.length; i++) {
    for (let j = i + 1; j < stickers.length; j++) {
      const a = stickers[i];
      const b = stickers[j];
      const dist = Math.hypot(
        a.x + STICKER_WIDTH / 2 - (b.x + STICKER_WIDTH / 2),
        a.y + STICKER_HEIGHT / 2 - (b.y + STICKER_HEIGHT / 2)
      );
      if (dist <= SNAP_DISTANCE_PX) {
        registerPair(a, b);
      }
    }
  }

  for (const [idA, idB] of sketchedPairs) {
    const a = stickers.find((s) => s.id === idA);
    const b = stickers.find((s) => s.id === idB);
    if (a && b) registerPair(a, b);
  }

  const activeFaultLink = activeLinks.find((l) => !l.ok) ?? null;
  const activeValidLink = activeLinks.find((l) => l.ok) ?? null;

  const getStageCoords = (clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return { x: 0, y: 0 };
    const rect = el.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  // Freehand Pencil handlers on stage
  const handleStagePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (tool !== 'pencil') return;
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getStageCoords(e.clientX, e.clientY);
    setActiveStroke({
      id: `stroke-${Date.now()}`,
      points: [pt],
      color: activePillarSpec.colorHex,
    });
  };

  const handleStagePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!activeStroke || tool !== 'pencil') return;
    const pt = getStageCoords(e.clientX, e.clientY);
    setActiveStroke((prev) =>
      prev ? { ...prev, points: [...prev.points, pt] } : null
    );
  };

  const handleStagePointerUp = () => {
    if (!activeStroke) return;
    const finished = activeStroke;
    setActiveStroke(null);
    if (finished.points.length >= 2) {
      const startSt = findStickerNearPoint(
        stickers,
        finished.points[0].x,
        finished.points[0].y
      );
      const endSt = findStickerNearPoint(
        stickers,
        finished.points[finished.points.length - 1].x,
        finished.points[finished.points.length - 1].y
      );
      if (startSt && endSt && startSt.id !== endSt.id) {
        setSketchedPairs((prev) => [...prev, [startSt.id, endSt.id]]);
        setActivePreviewPillar(startSt.pillarId);
      } else {
        setStrokes((prev) => [...prev.slice(-12), finished]);
      }
    }
  };

  // Sticker Pointer Drag
  const handleStickerPointerDown = (
    e: PointerEvent<HTMLDivElement>,
    sticker: FloatingSticker
  ) => {
    if (tool === 'pencil') return; // Allow pencil stroke to start right over a sticker!
    const stageEl = stageRef.current;
    if (!stageEl) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = stageEl.getBoundingClientRect();
    setDraggingId(sticker.id);
    setDidDragMove(false);
    setActivePreviewPillar(sticker.pillarId);
    setDragOffset({
      x: e.clientX - rect.left - sticker.x,
      y: e.clientY - rect.top - sticker.y,
    });
  };

  const handleStickerPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!draggingId || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const maxW = Math.max(rect.width - STICKER_WIDTH - 12, 200);
    const maxH = Math.max(rect.height - STICKER_HEIGHT - 12, 200);
    const nextX = Math.max(12, Math.min(maxW, e.clientX - rect.left - dragOffset.x));
    const nextY = Math.max(12, Math.min(maxH, e.clientY - rect.top - dragOffset.y));

    setDidDragMove(true);
    setStickers((prev) =>
      prev.map((st) => (st.id === draggingId ? { ...st, x: nextX, y: nextY } : st))
    );
  };

  const handleStickerPointerUp = (sticker: FloatingSticker) => {
    if (!draggingId) return;
    setDraggingId(null);
    if (!didDragMove) {
      setInspectedSticker(sticker);
    }
  };

  const handleSnapDemoPair = (mode: 'fault' | 'valid') => {
    setSketchedPairs([]);
    if (mode === 'fault') {
      setStickers((prev) =>
        prev.map((st) => {
          if (st.id === 'st-p5') return { ...st, x: 52, y: 158 };
          if (st.id === 'st-p1') return { ...st, x: 34, y: 44 };
          return st;
        })
      );
      setActivePreviewPillar('P5');
    } else {
      setStickers((prev) =>
        prev.map((st) => {
          if (st.id === 'st-p5') return { ...st, x: 52, y: 162 };
          if (st.id === 'st-p2') return { ...st, x: 64, y: 274 };
          return st;
        })
      );
      setActivePreviewPillar('P2');
    }
  };

  const allStrokes = activeStroke ? [...strokes, activeStroke] : strokes;

  return (
    <section
      ref={stageRef}
      onPointerDown={handleStagePointerDown}
      onPointerMove={handleStagePointerMove}
      onPointerUp={handleStagePointerUp}
      className={`relative min-h-[calc(100vh-3.5rem)] w-full overflow-hidden bg-[#08080A] pb-20 xl:pb-8 ${
        tool === 'pencil' ? 'cursor-crosshair' : ''
      }`}
      style={{
        backgroundImage:
          'radial-gradient(circle at 50% 38%, rgba(14, 31, 24, 0.58) 0%, rgba(8, 8, 10, 0.96) 68%), linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px)',
        backgroundSize: '100% 100%, 32px 32px, 32px 32px',
      }}
    >
      {/* Floating Minimal Right Tool Rail (Pointer / Freehand Pencil / Clear) */}
      <div
        role="toolbar"
        aria-label="Landing canvas tools"
        className="fixed right-4 top-20 z-30 hidden flex-col gap-1.5 border border-white/20 bg-[#101217]/90 p-1.5 backdrop-blur-md xl:flex"
      >
        <button
          type="button"
          onClick={() => setTool('pointer')}
          aria-pressed={tool === 'pointer'}
          title="Pointer (V) — Drag or inspect stickers"
          className={`flex h-9 w-9 items-center justify-center border transition-colors ${
            tool === 'pointer'
              ? 'border-[#00D8F0] bg-[#00D8F0] text-[#090B0E]'
              : 'border-white/15 bg-[#151820] text-white/75 hover:text-white'
          }`}
        >
          <MousePointer2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setTool('pencil')}
          aria-pressed={tool === 'pencil'}
          title="Freehand Pencil (P) — Draw a line between two stickers to wire them"
          className={`flex h-9 w-9 items-center justify-center border transition-colors ${
            tool === 'pencil'
              ? 'border-[#E6D35C] bg-[#E6D35C] text-[#090B0E]'
              : 'border-white/15 bg-[#151820] text-white/75 hover:text-white'
          }`}
        >
          <Pencil className="h-4 w-4" />
        </button>
        {(strokes.length > 0 || sketchedPairs.length > 0) && (
          <button
            type="button"
            onClick={() => {
              setStrokes([]);
              setSketchedPairs([]);
            }}
            title="Clear sketches & wires"
            className="flex h-9 w-9 items-center justify-center border border-white/15 bg-[#151820] text-white/75 hover:border-white/40 hover:text-white"
          >
            <Eraser className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Orthogonal Bus + Freehand Pencil Ink SVG Layer */}
      <svg
        className="pointer-events-none absolute inset-0 z-10 hidden h-full w-full xl:block"
        aria-hidden="true"
      >
        {/* Freehand Pencil Strokes */}
        {allStrokes.map((st) => {
          const d = st.points
            .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
            .join(' ');
          return (
            <path
              key={st.id}
              d={d}
              fill="none"
              stroke={st.color}
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="6 4"
            />
          );
        })}

        {/* Snapped Orthogonal Hardware Buses */}
        {activeLinks.map((link) => {
          const sx = link.a.x + STICKER_WIDTH / 2;
          const sy = link.a.y + STICKER_HEIGHT / 2;
          const ex = link.b.x + STICKER_WIDTH / 2;
          const ey = link.b.y + STICKER_HEIGHT / 2;
          const mx = Math.round((sx + ex) / 2);
          const d = `M ${sx} ${sy} L ${mx} ${sy} L ${mx} ${ey} L ${ex} ${ey}`;
          const color = link.ok ? '#34C759' : '#D94B4B';
          return (
            <g key={link.id}>
              <path d={d} fill="none" stroke="#090B0E" strokeWidth={12} strokeLinejoin="miter" />
              <path d={d} fill="none" stroke={color} strokeWidth={7} strokeLinejoin="miter" />
              <path
                d={d}
                fill="none"
                stroke="#FFFFFF"
                strokeOpacity={0.75}
                strokeWidth={2}
                className={link.ok ? 'bus-pulse-flow' : 'bus-pulse-fast'}
              />
              <g transform={`translate(${mx}, ${Math.round((sy + ey) / 2)})`}>
                <rect x={-72} y={-13} width={144} height={24} fill="#090B0E" stroke={color} strokeWidth={2} />
                <text
                  x={0}
                  y={3}
                  textAnchor="middle"
                  fill={color}
                  fontSize={9.5}
                  fontWeight={800}
                  fontFamily="JetBrains Mono, monospace"
                >
                  {link.ok ? 'EMERALD · VALID' : link.code}
                </text>
              </g>
            </g>
          );
        })}
      </svg>

      {/* 6 Floating Draggable Silicon Module Stickers (Desktop xl+ spatial perimeter) */}
      <div className="pointer-events-none absolute inset-0 z-20 hidden xl:block">
        {stickers.map((sticker) => {
          const pSpec = PILLAR_MAP[sticker.pillarId];
          const isGrabbed = draggingId === sticker.id;
          return (
            <div
              key={sticker.id}
              role="button"
              tabIndex={0}
              aria-label={`${sticker.pillarId} ${sticker.label} draggable silicon sticker. Click to inspect manifest.`}
              onPointerDown={(e) => handleStickerPointerDown(e, sticker)}
              onPointerMove={handleStickerPointerMove}
              onPointerUp={() => handleStickerPointerUp(sticker)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setInspectedSticker(sticker);
                }
              }}
              style={{
                left: `${sticker.x}px`,
                top: `${sticker.y}px`,
                width: `${STICKER_WIDTH}px`,
                transform: isGrabbed
                  ? 'rotate(0deg) scale(1.04)'
                  : `rotate(${sticker.tiltDeg}deg)`,
                zIndex: isGrabbed ? 35 : 20,
                outline: `1px solid ${pSpec.colorHex}80`,
              }}
              className={`pointer-events-auto absolute select-none border-2 border-[#090B0E] bg-[#13161C] shadow-[5px_5px_0_#090B0E] transition-shadow hover:shadow-[7px_7px_0_#090B0E] ${
                tool === 'pencil' ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'
              }`}
            >
              <div
                className="silicon-dither flex items-center justify-between border-b-2 border-[#090B0E] px-2.5 py-1 text-[#090B0E]"
                style={{ backgroundColor: pSpec.colorHex }}
              >
                <span className="font-mono-tech text-[10px] font-extrabold tracking-wide">
                  {sticker.pillarId} · {sticker.brick.shortCode}
                </span>
                <span className="font-mono-tech bg-[#090B0E] px-1 text-[9px] font-bold text-white">
                  {sticker.brick.baseLatencyMs}ms
                </span>
              </div>
              <div className="px-2.5 py-2">
                <div className="text-xs font-bold text-white">{sticker.label}</div>
                <div className="mt-0.5 flex items-center justify-between font-mono-tech text-[10px] text-white/60">
                  <span>{sticker.badge}</span>
                  <Code2 className="h-3 w-3 text-white/45" aria-hidden="true" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Center Hero Architectural Column (100% above-the-fold on 1280x720 / 1366x768) */}
      <div className="relative z-10 mx-auto flex max-w-3xl flex-col items-center px-4 py-4 text-center sm:px-6 lg:py-5">
        {/* Live RaftSlab Silicon Bricks & Orthogonal Buses Preview (Zero ARM SoC Placeholder) */}
        <div className="w-full max-w-[600px]">
          <LiveSchematicPreview
            compact
            activePillar={activePreviewPillar}
            captionCode={
              activeFaultLink
                ? `LIVE BUS FAULT · ${activeFaultLink.code}`
                : activeValidLink
                ? `LIVE BUS VERIFIED · ${activeValidLink.a.brick.shortCode} -> ${activeValidLink.b.brick.shortCode}`
                : `${activePillarSpec.id} · ${activePillarSpec.shortName.toUpperCase()} · LIVE SCHEMATIC`
            }
            captionTitle={
              activeFaultLink
                ? activeFaultLink.reason
                : activePillarSpec.deliverable
            }
            captionMeta={
              activeFaultLink
                ? 'CRIMSON FAULT'
                : activeValidLink
                ? 'EMERALD OK'
                : '6 PILLARS LIVE'
            }
          />
        </div>

        {/* High-Contrast Hero Lockup */}
        <div className="mt-3 font-mono-tech text-[11px] font-bold uppercase tracking-[0.22em] text-white/60">
          RaftSlab · Solid ground for living code.
        </div>
        <h1 className="mt-1.5 text-3xl font-extrabold uppercase leading-[0.98] tracking-tight text-white sm:text-4xl lg:text-5xl">
          Wire in minutes.{' '}
          <span style={{ color: activePillarSpec.colorHex }}>Prove it live.</span>
        </h1>
        <p className="mt-2 max-w-xl text-xs leading-relaxed text-white/75 sm:text-sm">
          Grab any two floating silicon stickers, or sketch a line between them with the Pencil tool, to snap live orthogonal buses and inspect the real code underneath.
        </p>

        {/* Primary & Quick Glue CTAs */}
        <div className="mt-3.5 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onEnterLobbies(activePreviewPillar)}
            className="flex items-center gap-2 border-2 border-[#090B0E] bg-[#00D8F0] px-6 py-2.5 text-sm font-extrabold uppercase tracking-wider text-[#090B0E] shadow-[4px_4px_0_#090B0E] transition-transform hover:-translate-y-0.5"
          >
            <span>Enter the Lobbies</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onEnterCanvas('default')}
            className="flex items-center gap-2 border border-white/25 bg-[#13161C] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:border-white/55 hover:bg-white/10"
          >
            <Layers className="h-4 w-4 text-[#E6D35C]" aria-hidden="true" />
            <span>Open Silicon Canvas</span>
          </button>
        </div>

        {/* Interactive Zero-Auth Glue Status / Quick Trigger Bar */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 border border-white/15 bg-[#101216]/95 px-3.5 py-2 text-xs">
          {activeFaultLink ? (
            <span className="flex items-center gap-1.5 font-mono-tech text-[#FFB4B4]">
              <ShieldAlert className="h-3.5 w-3.5 text-[#D94B4B]" />
              {activeFaultLink.code}: Drag P2 Redactor between P5 and P1 to clear
            </span>
          ) : activeValidLink ? (
            <span className="flex items-center gap-1.5 font-mono-tech text-[#34C759]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Orthogonal Bus Verified ({activeValidLink.a.brick.shortCode} &rarr; {activeValidLink.b.brick.shortCode})
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-white/65">
              <Sparkles className="h-3.5 w-3.5 text-[#E6D35C]" />
              <span>Drag or sketch between stickers, or test live physics:</span>
            </span>
          )}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleSnapDemoPair('fault')}
              className="border border-[#D94B4B]/60 bg-[#D94B4B]/15 px-2 py-0.5 font-mono-tech text-[11px] font-semibold text-[#FFB4B4] hover:bg-[#D94B4B]/25"
            >
              Snap Fault Pair
            </button>
            <button
              type="button"
              onClick={() => handleSnapDemoPair('valid')}
              className="border border-[#34C759]/60 bg-[#34C759]/15 px-2 py-0.5 font-mono-tech text-[11px] font-semibold text-[#9AF2B2] hover:bg-[#34C759]/25"
            >
              Snap Valid Pair
            </button>
          </div>
        </div>

        {/* Compact 6-Sticker Tray on Smaller Viewports (< xl) */}
        <div className="mt-6 grid w-full grid-cols-2 gap-2.5 sm:grid-cols-3 xl:hidden">
          {stickers.map((sticker) => {
            const pSpec = PILLAR_MAP[sticker.pillarId];
            return (
              <button
                key={sticker.id}
                type="button"
                onClick={() => {
                  setActivePreviewPillar(sticker.pillarId);
                  setInspectedSticker(sticker);
                }}
                className="border-2 border-[#090B0E] bg-[#13161C] text-left shadow-[3px_3px_0_#090B0E]"
                style={{ outline: `1px solid ${pSpec.colorHex}66` }}
              >
                <div
                  className="silicon-dither flex items-center justify-between px-2 py-1 font-mono-tech text-[10px] font-extrabold text-[#090B0E]"
                  style={{ backgroundColor: pSpec.colorHex }}
                >
                  <span>{sticker.pillarId}</span>
                  <span>{sticker.brick.shortCode}</span>
                </div>
                <div className="p-2">
                  <div className="text-xs font-bold text-white">{sticker.label}</div>
                  <div className="font-mono-tech text-[10px] text-white/55">{sticker.badge}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Minimalist Read-Only Sticker Inspection Hatch Drawer */}
      {inspectedSticker && (
        <div
          role="dialog"
          aria-label={`Inspect ${inspectedSticker.label} manifest`}
          className="fixed inset-y-0 right-0 z-40 flex w-full max-w-lg flex-col border-l border-white/20 bg-[#0D0F13] shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-white/15 px-5 py-3.5">
            <div>
              <div
                className="font-mono-tech text-[11px] font-bold uppercase tracking-widest"
                style={{ color: PILLAR_MAP[inspectedSticker.pillarId].colorHex }}
              >
                Read-Only Sticker Inspection Hatch · {inspectedSticker.pillarId}
              </div>
              <h2 className="text-base font-bold text-white">{inspectedSticker.brick.name}</h2>
            </div>
            <button
              type="button"
              onClick={() => setInspectedSticker(null)}
              aria-label="Close sticker inspector"
              className="border border-white/20 p-1.5 text-white/75 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            <div>
              <div className="mb-1.5 font-mono-tech text-[11px] font-bold uppercase text-white/60">
                brick.manifest.json
              </div>
              <pre className="font-mono-tech overflow-x-auto border border-white/15 bg-[#08090C] p-3.5 text-xs text-[#D7F9FF]">
                <code>
                  {JSON.stringify(
                    {
                      id: inspectedSticker.brick.templateId,
                      pillar: inspectedSticker.pillarId,
                      shortCode: inspectedSticker.brick.shortCode,
                      merkleHash: inspectedSticker.brick.merkleHash,
                      inputSchema: inspectedSticker.brick.inputSchema,
                      outputSchema: inspectedSticker.brick.outputSchema,
                      privacyBoundary: inspectedSticker.brick.privacyLevel,
                      oscalControls: inspectedSticker.brick.oscalControl,
                      spdxLicense: inspectedSticker.brick.spdxLicense,
                    },
                    null,
                    2
                  )}
                </code>
              </pre>
            </div>

            <div>
              <div className="mb-1.5 font-mono-tech text-[11px] font-bold uppercase text-white/60">
                Git Provenance Trailers
              </div>
              <pre className="font-mono-tech overflow-x-auto border border-white/15 bg-[#08090C] p-3.5 text-xs text-[#E6D35C]">
                <code>{`AI-Model: ${inspectedSticker.brick.modelProvenance}
AI-Workflow: raftslab-background-foundry
Merkle-Pin: ${inspectedSticker.brick.merkleHash}
Signed-off-by: RaftSlab Steward <steward@raftslab.coop>`}</code>
              </pre>
            </div>

            <div className="border border-white/15 bg-[#12151C] p-3.5 text-xs text-white/75">
              <div className="flex items-center gap-1.5 font-mono-tech text-[11px] font-bold text-white">
                <Cpu className="h-3.5 w-3.5 text-[#00D8F0]" />
                <span>Physical Contract Invariant</span>
              </div>
              <p className="mt-1 leading-relaxed">{inspectedSticker.brick.contractNote}</p>
            </div>

            <button
              type="button"
              onClick={() => {
                setInspectedSticker(null);
                onEnterCanvas(
                  inspectedSticker.pillarId === 'P5' ? 'fault-demo' : 'default'
                );
              }}
              className="flex w-full items-center justify-center gap-2 border-2 border-[#090B0E] bg-[#00D8F0] px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-[#090B0E]"
            >
              <span>Open Live Module on Canvas</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
