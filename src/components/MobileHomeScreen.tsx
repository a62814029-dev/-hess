import React, { useMemo } from 'react';
import {
  AlertTriangle,
  Bot,
  ChevronRight,
  Flame,
  Puzzle,
  Swords,
  TrendingUp,
  Trophy,
  User,
} from 'lucide-react';
import type { UserProgressStore } from '../types/chess';
import { estimateBotElo, getBotTitle } from '../engine/stockfishService';
import { loadPuzzleStats } from '../utils/lichessPuzzles';
import { loadMyMistakes } from '../utils/myMistakes';
import { INITIAL_PLAYER_ELO } from '../utils/ratingStats';
import { KnightlyLogo } from './KnightlyLogo';
import { KnProgressBar } from './ui/Primitives';

interface MobileHomeScreenProps {
  progress: UserProgressStore;
  onStartPlay: () => void;
  onPlayRecommendedBot: (botLevel: number) => void;
  onOpenPuzzles: () => void;
  onOpenStats: () => void;
  onOpenReview: () => void;
}

function getRecommendedBotLevel(playerRating: number): number {
  let bestLevel = 1;
  let bestDiff = Infinity;
  for (let lvl = 1; lvl <= 20; lvl += 1) {
    const botElo = estimateBotElo(lvl);
    // Slight preference for a bot at or just above player's Elo for steady growth
    const diff = Math.abs(botElo - (playerRating + 40));
    if (diff < bestDiff) {
      bestDiff = diff;
      bestLevel = lvl;
    }
  }
  return bestLevel;
}

function getNextMilestone(solved: number): number {
  if (solved < 10) return 10;
  return (Math.floor(solved / 10) + 1) * 10;
}

export const MobileHomeScreen: React.FC<MobileHomeScreenProps> = ({
  progress,
  onStartPlay,
  onPlayRecommendedBot,
  onOpenPuzzles,
  onOpenStats,
  onOpenReview,
}) => {
  const puzzleStats = useMemo(() => loadPuzzleStats(), []);
  const mistakesCount = useMemo(() => loadMyMistakes().length, []);

  const displayName = (progress.playerDisplayName || '').trim() || 'Игрок';
  const initials = displayName.slice(0, 1).toUpperCase();

  const ratingStats = progress.ratingStats;
  const rating = ratingStats?.rating ?? INITIAL_PLAYER_ELO;
  const peakRating = ratingStats?.peakRating ?? rating;
  const wins = ratingStats?.wins ?? 0;
  const draws = ratingStats?.draws ?? 0;
  const losses = ratingStats?.losses ?? 0;

  const streak = progress.dailyStreak?.currentStreak ?? 0;
  const bestStreak = Math.max(progress.dailyStreak?.bestStreak ?? 0, streak);

  const recommendedLevel = useMemo(() => getRecommendedBotLevel(rating), [rating]);
  const recommendedElo = estimateBotElo(recommendedLevel);
  const recommendedTitle = getBotTitle(recommendedLevel);

  const puzzleMilestone = getNextMilestone(puzzleStats.totalSolved);
  const puzzlePct = Math.round((puzzleStats.totalSolved / puzzleMilestone) * 100);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-x-hidden bg-[#312E2B]">
      {/* Compact top bar: profile, day streak, Knightly logo */}
      <header className="flex h-[48px] shrink-0 items-center justify-between gap-2 border-b border-[#3C3A37] bg-[#262421] px-3">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <div
            aria-hidden="true"
            className="flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-[7px] border border-[#3C3A37] bg-[#312E2B] text-[12px] font-bold text-[#81B64C]"
          >
            {displayName === 'Игрок' ? (
              <User className="h-3.5 w-3.5 text-[#BABABA]" strokeWidth={2} />
            ) : (
              initials
            )}
          </div>
          <span className="truncate text-[13px] font-semibold text-[#FFFFFF]">
            {displayName}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div
            aria-label={`Серия ${streak} дн.`}
            className="flex h-[28px] items-center gap-1 rounded-[7px] border border-[#3C3A37] bg-[#312E2B] px-2 text-[11.5px] font-bold text-[#FFFFFF] tabular-nums"
          >
            <Flame className="h-3.5 w-3.5 text-[#F59E0B]" strokeWidth={2.1} />
            <span>{streak}</span>
          </div>
          <KnightlyLogo className="h-[20px] w-auto shrink-0" />
        </div>
      </header>

      {/* Scrollable compact home content */}
      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-3 pt-3 pb-3 space-y-2.5">
        {/* Puzzles card */}
        <section className="rounded-[10px] border border-[#3C3A37] bg-[#262421] p-3">
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-[8px] border border-[#3C3A37] bg-[#312E2B]">
                <Puzzle className="h-[18px] w-[18px] text-[#81B64C]" strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <h2 className="text-[14.5px] font-bold leading-tight text-[#FFFFFF]">
                  Задачи
                </h2>
                <p className="mt-0.5 truncate text-[12px] text-[#BABABA] tabular-nums">
                  Решено: {puzzleStats.totalSolved} · Серия: {puzzleStats.currentStreak}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenPuzzles}
              className="btn-chess-primary min-h-[38px] shrink-0 rounded-[8px] px-3.5 text-[13px] font-bold active:scale-[0.97] cursor-pointer"
            >
              Решить
            </button>
          </div>

          <div className="mt-2.5 space-y-1">
            <div className="flex items-center justify-between text-[11px] text-[#9A9690] tabular-nums">
              <span>Цель: {puzzleMilestone} задач</span>
              <span>
                {puzzleStats.totalSolved} / {puzzleMilestone}
              </span>
            </div>
            <KnProgressBar
              value={puzzlePct}
              heightClass="h-[6px]"
              ariaLabel="Прогресс задач"
            />
          </div>
        </section>

        {/* Recommended bot card */}
        <section className="rounded-[10px] border border-[#3C3A37] bg-[#262421] p-3">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-[8px] border border-[#3C3A37] bg-[#312E2B]">
                <Bot className="h-[18px] w-[18px] text-[#81B64C]" strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-[#9A9690]">
                  Рекомендуемый бот
                </div>
                <div className="truncate text-[14px] font-bold leading-tight text-[#FFFFFF]">
                  Уровень {recommendedLevel} · {recommendedTitle}
                </div>
                <div className="mt-0.5 font-mono text-[11.5px] font-semibold text-[#81B64C] tabular-nums">
                  {recommendedLevel === 20 ? 'макс.' : `${recommendedElo} Эло`}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onPlayRecommendedBot(recommendedLevel)}
              className="btn-chess-secondary flex min-h-[38px] shrink-0 items-center gap-1 rounded-[8px] px-3 text-[12.5px] font-semibold active:scale-[0.97] cursor-pointer"
            >
              <span>Выбрать</span>
              <ChevronRight className="h-3.5 w-3.5 text-[#BABABA]" strokeWidth={2} />
            </button>
          </div>
        </section>

        {/* Compact 3-card real stats row */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={onOpenStats}
            className="min-w-0 rounded-[10px] border border-[#3C3A37] bg-[#262421] p-2.5 text-left transition-colors active:bg-[#363430] cursor-pointer"
          >
            <div className="flex items-center gap-1 text-[11px] font-semibold text-[#BABABA]">
              <TrendingUp className="h-3 w-3 shrink-0 text-[#81B64C]" strokeWidth={2.1} />
              <span className="truncate">Рейтинг</span>
            </div>
            <div className="mt-1 font-mono text-[18px] font-bold leading-tight text-[#FFFFFF] tabular-nums">
              {rating}
            </div>
            <div className="mt-0.5 truncate text-[10.5px] text-[#9A9690] tabular-nums">
              Пик {peakRating}
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenStats}
            className="min-w-0 rounded-[10px] border border-[#3C3A37] bg-[#262421] p-2.5 text-left transition-colors active:bg-[#363430] cursor-pointer"
          >
            <div className="flex items-center gap-1 text-[11px] font-semibold text-[#BABABA]">
              <Flame className="h-3 w-3 shrink-0 text-[#F59E0B]" strokeWidth={2.1} />
              <span className="truncate">Серия</span>
            </div>
            <div className="mt-1 font-mono text-[18px] font-bold leading-tight text-[#FFFFFF] tabular-nums">
              {streak}
              <span className="ml-0.5 text-[11px] font-semibold text-[#BABABA]">дн.</span>
            </div>
            <div className="mt-0.5 truncate text-[10.5px] text-[#9A9690] tabular-nums">
              Рекорд {bestStreak}
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenStats}
            className="min-w-0 rounded-[10px] border border-[#3C3A37] bg-[#262421] p-2.5 text-left transition-colors active:bg-[#363430] cursor-pointer"
          >
            <div className="flex items-center gap-1 text-[11px] font-semibold text-[#BABABA]">
              <Trophy className="h-3 w-3 shrink-0 text-[#81B64C]" strokeWidth={2.1} />
              <span className="truncate">В / П</span>
            </div>
            <div className="mt-1 font-mono text-[17px] font-bold leading-tight text-[#FFFFFF] tabular-nums whitespace-nowrap">
              {wins} / {losses}
            </div>
            <div className="mt-0.5 truncate text-[10.5px] text-[#9A9690] tabular-nums">
              Ничьи: {draws}
            </div>
          </button>
        </div>

        {/* Real mistakes reminder only when mistakes exist */}
        {mistakesCount > 0 && (
          <button
            type="button"
            onClick={onOpenReview}
            className="flex min-h-[48px] w-full items-center justify-between gap-2.5 rounded-[10px] border border-[#3C3A37] bg-[#262421] px-3 py-2 text-left transition-colors active:bg-[#363430] cursor-pointer"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-[7px] border border-[#3C3A37] bg-[#312E2B]">
                <AlertTriangle className="h-4 w-4 text-[#F59E0B]" strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <div className="truncate text-[13px] font-bold text-[#FFFFFF]">
                  Мои ошибки
                </div>
                <div className="truncate text-[11px] text-[#9A9690] tabular-nums">
                  Позиций для повтора: {mistakesCount}
                </div>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-[#9A9690]" strokeWidth={2} />
          </button>
        )}
      </div>

      {/* Big green Play CTA pinned right above bottom menu */}
      <div className="shrink-0 border-t border-[#3C3A37]/70 bg-[#312E2B] px-3 pt-2.5 pb-[calc(66px+env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={onStartPlay}
          className="btn-chess-primary flex min-h-[50px] w-full items-center justify-center gap-2 rounded-[10px] text-[16px] font-bold active:scale-[0.98] transition-transform cursor-pointer"
        >
          <Swords className="h-5 w-5" strokeWidth={2.2} />
          <span>Играть</span>
        </button>
      </div>
    </div>
  );
};
