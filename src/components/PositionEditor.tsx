import React, { useEffect, useState } from 'react';
import { defaultPieces } from 'react-chessboard';
import {
  RotateCcw,
  Trash2,
  FlipVertical2,
  Eraser,
  AlertTriangle,
  Check,
} from 'lucide-react';
import { BOARD_THEMES, useBoardSettings } from '../contexts/BoardSettingsContext';
import {
  BoardMap,
  FILES,
  PieceCode,
  SideColor,
  getStandardStartBoard,
  parseFenToBoard,
} from '../utils/positionValidation';

const WHITE_PALETTE: { code: PieceCode; label: string }[] = [
  { code: 'wK', label: 'Белый король' },
  { code: 'wQ', label: 'Белый ферзь' },
  { code: 'wR', label: 'Белая ладья' },
  { code: 'wB', label: 'Белый слон' },
  { code: 'wN', label: 'Белый конь' },
  { code: 'wP', label: 'Белая пешка' },
];

const BLACK_PALETTE: { code: PieceCode; label: string }[] = [
  { code: 'bK', label: 'Чёрный король' },
  { code: 'bQ', label: 'Чёрный ферзь' },
  { code: 'bR', label: 'Чёрная ладья' },
  { code: 'bB', label: 'Чёрный слон' },
  { code: 'bN', label: 'Чёрный конь' },
  { code: 'bP', label: 'Чёрная пешка' },
];

type Tool = PieceCode | 'erase';

function renderPieceSvg(code: PieceCode) {
  const renderer = defaultPieces[code];
  return renderer ? renderer({ svgStyle: { width: '100%', height: '100%' } }) : null;
}

export interface PositionEditorBoardProps {
  board: BoardMap;
  orientation: 'white' | 'black';
  selectedTool: Tool;
  onBoardChange: (next: BoardMap) => void;
  size: number;
  showCoordinates?: boolean;
}

/**
 * Pure interactive 8x8 editing board. Allows placing the active palette piece,
 * toggling off the same piece, erasing via eraser tool or right-click, and
 * dragging existing pieces across squares on desktop.
 */
export const PositionEditorBoard: React.FC<PositionEditorBoardProps> = ({
  board,
  orientation,
  selectedTool,
  onBoardChange,
  size,
  showCoordinates = true,
}) => {
  const { boardTheme, showCoordinates: settingsShowCoords } = useBoardSettings();
  const theme = BOARD_THEMES[boardTheme] ?? BOARD_THEMES.knightly;
  const effectiveShowCoords = showCoordinates && settingsShowCoords;
  const [dragFrom, setDragFrom] = useState<string | null>(null);
  const [hoverSq, setHoverSq] = useState<string | null>(null);

  const rankOrder = orientation === 'white' ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const fileOrder = orientation === 'white' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];

  const handleSquareClick = (sq: string) => {
    const next = { ...board };
    if (selectedTool === 'erase') {
      if (next[sq]) {
        delete next[sq];
        onBoardChange(next);
      }
      return;
    }

    // Clicking a square that already holds the exact same piece removes it
    if (next[sq] === selectedTool) {
      delete next[sq];
    } else {
      next[sq] = selectedTool;
    }
    onBoardChange(next);
  };

  const handleContextMenu = (e: React.MouseEvent, sq: string) => {
    e.preventDefault();
    if (!board[sq]) return;
    const next = { ...board };
    delete next[sq];
    onBoardChange(next);
  };

  const handleDragStart = (e: React.DragEvent, sq: string) => {
    if (!board[sq]) {
      e.preventDefault();
      return;
    }
    setDragFrom(sq);
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', sq);
    } catch {
      // Ignore in restricted environments
    }
  };

  const handleDrop = (e: React.DragEvent, targetSq: string) => {
    e.preventDefault();
    const fromSq = dragFrom || e.dataTransfer.getData('text/plain');
    setDragFrom(null);
    setHoverSq(null);
    if (!fromSq || fromSq === targetSq || !board[fromSq]) return;
    const next = { ...board };
    next[targetSq] = next[fromSq];
    delete next[fromSq];
    onBoardChange(next);
  };

  const cellSize = Math.floor(size / 8);
  const actualSize = cellSize * 8;

  return (
    <div
      className="select-none rounded-xl overflow-hidden shadow-lg border border-black/25 bg-[#1b1a17]"
      style={{ width: actualSize, height: actualSize }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
        {rankOrder.map((r, rIdx) =>
          fileOrder.map((f, fIdx) => {
            const sq = `${FILES[f]}${r + 1}`;
            const isLight = (f + r) % 2 === 1;
            const piece = board[sq];
            const isHover = hoverSq === sq && dragFrom !== null;
            const bgColor = isLight ? theme.light : theme.dark;
            const coordColor = isLight ? theme.dark : theme.light;
            const showRankLabel = effectiveShowCoords && fIdx === 0;
            const showFileLabel = effectiveShowCoords && rIdx === 7;

            return (
              <button
                key={sq}
                type="button"
                aria-label={`Поле ${sq}`}
                onClick={() => handleSquareClick(sq)}
                onContextMenu={(e) => handleContextMenu(e, sq)}
                onDragOver={(e) => {
                  if (dragFrom) {
                    e.preventDefault();
                    setHoverSq(sq);
                  }
                }}
                onDragLeave={() => {
                  if (hoverSq === sq) setHoverSq(null);
                }}
                onDrop={(e) => handleDrop(e, sq)}
                className="relative flex items-center justify-center p-0 m-0 border-0 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-400 cursor-pointer touch-manipulation"
                style={{
                  backgroundColor: bgColor,
                  boxShadow: isHover ? 'inset 0 0 0 3px rgba(245, 158, 11, 0.9)' : undefined,
                }}
              >
                {showRankLabel && (
                  <span
                    className="pointer-events-none absolute top-[2px] left-[3px] text-[9px] sm:text-[10px] font-bold leading-none opacity-85"
                    style={{ color: coordColor }}
                  >
                    {r + 1}
                  </span>
                )}
                {showFileLabel && (
                  <span
                    className="pointer-events-none absolute bottom-[2px] right-[3px] text-[9px] sm:text-[10px] font-bold leading-none opacity-85"
                    style={{ color: coordColor }}
                  >
                    {FILES[f]}
                  </span>
                )}
                {piece && (
                  <div
                    draggable
                    onDragStart={(e) => handleDragStart(e, sq)}
                    onDragEnd={() => {
                      setDragFrom(null);
                      setHoverSq(null);
                    }}
                    className={`w-[88%] h-[88%] flex items-center justify-center transition-transform ${
                      dragFrom === sq ? 'opacity-40 scale-95' : 'hover:scale-105'
                    }`}
                  >
                    {renderPieceSvg(piece)}
                  </div>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};

export interface PositionEditorControlsProps {
  board: BoardMap;
  turn: SideColor;
  orientation: 'white' | 'black';
  selectedTool: Tool;
  fen: string;
  validationError: string | null;
  onSelectTool: (tool: Tool) => void;
  onBoardChange: (next: BoardMap, meta?: { turn?: SideColor; castling?: string; enPassant?: string; halfMove?: number; fullMove?: number }) => void;
  onTurnChange: (turn: SideColor) => void;
  onOrientationChange: (orientation: 'white' | 'black') => void;
  compact?: boolean;
}

export const PositionEditorControls: React.FC<PositionEditorControlsProps> = ({
  board,
  turn,
  orientation,
  selectedTool,
  fen,
  validationError,
  onSelectTool,
  onBoardChange,
  onTurnChange,
  onOrientationChange,
  compact = false,
}) => {
  const [fenInput, setFenInput] = useState(fen);
  const [fenParseError, setFenParseError] = useState<string | null>(null);
  const [fenAppliedFlash, setFenAppliedFlash] = useState(false);

  // Sync text input when board/turn changes via clicks or buttons
  useEffect(() => {
    setFenInput(fen);
    setFenParseError(null);
  }, [fen]);

  const applyFen = () => {
    const parsed = parseFenToBoard(fenInput);
    if (!parsed.ok) {
      setFenParseError(parsed.error);
      return;
    }
    setFenParseError(null);
    onBoardChange(parsed.board, {
      turn: parsed.turn,
      castling: parsed.castling,
      enPassant: parsed.enPassant,
      halfMove: parsed.halfMove,
      fullMove: parsed.fullMove,
    });
    if (parsed.turn !== turn) {
      onTurnChange(parsed.turn);
    }
    setFenAppliedFlash(true);
    window.setTimeout(() => setFenAppliedFlash(false), 1200);
  };

  const handleClear = () => {
    setFenParseError(null);
    onBoardChange({}, { castling: '-', enPassant: '-', halfMove: 0, fullMove: 1 });
  };

  const handleStartPosition = () => {
    setFenParseError(null);
    onBoardChange(getStandardStartBoard(), {
      turn: 'w',
      castling: 'KQkq',
      enPassant: '-',
      halfMove: 0,
      fullMove: 1,
    });
    onTurnChange('w');
  };

  const btnSize = compact ? 'h-9 w-9' : 'h-10 w-10';

  const renderPaletteRow = (items: { code: PieceCode; label: string }[]) => (
    <div className="grid grid-cols-6 gap-1">
      {items.map(({ code, label }) => {
        const active = selectedTool === code;
        return (
          <button
            key={code}
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={active}
            onClick={() => onSelectTool(code)}
            className={`${btnSize} w-full rounded-lg border flex items-center justify-center p-0.5 transition-all cursor-pointer ${
              active
                ? 'bg-emerald-500/20 border-emerald-400 shadow-[0_0_0_1px_rgba(52,211,153,0.5)] scale-[1.03]'
                : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] hover:border-amber-400/50 hover:bg-[var(--bg-hover)]'
            }`}
          >
            <div className="w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center">
              {renderPieceSvg(code)}
            </div>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className={compact ? 'space-y-2.5' : 'space-y-3'}>
      {/* Piece palette */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Фигуры
          </span>
          <button
            type="button"
            onClick={() => onSelectTool('erase')}
            aria-pressed={selectedTool === 'erase'}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
              selectedTool === 'erase'
                ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Eraser className="w-3.5 h-3.5" />
            Ластик
          </button>
        </div>
        {renderPaletteRow(WHITE_PALETTE)}
        {renderPaletteRow(BLACK_PALETTE)}
      </div>

      {/* Turn to move */}
      <div className="space-y-1">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
          Чей ход
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          {([
            { id: 'w' as SideColor, label: 'Ход белых', dot: 'bg-[#f4f1ea] border border-black/30' },
            { id: 'b' as SideColor, label: 'Ход чёрных', dot: 'bg-[#2a2723] border border-white/25' },
          ]).map((opt) => {
            const active = turn === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onTurnChange(opt.id)}
                className={`flex items-center justify-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--text-primary)]'
                    : 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span className={`w-3 h-3 rounded-full shrink-0 ${opt.dot}`} />
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Action toolbar */}
      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={handleClear}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] px-2 py-1.5 text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Очистить</span>
        </button>
        <button
          type="button"
          onClick={handleStartPosition}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] px-2 py-1.5 text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Начальная позиция</span>
        </button>
        <button
          type="button"
          onClick={() => onOrientationChange(orientation === 'white' ? 'black' : 'white')}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] px-2 py-1.5 text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
        >
          <FlipVertical2 className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Перевернуть</span>
        </button>
      </div>

      {/* FEN input */}
      <div className="space-y-1">
        <label className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)] block">
          FEN
        </label>
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={fenInput}
            onChange={(e) => {
              setFenInput(e.target.value);
              if (fenParseError) setFenParseError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                applyFen();
              }
            }}
            placeholder="Вставьте строку FEN..."
            spellCheck={false}
            autoComplete="off"
            className="flex-1 min-w-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 text-[11px] font-mono text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
          />
          <button
            type="button"
            onClick={applyFen}
            className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            {fenAppliedFlash ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                Ок
              </>
            ) : (
              'Применить'
            )}
          </button>
        </div>
        {fenParseError && (
          <p className="text-[11px] text-rose-300 leading-snug">{fenParseError}</p>
        )}
      </div>

      {/* Live validation banner */}
      {validationError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/12 px-2.5 py-2 text-[11px] leading-snug text-rose-200"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
          <span>{validationError}</span>
        </div>
      )}

      {!compact && (
        <p className="text-[10.5px] text-[var(--text-muted)] leading-snug">
          Нажимайте на поля, чтобы ставить или убирать фигуры. Правый клик — удалить, перетаскивание — переставить.
          Количество фигур на доске: {Object.keys(board).length}.
        </p>
      )}
    </div>
  );
};

export type { Tool as PositionEditorTool };
