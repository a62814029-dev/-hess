import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import type { AnalyzedMove, MoveClassificationId } from '../types/chess';
import { CheckmateBadge, ClassificationBadge } from './ClassificationUI';

interface MoveListProps {
  moves: AnalyzedMove[];
  activePly: number | null; // 0 = start, 1..N = half-move ply currently viewed
  onSelectPly?: (ply: number) => void;
  variant?: 'vertical' | 'horizontal';
  className?: string;
  maxHeightClass?: string;
}

interface MoveRowProps {
  moveNumber: number;
  whitePly?: number;
  whiteSan?: string;
  whiteClassification?: MoveClassificationId;
  whiteActive: boolean;
  blackPly?: number;
  blackSan?: string;
  blackClassification?: MoveClassificationId;
  blackActive: boolean;
  onSelectPly?: (ply: number) => void;
  registerBtnRef: (ply: number, el: HTMLButtonElement | null) => void;
}

const MoveRow: React.FC<MoveRowProps> = React.memo(({
  moveNumber,
  whitePly,
  whiteSan,
  whiteClassification,
  whiteActive,
  blackPly,
  blackSan,
  blackClassification,
  blackActive,
  onSelectPly,
  registerBtnRef,
}) => {
  return (
    <div className="grid grid-cols-[2rem_1fr_1fr] items-center gap-0.5 px-1.5 py-[3px] odd:bg-[#2B2926]/80">
      <span className="font-mono text-[11px] tabular-nums text-[#BABABA] pl-1 select-none">
        {moveNumber}.
      </span>

      {whitePly !== undefined && whiteSan !== undefined ? (
        <button
          ref={(el) => registerBtnRef(whitePly, el)}
          type="button"
          onClick={() => onSelectPly?.(whitePly)}
          className={`flex items-center gap-1.5 rounded-[4px] px-1.5 py-[3px] text-left text-[12.5px] font-medium transition-colors cursor-pointer ${
            whiteActive
              ? 'bg-[#4B4844] text-[#FFFFFF] font-bold shadow-[inset_0_-2px_0_#81B64C]'
              : 'text-[#FFFFFF] hover:bg-[#3C3A37]/70'
          }`}
        >
          <span className="truncate">{whiteSan}</span>
          {whiteSan.endsWith('#') ? (
            <CheckmateBadge size="xs" />
          ) : (
            whiteClassification && (
              <ClassificationBadge classification={whiteClassification} size="xs" />
            )
          )}
        </button>
      ) : (
        <span />
      )}

      {blackPly !== undefined && blackSan !== undefined ? (
        <button
          ref={(el) => registerBtnRef(blackPly, el)}
          type="button"
          onClick={() => onSelectPly?.(blackPly)}
          className={`flex items-center gap-1.5 rounded-[4px] px-1.5 py-[3px] text-left text-[12.5px] font-medium transition-colors cursor-pointer ${
            blackActive
              ? 'bg-[#4B4844] text-[#FFFFFF] font-bold shadow-[inset_0_-2px_0_#81B64C]'
              : 'text-[#FFFFFF] hover:bg-[#3C3A37]/70'
          }`}
        >
          <span className="truncate">{blackSan}</span>
          {blackSan.endsWith('#') ? (
            <CheckmateBadge size="xs" />
          ) : (
            blackClassification && (
              <ClassificationBadge classification={blackClassification} size="xs" />
            )
          )}
        </button>
      ) : (
        <span />
      )}
    </div>
  );
});

MoveRow.displayName = 'MoveRow';

const BOTTOM_THRESHOLD_PX = 40;

export const MoveList: React.FC<MoveListProps> = React.memo(({
  moves,
  activePly,
  onSelectPly,
  variant = 'vertical',
  className = '',
  maxHeightClass = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const btnRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const isAtBottomRef = useRef<boolean>(true);
  const prevMovesLenRef = useRef<number>(moves.length);
  const prevActivePlyRef = useRef<number | null>(activePly);
  const [showJumpToBottom, setShowJumpToBottom] = useState(false);

  const registerBtnRef = useCallback((ply: number, el: HTMLButtonElement | null) => {
    if (el) {
      btnRefs.current.set(ply, el);
    } else {
      btnRefs.current.delete(ply);
    }
  }, []);

  const handleScroll = useCallback(() => {
    if (variant !== 'vertical') return;
    const container = containerRef.current;
    if (!container) return;
    const distFromBottom = container.scrollHeight - container.scrollTop - container.clientHeight;
    const atBottom = distFromBottom <= BOTTOM_THRESHOLD_PX;
    isAtBottomRef.current = atBottom;
    if (atBottom) {
      setShowJumpToBottom((prev) => (prev ? false : prev));
    }
  }, [variant]);

  const handleJumpToBottom = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    isAtBottomRef.current = true;
    setShowJumpToBottom(false);
    container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
  }, []);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (variant !== 'vertical') return;
      const container = containerRef.current;
      if (!container) return;
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        container.scrollBy({ top: -56, behavior: 'smooth' });
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        container.scrollBy({ top: 56, behavior: 'smooth' });
      }
    },
    [variant]
  );

  // Scroll ONLY the internal list container (containerRef) — NEVER scrollIntoView or window scroll
  useEffect(() => {
    const container = containerRef.current;
    const prevLen = prevMovesLenRef.current;
    const prevPly = prevActivePlyRef.current;
    const lenDelta = moves.length - prevLen;
    const lenChanged = lenDelta !== 0;

    prevMovesLenRef.current = moves.length;
    prevActivePlyRef.current = activePly;

    if (!container) return;

    if (variant === 'horizontal') {
      const el = activePly !== null ? btnRefs.current.get(activePly) : undefined;
      if (!el) return;
      const targetLeft = el.offsetLeft - container.clientWidth / 2 + el.clientWidth / 2;
      container.scrollLeft = Math.max(0, targetLeft);
      return;
    }

    if (moves.length === 0) {
      isAtBottomRef.current = true;
      setShowJumpToBottom(false);
      return;
    }

    // New move(s) appended during live play/analysis
    if (lenDelta > 0 && lenDelta <= 2) {
      if (isAtBottomRef.current) {
        setShowJumpToBottom(false);
        requestAnimationFrame(() => {
          const c = containerRef.current;
          if (c) c.scrollTo({ top: c.scrollHeight });
        });
      } else {
        setShowJumpToBottom(true);
      }
      return;
    }

    // Move selection / arrow navigation (only scroll minimally if selected item is outside viewport)
    if ((!lenChanged || lenDelta > 2) && activePly !== prevPly && activePly !== null && activePly > 0) {
      const el = btnRefs.current.get(activePly);
      if (!el) return;
      const elTop = el.offsetTop;
      const elBottom = elTop + el.offsetHeight;
      const viewTop = container.scrollTop;
      const viewBottom = viewTop + container.clientHeight;
      if (elTop < viewTop) {
        container.scrollTo({ top: elTop });
      } else if (elBottom > viewBottom) {
        container.scrollTo({ top: Math.max(0, elBottom - container.clientHeight + 12) });
      }
    }
  }, [activePly, moves.length, variant]);

  const rows = useMemo(() => {
    const grouped: Array<{ moveNumber: number; white?: AnalyzedMove; black?: AnalyzedMove }> = [];
    for (const m of moves) {
      const last = grouped[grouped.length - 1];
      let row = last && last.moveNumber === m.moveNumber ? last : grouped.find((r) => r.moveNumber === m.moveNumber);
      if (!row) {
        row = { moveNumber: m.moveNumber };
        grouped.push(row);
      }
      if (m.color === 'w') row.white = m;
      else row.black = m;
    }
    return grouped;
  }, [moves]);

  if (variant === 'horizontal') {
    return (
      <div
        ref={containerRef}
        style={{ overscrollBehavior: 'contain', touchAction: 'pan-x', WebkitOverflowScrolling: 'touch' }}
        className={`relative flex h-[34px] w-full items-center gap-1 overflow-x-auto overflow-y-hidden whitespace-nowrap rounded-[5px] bg-[#262421] border border-[#3C3A37] px-1.5 shrink-0 ${className}`}
      >
        {moves.length === 0 ? (
          <span className="px-1 text-[14px] text-[#BABABA]">Ходов пока нет</span>
        ) : (
          moves.map((m) => {
            const active = activePly === m.ply;
            const showNumber = m.color === 'w' || m.ply === 1;
            const numPrefix = m.color === 'w' ? `${m.moveNumber}.` : `${m.moveNumber}…`;
            return (
              <button
                key={m.ply}
                ref={(el) => registerBtnRef(m.ply, el)}
                type="button"
                onClick={() => onSelectPly?.(m.ply)}
                className={`inline-flex h-[28px] shrink-0 items-center gap-1 rounded-[4px] px-2 text-[14px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#4B4844] text-[#FFFFFF] font-bold shadow-[inset_0_-2px_0_#81B64C]'
                    : 'text-[#FFFFFF] active:bg-[#3C3A37]'
                }`}
              >
                {showNumber && (
                  <span className="font-mono text-[13px] tabular-nums text-[#BABABA]">
                    {numPrefix}
                  </span>
                )}
                <span>{m.san}</span>
                {m.san.endsWith('#') ? (
                  <CheckmateBadge size="xs" />
                ) : (
                  m.classification && (
                    <ClassificationBadge classification={m.classification} size="xs" />
                  )
                )}
              </button>
            );
          })
        )}
      </div>
    );
  }

  return (
    <div
      style={{ flex: '1 1 0', minHeight: 0 }}
      className={`relative flex flex-col overflow-hidden ${maxHeightClass} ${className}`}
    >
      <div
        ref={containerRef}
        onScroll={handleScroll}
        onKeyDown={handleKeyDown}
        tabIndex={0}
        style={{
          flex: '1 1 0',
          minHeight: 0,
          overscrollBehavior: 'contain',
          touchAction: 'pan-y',
          WebkitOverflowScrolling: 'touch',
        }}
        className="move-list-scroll pb-4 focus:outline-none"
      >
        {rows.length === 0 ? (
          <div className="py-4 text-center text-xs text-[#BABABA]">
            Ходов пока нет
          </div>
        ) : (
          <div className="divide-y divide-[#3C3A37]/40">
            {rows.map((row) => (
              <MoveRow
                key={row.moveNumber}
                moveNumber={row.moveNumber}
                whitePly={row.white?.ply}
                whiteSan={row.white?.san}
                whiteClassification={row.white?.classification}
                whiteActive={Boolean(row.white && activePly === row.white.ply)}
                blackPly={row.black?.ply}
                blackSan={row.black?.san}
                blackClassification={row.black?.classification}
                blackActive={Boolean(row.black && activePly === row.black.ply)}
                onSelectPly={onSelectPly}
                registerBtnRef={registerBtnRef}
              />
            ))}
          </div>
        )}
      </div>

      {showJumpToBottom && (
        <button
          type="button"
          onClick={handleJumpToBottom}
          className="absolute bottom-2 left-1/2 -translate-x-1/2 z-10 inline-flex items-center gap-1 rounded-full bg-[#3C3A37] hover:bg-[#4B4844] border border-[#81B64C]/70 px-3 py-1 text-[11px] font-bold text-[#FFFFFF] shadow-[0_4px_14px_rgba(0,0,0,0.5)] cursor-pointer transition-colors whitespace-nowrap"
        >
          <ArrowDown className="w-3 h-3 text-[#81B64C]" strokeWidth={2.25} />
          К последнему ходу
        </button>
      )}
    </div>
  );
});

MoveList.displayName = 'MoveList';
