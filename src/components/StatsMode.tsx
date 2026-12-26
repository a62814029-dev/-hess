import React, { useEffect, useMemo, useState } from 'react';
import {
  Bot,
  Minus,
  Puzzle,
  Swords,
  TrendingDown,
  TrendingUp,
  Trophy,
  XCircle,
} from 'lucide-react';
import type { PlayerRatingStats, RatingHistoryPoint } from '../types/chess';
import { INITIAL_PLAYER_ELO } from '../utils/ratingStats';
import { loadPuzzleStats } from '../utils/lichessPuzzles';

interface StatsModeProps {
  ratingStats: PlayerRatingStats;
  onStartPlay: () => void;
  onOpenPuzzles: () => void;
}

interface ChartPoint {
  index: number;
  label: string;
  rating: number;
  delta?: number;
  date?: string;
  botLevel?: number;
  botRating?: number;
  outcome?: 'win' | 'draw' | 'loss';
  isStart: boolean;
}

function formatShortDate(iso?: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
    });
  } catch {
    return '';
  }
}

function formatFullDateTime(iso?: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function formatDelta(delta: number): string {
  if (delta > 0) return `+${delta}`;
  if (delta < 0) return `${delta}`;
  return '0';
}

function getOutcomeLabel(outcome: RatingHistoryPoint['outcome']): string {
  if (outcome === 'win') return 'Победа';
  if (outcome === 'draw') return 'Ничья';
  return 'Поражение';
}

function getOutcomeColor(outcome: RatingHistoryPoint['outcome']): string {
  if (outcome === 'win') return 'text-[#81B64C]';
  if (outcome === 'draw') return 'text-[#BABABA]';
  return 'text-[#E06C69]';
}

export const StatsMode: React.FC<StatsModeProps> = ({
  ratingStats,
  onStartPlay,
  onOpenPuzzles,
}) => {
  const [puzzleStats, setPuzzleStats] = useState(() => loadPuzzleStats());
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  useEffect(() => {
    setPuzzleStats(loadPuzzleStats());
  }, []);

  const totalGames = ratingStats.wins + ratingStats.draws + ratingStats.losses;
  const winPct = totalGames > 0 ? Math.round((ratingStats.wins / totalGames) * 100) : 0;
  const drawPct = totalGames > 0 ? Math.round((ratingStats.draws / totalGames) * 100) : 0;
  const lossPct = totalGames > 0 ? Math.round((ratingStats.losses / totalGames) * 100) : 0;

  const lastEntry = ratingStats.history.at(-1) ?? null;
  const netChange = ratingStats.rating - INITIAL_PLAYER_ELO;

  const chartPoints = useMemo<ChartPoint[]>(() => {
    if (ratingStats.history.length === 0) {
      return [{ index: 0, label: 'Старт', rating: ratingStats.rating, isStart: true }];
    }
    const first = ratingStats.history[0];
    const startPoint: ChartPoint = {
      index: 0,
      label: 'Старт',
      rating: first.ratingBefore,
      isStart: true,
    };
    const rest = ratingStats.history.map((item, idx) => ({
      index: idx + 1,
      label: formatShortDate(item.date) || `#${idx + 1}`,
      rating: item.ratingAfter,
      delta: item.delta,
      date: item.date,
      botLevel: item.botLevel,
      botRating: item.botRating,
      outcome: item.outcome,
      isStart: false,
    }));
    return [startPoint, ...rest];
  }, [ratingStats.history, ratingStats.rating]);

  // Responsive SVG geometry
  const svgW = 720;
  const svgH = 260;
  const padL = 52;
  const padR = 20;
  const padT = 20;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const { minY, maxY, yTicks } = useMemo(() => {
    const values = chartPoints.map((p) => p.rating);
    values.push(INITIAL_PLAYER_ELO);
    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);
    const span = Math.max(80, rawMax - rawMin);
    const paddedMin = Math.max(100, Math.floor((rawMin - span * 0.2) / 25) * 25);
    const paddedMax = Math.ceil((rawMax + span * 0.2) / 25) * 25;
    const step = Math.max(25, Math.ceil((paddedMax - paddedMin) / 4 / 25) * 25);
    const ticks: number[] = [];
    for (let v = paddedMin; v <= paddedMax + 1; v += step) {
      ticks.push(v);
    }
    if (ticks[ticks.length - 1] < paddedMax) {
      ticks.push(ticks[ticks.length - 1] + step);
    }
    return {
      minY: ticks[0],
      maxY: ticks[ticks.length - 1],
      yTicks: ticks,
    };
  }, [chartPoints]);

  const toX = (i: number) =>
    chartPoints.length <= 1
      ? padL + plotW / 2
      : padL + (i / (chartPoints.length - 1)) * plotW;

  const toY = (rating: number) => {
    const range = Math.max(1, maxY - minY);
    return padT + plotH - ((rating - minY) / range) * plotH;
  };

  const linePath = useMemo(() => {
    if (chartPoints.length === 0) return '';
    return chartPoints
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(pt.rating).toFixed(1)}`)
      .join(' ');
  }, [chartPoints, minY, maxY]);

  const areaPath = useMemo(() => {
    if (chartPoints.length < 2) return '';
    const baseY = (padT + plotH).toFixed(1);
    const firstX = toX(0).toFixed(1);
    const lastX = toX(chartPoints.length - 1).toFixed(1);
    return `${linePath} L ${lastX} ${baseY} L ${firstX} ${baseY} Z`;
  }, [chartPoints, linePath]);

  const activePoint =
    hoveredIdx !== null && chartPoints[hoveredIdx]
      ? chartPoints[hoveredIdx]
      : chartPoints.length > 1
        ? chartPoints[chartPoints.length - 1]
        : null;

  const recentGames = useMemo(
    () => [...ratingStats.history].reverse().slice(0, 20),
    [ratingStats.history]
  );

  const baselineY = toY(INITIAL_PLAYER_ELO);

  return (
    <div className="w-full space-y-5 pb-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 pb-3 border-b border-[#3C3A37]">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-[#FFFFFF] leading-tight">
            Статистика
          </h1>
          <p className="text-[13px] text-[#BABABA] mt-1">
            Рейтинг Эло (K=32) по партиям с ботом от 2 ходов и прогресс в задачах
          </p>
        </div>
        <div className="text-[12px] text-[#9A9690] font-mono tabular-nums">
          Партий учтено: <span className="text-[#FFFFFF] font-bold">{totalGames}</span>
        </div>
      </div>

      {/* Main metric cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {/* Elo Rating */}
        <div className="col-span-2 lg:col-span-1 rounded-[10px] bg-[#262421] border border-[#3C3A37] p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-semibold text-[#BABABA]">Рейтинг Эло</span>
            <TrendingUp className="w-4 h-4 text-[#81B64C] shrink-0" strokeWidth={1.9} />
          </div>
          <div className="mt-2 flex items-baseline gap-2 flex-wrap">
            <span className="font-mono text-[32px] font-bold text-[#FFFFFF] leading-none tabular-nums">
              {ratingStats.rating}
            </span>
            {lastEntry && (
              <span
                className={`font-mono text-[13px] font-bold tabular-nums ${
                  lastEntry.delta > 0
                    ? 'text-[#81B64C]'
                    : lastEntry.delta < 0
                      ? 'text-[#E06C69]'
                      : 'text-[#BABABA]'
                }`}
              >
                {formatDelta(lastEntry.delta)}
              </span>
            )}
          </div>
          <div className="mt-2 flex items-center justify-between gap-2 text-[11.5px] text-[#9A9690] font-mono tabular-nums">
            <span>Пик: {ratingStats.peakRating}</span>
            <span>{netChange === 0 ? '±0' : formatDelta(netChange)}</span>
          </div>
        </div>

        {/* Wins */}
        <div className="rounded-[10px] bg-[#262421] border border-[#3C3A37] p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-semibold text-[#BABABA]">Победы</span>
            <Trophy className="w-4 h-4 text-[#81B64C] shrink-0" strokeWidth={1.9} />
          </div>
          <div className="mt-2 font-mono text-[28px] font-bold text-[#81B64C] leading-none tabular-nums">
            {ratingStats.wins}
          </div>
          <div className="mt-2 text-[11.5px] text-[#9A9690] font-mono tabular-nums">
            {winPct}% от всех
          </div>
        </div>

        {/* Losses */}
        <div className="rounded-[10px] bg-[#262421] border border-[#3C3A37] p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-semibold text-[#BABABA]">Поражения</span>
            <XCircle className="w-4 h-4 text-[#E06C69] shrink-0" strokeWidth={1.9} />
          </div>
          <div className="mt-2 font-mono text-[28px] font-bold text-[#E06C69] leading-none tabular-nums">
            {ratingStats.losses}
          </div>
          <div className="mt-2 text-[11.5px] text-[#9A9690] font-mono tabular-nums">
            {lossPct}% от всех
          </div>
        </div>

        {/* Draws */}
        <div className="rounded-[10px] bg-[#262421] border border-[#3C3A37] p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-semibold text-[#BABABA]">Ничьи</span>
            <Minus className="w-4 h-4 text-[#BABABA] shrink-0" strokeWidth={2.2} />
          </div>
          <div className="mt-2 font-mono text-[28px] font-bold text-[#FFFFFF] leading-none tabular-nums">
            {ratingStats.draws}
          </div>
          <div className="mt-2 text-[11.5px] text-[#9A9690] font-mono tabular-nums">
            {drawPct}% от всех
          </div>
        </div>

        {/* Solved Puzzles */}
        <div className="col-span-2 sm:col-span-1 rounded-[10px] bg-[#262421] border border-[#3C3A37] p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-semibold text-[#BABABA]">Решено задач</span>
            <Puzzle className="w-4 h-4 text-[#F59E0B] shrink-0" strokeWidth={1.9} />
          </div>
          <div className="mt-2 font-mono text-[28px] font-bold text-[#F59E0B] leading-none tabular-nums">
            {puzzleStats.totalSolved}
          </div>
          <div className="mt-2 flex items-center justify-between gap-2 text-[11.5px] text-[#9A9690] font-mono tabular-nums">
            <span>Серия: {puzzleStats.currentStreak}</span>
            <span>Рекорд: {puzzleStats.bestStreak}</span>
          </div>
        </div>
      </div>

      {/* Win/Draw/Loss distribution bar */}
      {totalGames > 0 && (
        <div className="rounded-[10px] bg-[#262421] border border-[#3C3A37] px-4 py-3 space-y-2">
          <div className="flex items-center justify-between text-[12px] text-[#BABABA] font-semibold">
            <span>Соотношение результатов</span>
            <span className="font-mono tabular-nums text-[#9A9690]">
              +{ratingStats.wins} · ={ratingStats.draws} · −{ratingStats.losses}
            </span>
          </div>
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#312E2B]">
            {ratingStats.wins > 0 && (
              <div
                style={{ width: `${(ratingStats.wins / totalGames) * 100}%` }}
                className="bg-[#81B64C] transition-all duration-300"
              />
            )}
            {ratingStats.draws > 0 && (
              <div
                style={{ width: `${(ratingStats.draws / totalGames) * 100}%` }}
                className="bg-[#7A7772] transition-all duration-300"
              />
            )}
            {ratingStats.losses > 0 && (
              <div
                style={{ width: `${(ratingStats.losses / totalGames) * 100}%` }}
                className="bg-[#CA3431] transition-all duration-300"
              />
            )}
          </div>
        </div>
      )}

      {/* Rating chart */}
      <section className="rounded-[10px] bg-[#262421] border border-[#3C3A37] p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-bold text-[#FFFFFF]">График рейтинга</h2>
            <p className="text-[12px] text-[#9A9690]">
              Начальный рейтинг — {INITIAL_PLAYER_ELO}. Наведите или нажмите на точку для деталей.
            </p>
          </div>
          {activePoint && !activePoint.isStart && (
            <div className="flex items-center gap-2.5 rounded-[7px] bg-[#312E2B] border border-[#3C3A37] px-3 py-1.5 text-[12px] font-mono tabular-nums">
              <span className="text-[#FFFFFF] font-bold">{activePoint.rating}</span>
              <span
                className={
                  (activePoint.delta ?? 0) > 0
                    ? 'text-[#81B64C] font-bold'
                    : (activePoint.delta ?? 0) < 0
                      ? 'text-[#E06C69] font-bold'
                      : 'text-[#BABABA]'
                }
              >
                {formatDelta(activePoint.delta ?? 0)}
              </span>
              {activePoint.outcome && (
                <span className={`font-sans font-semibold ${getOutcomeColor(activePoint.outcome)}`}>
                  {getOutcomeLabel(activePoint.outcome)}
                </span>
              )}
              {activePoint.botLevel && (
                <span className="text-[#9A9690]">
                  Бот {activePoint.botLevel} ({activePoint.botRating})
                </span>
              )}
            </div>
          )}
        </div>

        {ratingStats.history.length === 0 ? (
          <div className="rounded-[8px] bg-[#312E2B] border border-[#3C3A37] px-4 py-10 text-center space-y-3">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-[10px] bg-[#262421] border border-[#3C3A37] text-[#81B64C]">
              <TrendingUp className="w-5 h-5" strokeWidth={1.85} />
            </div>
            <div className="space-y-1">
              <p className="text-[14px] font-bold text-[#FFFFFF]">
                График появится после первой рейтинговой партии
              </p>
              <p className="text-[12.5px] text-[#9A9690] max-w-md mx-auto">
                Сыграйте партию против Stockfish (минимум 2 хода). Партии вдвоём и партии короче 2
                ходов не учитываются.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={onStartPlay}
                className="btn-chess-primary inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-bold cursor-pointer"
              >
                <Swords className="w-4 h-4" strokeWidth={1.85} />
                Играть с ботом
              </button>
              <button
                type="button"
                onClick={onOpenPuzzles}
                className="btn-chess-secondary inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-bold cursor-pointer"
              >
                <Puzzle className="w-4 h-4 text-[#F59E0B]" strokeWidth={1.85} />
                Задачи
              </button>
            </div>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full h-auto min-w-[320px] select-none"
              role="img"
              aria-label="График изменения рейтинга Эло"
            >
              <defs>
                <linearGradient id="eloAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#81B64C" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#81B64C" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              {/* Horizontal grid lines & Y labels */}
              {yTicks.map((tick) => {
                const y = toY(tick);
                return (
                  <g key={tick}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={svgW - padR}
                      y2={y}
                      stroke="#3C3A37"
                      strokeWidth="1"
                      strokeDasharray={tick === INITIAL_PLAYER_ELO ? '4 4' : undefined}
                    />
                    <text
                      x={padL - 8}
                      y={y + 4}
                      textAnchor="end"
                      fill={tick === INITIAL_PLAYER_ELO ? '#BABABA' : '#8A8680'}
                      fontSize="11"
                      fontFamily="ui-monospace, SFMono-Regular, monospace"
                    >
                      {tick}
                    </text>
                  </g>
                );
              })}

              {/* 800 baseline highlight */}
              {baselineY >= padT && baselineY <= padT + plotH && (
                <line
                  x1={padL}
                  y1={baselineY}
                  x2={svgW - padR}
                  y2={baselineY}
                  stroke="#9A9690"
                  strokeOpacity="0.4"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
              )}

              {/* Area fill */}
              {areaPath && <path d={areaPath} fill="url(#eloAreaGrad)" />}

              {/* Line */}
              <path
                d={linePath}
                fill="none"
                stroke="#81B64C"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
              />

              {/* X-axis start/end labels */}
              <text
                x={padL}
                y={svgH - 10}
                textAnchor="start"
                fill="#8A8680"
                fontSize="11"
                fontFamily="ui-monospace, SFMono-Regular, monospace"
              >
                Старт
              </text>
              {chartPoints.length > 2 && (
                <text
                  x={padL + plotW / 2}
                  y={svgH - 10}
                  textAnchor="middle"
                  fill="#8A8680"
                  fontSize="11"
                  fontFamily="ui-monospace, SFMono-Regular, monospace"
                >
                  {chartPoints[Math.floor(chartPoints.length / 2)].label}
                </text>
              )}
              <text
                x={svgW - padR}
                y={svgH - 10}
                textAnchor="end"
                fill="#8A8680"
                fontSize="11"
                fontFamily="ui-monospace, SFMono-Regular, monospace"
              >
                {chartPoints[chartPoints.length - 1].label}
              </text>

              {/* Interactive points */}
              {chartPoints.map((pt, i) => {
                const cx = toX(i);
                const cy = toY(pt.rating);
                const isSelected =
                  hoveredIdx === i || (hoveredIdx === null && i === chartPoints.length - 1);
                const dotColor = pt.isStart
                  ? '#BABABA'
                  : pt.outcome === 'win'
                    ? '#81B64C'
                    : pt.outcome === 'loss'
                      ? '#E06C69'
                      : '#FFFFFF';

                return (
                  <g
                    key={pt.isStart ? 'start' : `${i}-${pt.rating}`}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(i)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onClick={() => setHoveredIdx(i)}
                  >
                    <circle cx={cx} cy={cy} r={14} fill="transparent" />
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isSelected ? 5.5 : 3.5}
                      fill={dotColor}
                      stroke="#262421"
                      strokeWidth="2"
                    />
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </section>

      {/* Recent rated games history */}
      {recentGames.length > 0 && (
        <section className="rounded-[10px] bg-[#262421] border border-[#3C3A37] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-bold text-[#FFFFFF]">Последние рейтинговые партии</h2>
            <span className="text-[12px] text-[#9A9690] font-mono tabular-nums">
              {recentGames.length} из {ratingStats.history.length}
            </span>
          </div>

          <div className="divide-y divide-[#3C3A37] rounded-[8px] bg-[#312E2B] border border-[#3C3A37] overflow-hidden">
            {recentGames.map((entry) => (
              <div
                key={entry.gameId}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[13px]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border ${
                      entry.outcome === 'win'
                        ? 'bg-[#81B64C]/15 border-[#81B64C]/50 text-[#81B64C]'
                        : entry.outcome === 'loss'
                          ? 'bg-[#CA3431]/15 border-[#CA3431]/50 text-[#E06C69]'
                          : 'bg-[#262421] border-[#3C3A37] text-[#BABABA]'
                    }`}
                  >
                    {entry.outcome === 'win' ? (
                      <TrendingUp className="w-3.5 h-3.5" strokeWidth={2} />
                    ) : entry.outcome === 'loss' ? (
                      <TrendingDown className="w-3.5 h-3.5" strokeWidth={2} />
                    ) : (
                      <Minus className="w-3.5 h-3.5" strokeWidth={2.2} />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap leading-tight">
                      <span className={`font-bold ${getOutcomeColor(entry.outcome)}`}>
                        {getOutcomeLabel(entry.outcome)}
                      </span>
                      <span className="text-[#9A9690]">·</span>
                      <span className="inline-flex items-center gap-1 text-[#FFFFFF] font-semibold">
                        <Bot className="w-3.5 h-3.5 text-[#BABABA]" strokeWidth={1.8} />
                        Stockfish {entry.botLevel}
                      </span>
                      <span className="font-mono text-[11.5px] text-[#9A9690] tabular-nums">
                        ({entry.botRating})
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11.5px] text-[#9A9690] font-mono tabular-nums truncate">
                      {formatFullDateTime(entry.date)} · {entry.movesCount} ходов ·{' '}
                      {entry.playerColor === 'w' ? 'Белые' : 'Чёрные'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0 font-mono tabular-nums">
                  <span
                    className={`text-[12.5px] font-bold ${
                      entry.delta > 0
                        ? 'text-[#81B64C]'
                        : entry.delta < 0
                          ? 'text-[#E06C69]'
                          : 'text-[#BABABA]'
                    }`}
                  >
                    {formatDelta(entry.delta)}
                  </span>
                  <span className="min-w-[44px] text-right text-[13.5px] font-bold text-[#FFFFFF]">
                    {entry.ratingAfter}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
