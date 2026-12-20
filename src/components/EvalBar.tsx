import React from 'react';
import type { EvalScore, PieceColor } from '../types/chess';
import { evalToWhiteWinProb, formatEval } from '../engine/classification';

interface EvalBarProps {
  score: EvalScore;
  orientation?: PieceColor;
  heightPx?: number;
  heightClass?: string;
}

export const EvalBar: React.FC<EvalBarProps> = React.memo(({
  score,
  orientation = 'w',
  heightPx,
  heightClass = 'h-full',
}) => {
  const whiteProb = evalToWhiteWinProb(score);
  const label = formatEval(score);
  const isWhiteAhead = score.mate !== null ? score.mate > 0 : score.cp >= 0;

  const whiteHeightPct = Math.max(4, Math.min(96, whiteProb));
  const whiteOnBottom = orientation === 'w';

  return (
    <div
      style={heightPx ? { height: `${heightPx}px` } : undefined}
      className={`relative w-5 sm:w-6 shrink-0 rounded-[3px] overflow-hidden bg-[#403D39] border border-[#3C3A37] select-none ${
        heightPx ? '' : heightClass
      }`}
      aria-label={`Оценка позиции: ${label}`}
    >
      {/* White portion — smooth 380ms transition */}
      <div
        className="absolute left-0 right-0 bg-[#FFFFFF]"
        style={{
          height: '100%',
          bottom: whiteOnBottom ? 0 : undefined,
          top: whiteOnBottom ? undefined : 0,
          transformOrigin: whiteOnBottom ? 'bottom center' : 'top center',
          transform: `scaleY(${whiteHeightPct / 100})`,
          transition: 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      />

      {/* Numeric score label */}
      <span
        className={`absolute inset-x-0 text-center font-mono text-[9px] font-bold tabular-nums leading-none px-0.5 transition-colors duration-300 ${
          whiteOnBottom
            ? isWhiteAhead
              ? 'bottom-1 text-[#262421]'
              : 'top-1 text-[#FFFFFF]'
            : isWhiteAhead
            ? 'top-1 text-[#262421]'
            : 'bottom-1 text-[#FFFFFF]'
        }`}
      >
        {label}
      </span>
    </div>
  );
});

EvalBar.displayName = 'EvalBar';
