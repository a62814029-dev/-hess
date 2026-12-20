import React, { useEffect } from 'react';
import {
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  CornerDownLeft,
} from 'lucide-react';

interface MoveNavBarProps {
  currentPly: number; // 0 = start position, 1..totalPlies
  totalPlies: number;
  onJumpToPly: (ply: number) => void;
  showReturnButton?: boolean;
  onReturnToLive?: () => void;
  enableKeyboard?: boolean;
  compact?: boolean;
}

export const MoveNavBar: React.FC<MoveNavBarProps> = React.memo(({
  currentPly,
  totalPlies,
  onJumpToPly,
  showReturnButton = false,
  onReturnToLive,
  enableKeyboard = true,
  compact = false,
}) => {
  const isAtStart = currentPly <= 0;
  const isAtEnd = currentPly >= totalPlies;
  const isReviewingPast = totalPlies > 0 && currentPly < totalPlies;

  useEffect(() => {
    if (!enableKeyboard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (currentPly > 0) onJumpToPly(currentPly - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (currentPly < totalPlies) onJumpToPly(currentPly + 1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        onJumpToPly(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        onJumpToPly(totalPlies);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enableKeyboard, currentPly, totalPlies, onJumpToPly]);

  const btnCls =
    'btn-chess-secondary flex items-center justify-center rounded-[5px] text-[#BABABA] hover:text-[#FFFFFF] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer ' +
    (compact ? 'h-8 w-9' : 'h-8 w-10');

  return (
    <div className="flex items-center justify-between gap-2 flex-wrap">
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onJumpToPly(0)}
          disabled={isAtStart}
          title="В начало (Home)"
          aria-label="В начало"
          className={btnCls}
        >
          <ChevronFirst className="w-4 h-4" strokeWidth={1.75} />
        </button>
        <button
          type="button"
          onClick={() => onJumpToPly(Math.max(0, currentPly - 1))}
          disabled={isAtStart}
          title="Ход назад"
          aria-label="Ход назад"
          className={btnCls}
        >
          <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
        </button>
        <span className="min-w-[44px] text-center font-mono text-[11px] tabular-nums text-[#BABABA] select-none">
          {currentPly}/{totalPlies}
        </span>
        <button
          type="button"
          onClick={() => onJumpToPly(Math.min(totalPlies, currentPly + 1))}
          disabled={isAtEnd}
          title="Ход вперёд"
          aria-label="Ход вперёд"
          className={btnCls}
        >
          <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
        </button>
        <button
          type="button"
          onClick={() => onJumpToPly(totalPlies)}
          disabled={isAtEnd}
          title="В конец (End)"
          aria-label="В конец"
          className={btnCls}
        >
          <ChevronLast className="w-4 h-4" strokeWidth={1.75} />
        </button>
      </div>

      {isReviewingPast && (
        <div className="flex items-center gap-2 ml-auto">
          <span className="text-[11px] font-medium text-[#BABABA] whitespace-nowrap">
            Просмотр партии
          </span>
          {showReturnButton && onReturnToLive && (
            <button
              type="button"
              onClick={onReturnToLive}
              className="btn-chess-primary inline-flex items-center gap-1 rounded-[5px] px-2.5 py-1 text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              <CornerDownLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
              В игру
            </button>
          )}
        </div>
      )}
    </div>
  );
});

MoveNavBar.displayName = 'MoveNavBar';
