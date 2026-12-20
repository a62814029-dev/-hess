import React, { useEffect, useMemo, useRef } from 'react';
import type { AnalyzedMove } from '../types/chess';
import { CheckmateBadge, ClassificationBadge } from './ClassificationUI';

interface MoveListProps {
  moves: AnalyzedMove[];
  activePly: number | null; // 0 = start, 1..N = half-move ply currently viewed
  onSelectPly?: (ply: number) => void;
  className?: string;
  maxHeightClass?: string;
}

export const MoveList: React.FC<MoveListProps> = React.memo(({
  moves,
  activePly,
  onSelectPly,
  className = '',
  maxHeightClass = '',
}) => {
  const activeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [activePly, moves.length]);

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

  if (rows.length === 0) {
    return (
      <div className="py-4 text-center text-xs text-[#BABABA]">
        Ходов пока нет
      </div>
    );
  }

  return (
    <div className={`overflow-y-auto ${maxHeightClass} ${className}`}>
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
