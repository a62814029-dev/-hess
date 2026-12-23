import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { defaultPieces } from 'react-chessboard';
import type { PieceColor } from '../types/chess';

export type OpeningFamily = 'open' | 'closed' | 'flank';

interface MiniPiece {
  type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
  color: PieceColor;
  file: number; // 0..7 viewer left->right
  rank: number; // 0..7 viewer top->bottom
  square: string;
}

interface SquareCoords {
  file: number;
  rank: number;
}

interface ArrowSpec {
  from: string;
  to: string;
}

interface OpeningVisualConfig {
  family: OpeningFamily;
  previewPly: number;
  keySquares: string[];
  greenArrow: ArrowSpec;
  yellowArrow?: ArrowSpec;
}

const OPENING_VISUALS: Record<string, OpeningVisualConfig> = {
  // Open games (1.e4 e5) — warm muted green
  italian: {
    family: 'open',
    previewPly: 6,
    keySquares: ['c4', 'f7', 'f3', 'e4', 'c5'],
    greenArrow: { from: 'c2', to: 'c3' },
    yellowArrow: { from: 'c4', to: 'f7' },
  },
  'ruy-lopez': {
    family: 'open',
    previewPly: 6,
    keySquares: ['b5', 'c6', 'e5', 'f3', 'a6'],
    greenArrow: { from: 'b5', to: 'a4' },
    yellowArrow: { from: 'b5', to: 'c6' },
  },
  'evans-gambit': {
    family: 'open',
    previewPly: 8,
    keySquares: ['b4', 'c4', 'e4', 'f3', 'c2'],
    greenArrow: { from: 'c2', to: 'c3' },
    yellowArrow: { from: 'c4', to: 'f7' },
  },
  'kings-gambit': {
    family: 'open',
    previewPly: 4,
    keySquares: ['f4', 'e4', 'g1', 'f1'],
    greenArrow: { from: 'g1', to: 'f3' },
    yellowArrow: { from: 'f1', to: 'c4' },
  },
  'danish-gambit': {
    family: 'open',
    previewPly: 8,
    keySquares: ['c4', 'f7', 'c1', 'e4', 'b2'],
    greenArrow: { from: 'c1', to: 'b2' },
    yellowArrow: { from: 'c4', to: 'f7' },
  },

  // Closed games (1.d4) — cool blue-grey
  london: {
    family: 'closed',
    previewPly: 6,
    keySquares: ['f4', 'd4', 'e3', 'd5', 'f6'],
    greenArrow: { from: 'g1', to: 'f3' },
    yellowArrow: { from: 'f4', to: 'c7' },
  },
  'queens-gambit': {
    family: 'closed',
    previewPly: 6,
    keySquares: ['c4', 'd4', 'd5', 'c3', 'f6'],
    greenArrow: { from: 'c1', to: 'g5' },
    yellowArrow: { from: 'c4', to: 'd5' },
  },
  slav: {
    family: 'closed',
    previewPly: 7,
    keySquares: ['c6', 'd5', 'c4', 'f6', 'd4'],
    greenArrow: { from: 'd5', to: 'c4' },
    yellowArrow: { from: 'c6', to: 'd5' },
  },

  // Flank openings & defenses — rich muted amber
  english: {
    family: 'flank',
    previewPly: 4,
    keySquares: ['c4', 'c3', 'e5', 'f6'],
    greenArrow: { from: 'g2', to: 'g3' },
    yellowArrow: { from: 'c3', to: 'd5' },
  },
  'smith-morra': {
    family: 'flank',
    previewPly: 6,
    keySquares: ['c3', 'b1', 'd1', 'e4'],
    greenArrow: { from: 'b1', to: 'c3' },
    yellowArrow: { from: 'f1', to: 'c4' },
  },
  sicilian: {
    family: 'flank',
    previewPly: 9,
    keySquares: ['d4', 'e4', 'f6', 'd6', 'a7'],
    greenArrow: { from: 'a7', to: 'a6' },
    yellowArrow: { from: 'f6', to: 'e4' },
  },
  'caro-kann': {
    family: 'flank',
    previewPly: 7,
    keySquares: ['e4', 'c8', 'c6', 'd4'],
    greenArrow: { from: 'c8', to: 'f5' },
    yellowArrow: { from: 'c8', to: 'e6' },
  },
  french: {
    family: 'flank',
    previewPly: 7,
    keySquares: ['e5', 'd5', 'e6', 'f6', 'c7'],
    greenArrow: { from: 'f6', to: 'd7' },
    yellowArrow: { from: 'c7', to: 'c5' },
  },
  'kings-indian': {
    family: 'flank',
    previewPly: 7,
    keySquares: ['g7', 'f6', 'g6', 'd4', 'c4'],
    greenArrow: { from: 'd7', to: 'd6' },
    yellowArrow: { from: 'g7', to: 'd4' },
  },
  'nimzo-indian': {
    family: 'flank',
    previewPly: 7,
    keySquares: ['b4', 'c3', 'f6', 'e6', 'd4'],
    greenArrow: { from: 'b4', to: 'c3' },
    yellowArrow: { from: 'f6', to: 'e4' },
  },
  scandinavian: {
    family: 'flank',
    previewPly: 5,
    keySquares: ['d5', 'c3', 'd2', 'f1'],
    greenArrow: { from: 'd5', to: 'a5' },
    yellowArrow: { from: 'c3', to: 'd5' },
  },
  pirc: {
    family: 'flank',
    previewPly: 7,
    keySquares: ['f6', 'g6', 'd6', 'e4', 'd4'],
    greenArrow: { from: 'f8', to: 'g7' },
    yellowArrow: { from: 'g7', to: 'd4' },
  },
};

const FAMILY_PALETTE: Record<
  OpeningFamily,
  { light: string; dark: string; bg: string; border: string; aura: string }
> = {
  open: {
    light: '#BDC8A9',
    dark: '#607F50',
    bg: '#2A3325',
    border: '#44543B',
    aura: 'rgba(138, 204, 86, 0.24)',
  },
  closed: {
    light: '#B0BCC5',
    dark: '#516575',
    bg: '#262F36',
    border: '#3E4E5B',
    aura: 'rgba(133, 184, 224, 0.24)',
  },
  flank: {
    light: '#CCBFA6',
    dark: '#806845',
    bg: '#332B21',
    border: '#574732',
    aura: 'rgba(247, 198, 49, 0.22)',
  },
};

interface CachedOpeningBoard {
  pieces: MiniPiece[];
  family: OpeningFamily;
  keySquaresSet: Set<string>;
  greenFromSq: string;
  greenFrom: SquareCoords;
  greenTo: SquareCoords;
  yellowFrom: SquareCoords | null;
  yellowTo: SquareCoords | null;
  viewX: number;
  viewY: number;
  viewW: number;
  viewH: number;
}

const boardPositionCache = new Map<string, CachedOpeningBoard>();

function squareToViewerCoords(square: string, orientation: PieceColor): SquareCoords {
  const f = square.charCodeAt(0) - 97;
  const r = parseInt(square[1], 10) - 1;
  return orientation === 'w' ? { file: f, rank: 7 - r } : { file: 7 - f, rank: r };
}

function clampWindow(center: number, size: number): number {
  return Math.max(0, Math.min(8 - size, center - size / 2));
}

function inferFamily(movesSan: string[]): OpeningFamily {
  const m0 = movesSan[0] ?? '';
  const m1 = movesSan[1] ?? '';
  if (m0 === 'e4' && m1 === 'e5') return 'open';
  if (m0 === 'd4' && m1 === 'd5') return 'closed';
  return 'flank';
}

function computeOpeningBoard(
  cacheKey: string,
  lessonId: string,
  movesSan: string[],
  orientation: PieceColor
): CachedOpeningBoard {
  const existing = boardPositionCache.get(cacheKey);
  if (existing) return existing;

  const config = OPENING_VISUALS[lessonId];
  const family = config?.family ?? inferFamily(movesSan);
  const maxPlies = Math.min(config?.previewPly ?? 6, movesSan.length);

  const chess = new Chess();
  let lastFromSq = 'e2';
  let lastToSq = 'e4';

  for (let i = 0; i < maxPlies; i++) {
    try {
      const m = chess.move(movesSan[i]);
      if (m) {
        lastFromSq = m.from;
        lastToSq = m.to;
      }
    } catch {
      break;
    }
  }

  const grid = chess.board();
  const pieces: MiniPiece[] = [];
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const p = grid[r][f];
      if (!p) continue;
      const viewFile = orientation === 'w' ? f : 7 - f;
      const viewRank = orientation === 'w' ? r : 7 - r;
      pieces.push({
        type: p.type,
        color: p.color,
        file: viewFile,
        rank: viewRank,
        square: p.square,
      });
    }
  }

  const greenSpec: ArrowSpec = config?.greenArrow ?? { from: lastFromSq, to: lastToSq };
  const yellowSpec: ArrowSpec | null = config?.yellowArrow ?? null;
  const keySquaresList = config?.keySquares ?? [lastFromSq, lastToSq];

  const greenFrom = squareToViewerCoords(greenSpec.from, orientation);
  const greenTo = squareToViewerCoords(greenSpec.to, orientation);
  const yellowFrom = yellowSpec ? squareToViewerCoords(yellowSpec.from, orientation) : null;
  const yellowTo = yellowSpec ? squareToViewerCoords(yellowSpec.to, orientation) : null;

  // Compute tight 1.2 (6:5) crop window around the primary green move + key squares.
  // Keeping viewW <= 5.2 guarantees >= 28px pieces on 2-column 360px mobile cards.
  const focusCoords: SquareCoords[] = [greenFrom, greenTo];
  if (yellowFrom) focusCoords.push(yellowFrom);
  if (yellowTo) focusCoords.push(yellowTo);

  const avgX = focusCoords.reduce((acc, c) => acc + c.file + 0.5, 0) / focusCoords.length;
  const avgY = focusCoords.reduce((acc, c) => acc + c.rank + 0.5, 0) / focusCoords.length;

  const spanX =
    Math.max(...focusCoords.map((c) => c.file)) -
    Math.min(...focusCoords.map((c) => c.file)) +
    1;
  const spanY =
    Math.max(...focusCoords.map((c) => c.rank)) -
    Math.min(...focusCoords.map((c) => c.rank)) +
    1;

  const viewW = Math.max(4.6, Math.min(5.2, Math.max(spanX + 0.3, (spanY + 0.15) * 1.2)));
  const viewH = viewW / 1.2;

  const result: CachedOpeningBoard = {
    pieces,
    family,
    keySquaresSet: new Set(keySquaresList),
    greenFromSq: greenSpec.from,
    greenFrom,
    greenTo,
    yellowFrom,
    yellowTo,
    viewX: clampWindow(avgX, viewW),
    viewY: clampWindow(avgY, viewH),
    viewW,
    viewH,
  };
  boardPositionCache.set(cacheKey, result);
  return result;
}

interface ArrowGeom {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  headPoints: string;
}

function buildArrow(from: SquareCoords, to: SquareCoords, shortenEnd = 18): ArrowGeom | null {
  const x1 = (from.file + 0.5) * 100;
  const y1 = (from.rank + 0.5) * 100;
  const tx = (to.file + 0.5) * 100;
  const ty = (to.rank + 0.5) * 100;
  const dx = tx - x1;
  const dy = ty - y1;
  const len = Math.hypot(dx, dy);
  if (len < 10) return null;

  const ux = dx / len;
  const uy = dy / len;
  const startOffset = 20;
  const tipX = tx - ux * shortenEnd;
  const tipY = ty - uy * shortenEnd;
  const headLen = 30;
  const headW = 19;
  const shaftEndX = tipX - ux * (headLen - 6);
  const shaftEndY = tipY - uy * (headLen - 6);
  const px = -uy;
  const py = ux;

  return {
    x1: x1 + ux * startOffset,
    y1: y1 + uy * startOffset,
    x2: shaftEndX,
    y2: shaftEndY,
    headPoints: `${tipX},${tipY} ${tipX - ux * headLen + px * headW},${tipY - uy * headLen + py * headW} ${tipX - ux * headLen - px * headW},${tipY - uy * headLen - py * headW}`,
  };
}

/**
 * Classic Staunton chess pieces (cburnett via react-chessboard) rendered inside a 100x100 SVG unit box
 * so all mini-boards match the classic look of the main board without clipping or scaling distortion.
 */
export function PieceGlyph({ type, color }: { type: MiniPiece['type']; color: PieceColor }) {
  const code = `${color}${type.toUpperCase()}`;
  const renderPiece = defaultPieces[code];
  if (!renderPiece) return null;

  return (
    <svg x="0" y="0" width="100" height="100" viewBox="0 0 100 100">
      {renderPiece({ svgStyle: { width: '100%', height: '100%', display: 'block' } })}
    </svg>
  );
}

function MiniSidePawn({ color }: { color: PieceColor }) {
  return (
    <svg viewBox="0 0 18 18" className="w-3 h-3 shrink-0" aria-hidden="true">
      <circle
        cx="9"
        cy="5.2"
        r="2.7"
        fill={color === 'w' ? '#FFFFFF' : '#262421'}
        stroke={color === 'w' ? '#201E1B' : '#E5E2DC'}
        strokeWidth="1.2"
      />
      <path
        d="M6.2 9.6 C6.2 7.8, 11.8 7.8, 11.8 9.6 L11 13.4 L13.4 15.2 H4.6 L7 13.4 Z"
        fill={color === 'w' ? '#FFFFFF' : '#262421'}
        stroke={color === 'w' ? '#201E1B' : '#E5E2DC'}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface OpeningMiniBoardProps {
  lessonId: string;
  movesSan: string[];
  orientation: PieceColor;
  eco?: string;
  showBadge?: boolean;
  interactive?: boolean;
  className?: string;
}

export const OpeningMiniBoard: React.FC<OpeningMiniBoardProps> = ({
  lessonId,
  movesSan,
  orientation,
  eco,
  showBadge = true,
  interactive = true,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const cacheKey = `${lessonId}:${orientation}:${movesSan.slice(0, 8).join(',')}`;
  const [visible, setVisible] = useState(() => boardPositionCache.has(cacheKey));
  const [animating, setAnimating] = useState(false);
  const animTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (visible) return;
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '120px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible, cacheKey]);

  useEffect(() => {
    return () => {
      if (animTimerRef.current !== null) {
        window.clearTimeout(animTimerRef.current);
      }
    };
  }, []);

  const triggerAnimation = () => {
    if (!interactive) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    if (animTimerRef.current !== null) {
      window.clearTimeout(animTimerRef.current);
    }
    setAnimating(true);
    animTimerRef.current = window.setTimeout(() => {
      setAnimating(false);
    }, 520);
  };

  const board = useMemo(() => {
    if (!visible) return null;
    return computeOpeningBoard(cacheKey, lessonId, movesSan, orientation);
  }, [visible, cacheKey, lessonId, movesSan, orientation]);

  const family: OpeningFamily =
    OPENING_VISUALS[lessonId]?.family ?? board?.family ?? inferFamily(movesSan);
  const palette = FAMILY_PALETTE[family];

  const greenArrow = useMemo(
    () => (board ? buildArrow(board.greenFrom, board.greenTo, 18) : null),
    [board]
  );
  const yellowArrow = useMemo(
    () =>
      board && board.yellowFrom && board.yellowTo
        ? buildArrow(board.yellowFrom, board.yellowTo, 18)
        : null,
    [board]
  );

  const deltaX = board ? (board.greenTo.file - board.greenFrom.file) * 100 : 0;
  const deltaY = board ? (board.greenTo.rank - board.greenFrom.rank) * 100 : 0;

  return (
    <div
      ref={containerRef}
      onMouseEnter={triggerAnimation}
      onPointerDown={triggerAnimation}
      className={`relative w-full aspect-[6/5] overflow-hidden rounded-[8px] border ${className}`}
      style={{
        backgroundColor: palette.bg,
        borderColor: palette.border,
      }}
    >
      {!board ? (
        <div
          aria-hidden="true"
          className="h-full w-full grid grid-cols-5 grid-rows-4 animate-study-shimmer opacity-50"
        >
          {Array.from({ length: 20 }).map((_, idx) => {
            const row = Math.floor(idx / 5);
            const col = idx % 5;
            return (
              <div
                key={idx}
                style={{
                  backgroundColor: (row + col) % 2 === 0 ? palette.light : palette.dark,
                }}
              />
            );
          })}
        </div>
      ) : (
        <svg
          viewBox={`${board.viewX * 100} ${board.viewY * 100} ${board.viewW * 100} ${board.viewH * 100}`}
          className="block h-full w-full select-none"
          role="img"
          aria-label={`Позиция дебюта${eco ? ` ${eco}` : ''}`}
        >
          {/* Board Squares (no coordinates, no last-move highlight) */}
          {Array.from({ length: 64 }).map((_, idx) => {
            const rank = Math.floor(idx / 8);
            const file = idx % 8;
            const isLight = (file + rank) % 2 === 0;
            return (
              <rect
                key={idx}
                x={file * 100}
                y={rank * 100}
                width={100}
                height={100}
                fill={isLight ? palette.light : palette.dark}
              />
            );
          })}

          {/* Subtle circular aura under key figures so the opening idea reads immediately */}
          {board.pieces
            .filter((p) => board.keySquaresSet.has(p.square) || p.square === board.greenFromSq)
            .map((p) => (
              <circle
                key={`aura-${p.square}`}
                cx={(p.file + 0.5) * 100}
                cy={(p.rank + 0.5) * 100}
                r={43}
                fill={palette.aura}
                pointerEvents="none"
              />
            ))}

          {/* Yellow arrow: threat or target */}
          {yellowArrow && (
            <g opacity={0.82} pointerEvents="none">
              <line
                x1={yellowArrow.x1}
                y1={yellowArrow.y1}
                x2={yellowArrow.x2}
                y2={yellowArrow.y2}
                stroke="#F7C631"
                strokeWidth={13}
                strokeLinecap="round"
              />
              <polygon points={yellowArrow.headPoints} fill="#F7C631" />
            </g>
          )}

          {/* Green arrow: primary idea move */}
          {greenArrow && (
            <g opacity={0.86} pointerEvents="none">
              <line
                x1={greenArrow.x1}
                y1={greenArrow.y1}
                x2={greenArrow.x2}
                y2={greenArrow.y2}
                stroke="#69C44B"
                strokeWidth={15}
                strokeLinecap="round"
              />
              <polygon points={greenArrow.headPoints} fill="#69C44B" />
            </g>
          )}

          {/* Secondary / Key pieces (non-moving) */}
          {board.pieces
            .filter((p) => p.square !== board.greenFromSq)
            .map((piece) => {
              const isKey = board.keySquaresSet.has(piece.square);
              return (
                <g
                  key={`${piece.square}-${piece.color}${piece.type}`}
                  transform={`translate(${piece.file * 100}, ${piece.rank * 100})`}
                  opacity={isKey ? 1 : 0.35}
                >
                  <g transform="translate(50 50) scale(1) translate(-50 -50)">
                    <PieceGlyph type={piece.type} color={piece.color} />
                  </g>
                </g>
              );
            })}

          {/* Primary idea moving piece with smooth 500ms ease-in-out slide animation */}
          {board.pieces
            .filter((p) => p.square === board.greenFromSq)
            .map((piece) => (
              <g
                key={`key-${piece.square}`}
                transform={`translate(${piece.file * 100}, ${piece.rank * 100})`}
              >
                <g
                  style={{
                    transform: animating
                      ? `translate(${deltaX}px, ${deltaY}px)`
                      : 'translate(0px, 0px)',
                    transition: 'transform 500ms ease-in-out',
                  }}
                >
                  <g transform="translate(50 50) scale(1.02) translate(-50 -50)">
                    <PieceGlyph type={piece.type} color={piece.color} />
                  </g>
                </g>
              </g>
            ))}
        </svg>
      )}

      {/* Tiny corner badge: pawn color + ECO code */}
      {showBadge && (
        <div
          className="pointer-events-none absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 rounded-[5px] bg-[#1F1D1A]/85 px-1.5 py-0.5 border border-white/10"
          aria-hidden="true"
        >
          <MiniSidePawn color={orientation} />
          {eco && (
            <span className="font-mono text-[10px] font-bold leading-none text-[#E5E2DC]">
              {eco}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
