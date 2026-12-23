import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import type { PieceColor, SacrificeLesson } from '../types/chess';
import { PieceGlyph } from './OpeningMiniBoard';

interface MiniPiece {
  type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
  color: PieceColor;
  file: number; // 0..7 viewer left->right
  rank: number; // 0..7 viewer top->bottom
  square: string;
}

interface CachedSacBoard {
  pieces: MiniPiece[];
  fromSq: string;
  toSq: string;
  fromCoords: { file: number; rank: number };
  toCoords: { file: number; rank: number };
  ideaFromCoords: { file: number; rank: number };
  ideaToCoords: { file: number; rank: number };
  ideaFromSq: string;
  viewX: number;
  viewY: number;
  viewW: number;
  viewH: number;
}

const sacBoardCache = new Map<string, CachedSacBoard>();

const THEME_PALETTE: Record<
  SacrificeLesson['theme'],
  { light: string; dark: string; bg: string; border: string }
> = {
  king: {
    light: '#B68C7D',
    dark: '#6D4339',
    bg: '#3B2823',
    border: '#5E3D35',
  },
  tempo: {
    light: '#B6C2A8',
    dark: '#577349',
    bg: '#2A3326',
    border: '#44543B',
  },
  lines: {
    light: '#B1C0A6',
    dark: '#4F6C48',
    bg: '#283225',
    border: '#41523C',
  },
  positional: {
    light: '#ACB7C0',
    dark: '#4F6270',
    bg: '#273036',
    border: '#3F4F5A',
  },
};

function squareToViewer(square: string, orientation: PieceColor): { file: number; rank: number } {
  const f = square.charCodeAt(0) - 97;
  const r = parseInt(square[1], 10) - 1;
  return orientation === 'w' ? { file: f, rank: 7 - r } : { file: 7 - f, rank: r };
}

function clampWindow(center: number, size: number): number {
  const start = center - size / 2;
  return Math.max(0, Math.min(8 - size, start));
}

function computeSacrificeBoard(lesson: SacrificeLesson): CachedSacBoard {
  const key = `${lesson.id}:${lesson.steps[0]?.fen ?? ''}:${lesson.ideaArrow.startSquare}-${lesson.ideaArrow.endSquare}`;
  const cached = sacBoardCache.get(key);
  if (cached) return cached;

  const step0 = lesson.steps[0];
  const chess = new Chess(step0.fen);
  const orientation = lesson.playerColor;

  let fromSq = step0.from ?? 'e2';
  let toSq = step0.to ?? 'e4';
  if ((!step0.from || !step0.to) && step0.moveSan) {
    try {
      const m = chess.move(step0.moveSan);
      if (m) {
        fromSq = m.from;
        toSq = m.to;
        chess.undo();
      }
    } catch {
      // keep fallback squares
    }
  }

  const fromCoords = squareToViewer(fromSq, orientation);
  const toCoords = squareToViewer(toSq, orientation);
  const ideaFromCoords = squareToViewer(lesson.ideaArrow.startSquare, orientation);
  const ideaToCoords = squareToViewer(lesson.ideaArrow.endSquare, orientation);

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

  // Tightly crop around the sacrifice move while preserving 1.2 (6:5) aspect ratio.
  // Keeping viewW <= 5.2 guarantees crisp >=28px pieces on 360px 2-column mobile cards.
  const minX = Math.min(fromCoords.file, toCoords.file);
  const maxX = Math.max(fromCoords.file, toCoords.file);
  const minY = Math.min(fromCoords.rank, toCoords.rank);
  const maxY = Math.max(fromCoords.rank, toCoords.rank);

  const spanX = maxX - minX + 1;
  const spanY = maxY - minY + 1;

  // Bias slightly toward the idea arrow center when the move is short
  const coreCenterX =
    spanX <= 2
      ? (fromCoords.file + toCoords.file + 1) * 0.5 * 0.72 +
        (ideaFromCoords.file + ideaToCoords.file + 1) * 0.5 * 0.28
      : (minX + maxX + 1) * 0.5;
  const coreCenterY =
    spanY <= 2
      ? (fromCoords.rank + toCoords.rank + 1) * 0.5 * 0.72 +
        (ideaFromCoords.rank + ideaToCoords.rank + 1) * 0.5 * 0.28
      : (minY + maxY + 1) * 0.5;

  const desiredW = Math.max(4.4, Math.min(5.2, Math.max(spanX + 0.35, (spanY + 0.2) * 1.2)));
  const viewW = desiredW;
  const viewH = viewW / 1.2;

  const result: CachedSacBoard = {
    pieces,
    fromSq,
    toSq,
    fromCoords,
    toCoords,
    ideaFromCoords,
    ideaToCoords,
    ideaFromSq: lesson.ideaArrow.startSquare,
    viewX: clampWindow(coreCenterX, viewW),
    viewY: clampWindow(coreCenterY, viewH),
    viewW,
    viewH,
  };
  sacBoardCache.set(key, result);
  return result;
}

interface ArrowGeom {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  headPoints: string;
}

function buildArrow(
  from: { file: number; rank: number },
  to: { file: number; rank: number },
  shortenEnd = 18
): ArrowGeom | null {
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
  const p1x = tipX - ux * headLen + px * headW;
  const p1y = tipY - uy * headLen + py * headW;
  const p2x = tipX - ux * headLen - px * headW;
  const p2y = tipY - uy * headLen - py * headW;

  return {
    x1: x1 + ux * startOffset,
    y1: y1 + uy * startOffset,
    x2: shaftEndX,
    y2: shaftEndY,
    headPoints: `${tipX},${tipY} ${p1x},${p1y} ${p2x},${p2y}`,
  };
}

interface SacrificeMiniBoardProps {
  lesson: SacrificeLesson;
  className?: string;
  interactive?: boolean;
  externalAnimate?: boolean;
}

export const SacrificeMiniBoard: React.FC<SacrificeMiniBoardProps> = ({
  lesson,
  className = '',
  interactive = true,
  externalAnimate = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const cacheKey = `${lesson.id}:${lesson.steps[0]?.fen ?? ''}:${lesson.ideaArrow.startSquare}-${lesson.ideaArrow.endSquare}`;
  const [visible, setVisible] = useState(() => sacBoardCache.has(cacheKey));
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

  useEffect(() => {
    if (externalAnimate) {
      triggerAnimation();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalAnimate]);

  const board = useMemo(() => {
    if (!visible) return null;
    return computeSacrificeBoard(lesson);
  }, [visible, lesson]);

  const palette = THEME_PALETTE[lesson.theme];
  const redArrow = useMemo(
    () => (board ? buildArrow(board.fromCoords, board.toCoords, 16) : null),
    [board]
  );
  const greenArrow = useMemo(
    () => (board ? buildArrow(board.ideaFromCoords, board.ideaToCoords, 18) : null),
    [board]
  );

  const deltaX = board ? (board.toCoords.file - board.fromCoords.file) * 100 : 0;
  const deltaY = board ? (board.toCoords.rank - board.fromCoords.rank) * 100 : 0;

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
          aria-label={`Позиция жертвы: ${lesson.shortTitle}`}
        >
          {/* Board Squares */}
          {Array.from({ length: 64 }).map((_, idx) => {
            const rank = Math.floor(idx / 8);
            const file = idx % 8;
            const isLight = (file + rank) % 2 === 0;
            const isSacFrom =
              file === board.fromCoords.file && rank === board.fromCoords.rank;
            const isSacTo = file === board.toCoords.file && rank === board.toCoords.rank;

            let fill = isLight ? palette.light : palette.dark;
            if (isSacFrom) {
              fill = isLight ? '#F2DF60' : '#C9B338';
            } else if (isSacTo) {
              fill = isLight ? '#E09A8E' : '#8F463D';
            }

            return (
              <rect
                key={idx}
                x={file * 100}
                y={rank * 100}
                width={100}
                height={100}
                fill={fill}
              />
            );
          })}

          {/* Green idea follow-up arrow (under red sacrifice arrow) */}
          {greenArrow && (
            <g opacity={0.92} pointerEvents="none">
              <line
                x1={greenArrow.x1}
                y1={greenArrow.y1}
                x2={greenArrow.x2}
                y2={greenArrow.y2}
                stroke="#69C44B"
                strokeWidth={14}
                strokeLinecap="round"
              />
              <polygon points={greenArrow.headPoints} fill="#69C44B" />
            </g>
          )}

          {/* Red sacrifice arrow */}
          {redArrow && (
            <g opacity={0.96} pointerEvents="none">
              <line
                x1={redArrow.x1}
                y1={redArrow.y1}
                x2={redArrow.x2}
                y2={redArrow.y2}
                stroke="#E54842"
                strokeWidth={16}
                strokeLinecap="round"
              />
              <polygon points={redArrow.headPoints} fill="#E54842" />
            </g>
          )}

          {/* Non-sacrificed pieces (secondary/dimmed unless involved in idea or captured target) */}
          {board.pieces
            .filter((p) => p.square !== board.fromSq)
            .map((piece) => {
              const isInvolved =
                piece.square === board.toSq || piece.square === board.ideaFromSq;
              return (
                <g
                  key={`${piece.square}-${piece.color}${piece.type}`}
                  transform={`translate(${piece.file * 100}, ${piece.rank * 100})`}
                  opacity={isInvolved ? 1 : 0.35}
                >
                  <g transform="translate(50 50) scale(1.06) translate(-50 -50)">
                    <PieceGlyph type={piece.type} color={piece.color} />
                  </g>
                </g>
              );
            })}

          {/* Sacrificed piece rendered on top with smooth GPU transform animation along red arrow */}
          {board.pieces
            .filter((p) => p.square === board.fromSq)
            .map((piece) => (
              <g
                key={`sac-${piece.square}`}
                transform={`translate(${piece.file * 100}, ${piece.rank * 100})`}
              >
                <g
                  style={{
                    transform: animating
                      ? `translate(${deltaX}px, ${deltaY}px)`
                      : 'translate(0px, 0px)',
                    transition: 'transform 500ms cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                >
                  <g transform="translate(50 50) scale(1.1) translate(-50 -50)">
                    <PieceGlyph type={piece.type} color={piece.color} />
                  </g>
                </g>
              </g>
            ))}
        </svg>
      )}
    </div>
  );
};
