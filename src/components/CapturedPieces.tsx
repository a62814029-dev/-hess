import React from 'react';
import { getCapturedPieces } from '../engine/classification';
import type { PieceColor } from '../types/chess';

const WHITE_GLYPHS: Record<string, string> = {
  q: '♕',
  r: '♖',
  b: '♗',
  n: '♘',
  p: '♙',
};

const BLACK_GLYPHS: Record<string, string> = {
  q: '♛',
  r: '♜',
  b: '♝',
  n: '♞',
  p: '♟',
};

interface CapturedPiecesProps {
  fen: string;
  side: PieceColor; // whose player strip this is (shows pieces they captured)
}

export const CapturedPieces: React.FC<CapturedPiecesProps> = ({ fen, side }) => {
  const { capturedByWhite, capturedByBlack, advantage } = getCapturedPieces(fen);
  const pieces = side === 'w' ? capturedByWhite : capturedByBlack;
  const glyphs = side === 'w' ? BLACK_GLYPHS : WHITE_GLYPHS;
  const myAdv = side === 'w' ? advantage : -advantage;

  return (
    <div className="flex items-center gap-1 min-h-[14px] text-[12px] leading-none text-[#BABABA]">
      <div className="flex items-center flex-wrap">
        {pieces.map((p, idx) => (
          <span key={`${p}-${idx}`} className="-mr-0.5 opacity-90" aria-hidden="true">
            {glyphs[p]}
          </span>
        ))}
      </div>
      {myAdv > 0 && (
        <span className="ml-1 font-mono text-[10px] font-semibold tabular-nums text-[#FFFFFF]">
          +{myAdv}
        </span>
      )}
    </div>
  );
};
