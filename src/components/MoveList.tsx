import React, { useEffect, useMemo, useRef } from 'react';
import type { AnalyzedMove } from '../types/chess';
import { CheckmateBadge, ClassificationBadge } from './ClassificationUI';

interface MoveListProps {
  moves: AnalyzedMove[];
  activePly: number | null; // 0 = start, 1..N = half-move ply currently viewed
  onSelectPly?: (ply: number) => void;
  variant?: 'vertical' | 'horizontal';
  className?: string;
  maxHeightClass?: string;
}

export const MoveList: React.FC<MoveListProps> = React.memo(({
  moves,
  activePly,
  onSelectPly,
  variant = 'vertical',
  className = '',
  maxHeightClass = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const activeRef = useRef<HTMLButtonElement | null>(null);

  // Scroll ONLY the internal list container (containerRef) — NEVER scrollIntoView or window scroll
  useEffect(() => {
    const container = containerRef.current;
    const el = activeRef.current;
    if (!container || !el) return;

    if (variant === 'horizontal') {
      const targetLeft = el.offsetLeft - container.clientWidth / 2 + el.clientWidth / 2;
      container.scrollLeft = Math.max(0, targetLeft);
      return;
    }

    const elTop = el.offsetTop;
    const elBottom = elTop + el.offsetHeight;
    const viewTop = container.scrollTop;
    const viewBottom = viewTop + container.clientHeight;
    if (elTop < viewTop) {
      container.scrollTop = elTop;
    } else if (elBottom > viewBottom) {
      container.scrollTop = elBottom - container.clientHeight;
    }
  }, [activePly, moves.length, variant]);

  const rows = useMemo(() => {
    const grouped: Array<{ moveNumber: number; white?: AnalyzedMove; black?: AnalyzedMove }> = [];
    for (const m of moves) {
      let row = grouped.find((r) => r.moveNumber === m.moveNumber);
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
        className={`relative flex h-[34px] w-full items-center gap-1 overflow-x-auto overflow-y-hidden whitespace-nowrap rounded-[5px] bg-[#262421] border border-[#3C3A37] px-1.5 overscroll-contain shrink-0 ${className}`}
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
                ref={active ? activeRef : null}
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

  if (rows.length === 0) {
    return (
      <div className="py-4 text-center text-xs text-[#BABABA]">
        Ходов пока нет
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`relative overflow-y-auto overscroll-contain ${maxHeightClass} ${className}`}
    >
      <div className="divide-y divide-[#3C3A37]/40">
        {rows.map((row) => (
          <div
            key={row.moveNumber}
            className="grid grid-cols-[2rem_1fr_1fr] items-center gap-0.5 px-1.5 py-[3px] odd:bg-[#2B2926]/80"
          >
            <span className="font-mono text-[11px] tabular-nums text-[#BABABA] pl-1 select-none">
              {row.moveNumber}.
            </span>

            {row.white ? (
              <button
                ref={activePly === row.white.ply ? activeRef : null}
                type="button"
                onClick={() => onSelectPly?.(row.white!.ply)}
                className={`flex items-center gap-1.5 rounded-[4px] px-1.5 py-[3px] text-left text-[12.5px] font-medium transition-colors cursor-pointer ${
                  activePly === row.white.ply
                    ? 'bg-[#4B4844] text-[#FFFFFF] font-bold shadow-[inset_0_-2px_0_#81B64C]'
                    : 'text-[#FFFFFF] hover:bg-[#3C3A37]/70'
                }`}
              >
                <span className="truncate">{row.white.san}</span>
                {row.white.san.endsWith('#') ? (
                  <CheckmateBadge size="xs" />
                ) : (
                  row.white.classification && (
                    <ClassificationBadge classification={row.white.classification} size="xs" />
                  )
                )}
              </button>
            ) : (
              <span />
            )}

            {row.black ? (
              <button
                ref={activePly === row.black.ply ? activeRef : null}
                type="button"
                onClick={() => onSelectPly?.(row.black!.ply)}
                className={`flex items-center gap-1.5 rounded-[4px] px-1.5 py-[3px] text-left text-[12.5px] font-medium transition-colors cursor-pointer ${
                  activePly === row.black.ply
                    ? 'bg-[#4B4844] text-[#FFFFFF] font-bold shadow-[inset_0_-2px_0_#81B64C]'
                    : 'text-[#FFFFFF] hover:bg-[#3C3A37]/70'
                }`}
              >
                <span className="truncate">{row.black.san}</span>
                {row.black.san.endsWith('#') ? (
                  <CheckmateBadge size="xs" />
                ) : (
                  row.black.classification && (
                    <ClassificationBadge classification={row.black.classification} size="xs" />
                  )
                )}
              </button>
            ) : (
              <span />
            )}
          </div>
        ))}
      </div>
    </div>
  );
});

MoveList.displayName = 'MoveList';
