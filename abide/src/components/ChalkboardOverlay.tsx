import * as React from "react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import {
  Briefcase,
  Copy,
  Download,
  Eraser,
  Eye,
  FileText,
  FlipHorizontal2,
  Layers,
  Lock,
  Maximize2,
  Minimize2,
  MousePointer2,
  Palette,
  Pencil,
  Pin,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  Zap,
} from "lucide-react";
import {
  computeActiveFusions,
  type CapsuleFusion,
} from "../core/capsuleFusion";
import { CapsuleVisualizer } from "./CapsuleVisualizer";
import * as ContextMenu from "./ui/ContextMenu";
import * as DropdownMenu from "./ui/DropdownMenu";
import {
  BOARD_THEMES,
  CARD_ACCENTS,
  DEFAULT_CHALKBOARD_TOOL,
  EXTRA_CARD_TEMPLATES,
  INITIAL_CHALK_STICKERS,
  LONG_PRESS_GRAB_MS,
  PENCIL_PALETTE,
  SNAP_DISTANCE_PX,
  STICKER_HEIGHT,
  STICKER_MINIMIZED_HEIGHT,
  STICKER_WIDTH,
  WORKSPACE_PACKS,
  cloneCapsule,
  isCapsuleProtected,
  parseWorkspaceSnapshot,
  serializeWorkspaceSnapshot,
  toggleCapsuleMinimized,
  toggleCapsuleSlot,
  type BoardTheme,
  type ChalkSticker,
  type SketchStroke,
  type WorkspaceMode,
  type WorkspacePack,
  type WorkspacePackId,
} from "../core/spatialWorkspace";

export {
  BOARD_THEMES,
  DEFAULT_CHALKBOARD_TOOL,
  INITIAL_CHALK_STICKERS,
  WORKSPACE_PACKS,
  type BoardTheme,
  type ChalkSticker,
  type WorkspaceMode,
  type WorkspacePack,
  type WorkspacePackId,
};

interface ChalkboardOverlayProps {
  stickers: ChalkSticker[];
  onStickersChange: React.Dispatch<React.SetStateAction<ChalkSticker[]>>;
  onStickerAppendNote: (snippet: string) => void;
  onSaveNotesTxt?: () => void;
  boardTheme: BoardTheme;
  onBoardThemeChange: (theme: BoardTheme) => void;
  workspaceMode: WorkspaceMode;
  onWorkspaceModeChange: (mode: WorkspaceMode) => void;
  activePackId: WorkspacePackId;
  onSelectPack: (pack: WorkspacePack) => void;
  onImportWorkspace?: (layout: {
    boardTheme: BoardTheme;
    workspaceMode: WorkspaceMode;
    stickers: ChalkSticker[];
    notes?: string;
  }) => void;
  notes?: string;
  onActiveFusionsChange?: (fusions: CapsuleFusion[]) => void;
  onNotify?: (msg: string) => void;
  children: React.ReactNode;
}

function build3DPencilCursor(inkHex: string): string {
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36">`,
    `<defs>`,
    `<filter id="s" x="-20%" y="-20%" width="150%" height="150%">`,
    `<feDropShadow dx="1.5" dy="2.5" stdDeviation="1.2" flood-color="#000000" flood-opacity="0.65"/>`,
    `</filter>`,
    `</defs>`,
    `<g filter="url(#s)">`,
    `<polygon points="26,4 31,9 28,12 23,7" fill="#E86B7D" stroke="#090B0E" stroke-width="1.1"/>`,
    `<polygon points="23,7 28,12 26,14 21,9" fill="#D8B858" stroke="#090B0E" stroke-width="1.1"/>`,
    `<polygon points="21,9 23.8,11.8 11.2,24.4 8.4,21.6" fill="#F7D056" stroke="#090B0E" stroke-width="1.1"/>`,
    `<polygon points="23.8,11.8 26,14 13.4,26.6 11.2,24.4" fill="#C99622" stroke="#090B0E" stroke-width="1.1"/>`,
    `<polygon points="8.4,21.6 13.4,26.6 5.4,29.6" fill="#E9C9A5" stroke="#090B0E" stroke-width="1.1"/>`,
    `<polygon points="5.4,29.6 7.5,27.5 6.4,30.2 3,32" fill="${inkHex}" stroke="#090B0E" stroke-width="1"/>`,
    `</g>`,
    `</svg>`,
  ].join("");
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 3 32, crosshair`;
}

function getStickerHeight(sticker: ChalkSticker): number {
  return sticker.minimized ? STICKER_MINIMIZED_HEIGHT : STICKER_HEIGHT;
}

function findStickerNearPoint(
  stickers: ChalkSticker[],
  x: number,
  y: number
): ChalkSticker | null {
  for (const st of stickers) {
    const h = getStickerHeight(st);
    if (
      x >= st.x - 24 &&
      x <= st.x + STICKER_WIDTH + 24 &&
      y >= st.y - 24 &&
      y <= st.y + h + 24
    ) {
      return st;
    }
  }
  return null;
}

export const ChalkboardOverlay: React.FC<ChalkboardOverlayProps> = ({
  stickers,
  onStickersChange,
  onStickerAppendNote,
  onSaveNotesTxt,
  boardTheme,
  onBoardThemeChange,
  workspaceMode,
  onWorkspaceModeChange,
  activePackId,
  onSelectPack,
  onImportWorkspace,
  notes,
  onActiveFusionsChange,
  onNotify,
  children,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const lastRightClickRef = useRef<{ x: number; y: number } | null>(null);
  const startedStickerIdRef = useRef<string | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressOriginRef = useRef<{ x: number; y: number } | null>(null);
  const longPressGrabbedRef = useRef<string | null>(null);

  const [tool, setTool] = useState<"pointer" | "chalk">(DEFAULT_CHALKBOARD_TOOL);
  const [chalkColorIdx, setChalkColorIdx] = useState(0);
  const [snapLinksEnabled, setSnapLinksEnabled] = useState(true);
  const [strokes, setStrokes] = useState<SketchStroke[]>([]);
  const [activeStroke, setActiveStroke] = useState<SketchStroke | null>(null);
  const [sketchedPairs, setSketchedPairs] = useState<Array<[string, string]>>([]);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [didDragMove, setDidDragMove] = useState(false);
  const [stageWidth, setStageWidth] = useState<number>(1440);

  const activeChalkColor = PENCIL_PALETTE[chalkColorIdx % PENCIL_PALETTE.length].hex;
  const activePencilCursor = build3DPencilCursor(activeChalkColor);

  const clearLongPressTimer = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const syncWidth = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) setStageWidth(w);
    };
    syncWidth();
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(syncWidth);
      ro.observe(el);
      return () => {
        ro.disconnect();
        clearLongPressTimer();
      };
    }
    return () => clearLongPressTimer();
  }, []);

  const resolveRenderX = (rawX: number): number => {
    const maxRight = Math.max(24, stageWidth - STICKER_WIDTH - 80);
    return Math.min(rawX, maxRight);
  };

  // Build orthogonal connecting lines from nearby cards and hand-drawn pencil links
  const pairSet = new Set<string>();
  const activeLinks: Array<{ id: string; a: ChalkSticker; b: ChalkSticker }> = [];

  const registerPair = (s1: ChalkSticker, s2: ChalkSticker) => {
    const key = [s1.id, s2.id].sort().join("::");
    if (pairSet.has(key)) return;
    pairSet.add(key);
    activeLinks.push({ id: key, a: s1, b: s2 });
  };

  if (snapLinksEnabled) {
    for (let i = 0; i < stickers.length; i++) {
      for (let j = i + 1; j < stickers.length; j++) {
        const a = stickers[i];
        const b = stickers[j];
        const dist = Math.hypot(
          a.x + STICKER_WIDTH / 2 - (b.x + STICKER_WIDTH / 2),
          a.y + getStickerHeight(a) / 2 - (b.y + getStickerHeight(b) / 2)
        );
        if (dist <= SNAP_DISTANCE_PX) {
          registerPair(a, b);
        }
      }
    }
  }

  for (const [idA, idB] of sketchedPairs) {
    const a = stickers.find((s) => s.id === idA);
    const b = stickers.find((s) => s.id === idB);
    if (a && b) registerPair(a, b);
  }

  const activeFusions = computeActiveFusions(
    stickers,
    activeLinks.map((l) => ({ fromId: l.a.id, toId: l.b.id }))
  );
  const fusionByPairKey = new Map(activeFusions.map((f) => [f.pairKey, f]));
  const fusedStickerIds = new Set<string>();
  for (const f of activeFusions) {
    fusedStickerIds.add(f.sourceId);
    fusedStickerIds.add(f.targetId);
  }

  const fusionSignature = activeFusions.map((f) => f.pairKey).sort().join("|");
  useEffect(() => {
    onActiveFusionsChange?.(activeFusions);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fusionSignature]);

  const getStageCoords = (clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return { x: 0, y: 0 };
    const rect = el.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  const handleStagePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || tool !== "chalk") return;
    const target = e.target as HTMLElement;
    if (target.closest("button, textarea, input, a, label, [data-no-chalk='true']")) {
      return;
    }
    e.preventDefault();
    const cardEl = target.closest<HTMLElement>("[data-sticker-id]");
    const hitStickerId = cardEl?.dataset.stickerId ?? null;
    startedStickerIdRef.current = hitStickerId;
    longPressGrabbedRef.current = null;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getStageCoords(e.clientX, e.clientY);
    longPressOriginRef.current = pt;

    // Tactile ~0.3s long-press grab lets the user pick up and move any unprotected
    // modular capsule directly without leaving 3D Pencil mode.
    if (hitStickerId) {
      const hitSticker = stickers.find((s) => s.id === hitStickerId);
      if (hitSticker && !isCapsuleProtected(hitSticker, workspaceMode)) {
        clearLongPressTimer();
        longPressTimerRef.current = window.setTimeout(() => {
          longPressGrabbedRef.current = hitSticker.id;
          setActiveStroke(null);
          setDraggingId(hitSticker.id);
          setDidDragMove(true);
          setDragOffset({
            x: pt.x - hitSticker.x,
            y: pt.y - hitSticker.y,
          });
        }, LONG_PRESS_GRAB_MS);
      }
    }

    setActiveStroke({
      id: `chalk-${Date.now()}`,
      points: [pt],
      color: activeChalkColor,
    });
  };

  const handleStagePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (tool !== "chalk") return;
    const pt = getStageCoords(e.clientX, e.clientY);

    // Active long-press grab inside 3D Pencil mode
    if (longPressGrabbedRef.current && stageRef.current) {
      const grabbedId = longPressGrabbedRef.current;
      const rect = stageRef.current.getBoundingClientRect();
      const targetSticker = stickers.find((s) => s.id === grabbedId);
      const stHeight = targetSticker ? getStickerHeight(targetSticker) : STICKER_HEIGHT;
      const maxW = Math.max(rect.width - STICKER_WIDTH - 16, 220);
      const maxH = Math.max(rect.height - stHeight - 16, 220);
      const nextX = Math.max(12, Math.min(maxW, pt.x - dragOffset.x));
      const nextY = Math.max(12, Math.min(maxH, pt.y - dragOffset.y));
      onStickersChange((prev) =>
        prev.map((st) => (st.id === grabbedId ? { ...st, x: nextX, y: nextY } : st))
      );
      return;
    }

    if (!activeStroke) return;

    // Cancel long-press if user starts drawing immediately
    if (longPressOriginRef.current) {
      const dist = Math.hypot(
        pt.x - longPressOriginRef.current.x,
        pt.y - longPressOriginRef.current.y
      );
      if (dist >= 6) {
        clearLongPressTimer();
      }
    }

    setActiveStroke((prev) =>
      prev ? { ...prev, points: [...prev.points, pt] } : null
    );
  };

  const handleStagePointerUp = () => {
    clearLongPressTimer();
    longPressOriginRef.current = null;

    if (longPressGrabbedRef.current) {
      longPressGrabbedRef.current = null;
      setDraggingId(null);
      startedStickerIdRef.current = null;
      return;
    }

    const clickedStickerId = startedStickerIdRef.current;
    startedStickerIdRef.current = null;
    if (!activeStroke) return;
    const finished = activeStroke;
    setActiveStroke(null);

    const origin = finished.points[0];
    const maxDistance = finished.points.reduce(
      (max, pt) => Math.max(max, Math.hypot(pt.x - origin.x, pt.y - origin.y)),
      0
    );

    if (clickedStickerId && maxDistance < 6) {
      const clickedSticker = stickers.find((s) => s.id === clickedStickerId);
      if (clickedSticker) {
        onStickerAppendNote(clickedSticker.noteSnippet);
      }
      return;
    }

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
      } else {
        setStrokes((prev) => [...prev.slice(-40), finished]);
      }
    }
  };

  const handleStickerPointerDown = (
    e: PointerEvent<HTMLDivElement>,
    sticker: ChalkSticker
  ) => {
    if (e.button !== 0 || tool === "chalk") return;
    const target = e.target as HTMLElement;
    if (target.closest("button")) return;
    const stageEl = stageRef.current;
    if (!stageEl) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = stageEl.getBoundingClientRect();
    setDraggingId(sticker.id);
    setDidDragMove(false);
    setDragOffset({
      x: e.clientX - rect.left - sticker.x,
      y: e.clientY - rect.top - sticker.y,
    });
  };

  const handleStickerPointerMove = (
    e: PointerEvent<HTMLDivElement>,
    sticker: ChalkSticker
  ) => {
    if (
      !draggingId ||
      draggingId !== sticker.id ||
      isCapsuleProtected(sticker, workspaceMode) ||
      !stageRef.current
    ) {
      return;
    }
    const rect = stageRef.current.getBoundingClientRect();
    const stHeight = getStickerHeight(sticker);
    const maxW = Math.max(rect.width - STICKER_WIDTH - 16, 220);
    const maxH = Math.max(rect.height - stHeight - 16, 220);
    const nextX = Math.max(12, Math.min(maxW, e.clientX - rect.left - dragOffset.x));
    const nextY = Math.max(12, Math.min(maxH, e.clientY - rect.top - dragOffset.y));

    setDidDragMove(true);
    onStickersChange((prev) =>
      prev.map((st) => (st.id === draggingId ? { ...st, x: nextX, y: nextY } : st))
    );
  };

  const handleStickerPointerUp = (
    e: PointerEvent<HTMLDivElement>,
    sticker: ChalkSticker
  ) => {
    if (e.button !== 0 || !draggingId) return;
    setDraggingId(null);
    if (!didDragMove) {
      onStickerAppendNote(sticker.noteSnippet);
    }
  };

  const handleAddSticker = (
    tpl: Omit<ChalkSticker, "id" | "x" | "y" | "tiltDeg" | "pinned">,
    atCursor = false
  ) => {
    const rect = stageRef.current?.getBoundingClientRect();
    const isLeft = stickers.length % 2 === 0;
    const fallbackX = isLeft ? 48 : Math.max(780, (rect?.width || 1180) - 240);
    const fallbackY = 120 + ((stickers.length * 64) % 320);

    const targetX =
      atCursor && lastRightClickRef.current
        ? Math.max(
            12,
            Math.min(
              (rect?.width || 1180) - STICKER_WIDTH - 16,
              lastRightClickRef.current.x - STICKER_WIDTH / 2
            )
          )
        : fallbackX;

    const targetY =
      atCursor && lastRightClickRef.current
        ? Math.max(
            12,
            Math.min(
              (rect?.height || 700) - STICKER_HEIGHT - 16,
              lastRightClickRef.current.y - STICKER_HEIGHT / 2
            )
          )
        : fallbackY;

    const newSticker: ChalkSticker = {
      ...tpl,
      id: `stk-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      x: targetX,
      y: targetY,
      tiltDeg: isLeft ? -2.0 : 2.0,
      pinned: false,
      slotView: "A",
      minimized: false,
    };
    onStickersChange((prev) => [...prev, newSticker]);
  };

  const handleResetBoard = () => {
    setStrokes([]);
    setSketchedPairs([]);
    const activePack =
      WORKSPACE_PACKS.find((p) => p.id === activePackId) || WORKSPACE_PACKS[0];
    onStickersChange(activePack.stickers);
  };

  const handleTogglePinSticker = (stickerId: string) => {
    onStickersChange((prev) =>
      prev.map((st) =>
        st.id === stickerId ? { ...st, pinned: !st.pinned } : st
      )
    );
  };

  const handleFlipSlot = (stickerId: string) => {
    onStickersChange((prev) => toggleCapsuleSlot(prev, stickerId));
  };

  const handleToggleMinimize = (stickerId: string) => {
    onStickersChange((prev) => toggleCapsuleMinimized(prev, stickerId));
  };

  const handleChangeStickerColor = (stickerId: string, hex: string) => {
    onStickersChange((prev) =>
      prev.map((st) => (st.id === stickerId ? { ...st, accentColor: hex } : st))
    );
  };

  const handleDuplicateSticker = (sticker: ChalkSticker) => {
    onStickersChange((prev) => cloneCapsule(prev, sticker.id));
    onNotify?.(`Cloned "${sticker.label}" for side-by-side A/B comparison.`);
  };

  const handleRemoveSticker = (stickerId: string) => {
    const target = stickers.find((st) => st.id === stickerId);
    if (target && workspaceMode === "watch" && target.lockedInWatch) {
      onNotify?.("Core Watch Mode modules stay pinned until you switch to Studio Mode.");
      return;
    }
    onStickersChange((prev) => prev.filter((st) => st.id !== stickerId));
    setSketchedPairs((prev) =>
      prev.filter(([a, b]) => a !== stickerId && b !== stickerId)
    );
  };

  const handleExportWorkspaceJson = () => {
    const json = serializeWorkspaceSnapshot({
      boardTheme,
      workspaceMode,
      stickers,
      sketchedPairs,
      strokes,
      notes,
    });
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "veklom-workspace.json";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify?.("Exported spatial workspace layout (veklom-workspace.json).");
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseWorkspaceSnapshot(String(reader.result || ""));
      if (!parsed) {
        onNotify?.("Could not read workspace JSON file.");
        return;
      }
      setStrokes(parsed.strokes);
      setSketchedPairs(parsed.sketchedPairs);
      onImportWorkspace?.({
        boardTheme: parsed.boardTheme,
        workspaceMode: parsed.workspaceMode,
        stickers: parsed.stickers,
        notes: parsed.notes,
      });
      onNotify?.("Loaded custom spatial workspace layout.");
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const allStrokes = activeStroke ? [...strokes, activeStroke] : strokes;
  const activePack =
    WORKSPACE_PACKS.find((p) => p.id === activePackId) || WORKSPACE_PACKS[0];
  const hasBoardEdits =
    strokes.length > 0 ||
    sketchedPairs.length > 0 ||
    stickers.length !== activePack.stickers.length ||
    stickers.some((s) => s.pinned || s.minimized || s.slotView === "B");

  const renderCardContextContent = (sticker: ChalkSticker) => {
    const isWatchLocked = workspaceMode === "watch" && Boolean(sticker.lockedInWatch);
    return (
      <ContextMenu.Content>
        <ContextMenu.Label>{sticker.label}</ContextMenu.Label>

        <ContextMenu.Group>
          <ContextMenu.Item
            onSelect={() => onStickerAppendNote(sticker.noteSnippet)}
          >
            <span>Add Idea to Your Notes</span>
            <Sparkles size={13} className="text-[#00D8F0]" />
          </ContextMenu.Item>

          <ContextMenu.Item onSelect={() => handleFlipSlot(sticker.id)}>
            <span>
              Flip to {sticker.slotView === "B" ? "Slot A (Summary)" : "Slot B (Detail)"}
            </span>
            <FlipHorizontal2 size={13} className="text-[#E6D35C]" />
          </ContextMenu.Item>

          <ContextMenu.Item onSelect={() => handleToggleMinimize(sticker.id)}>
            <span>{sticker.minimized ? "Expand Module" : "Minimize Module"}</span>
            {sticker.minimized ? <Maximize2 size={13} /> : <Minimize2 size={13} />}
          </ContextMenu.Item>

          <ContextMenu.CheckboxItem
            checked={Boolean(sticker.pinned || isWatchLocked)}
            disabled={isWatchLocked}
            onCheckedChange={() => handleTogglePinSticker(sticker.id)}
          >
            <span>
              {isWatchLocked
                ? "Locked in Watch Mode"
                : sticker.pinned
                ? "Pinned in Place"
                : "Pin in Place"}
            </span>
          </ContextMenu.CheckboxItem>
        </ContextMenu.Group>

        <ContextMenu.Separator />

        <ContextMenu.Sub>
          <ContextMenu.SubTrigger>
            <Palette size={13} />
            <span>Card Color</span>
          </ContextMenu.SubTrigger>
          <ContextMenu.SubContent>
            <ContextMenu.Label>Choose Accent</ContextMenu.Label>
            {CARD_ACCENTS.map((swatch) => (
              <ContextMenu.CheckboxItem
                key={swatch.hex}
                checked={sticker.accentColor === swatch.hex}
                onCheckedChange={() =>
                  handleChangeStickerColor(sticker.id, swatch.hex)
                }
              >
                <span className="flex items-center justify-between gap-3 w-full">
                  <span>{swatch.name}</span>
                  <span
                    className="h-2.5 w-2.5 border border-[#090B0E]"
                    style={{ backgroundColor: swatch.hex }}
                  />
                </span>
              </ContextMenu.CheckboxItem>
            ))}
          </ContextMenu.SubContent>
        </ContextMenu.Sub>

        <ContextMenu.Item onSelect={() => handleDuplicateSticker(sticker)}>
          <span>Clone (A/B Compare)</span>
          <Copy size={13} />
        </ContextMenu.Item>

        <ContextMenu.Separator />

        <ContextMenu.Item
          destructive
          disabled={isWatchLocked}
          onSelect={() => handleRemoveSticker(sticker.id)}
        >
          <span>{isWatchLocked ? "Protected in Watch Mode" : "Remove Card"}</span>
          <Trash2 size={13} />
        </ContextMenu.Item>
      </ContextMenu.Content>
    );
  };

  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger asChild>
        <div
          ref={stageRef}
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          onContextMenu={(e) => {
            lastRightClickRef.current = getStageCoords(e.clientX, e.clientY);
          }}
          style={
            draggingId
              ? { cursor: "grabbing" }
              : tool === "chalk"
              ? { cursor: activePencilCursor }
              : undefined
          }
          className={`relative min-h-[calc(100vh-4rem)] w-full overflow-hidden ${
            tool === "chalk" ? "select-none" : ""
          }`}
        >
          {/* Hidden JSON layout importer triggered via Board Menu */}
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFileChange}
            className="hidden"
            aria-hidden="true"
          />

          {/* Floating Tactile Tool Dock (Bottom-right on mobile to clear H1; top-right rail on desktop xl+) */}
          <div
            data-no-chalk="true"
            role="toolbar"
            aria-label="Board tools"
            className="fixed right-3 bottom-3 xl:right-4 xl:top-24 xl:bottom-auto z-30 hidden md:flex flex-row xl:flex-col gap-1.5 border-2 border-[#090B0E] bg-[#101217]/95 p-1.5 shadow-[4px_4px_0_#090B0E] backdrop-blur-md"
            style={{ outline: "1px solid rgba(255,255,255,0.16)", cursor: "default" }}
          >
            <button
              type="button"
              onClick={() => {
                if (tool === "chalk") {
                  setChalkColorIdx((prev) => prev + 1);
                } else {
                  setTool("chalk");
                }
              }}
              aria-pressed={tool === "chalk"}
              title="3D Pencil Draw (click again to switch color · hold a card 0.3s to move)"
              className={`flex h-9 w-9 items-center justify-center border transition-colors cursor-pointer relative ${
                tool === "chalk"
                  ? "border-[#090B0E] bg-[#E6D35C] text-[#090B0E]"
                  : "border-white/15 bg-[#151820] text-white/75 hover:text-white"
              }`}
            >
              <Pencil size={16} />
              <span
                className="absolute bottom-1 right-1 w-2 h-2 border border-[#090B0E]"
                style={{ backgroundColor: activeChalkColor }}
              />
            </button>

            <button
              type="button"
              onClick={() => setTool("pointer")}
              aria-pressed={tool === "pointer"}
              title="Select & Move Cards"
              className={`flex h-9 w-9 items-center justify-center border transition-colors cursor-pointer ${
                tool === "pointer"
                  ? "border-[#090B0E] bg-[#00D8F0] text-[#090B0E]"
                  : "border-white/15 bg-[#151820] text-white/75 hover:text-white"
              }`}
            >
              <MousePointer2 size={16} />
            </button>

            {/* Mirrored Board Menu Dropdown for Touch & Click Access */}
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  title="Board Menu, Packs & Presets"
                  className="flex h-9 w-9 items-center justify-center border border-white/15 bg-[#151820] text-white/75 hover:border-[#00D8F0] hover:text-[#00D8F0] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF]"
                >
                  <Plus size={16} />
                </button>
              </DropdownMenu.Trigger>

              <DropdownMenu.Content align="end" side="left" sideOffset={10}>
                <DropdownMenu.Arrow />
                <DropdownMenu.Label>Workspace Mode</DropdownMenu.Label>
                <DropdownMenu.Group>
                  <DropdownMenu.CheckboxItem
                    checked={workspaceMode === "studio"}
                    onCheckedChange={() => onWorkspaceModeChange("studio")}
                  >
                    <span>Studio Mode (Open Sandbox)</span>
                  </DropdownMenu.CheckboxItem>
                  <DropdownMenu.CheckboxItem
                    checked={workspaceMode === "watch"}
                    onCheckedChange={() => onWorkspaceModeChange("watch")}
                  >
                    <span>Watch Mode (Focused Lock)</span>
                  </DropdownMenu.CheckboxItem>
                </DropdownMenu.Group>

                <DropdownMenu.Separator />

                <DropdownMenu.Sub>
                  <DropdownMenu.SubTrigger>
                    <Briefcase size={13} />
                    <span>Workspace Packs</span>
                  </DropdownMenu.SubTrigger>
                  <DropdownMenu.SubContent>
                    <DropdownMenu.Label>Switch Starter Pack</DropdownMenu.Label>
                    {WORKSPACE_PACKS.map((pack) => (
                      <DropdownMenu.CheckboxItem
                        key={pack.id}
                        checked={activePackId === pack.id}
                        onCheckedChange={() => {
                          setStrokes([]);
                          setSketchedPairs([]);
                          onSelectPack(pack);
                        }}
                      >
                        <span>{pack.name}</span>
                      </DropdownMenu.CheckboxItem>
                    ))}
                  </DropdownMenu.SubContent>
                </DropdownMenu.Sub>

                <DropdownMenu.Sub>
                  <DropdownMenu.SubTrigger>
                    <Plus size={13} />
                    <span>Add Idea Card</span>
                  </DropdownMenu.SubTrigger>
                  <DropdownMenu.SubContent>
                    <DropdownMenu.Label>Building Blocks</DropdownMenu.Label>
                    {EXTRA_CARD_TEMPLATES.map((tpl) => (
                      <DropdownMenu.Item
                        key={tpl.label}
                        onSelect={() => handleAddSticker(tpl, false)}
                      >
                        <span>{tpl.label}</span>
                        <span
                          className="font-mono text-[10px] font-bold"
                          style={{ color: tpl.accentColor }}
                        >
                          {tpl.tag}
                        </span>
                      </DropdownMenu.Item>
                    ))}
                  </DropdownMenu.SubContent>
                </DropdownMenu.Sub>

                <DropdownMenu.Sub>
                  <DropdownMenu.SubTrigger>
                    <Pencil size={13} />
                    <span>Pencil Color</span>
                  </DropdownMenu.SubTrigger>
                  <DropdownMenu.SubContent>
                    <DropdownMenu.Label>Choose Color</DropdownMenu.Label>
                    {PENCIL_PALETTE.map((c, idx) => (
                      <DropdownMenu.CheckboxItem
                        key={c.hex}
                        checked={chalkColorIdx % PENCIL_PALETTE.length === idx}
                        onCheckedChange={() => {
                          setChalkColorIdx(idx);
                          setTool("chalk");
                        }}
                      >
                        <span className="flex items-center justify-between gap-3 w-full">
                          <span>{c.name}</span>
                          <span
                            className="h-2.5 w-2.5 border border-[#090B0E]"
                            style={{ backgroundColor: c.hex }}
                          />
                        </span>
                      </DropdownMenu.CheckboxItem>
                    ))}
                  </DropdownMenu.SubContent>
                </DropdownMenu.Sub>

                <DropdownMenu.Sub>
                  <DropdownMenu.SubTrigger>
                    <Layers size={13} />
                    <span>Board Look</span>
                  </DropdownMenu.SubTrigger>
                  <DropdownMenu.SubContent>
                    <DropdownMenu.Label>Preset Style</DropdownMenu.Label>
                    {BOARD_THEMES.map((t) => (
                      <DropdownMenu.CheckboxItem
                        key={t.id}
                        checked={boardTheme === t.id}
                        onCheckedChange={() => onBoardThemeChange(t.id)}
                      >
                        <span className="flex items-center justify-between gap-3 w-full">
                          <span>{t.label}</span>
                          <span
                            className="h-2.5 w-2.5 border border-white/30"
                            style={{ backgroundColor: t.dot }}
                          />
                        </span>
                      </DropdownMenu.CheckboxItem>
                    ))}
                  </DropdownMenu.SubContent>
                </DropdownMenu.Sub>

                <DropdownMenu.CheckboxItem
                  checked={snapLinksEnabled}
                  onCheckedChange={(checked) =>
                    setSnapLinksEnabled(Boolean(checked))
                  }
                >
                  <span>Connect Nearby Cards</span>
                </DropdownMenu.CheckboxItem>

                <DropdownMenu.Separator />

                <DropdownMenu.Item onSelect={handleExportWorkspaceJson}>
                  <span>Export Layout (.json)</span>
                  <Download size={13} />
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  onSelect={() => importInputRef.current?.click()}
                >
                  <span>Import Layout (.json)</span>
                  <Upload size={13} />
                </DropdownMenu.Item>
                {onSaveNotesTxt && (
                  <DropdownMenu.Item onSelect={onSaveNotesTxt}>
                    <span>Save Notes (.txt)</span>
                    <FileText size={13} />
                  </DropdownMenu.Item>
                )}

                <DropdownMenu.Item
                  destructive
                  disabled={!hasBoardEdits}
                  onSelect={handleResetBoard}
                >
                  <span>Clear Drawings &amp; Reset</span>
                  <Eraser size={13} />
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Root>

            {hasBoardEdits && (
              <button
                type="button"
                onClick={handleResetBoard}
                title="Reset Board"
                className="flex h-9 w-9 items-center justify-center border border-white/15 bg-[#151820] text-white/75 hover:border-white/40 hover:text-white transition-colors cursor-pointer"
              >
                <Eraser size={16} />
              </button>
            )}
          </div>

          {/* Orthogonal Connecting Lines + Freehand Pencil Strokes */}
          <svg
            className="pointer-events-none absolute inset-0 z-10 h-full w-full"
            aria-hidden="true"
          >
            {allStrokes.map((st) => {
              const d = st.points
                .map(
                  (p, idx) =>
                    `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`
                )
                .join(" ");
              return (
                <path
                  key={st.id}
                  d={d}
                  fill="none"
                  stroke={st.color}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray="6 5"
                  opacity={0.92}
                />
              );
            })}

            {activeLinks.map(({ id, a, b }, linkIdx) => {
              const ax = resolveRenderX(a.x) + STICKER_WIDTH / 2;
              const ay = a.y + getStickerHeight(a) / 2;
              const bx = resolveRenderX(b.x) + STICKER_WIDTH / 2;
              const by = b.y + getStickerHeight(b) / 2;
              const crossesCenter = Math.abs(ax - bx) > stageWidth * 0.42;
              const midX = (ax + bx) / 2;
              const runwayY = 24 + (linkIdx % 2) * 10;
              const busPath = crossesCenter
                ? `M ${ax.toFixed(1)} ${ay.toFixed(1)} L ${ax.toFixed(1)} ${runwayY.toFixed(1)} L ${bx.toFixed(1)} ${runwayY.toFixed(1)} L ${bx.toFixed(1)} ${by.toFixed(1)}`
                : `M ${ax.toFixed(1)} ${ay.toFixed(1)} L ${midX.toFixed(1)} ${ay.toFixed(1)} L ${midX.toFixed(1)} ${by.toFixed(1)} L ${bx.toFixed(1)} ${by.toFixed(1)}`;
              const fusion = fusionByPairKey.get(id);
              const busColor = fusion?.accentColor || "#00D8F0";
              return (
                <g key={id}>
                  <path
                    d={busPath}
                    fill="none"
                    stroke="#090B0E"
                    strokeWidth={7}
                    strokeLinejoin="miter"
                  />
                  <path
                    d={busPath}
                    fill="none"
                    stroke={busColor}
                    strokeWidth={3}
                    strokeLinejoin="miter"
                    opacity={0.9}
                  />
                  <path
                    d={busPath}
                    fill="none"
                    stroke="#E6D35C"
                    strokeWidth={2}
                    strokeLinejoin="miter"
                    className="bus-pulse-flow"
                  />
                  <circle cx={ax} cy={ay} r={4} fill={busColor} stroke="#090B0E" strokeWidth={1.5} />
                  <circle cx={bx} cy={by} r={4} fill={busColor} stroke="#090B0E" strokeWidth={1.5} />
                </g>
              );
            })}
          </svg>

          {/* Interactive Live Fusion Nodes positioned along connected bus midpoints / top runway */}
          {activeLinks.length > 0 && (
            <div className="pointer-events-none absolute inset-0 z-25 hidden xl:block">
              {activeLinks.map(({ id, a, b }, linkIdx) => {
                const fusion = fusionByPairKey.get(id);
                if (!fusion) return null;
                const ax = resolveRenderX(a.x) + STICKER_WIDTH / 2;
                const ay = a.y + getStickerHeight(a) / 2;
                const bx = resolveRenderX(b.x) + STICKER_WIDTH / 2;
                const by = b.y + getStickerHeight(b) / 2;
                const crossesCenter = Math.abs(ax - bx) > stageWidth * 0.42;
                const crossOffsets = [0, -230, 230];
                const crossOffset = crossesCenter ? crossOffsets[linkIdx % 3] : 0;
                const nodeX = crossesCenter ? stageWidth / 2 + crossOffset : (ax + bx) / 2;
                const nodeY = crossesCenter ? 26 : (ay + by) / 2;
                return (
                  <button
                    key={id}
                    type="button"
                    data-no-chalk="true"
                    data-fusion-node={id}
                    onClick={() => {
                      onStickerAppendNote(fusion.emergentRule);
                      onNotify?.(`Fused "${fusion.title}" into your blueprint notes.`);
                    }}
                    title={`${fusion.summary} — Click to drop this fused rule into your notes`}
                    style={{
                      left: `${nodeX}px`,
                      top: `${nodeY}px`,
                      transform: "translate(-50%, -50%)",
                      borderColor: fusion.accentColor,
                    }}
                    className="pointer-events-auto absolute max-w-[220px] border-2 bg-[#0D1117]/95 px-2.5 py-1.5 text-left shadow-[4px_4px_0_#090B0E] hover:bg-[#141B24] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 font-mono text-[9px] font-bold tracking-wider" style={{ color: fusion.accentColor }}>
                      <Zap size={10} className="shrink-0" />
                      <span className="truncate">FUSION · {fusion.impactLabel}</span>
                    </div>
                    <div className="mt-0.5 text-[11px] font-bold text-white leading-tight truncate">
                      {fusion.title}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Draggable Modular Capsules (Desktop xl+ Perimeter) */}
          <div className="pointer-events-none absolute inset-0 z-20 hidden xl:block">
            {stickers.map((sticker) => {
              const isGrabbed = draggingId === sticker.id;
              const isProtected = isCapsuleProtected(sticker, workspaceMode);
              const isSlotB = sticker.slotView === "B";
              const isMinimized = Boolean(sticker.minimized);
              const isFused = fusedStickerIds.has(sticker.id);

              return (
                <ContextMenu.Root key={sticker.id}>
                  <ContextMenu.Trigger asChild>
                    <div
                      data-no-chalk={tool === "pointer" ? "true" : undefined}
                      data-sticker-id={sticker.id}
                      data-slot-view={isSlotB ? "B" : "A"}
                      role="button"
                      tabIndex={0}
                      title="Click to add · Drag to connect · Hold 0.3s to move · Right-click for options"
                      onPointerDown={(e) => handleStickerPointerDown(e, sticker)}
                      onPointerMove={(e) => handleStickerPointerMove(e, sticker)}
                      onPointerUp={(e) => handleStickerPointerUp(e, sticker)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onStickerAppendNote(sticker.noteSnippet);
                        }
                      }}
                      style={{
                        left: `${resolveRenderX(sticker.x)}px`,
                        top: `${sticker.y}px`,
                        width: `${STICKER_WIDTH}px`,
                        transform: isGrabbed
                          ? "rotate(0deg) scale(1.04)"
                          : isProtected || isMinimized
                          ? "rotate(0deg)"
                          : `rotate(${sticker.tiltDeg}deg)`,
                        zIndex: isGrabbed ? 35 : 20,
                        outline: `1px solid ${sticker.accentColor}77`,
                        cursor: isGrabbed
                          ? "grabbing"
                          : tool === "chalk"
                          ? activePencilCursor
                          : isProtected
                          ? "pointer"
                          : "grab",
                      }}
                      className="pointer-events-auto absolute select-none border-2 border-[#090B0E] bg-[#13161C]/95 shadow-[5px_5px_0_#090B0E] transition-[transform,box-shadow] duration-150 hover:shadow-[7px_7px_0_#090B0E]"
                    >
                      {/* Capsule Header */}
                      <div
                        className="silicon-dither flex items-center justify-between border-b-2 border-[#090B0E] px-2 py-1 text-[#090B0E]"
                        style={{ backgroundColor: sticker.accentColor }}
                      >
                        <span className="flex items-center gap-1 font-mono text-[10px] font-extrabold tracking-wide truncate">
                          {isProtected && <Pin size={10} />}
                          <span>{isMinimized ? sticker.label : sticker.code}</span>
                        </span>

                        <div
                          className="flex items-center gap-1 shrink-0"
                          data-no-chalk="true"
                        >
                          {!isMinimized && (
                            <button
                              type="button"
                              aria-label={`Flip ${sticker.label} between Slot A and Slot B`}
                              title="Flip Slot A / Slot B view"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleFlipSlot(sticker.id);
                              }}
                              className="bg-[#090B0E] px-1.5 py-0.5 font-mono text-[9px] font-bold text-white hover:bg-[#1E2430] transition-colors cursor-pointer"
                            >
                              {isSlotB ? "B" : "A"}
                            </button>
                          )}
                          <button
                            type="button"
                            aria-label={
                              isMinimized
                                ? `Expand ${sticker.label}`
                                : `Minimize ${sticker.label}`
                            }
                            title={isMinimized ? "Expand module" : "Minimize module"}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleMinimize(sticker.id);
                            }}
                            className="bg-[#090B0E]/85 p-0.5 text-white hover:bg-[#090B0E] transition-colors cursor-pointer"
                          >
                            {isMinimized ? (
                              <Maximize2 size={10} />
                            ) : (
                              <Minimize2 size={10} />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Capsule Body (Slot A Visual Summary vs Slot B Architecture Detail) */}
                      {!isMinimized && (
                        <div className="px-2.5 py-2">
                          {isSlotB ? (
                            <div className="space-y-1">
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="text-[11px] font-bold text-[#E6D35C] truncate">
                                  {sticker.slotBTitle || sticker.label}
                                </span>
                                <span className="font-mono text-[9px] text-white/55 shrink-0">
                                  SLOT B
                                </span>
                              </div>
                              <p className="text-[10px] leading-snug text-white/80 line-clamp-2">
                                {sticker.slotBDetail || sticker.noteSnippet}
                              </p>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-white truncate">
                                  {sticker.label}
                                </span>
                                {isFused ? (
                                  <Zap size={10} style={{ color: sticker.accentColor }} className="shrink-0" />
                                ) : isProtected ? (
                                  <Lock size={10} className="text-white/50 shrink-0" />
                                ) : null}
                              </div>
                              <div className="mt-1">
                                <CapsuleVisualizer
                                  seedKey={`${sticker.id}-${sticker.label}`}
                                  accentColor={sticker.accentColor}
                                  isFused={isFused}
                                  isPaused={isMinimized}
                                />
                              </div>
                              <div className="mt-0.5 flex items-center justify-between gap-2">
                                <span className="font-mono text-[9px] text-white/55 truncate">
                                  {isFused ? "FUSED LIVE" : sticker.tag}
                                </span>
                                <span className="font-mono text-[9px] text-white/40 shrink-0">
                                  HOLD TO MOVE
                                </span>
                              </div>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </ContextMenu.Trigger>
                  {renderCardContextContent(sticker)}
                </ContextMenu.Root>
              );
            })}
          </div>

          {/* Main Centered Content + Mobile Card Grid */}
          <div className="relative z-10">
            {children}

            <div
              data-no-chalk="true"
              className="max-w-3xl mx-auto px-4 sm:px-6 pb-12 xl:hidden"
            >
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {stickers.map((sticker) => (
                  <ContextMenu.Root key={sticker.id}>
                    <ContextMenu.Trigger asChild>
                      <button
                        type="button"
                        onClick={() => onStickerAppendNote(sticker.noteSnippet)}
                        className="w-full border-2 border-[#090B0E] bg-[#13161C] text-left shadow-[3px_3px_0_#090B0E] cursor-pointer"
                        style={{ outline: `1px solid ${sticker.accentColor}66` }}
                      >
                        <div
                          className="silicon-dither flex items-center justify-between border-b border-[#090B0E] px-2 py-1 font-mono text-[10px] font-extrabold text-[#090B0E]"
                          style={{ backgroundColor: sticker.accentColor }}
                        >
                          <span>{sticker.code}</span>
                          <span>{sticker.tag}</span>
                        </div>
                        <div className="p-2">
                          <div className="text-xs font-bold text-white">
                            {sticker.label}
                          </div>
                        </div>
                      </button>
                    </ContextMenu.Trigger>
                    {renderCardContextContent(sticker)}
                  </ContextMenu.Root>
                ))}
              </div>
            </div>
          </div>

          {/* 28-Second Spatial Command Bar (Desktop md+ · 1-Click Pack, Look, Mode & Live Fusion) */}
          <div
            data-no-chalk="true"
            role="region"
            aria-label="Workspace quick controls"
            className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 hidden md:flex items-center gap-2 border-2 border-[#090B0E] bg-[#0F1218]/95 px-2.5 py-1.5 shadow-[4px_4px_0_#090B0E] backdrop-blur-md"
            style={{ outline: "1px solid rgba(255,255,255,0.14)", cursor: "default" }}
          >
            {/* 1. Workspace Pack Switcher */}
            <div className="flex items-center gap-1 pr-2 border-r border-white/10">
              {WORKSPACE_PACKS.map((pack) => {
                const isSelected = activePackId === pack.id;
                const shortName =
                  pack.id === "product-blueprint"
                    ? "Product"
                    : pack.id === "ops-watch"
                    ? "Ops Watch"
                    : pack.id === "payment-rails"
                    ? "Payments"
                    : "AI Fleet";
                return (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => {
                      setStrokes([]);
                      setSketchedPairs([]);
                      onSelectPack(pack);
                    }}
                    className={`px-2 py-1 text-[11px] font-mono transition-colors whitespace-nowrap cursor-pointer ${
                      isSelected
                        ? "bg-[#00F0FF] text-[#090B0E] font-bold"
                        : "text-white/70 hover:text-white hover:bg-white/5"
                    }`}
                  >
                    {shortName}
                  </button>
                );
              })}
            </div>

            {/* 2. Drafting Surface Swatches */}
            <div className="flex items-center gap-1.5 pr-2 border-r border-white/10">
              {BOARD_THEMES.map((t) => {
                const isSelected = boardTheme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    title={t.label}
                    aria-label={`Board look: ${t.label}`}
                    onClick={() => onBoardThemeChange(t.id)}
                    className={`h-4 w-4 border transition-transform cursor-pointer ${
                      isSelected
                        ? "border-[#00F0FF] scale-110"
                        : "border-white/30 hover:border-white/70"
                    }`}
                    style={{ backgroundColor: t.dot }}
                  />
                );
              })}
            </div>

            {/* 3. Studio / Watch Toggle */}
            <button
              type="button"
              onClick={() =>
                onWorkspaceModeChange(workspaceMode === "studio" ? "watch" : "studio")
              }
              className={`inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-mono border transition-colors whitespace-nowrap cursor-pointer ${
                workspaceMode === "watch"
                  ? "border-[#E6D35C]/70 bg-[#E6D35C]/15 text-[#E6D35C]"
                  : "border-white/15 text-white/75 hover:text-white"
              }`}
            >
              {workspaceMode === "watch" ? <Lock size={11} /> : <Eye size={11} />}
              <span>{workspaceMode === "watch" ? "Watch Lock" : "Studio"}</span>
            </button>

            {/* 4. Live Fusion Readout / 1-Click Inject */}
            {activeFusions.length > 0 ? (
              <button
                type="button"
                data-fusion-inject-all="true"
                onClick={() => {
                  const combined = activeFusions.map((f) => f.emergentRule).join("\n");
                  onStickerAppendNote(combined);
                  onNotify?.(
                    `Added ${activeFusions.length} live module ${activeFusions.length === 1 ? "fusion" : "fusions"} to your notes.`
                  );
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono font-bold bg-[#E6D35C] text-[#090B0E] hover:bg-white transition-colors whitespace-nowrap cursor-pointer"
              >
                <Zap size={11} />
                <span>
                  {activeFusions.length} {activeFusions.length === 1 ? "Fusion" : "Fusions"} · Add
                </span>
              </button>
            ) : (
              <span className="px-1.5 text-[11px] font-mono text-white/45 whitespace-nowrap">
                Draw card → card to fuse
              </span>
            )}
          </div>
        </div>
      </ContextMenu.Trigger>

      {/* Plain-English Canvas Right-Click Context Menu */}
      <ContextMenu.Content>
        <ContextMenu.Label>Board Menu</ContextMenu.Label>

        <ContextMenu.Group>
          <ContextMenu.CheckboxItem
            checked={tool === "chalk"}
            onCheckedChange={() => setTool("chalk")}
          >
            <span>3D Pencil Draw</span>
          </ContextMenu.CheckboxItem>
          <ContextMenu.CheckboxItem
            checked={tool === "pointer"}
            onCheckedChange={() => setTool("pointer")}
          >
            <span>Select &amp; Move</span>
          </ContextMenu.CheckboxItem>
        </ContextMenu.Group>

        <ContextMenu.Separator />

        <ContextMenu.Sub>
          <ContextMenu.SubTrigger>
            <Eye size={13} />
            <span>Workspace Mode</span>
          </ContextMenu.SubTrigger>
          <ContextMenu.SubContent>
            <ContextMenu.Label>Operating Surface</ContextMenu.Label>
            <ContextMenu.CheckboxItem
              checked={workspaceMode === "studio"}
              onCheckedChange={() => onWorkspaceModeChange("studio")}
            >
              <span>Studio Mode (Open Sandbox)</span>
            </ContextMenu.CheckboxItem>
            <ContextMenu.CheckboxItem
              checked={workspaceMode === "watch"}
              onCheckedChange={() => onWorkspaceModeChange("watch")}
            >
              <span>Watch Mode (Focused Lock)</span>
            </ContextMenu.CheckboxItem>
          </ContextMenu.SubContent>
        </ContextMenu.Sub>

        <ContextMenu.Sub>
          <ContextMenu.SubTrigger>
            <Briefcase size={13} />
            <span>Workspace Packs</span>
          </ContextMenu.SubTrigger>
          <ContextMenu.SubContent>
            <ContextMenu.Label>3-Click Templates</ContextMenu.Label>
            {WORKSPACE_PACKS.map((pack) => (
              <ContextMenu.CheckboxItem
                key={pack.id}
                checked={activePackId === pack.id}
                onCheckedChange={() => {
                  setStrokes([]);
                  setSketchedPairs([]);
                  onSelectPack(pack);
                }}
              >
                <span>{pack.name}</span>
              </ContextMenu.CheckboxItem>
            ))}
          </ContextMenu.SubContent>
        </ContextMenu.Sub>

        <ContextMenu.Sub>
          <ContextMenu.SubTrigger>
            <Pencil size={13} />
            <span>Pencil Color</span>
          </ContextMenu.SubTrigger>
          <ContextMenu.SubContent>
            <ContextMenu.Label>Choose Color</ContextMenu.Label>
            {PENCIL_PALETTE.map((c, idx) => (
              <ContextMenu.CheckboxItem
                key={c.hex}
                checked={chalkColorIdx % PENCIL_PALETTE.length === idx}
                onCheckedChange={() => {
                  setChalkColorIdx(idx);
                  setTool("chalk");
                }}
              >
                <span className="flex items-center justify-between gap-3 w-full">
                  <span>{c.name}</span>
                  <span
                    className="h-2.5 w-2.5 border border-[#090B0E]"
                    style={{ backgroundColor: c.hex }}
                  />
                </span>
              </ContextMenu.CheckboxItem>
            ))}
          </ContextMenu.SubContent>
        </ContextMenu.Sub>

        <ContextMenu.Sub>
          <ContextMenu.SubTrigger>
            <Plus size={13} />
            <span>Add Card Here</span>
          </ContextMenu.SubTrigger>
          <ContextMenu.SubContent>
            <ContextMenu.Label>Building Blocks</ContextMenu.Label>
            {EXTRA_CARD_TEMPLATES.map((tpl) => (
              <ContextMenu.Item
                key={tpl.label}
                onSelect={() => handleAddSticker(tpl, true)}
              >
                <span>{tpl.label}</span>
                <span
                  className="font-mono text-[10px] font-bold"
                  style={{ color: tpl.accentColor }}
                >
                  {tpl.tag}
                </span>
              </ContextMenu.Item>
            ))}
          </ContextMenu.SubContent>
        </ContextMenu.Sub>

        <ContextMenu.Sub>
          <ContextMenu.SubTrigger>
            <Layers size={13} />
            <span>Board Look</span>
          </ContextMenu.SubTrigger>
          <ContextMenu.SubContent>
            <ContextMenu.Label>Preset Style</ContextMenu.Label>
            {BOARD_THEMES.map((t) => (
              <ContextMenu.CheckboxItem
                key={t.id}
                checked={boardTheme === t.id}
                onCheckedChange={() => onBoardThemeChange(t.id)}
              >
                <span className="flex items-center justify-between gap-3 w-full">
                  <span>{t.label}</span>
                  <span
                    className="h-2.5 w-2.5 border border-white/30"
                    style={{ backgroundColor: t.dot }}
                  />
                </span>
              </ContextMenu.CheckboxItem>
            ))}
          </ContextMenu.SubContent>
        </ContextMenu.Sub>

        <ContextMenu.CheckboxItem
          checked={snapLinksEnabled}
          onCheckedChange={(checked) => setSnapLinksEnabled(Boolean(checked))}
        >
          <span>Connect Nearby Cards</span>
        </ContextMenu.CheckboxItem>

        <ContextMenu.Separator />

        <ContextMenu.Group>
          <ContextMenu.Item onSelect={handleExportWorkspaceJson}>
            <span>Export Layout (.json)</span>
            <Download size={13} />
          </ContextMenu.Item>
          <ContextMenu.Item onSelect={() => importInputRef.current?.click()}>
            <span>Import Layout (.json)</span>
            <Upload size={13} />
          </ContextMenu.Item>
          {onSaveNotesTxt && (
            <ContextMenu.Item onSelect={onSaveNotesTxt}>
              <span>Save Notes (.txt)</span>
              <FileText size={13} />
            </ContextMenu.Item>
          )}
          <ContextMenu.Item
            destructive
            disabled={!hasBoardEdits}
            onSelect={handleResetBoard}
          >
            <span>Clear Drawings &amp; Reset</span>
            <Eraser size={13} />
          </ContextMenu.Item>
        </ContextMenu.Group>
      </ContextMenu.Content>
    </ContextMenu.Root>
  );
};
