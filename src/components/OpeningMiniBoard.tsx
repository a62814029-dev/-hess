import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import type { PieceColor } from '../types/chess';

interface MiniPiece {
  type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
  color: PieceColor;
  file: number; // 0..7 from viewer left
  rank: number; // 0..7 from viewer top
}

interface CachedBoard {
  pieces: MiniPiece[];
  lastFrom: { file: number; rank: number } | null;
  lastTo: { file: number; rank: number } | null;
}

const boardPositionCache = new Map<string, CachedBoard>();

function squareToViewerCoords(square: string, orientation: PieceColor): { file: number; rank: number } {
  const f = square.charCodeAt(0) - 97; // a=0..h=7
  const r = parseInt(square[1], 10) - 1; // 1=0..8=7
  if (orientation === 'w') {
    return { file: f, rank: 7 - r };
  }
  return { file: 7 - f, rank: r };
}

function computeOpeningBoard(
  cacheKey: string,
  movesSan: string[],
  orientation: PieceColor
): CachedBoard {
  const existing = boardPositionCache.get(cacheKey);
  if (existing) return existing;

  const chess = new Chess();
  const maxPlies = Math.min(8, movesSan.length);
  let lastFrom: { file: number; rank: number } | null = null;
  let lastTo: { file: number; rank: number } | null = null;

  for (let i = 0; i < maxPlies; i++) {
    try {
      const m = chess.move(movesSan[i]);
      if (m) {
        lastFrom = squareToViewerCoords(m.from, orientation);
        lastTo = squareToViewerCoords(m.to, orientation);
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
      });
    }
  }

  const result: CachedBoard = { pieces, lastFrom, lastTo };
  boardPositionCache.set(cacheKey, result);
  return result;
}

/** Crisp minimalist chess silhouettes rendered cleanly inside each 1x1 cell (viewBox 0 0 100 100). */
function PieceGlyph({ type, color }: { type: MiniPiece['type']; color: PieceColor }) {
  const fill = color === 'w' ? '#FFFFFF' : '#262421';
  const stroke = color === 'w' ? '#262421' : '#11100E';
  const accent = color === 'w' ? '#D6D4CC' : '#57534E';

  switch (type) {
    case 'p':
      return (
        <g stroke={stroke} strokeWidth="6" strokeLinejoin="round">
          <circle cx="50" cy="30" r="14" fill={fill} />
          <path d="M35 55 C35 46, 65 46, 65 55 L60 72 L73 84 L27 84 L40 72 Z" fill={fill} />
          <rect x="24" y="80" width="52" height="8" rx="4" fill={fill} />
        </g>
      );
    case 'r':
      return (
        <g stroke={stroke} strokeWidth="5.5" strokeLinejoin="round">
          <path d="M25 22 H35 V31 H44 V22 H56 V31 H65 V22 H75 V41 L66 47 V72 L76 80 V88 H24 V80 L34 72 V47 L25 41 Z" fill={fill} />
          <line x1="34" y1="47" x2="66" y2="47" stroke={accent} strokeWidth="4" />
        </g>
      );
    case 'n':
      return (
        <g stroke={stroke} strokeWidth="5.5" strokeLinejoin="round" strokeLinecap="round">
          <path d="M26 86 V78 L36 68 C34 57 38 48 45 43 L34 45 L26 39 C26 32 34 23 47 21 L52 14 L58 22 C70 27 74 44 70 68 L77 78 V86 Z" fill={fill} />
          <circle cx="43" cy="31" r="2.8" fill={stroke} stroke="none" />
        </g>
      );
    case 'b':
      return (
        <g stroke={stroke} strokeWidth="5.5" strokeLinejoin="round" strokeLinecap="round">
          <circle cx="50" cy="18" r="6" fill={fill} />
          <path d="M50 24 C36 33 31 49 38 66 L31 76 L26 86 H74 L69 76 L62 66 C69 49 64 33 50 24 Z" fill={fill} />
          <line x1="43" y1="44" x2="57" y2="56" stroke={color === 'w' ? '#262421' : '#BABABA'} strokeWidth="4.5" />
        </g>
      );
    case 'q':
      return (
        <g stroke={stroke} strokeWidth="5.5" strokeLinejoin="round" strokeLinecap="round">
          <path d="M18 32 L30 58 L39 24 L50 56 L61 24 L70 58 L82 32 L73 74 H27 Z" fill={fill} />
          <rect x="25" y="75" width="50" height="11" rx="4" fill={fill} />
          <circle cx="18" cy="27" r="4.5" fill={fill} />
          <circle cx="39" cy="19" r="4.5" fill={fill} />
          <circle cx="61" cy="19" r="4.5" fill={fill} />
          <circle cx="82" cy="27" r="4.5" fill={fill} />
        </g>
      );
    case 'k':
      return (
        <g stroke={stroke} strokeWidth="5.5" strokeLinejoin="round" strokeLinecap="round">
          <line x1="50" y1="11" x2="50" y2="28" stroke={stroke} strokeWidth="7" />
          <line x1="41" y1="19" x2="59" y2="19" stroke={stroke} strokeWidth="7" />
          <path d="M30 74 L22 46 C22 33 34 27 50 38 C66 27 78 33 78 46 L70 74 Z" fill={fill} />
          <rect x="25" y="75" width="50" height="11" rx="4" fill={fill} />
        </g>
      );
  }
}

interface OpeningMiniBoardProps {
  lessonId: string;
  movesSan: string[];
  orientation: PieceColor;
  className?: string;
}

export const OpeningMiniBoard: React.FC<OpeningMiniBoardProps> = ({
  lessonId,
  movesSan,
  orientation,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const cacheKey = `${lessonId}:${orientation}:${movesSan.slice(0, 8).join(',')}`;
  const [visible, setVisible] = useState(() => boardPositionCache.has(cacheKey));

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

  const board = useMemo(() => {
    if (!visible) return null;
    return computeOpeningBoard(cacheKey, movesSan, orientation);
  }, [visible, cacheKey, movesSan, orientation]);

  return (
    <div
      ref={containerRef}
      className={`relative w-full aspect-square overflow-hidden rounded-[6px] bg-[#2B2926] border border-[#3C3A37] ${className}`}
    >
      {!board ? (
        <div
          aria-hidden="true"
          className="h-full w-full grid grid-cols-4 grid-rows-4 animate-study-shimmer"
        >
          {Array.from({ length: 16 }).map((_, idx) => {
            const row = Math.floor(idx / 4);
            const col = idx % 4;
            const light = (row + col) % 2 === 0;
            return (
              <div
                key={idx}
                className={light ? 'bg-[#3C3A37]' : 'bg-[#2E2C29]'}
              />
            );
          })}
        </div>
      ) : (
        <svg
          viewBox="0 0 800 800"
          className="block h-full w-full select-none"
          role="img"
          aria-label="Позиция дебюта"
        >
          {/* 8x8 Board Squares */}
          {Array.from({ length: 64 }).map((_, idx) => {
            const rank = Math.floor(idx / 8);
            const file = idx % 8;
            const isLight = (file + rank) % 2 === 0;
            const isHighlighted =
              (board.lastFrom && board.lastFrom.file === file && board.lastFrom.rank === rank) ||
              (board.lastTo && board.lastTo.file === file && board.lastTo.rank === rank);
            const fill = isHighlighted
              ? isLight
                ? '#F6F669'
                : '#BACA44'
              : isLight
                ? '#EBECD0'
                : '#739552';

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

          {/* Pieces */}
          {board.pieces.map((piece, idx) => (
            <g
              key={`${piece.color}${piece.type}-${idx}`}
              transform={`translate(${piece.file * 100}, ${piece.rank * 100})`}
            >
              <PieceGlyph type={piece.type} color={piece.color} />
            </g>
          ))}
        </svg>
      )}
    </div>
  );
};
