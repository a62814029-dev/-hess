import React from 'react';
import type { MoveClassificationId, PieceColor } from '../types/chess';
import { hexToRgba, MOVE_CLASSIFICATIONS } from '../engine/classification';

interface ClassificationBadgeProps {
  classification: MoveClassificationId;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'board';
  className?: string;
}

const SYMBOL_COLOR = '#FFFFFF';

function renderSvgGlyph(id: MoveClassificationId) {
  switch (id) {
    case 'brilliant': // !!
      return (
        <g fill={SYMBOL_COLOR}>
          {/* Left exclamation */}
          <rect x="9.6" y="7" width="4.2" height="11.2" rx="1.2" />
          <circle cx="11.7" cy="22.8" r="2.2" />
          {/* Right exclamation */}
          <rect x="18.2" y="7" width="4.2" height="11.2" rx="1.2" />
          <circle cx="20.3" cy="22.8" r="2.2" />
        </g>
      );
    case 'great': // !
      return (
        <g fill={SYMBOL_COLOR}>
          <rect x="13.7" y="6.8" width="4.6" height="11.6" rx="1.3" />
          <circle cx="16" cy="23" r="2.4" />
        </g>
      );
    case 'best': // 5-point Star
      return (
        <path
          fill={SYMBOL_COLOR}
          d="M16 6.2l2.9 6 6.6.9-4.8 4.6 1.2 6.5L16 21l-5.9 3.2 1.2-6.5-4.8-4.6 6.6-.9L16 6.2z"
        />
      );
    case 'excellent': // Thumbs up
      return (
        <g fill={SYMBOL_COLOR}>
          <rect x="7.8" y="14.2" width="4.2" height="9.4" rx="1.1" />
          <path d="M13.5 14.3l3.1-6.5c.4-.8 1.5-1.1 2.2-.5.7.5.9 1.5.5 2.4l-1.1 2.7h4.9c1.3 0 2.2 1.2 1.9 2.5l-1.4 6.1c-.3 1.2-1.3 2.1-2.6 2.1h-6.1c-.8 0-1.4-.6-1.4-1.4v-7.4z" />
        </g>
      );
    case 'good': // Checkmark
      return (
        <path
          fill="none"
          stroke={SYMBOL_COLOR}
          strokeWidth="3.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M8.8 16.5l4.9 5 9.5-10"
        />
      );
    case 'book': // Open book
      return (
        <g fill={SYMBOL_COLOR}>
          <path d="M6.8 10.6c2.8-.6 5.8-.2 8.2 1.1v11.6c-2.4-1.3-5.4-1.7-8.2-1.1V10.6z" />
          <path d="M25.2 10.6c-2.8-.6-5.8-.2-8.2 1.1v11.6c2.4-1.3 5.4-1.7 8.2-1.1V10.6z" />
        </g>
      );
    case 'inaccuracy': // ?!
      return (
        <g fill={SYMBOL_COLOR}>
          {/* Question mark */}
          <path
            d="M11.6 10.8c0-2.1 1.6-3.7 3.9-3.7 2.2 0 3.7 1.4 3.7 3.4 0 1.6-.9 2.6-2.1 3.3-.9.5-1.2 1-1.2 2.1v.7h-3v-1c0-1.6.7-2.6 1.8-3.3.9-.5 1.3-1 1.3-1.8 0-.7-.5-1.2-1.3-1.2-.8 0-1.3.5-1.4 1.5h-2.7z"
            transform="translate(-3.4 0)"
          />
          <circle cx="11.1" cy="22.8" r="2" />
          {/* Exclamation mark */}
          <rect x="19" y="7.1" width="3.8" height="10.9" rx="1.1" />
          <circle cx="20.9" cy="22.8" r="2" />
        </g>
      );
    case 'mistake': // ?
      return (
        <g fill={SYMBOL_COLOR}>
          <path d="M11.2 11.4c0-2.7 2.1-4.8 5-4.8 2.8 0 4.8 1.9 4.8 4.4 0 2-1.1 3.2-2.6 4.1-1 .6-1.4 1.2-1.4 2.5v.8h-3.6v-1.2c0-2 .8-3.1 2.2-4 1.1-.6 1.6-1.2 1.6-2.2 0-.9-.7-1.6-1.6-1.6-1 0-1.6.7-1.7 2h-2.7z" />
          <circle cx="15.3" cy="22.8" r="2.3" />
        </g>
      );
    case 'miss': // Bold X cross
      return (
        <path
          fill="none"
          stroke={SYMBOL_COLOR}
          strokeWidth="3.8"
          strokeLinecap="round"
          d="M10.4 10.4l11.2 11.2M21.6 10.4L10.4 21.6"
        />
      );
    case 'blunder': // ??
      return (
        <g fill={SYMBOL_COLOR}>
          {/* Left ? */}
          <g transform="translate(-4.6 0) scale(0.88) translate(2 2.1)">
            <path d="M11.2 11.4c0-2.7 2.1-4.8 5-4.8 2.8 0 4.8 1.9 4.8 4.4 0 2-1.1 3.2-2.6 4.1-1 .6-1.4 1.2-1.4 2.5v.8h-3.6v-1.2c0-2 .8-3.1 2.2-4 1.1-.6 1.6-1.2 1.6-2.2 0-.9-.7-1.6-1.6-1.6-1 0-1.6.7-1.7 2h-2.7z" />
            <circle cx="15.3" cy="22.8" r="2.3" />
          </g>
          {/* Right ? */}
          <g transform="translate(4.8 0) scale(0.88) translate(2 2.1)">
            <path d="M11.2 11.4c0-2.7 2.1-4.8 5-4.8 2.8 0 4.8 1.9 4.8 4.4 0 2-1.1 3.2-2.6 4.1-1 .6-1.4 1.2-1.4 2.5v.8h-3.6v-1.2c0-2 .8-3.1 2.2-4 1.1-.6 1.6-1.2 1.6-2.2 0-.9-.7-1.6-1.6-1.6-1 0-1.6.7-1.7 2h-2.7z" />
            <circle cx="15.3" cy="22.8" r="2.3" />
          </g>
        </g>
      );
  }
}

export const CHECKMATE_BADGE_COLOR = '#D9534F';
export const DRAW_BADGE_COLOR = '#7D7B76';

function badgeSizeClass(size: 'xs' | 'sm' | 'md' | 'lg' | 'board'): string {
  return size === 'xs'
    ? 'w-[18px] h-[18px]'
    : size === 'sm'
    ? 'w-5 h-5'
    : size === 'md'
    ? 'w-7 h-7'
    : size === 'lg'
    ? 'w-11 h-11'
    : 'w-full h-full';
}

export const CheckmateBadge: React.FC<{
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'board';
  className?: string;
}> = ({ size = 'sm', className = '' }) => (
  <svg
    viewBox="0 0 32 32"
    role="img"
    aria-label="Мат"
    className={`shrink-0 select-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)] ${badgeSizeClass(size)} ${className}`}
  >
    <title>Мат</title>
    <circle cx="16" cy="16" r="15.2" fill={CHECKMATE_BADGE_COLOR} />
    {/* Crisp white hash (#) glyph */}
    <g fill="none" stroke={SYMBOL_COLOR} strokeWidth="2.9" strokeLinecap="round">
      <line x1="13.2" y1="8.4" x2="11.2" y2="23.6" />
      <line x1="20.8" y1="8.4" x2="18.8" y2="23.6" />
      <line x1="8.5" y1="12.8" x2="23.8" y2="12.8" />
      <line x1="7.8" y1="19.2" x2="23.1" y2="19.2" />
    </g>
  </svg>
);

export const DrawBadge: React.FC<{
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'board';
  className?: string;
}> = ({ size = 'sm', className = '' }) => (
  <svg
    viewBox="0 0 32 32"
    role="img"
    aria-label="Ничья"
    className={`shrink-0 select-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] ${badgeSizeClass(size)} ${className}`}
  >
    <title>Ничья</title>
    <circle cx="16" cy="16" r="15.2" fill={DRAW_BADGE_COLOR} />
    {/* Crisp white equals (=) glyph */}
    <g fill={SYMBOL_COLOR}>
      <rect x="9" y="11.5" width="14" height="3.2" rx="1.4" />
      <rect x="9" y="17.3" width="14" height="3.2" rx="1.4" />
    </g>
  </svg>
);

export const ClassificationBadge: React.FC<ClassificationBadgeProps> = ({
  classification,
  size = 'sm',
  className = '',
}) => {
  const meta = MOVE_CLASSIFICATIONS[classification];

  return (
    <svg
      viewBox="0 0 32 32"
      role="img"
      aria-label={meta.label}
      className={`shrink-0 select-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] ${badgeSizeClass(size)} ${className}`}
    >
      <title>{`${meta.label}: ${meta.description}`}</title>
      <circle cx="16" cy="16" r="15.2" fill={meta.bgColor} />
      {renderSvgGlyph(classification)}
    </svg>
  );
};

interface ClassificationCardProps {
  moveSan: string;
  classification: MoveClassificationId;
  moverColor?: PieceColor;
  winProbBefore?: number;
  winProbAfter?: number;
  winProbLoss?: number;
  bestMoveSan?: string;
  explanation?: string;
  loadingExplanation?: boolean;
  explanationError?: string;
  onExplainClick?: () => void;
  showExplainButton?: boolean;
}

export const ClassificationCard: React.FC<ClassificationCardProps> = ({
  moveSan,
  classification,
  moverColor,
  winProbBefore,
  winProbAfter,
  winProbLoss,
  bestMoveSan,
  explanation,
  loadingExplanation,
  explanationError,
  onExplainClick,
  showExplainButton = true,
}) => {
  const isMateMove = moveSan.endsWith('#');
  const meta = MOVE_CLASSIFICATIONS[classification];
  const isBad =
    !isMateMove &&
    (classification === 'inaccuracy' ||
      classification === 'mistake' ||
      classification === 'miss' ||
      classification === 'blunder');

  const accentColor = isMateMove ? CHECKMATE_BADGE_COLOR : meta.color;
  const headingLabel = isMateMove ? 'Мат' : meta.label;
  const winnerLabel =
    isMateMove && moverColor
      ? moverColor === 'w'
        ? 'Победили белые'
        : 'Победили чёрные'
      : null;

  return (
    <div
      className="rounded-[6px] bg-[#262421] border p-2.5 animate-fade-slide transition-colors"
      style={{ borderColor: hexToRgba(accentColor, 0.55) }}
    >
      <div className="flex items-start gap-2.5">
        {isMateMove ? (
          <CheckmateBadge size="lg" className="mt-0.5 animate-badge-pop" />
        ) : (
          <ClassificationBadge classification={classification} size="lg" className="mt-0.5 animate-badge-pop" />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <div className="flex items-baseline gap-2 flex-wrap">
              <span
                className="text-[15px] font-bold leading-tight"
                style={{ color: accentColor }}
              >
                {headingLabel}
              </span>
              <span className="font-mono text-[13px] font-semibold text-[#FFFFFF]">{moveSan}</span>
            </div>
            {!isMateMove && typeof winProbLoss === 'number' && classification !== 'book' && (
              <span className="text-[11px] font-mono tabular-nums text-[#BABABA]">
                {winProbLoss > 0.2 ? `−${winProbLoss.toFixed(1)}%` : '0.0%'}
              </span>
            )}
          </div>

          <p className="mt-1 text-[12.5px] leading-snug text-[#FFFFFF]">
            {winnerLabel
              ? explanation
                ? `${winnerLabel}. ${explanation}`
                : `${winnerLabel}. Партия завершена матом.`
              : explanation || meta.description}
          </p>

          {!isMateMove && typeof winProbBefore === 'number' && typeof winProbAfter === 'number' && (
            <div className="mt-1.5 flex items-center gap-2 text-[11px] font-mono tabular-nums text-[#BABABA] flex-wrap">
              <span>
                Шанс: {winProbBefore.toFixed(0)}% / {winProbAfter.toFixed(0)}%
              </span>
              {isBad && bestMoveSan && bestMoveSan !== moveSan && (
                <>
                  <span aria-hidden="true">·</span>
                  <span style={{ color: '#96BC4B' }} className="font-semibold">
                    Лучше: {bestMoveSan}
                  </span>
                </>
              )}
            </div>
          )}

          {explanationError && (
            <p
              className={`mt-1.5 text-[11px] ${
                explanationError === 'Объяснение без ИИ' ? 'text-[#9B9892]' : 'text-[#F7C631]'
              }`}
            >
              {explanationError}
            </p>
          )}

          {showExplainButton &&
            onExplainClick &&
            (!explanation || (Boolean(explanationError) && explanationError !== 'Объяснение без ИИ')) && (
              <button
                type="button"
                onClick={onExplainClick}
                disabled={loadingExplanation}
                className="btn-chess-secondary mt-2 inline-flex items-center gap-1.5 rounded-[5px] px-2.5 py-1 text-xs font-semibold disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                {loadingExplanation
                  ? 'Готовлю пояснение…'
                  : explanationError
                    ? 'Повторить через ИИ'
                    : 'Объяснить ход'}
              </button>
            )}
        </div>
      </div>
    </div>
  );
};

