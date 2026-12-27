import React, { useMemo } from 'react';
import {
  BarChart3,
  Bot,
  Flag,
  RotateCcw,
  SlidersHorizontal,
  Trophy,
  User,
  X,
} from 'lucide-react';
import type {
  AnalyzedMove,
  PieceColor,
  RatingHistoryPoint,
} from '../types/chess';
import { moveAccuracyFromLoss } from '../engine/classification';
import { estimateBotElo } from '../engine/stockfishService';
import { getGameOutcome } from '../utils/ratingStats';
import {
  CheckmateBadge,
  ClassificationBadge,
  DrawBadge,
} from './ClassificationUI';
import { BotAvatar } from './BotAvatar';
import type { BotProfile } from '../data/bots';

interface GameOverModalProps {
  open: boolean;
  onClose: () => void;
  isLocal: boolean;
  isChess960?: boolean;
  hideReview?: boolean;
  isCheckmate: boolean;
  result: string;
  resultReason: string;
  playerColor: PieceColor;
  playerDisplayName: string;
  botLevel: number;
  botProfile?: BotProfile | null;
  botEndQuote?: string;
  newlyUnlockedBot?: BotProfile | null;
  moves: AnalyzedMove[];
  ratingEntry: RatingHistoryPoint | null;
  currentRating: number;
  onReview: () => void;
  onRematch: () => void;
  onNewBot: () => void;
}

function PawnAvatar({ color }: { color: PieceColor }) {
  return (
    <svg viewBox="0 0 24 24" className="w-6 h-6 shrink-0" aria-hidden="true">
      <circle
        cx="12"
        cy="6.5"
        r="3.2"
        fill={color === 'w' ? '#FFFFFF' : '#262421'}
        stroke={color === 'w' ? '#262421' : '#BABABA'}
        strokeWidth="1.6"
      />
      <path
        d="M9 10.5h6l-1 4.5 3.5 4.5H6.5L10 15l-1-4.5z"
        fill={color === 'w' ? '#FFFFFF' : '#262421'}
        stroke={color === 'w' ? '#262421' : '#BABABA'}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <rect
        x="5.5"
        y="19"
        width="13"
        height="2.6"
        rx="1.2"
        fill={color === 'w' ? '#FFFFFF' : '#262421'}
        stroke={color === 'w' ? '#262421' : '#BABABA'}
        strokeWidth="1.4"
      />
    </svg>
  );
}

interface SideStats {
  accuracy: number | null;
  brilliant: number;
  mistake: number;
  blunder: number;
  pendingCount: number;
}

function computeSideStats(moves: AnalyzedMove[], color: PieceColor): SideStats {
  const accs: number[] = [];
  let brilliant = 0;
  let mistake = 0;
  let blunder = 0;
  let pendingCount = 0;

  for (const m of moves) {
    if (m.color !== color) continue;
    if (m.isEvaluating) {
      pendingCount += 1;
      continue;
    }
    if (m.classification === 'brilliant') brilliant += 1;
    else if (m.classification === 'mistake') mistake += 1;
    else if (m.classification === 'blunder') blunder += 1;
    if (m.classification !== 'book') {
      accs.push(moveAccuracyFromLoss(m.winProbLoss));
    }
  }

  const accuracy =
    accs.length > 0
      ? Math.round((accs.reduce((sum, v) => sum + v, 0) / accs.length) * 10) / 10
      : null;

  return { accuracy, brilliant, mistake, blunder, pendingCount };
}

function formatDelta(delta: number): string {
  if (delta > 0) return `+${delta}`;
  if (delta < 0) return `${delta}`;
  return '0';
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  open,
  onClose,
  isLocal,
  isChess960 = false,
  hideReview = false,
  isCheckmate,
  result,
  resultReason,
  playerColor,
  playerDisplayName,
  botLevel,
  botProfile,
  botEndQuote,
  newlyUnlockedBot,
  moves,
  ratingEntry,
  currentRating,
  onReview,
  onRematch,
  onNewBot,
}) => {
  const stats = useMemo(() => {
    const leftColor: PieceColor = isLocal ? 'w' : playerColor;
    const rightColor: PieceColor = leftColor === 'w' ? 'b' : 'w';
    return {
      leftColor,
      rightColor,
      left: computeSideStats(moves, leftColor),
      right: computeSideStats(moves, rightColor),
    };
  }, [moves, isLocal, playerColor]);

  if (!open) return null;

  const outcome = getGameOutcome(result, isLocal ? 'w' : playerColor);
  const fullMovesCount = Math.ceil(moves.length / 2);

  const headline = isLocal
    ? result === '1/2-1/2'
      ? 'Ничья'
      : result === '1-0'
        ? 'Победа белых!'
        : 'Победа чёрных!'
    : outcome === 'win'
      ? 'Победа!'
      : outcome === 'loss'
        ? 'Поражение'
        : 'Ничья';

  const leftWon =
    (result === '1-0' && stats.leftColor === 'w') ||
    (result === '0-1' && stats.leftColor === 'b');
  const rightWon =
    (result === '1-0' && stats.rightColor === 'w') ||
    (result === '0-1' && stats.rightColor === 'b');

  const accentBorder =
    isLocal
      ? 'border-[#3C3A37]'
      : outcome === 'win'
        ? 'border-[#81B64C]/80'
        : outcome === 'loss'
          ? 'border-[#CA3431]/75'
          : 'border-[#5A5855]';

  const accentStrip =
    isLocal
      ? 'bg-[#81B64C]'
      : outcome === 'win'
        ? 'bg-[#81B64C]'
        : outcome === 'loss'
          ? 'bg-[#CA3431]'
          : 'bg-[#7A7772]';

  const headlineColor = isLocal
    ? 'text-[#FFFFFF]'
    : outcome === 'win'
      ? 'text-[#9AD15C]'
      : outcome === 'loss'
        ? 'text-[#F07A77]'
        : 'text-[#FFFFFF]';

  const botRating = botProfile ? botProfile.rating : estimateBotElo(botLevel);
  const leftLabel = isLocal ? 'Белые' : playerDisplayName || 'Вы';
  const rightLabel = isLocal ? 'Чёрные' : botProfile ? botProfile.name : `Stockfish · ${botLevel}`;
  const scoreDisplay = result === '1/2-1/2' ? '½ — ½' : result.replace('-', ' — ');
  const isEvaluatingAny =
    !isLocal && !isChess960 && (stats.left.pendingCount > 0 || stats.right.pendingCount > 0);
  const hideAccuracy = isLocal || isChess960;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={headline}
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-[420px] max-h-[92dvh] overflow-y-auto rounded-[12px] bg-[#262421] border ${accentBorder} shadow-[0_18px_48px_rgba(0,0,0,0.65)] animate-badge-pop`}
      >
        <div className={`h-1.5 w-full ${accentStrip}`} />

        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть окно"
          className="absolute top-3.5 right-3.5 flex h-8 w-8 items-center justify-center rounded-[7px] text-[#9A9690] hover:bg-[#312E2B] hover:text-[#FFFFFF] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" strokeWidth={2} />
        </button>

        <div className="p-5 space-y-4">
          {/* Result header */}
          <div className="text-center space-y-2 pt-1">
            <div className="flex justify-center">
              {isCheckmate ? (
                <CheckmateBadge size="lg" />
              ) : outcome === 'draw' ? (
                <DrawBadge size="lg" />
              ) : outcome === 'win' || isLocal ? (
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#81B64C]/20 border border-[#81B64C]/60 text-[#81B64C]">
                  <Trophy className="w-6 h-6" strokeWidth={1.9} />
                </div>
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#CA3431]/20 border border-[#CA3431]/60 text-[#E06C69]">
                  <Flag className="w-6 h-6" strokeWidth={1.9} />
                </div>
              )}
            </div>
            <div>
              <h2 className={`text-[24px] font-bold tracking-tight leading-tight ${headlineColor}`}>
                {headline}
              </h2>
              <p className="mt-1 text-[13.5px] text-[#BABABA]">{resultReason}</p>
              <p className="mt-0.5 font-mono text-[11.5px] text-[#9A9690] tabular-nums">
                {scoreDisplay} · {fullMovesCount} ходов
              </p>
            </div>
          </div>

          {/* Players avatars & accuracy */}
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 rounded-[10px] bg-[#312E2B] border border-[#3C3A37] p-3">
            {/* Left player */}
            <div className="flex flex-col items-center text-center min-w-0">
              <div
                className={`relative flex h-12 w-12 items-center justify-center rounded-[10px] border-2 ${
                  leftWon
                    ? 'bg-[#81B64C]/20 border-[#81B64C] text-[#81B64C]'
                    : 'bg-[#262421] border-[#3C3A37] text-[#FFFFFF]'
                }`}
              >
                {isLocal ? (
                  <PawnAvatar color={stats.leftColor} />
                ) : (
                  <User className="w-6 h-6" strokeWidth={1.8} />
                )}
              </div>
              <span className="mt-1.5 text-[13px] font-bold text-[#FFFFFF] truncate max-w-full">
                {leftLabel}
              </span>
              {!isLocal && (
                <span className="font-mono text-[11px] text-[#9A9690] tabular-nums">
                  {ratingEntry ? ratingEntry.ratingAfter : currentRating}
                </span>
              )}
              <div className="mt-1.5 rounded-[6px] bg-[#262421] border border-[#3C3A37] px-2.5 py-1">
                <span className="font-mono text-[15px] font-bold text-[#FFFFFF] tabular-nums">
                  {hideAccuracy || stats.left.accuracy === null
                    ? '—'
                    : `${stats.left.accuracy.toFixed(1)}%`}
                </span>
              </div>
            </div>

            <div className="text-center px-1">
              <span className="block text-[10.5px] font-bold uppercase tracking-wider text-[#8A8680]">
                Точность
              </span>
              {isEvaluatingAny && (
                <span className="mt-1 block text-[10px] text-[#81B64C]">оценка…</span>
              )}
            </div>

            {/* Right player */}
            <div className="flex flex-col items-center text-center min-w-0">
              <div
                className={`relative flex h-12 w-12 items-center justify-center rounded-[10px] border-2 overflow-hidden ${
                  rightWon
                    ? 'bg-[#81B64C]/20 border-[#81B64C] text-[#81B64C]'
                    : 'bg-[#262421] border-[#3C3A37] text-[#BABABA]'
                }`}
              >
                {isLocal ? (
                  <PawnAvatar color={stats.rightColor} />
                ) : botProfile ? (
                  <BotAvatar bot={botProfile} className="w-full h-full" />
                ) : (
                  <Bot className="w-6 h-6" strokeWidth={1.8} />
                )}
              </div>
              <span className="mt-1.5 text-[13px] font-bold text-[#FFFFFF] truncate max-w-full">
                {rightLabel}
              </span>
              {!isLocal && (
                <span className="font-mono text-[11px] text-[#9A9690] tabular-nums">
                  {botRating}
                </span>
              )}
              <div className="mt-1.5 rounded-[6px] bg-[#262421] border border-[#3C3A37] px-2.5 py-1">
                <span className="font-mono text-[15px] font-bold text-[#FFFFFF] tabular-nums">
                  {hideAccuracy || stats.right.accuracy === null
                    ? '—'
                    : `${stats.right.accuracy.toFixed(1)}%`}
                </span>
              </div>
            </div>
          </div>

          {!isLocal && botProfile && botEndQuote && (
            <div className="flex items-center gap-2.5 rounded-[10px] bg-[#1C2D20] border border-[#35543B] px-3 py-2">
              <BotAvatar bot={botProfile} className="w-9 h-9 rounded-[7px]" />
              <div className="min-w-0 flex-1 rounded-[8px] bg-[#F4F5E5] px-2.5 py-1.5 text-[12px] font-medium leading-snug text-[#1B241D]">
                {botEndQuote}
              </div>
            </div>
          )}

          {!isLocal && newlyUnlockedBot && (
            <div className="flex items-center gap-2.5 rounded-[10px] bg-[#81B64C]/15 border border-[#81B64C]/60 px-3 py-2">
              <BotAvatar bot={newlyUnlockedBot} className="w-9 h-9 rounded-[7px]" />
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-bold uppercase tracking-wide text-[#9AD15C]">
                  Открыт новый бот!
                </div>
                <div className="text-[13px] font-bold text-[#FFFFFF] truncate">
                  {newlyUnlockedBot.name} ({newlyUnlockedBot.rating})
                </div>
              </div>
            </div>
          )}

          {/* Brilliant / Mistakes / Blunders table */}
          <div className="rounded-[10px] bg-[#312E2B] border border-[#3C3A37] divide-y divide-[#3C3A37]">
            {[
              {
                key: 'brilliant' as const,
                label: 'Блестящие',
                leftVal: stats.left.brilliant,
                rightVal: stats.right.brilliant,
                accent: 'text-[#26C2A3]',
              },
              {
                key: 'mistake' as const,
                label: 'Ошибки',
                leftVal: stats.left.mistake,
                rightVal: stats.right.mistake,
                accent: 'text-[#E58F2A]',
              },
              {
                key: 'blunder' as const,
                label: 'Зевки',
                leftVal: stats.left.blunder,
                rightVal: stats.right.blunder,
                accent: 'text-[#CA3431]',
              },
            ].map((row) => (
              <div
                key={row.key}
                className="grid grid-cols-[56px_minmax(0,1fr)_56px] items-center px-3.5 py-2 text-[13px]"
              >
                <span className={`font-mono text-[14px] font-bold text-center tabular-nums ${hideAccuracy ? 'text-[#9A9690]' : row.accent}`}>
                  {hideAccuracy ? '—' : row.leftVal}
                </span>
                <div className="flex items-center justify-center gap-2 text-[#FFFFFF] font-semibold">
                  <ClassificationBadge classification={row.key} size="xs" />
                  <span>{row.label}</span>
                </div>
                <span className={`font-mono text-[14px] font-bold text-center tabular-nums ${hideAccuracy ? 'text-[#9A9690]' : row.accent}`}>
                  {hideAccuracy ? '—' : row.rightVal}
                </span>
              </div>
            ))}
          </div>

          {/* Rating change */}
          <div className="rounded-[10px] bg-[#312E2B] border border-[#3C3A37] px-3.5 py-2.5 flex items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-[#BABABA]">Изменение рейтинга</span>
            {isLocal ? (
              <span className="text-[12.5px] font-semibold text-[#9A9690]">
                Вдвоём · без рейтинга
              </span>
            ) : ratingEntry ? (
              <div className="flex items-center gap-2 font-mono tabular-nums">
                <span className="text-[12.5px] text-[#9A9690]">
                  {ratingEntry.ratingBefore} →{' '}
                  <span className="text-[#FFFFFF] font-bold">{ratingEntry.ratingAfter}</span>
                </span>
                <span
                  className={`rounded-[6px] px-2 py-0.5 text-[13px] font-bold ${
                    ratingEntry.delta > 0
                      ? 'bg-[#81B64C]/20 text-[#9AD15C]'
                      : ratingEntry.delta < 0
                        ? 'bg-[#CA3431]/20 text-[#F07A77]'
                        : 'bg-[#262421] text-[#BABABA]'
                  }`}
                >
                  {formatDelta(ratingEntry.delta)}
                </span>
              </div>
            ) : (
              <span className="text-[12.5px] font-semibold text-[#9A9690]">
                {fullMovesCount < 2 ? 'Меньше 2 ходов · без рейтинга' : `${currentRating} (0)`}
              </span>
            )}
          </div>

          {/* Actions */}
          <div className="space-y-2 pt-0.5">
            {!hideReview && (
              <button
                type="button"
                onClick={onReview}
                className="btn-chess-primary flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[8px] text-[14.5px] font-bold cursor-pointer"
              >
                <BarChart3 className="w-4 h-4" strokeWidth={2} />
                Разбор партии
              </button>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onRematch}
                className="btn-chess-secondary flex min-h-[44px] items-center justify-center gap-1.5 rounded-[8px] text-[13.5px] font-bold cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" strokeWidth={1.9} />
                Реванш
              </button>
              <button
                type="button"
                onClick={onNewBot}
                className="btn-chess-secondary flex min-h-[44px] items-center justify-center gap-1.5 rounded-[8px] text-[13.5px] font-bold cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" strokeWidth={1.9} />
                {isLocal ? 'Новая партия' : 'Новый бот'}
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-1.5 text-[12.5px] font-semibold text-[#9A9690] hover:text-[#FFFFFF] transition-colors cursor-pointer"
            >
              Посмотреть доску
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
