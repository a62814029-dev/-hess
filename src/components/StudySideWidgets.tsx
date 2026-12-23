import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import type { Arrow } from 'react-chessboard';
import {
  Check,
  Flame,
  Footprints,
  Lock,
  Play,
  Puzzle,
  RotateCcw,
  Star,
  Target,
  Trophy,
  X,
} from 'lucide-react';
import type {
  EvalScore,
  MoveClassificationId,
  PieceColor,
  TopicStat,
  UserProgressStore,
} from '../types/chess';
import {
  ACHIEVEMENTS,
  DAILY_GOAL_TARGET,
  getCoachTipForDate,
  getDailyPuzzleForDate,
  type AchievementDef,
} from '../data/studyHubData';
import type { StudyHubState } from '../utils/studyHubStorage';
import { getLocalDateKey } from '../utils/studyHubStorage';
import { analysisEngine } from '../engine/analysisEngine';
import { MOVE_CLASSIFICATIONS } from '../engine/classification';
import { chessSounds } from '../utils/sounds';
import { ClassificationBadge } from './ClassificationUI';
import { InteractiveBoard } from './InteractiveBoard';
import { PieceGlyph } from './OpeningMiniBoard';
import { KnightMascotIcon } from './ChessMascot';

export interface ContinueLessonInfo {
  id: string;
  title: string;
  fen: string;
  orientation: PieceColor;
  arrow?: { from: string; to: string };
  completedAll: boolean;
}

export interface WeakTopicItem extends TopicStat {
  computedAccuracy: number;
}

function evalToMoverCp(score: EvalScore, mover: PieceColor): number {
  const sign = mover === 'w' ? 1 : -1;
  if (score.mate !== null) {
    const m = score.mate * sign;
    return m > 0 ? 10000 - Math.min(Math.abs(m), 99) * 10 : -10000 + Math.min(Math.abs(m), 99) * 10;
  }
  return score.cp * sign;
}

function classifyByLoss(cpLoss: number, isBest: boolean): MoveClassificationId {
  if (isBest || cpLoss <= 10) return 'best';
  if (cpLoss <= 50) return 'excellent';
  if (cpLoss <= 120) return 'inaccuracy';
  if (cpLoss <= 260) return 'mistake';
  return 'blunder';
}

function squareToXY(sq: string, orientation: PieceColor): { file: number; rank: number } {
  const f = sq.charCodeAt(0) - 97;
  const r = Number(sq[1]) - 1;
  return orientation === 'w' ? { file: f, rank: 7 - r } : { file: 7 - f, rank: r };
}

/** Cropped SVG mini-board preview for the "Продолжить" card using the unified PieceGlyph set. */
const ContinueMiniBoard: React.FC<{
  fen: string;
  orientation: PieceColor;
  arrow?: { from: string; to: string };
}> = ({ fen, orientation, arrow }) => {
  const data = useMemo(() => {
    const chess = new Chess();
    try {
      chess.load(fen);
    } catch {
      // fallback to start position
    }

    const pieces: Array<{
      type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
      color: PieceColor;
      file: number;
      rank: number;
      square: string;
    }> = [];

    const board = chess.board();
    let minF = 7;
    let maxF = 0;
    let minR = 7;
    let maxR = 0;

    for (let r = 0; r < 8; r += 1) {
      for (let f = 0; f < 8; f += 1) {
        const cell = board[r][f];
        if (!cell) continue;
        const pos = orientation === 'w' ? { file: f, rank: r } : { file: 7 - f, rank: 7 - r };
        pieces.push({
          type: cell.type,
          color: cell.color,
          file: pos.file,
          rank: pos.rank,
          square: cell.square,
        });
        // Weight crop toward arrow endpoints if provided
        if (!arrow) {
          if (pos.file < minF) minF = pos.file;
          if (pos.file > maxF) maxF = pos.file;
          if (pos.rank < minR) minR = pos.rank;
          if (pos.rank > maxR) maxR = pos.rank;
        }
      }
    }

    if (arrow) {
      const a = squareToXY(arrow.from, orientation);
      const b = squareToXY(arrow.to, orientation);
      minF = Math.min(a.file, b.file) - 2;
      maxF = Math.max(a.file, b.file) + 2;
      minR = Math.min(a.rank, b.rank) - 1;
      maxR = Math.max(a.rank, b.rank) + 2;
    }

    // Ensure a clean 6x5 crop inside [0..7]
    const targetW = 6;
    const targetH = 5;
    let startF = Math.max(0, Math.min(8 - targetW, Math.round((minF + maxF + 1 - targetW) / 2)));
    let startR = Math.max(0, Math.min(8 - targetH, Math.round((minR + maxR + 1 - targetH) / 2)));

    if (!Number.isFinite(startF)) startF = 1;
    if (!Number.isFinite(startR)) startR = 1;

    return { pieces, startF, startR, cols: targetW, rows: targetH };
  }, [fen, orientation, arrow]);

  const tile = 40;
  const vbW = data.cols * tile;
  const vbH = data.rows * tile;

  const arrowPts = useMemo(() => {
    if (!arrow) return null;
    const a = squareToXY(arrow.from, orientation);
    const b = squareToXY(arrow.to, orientation);
    const x1 = (a.file - data.startF + 0.5) * tile;
    const y1 = (a.rank - data.startR + 0.5) * tile;
    const x2 = (b.file - data.startF + 0.5) * tile;
    const y2 = (b.rank - data.startR + 0.5) * tile;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 1) return null;
    return { x1, y1, x2: x2 - (dx / len) * 6, y2: y2 - (dy / len) * 6 };
  }, [arrow, orientation, data.startF, data.startR]);

  return (
    <div className="relative w-full overflow-hidden rounded-[9px] border border-[#3C3A37] bg-[#1E1C1A] aspect-[1.2]">
      <svg viewBox={`0 0 ${vbW} ${vbH}`} className="w-full h-full block" aria-hidden="true">
        <defs>
          <marker
            id="hub-continue-arrow"
            markerWidth="5"
            markerHeight="5"
            refX="3.5"
            refY="2.5"
            orient="auto"
          >
            <path d="M0,0 L5,2.5 L0,5 Z" fill="#81B64C" fillOpacity="0.92" />
          </marker>
        </defs>

        {Array.from({ length: data.rows }).map((_, dr) =>
          Array.from({ length: data.cols }).map((__, dc) => {
            const absF = data.startF + dc;
            const absR = data.startR + dr;
            const isLight = (absF + absR) % 2 === 0;
            return (
              <rect
                key={`${dc}-${dr}`}
                x={dc * tile}
                y={dr * tile}
                width={tile}
                height={tile}
                fill={isLight ? '#D4D6BE' : '#6A8A54'}
              />
            );
          })
        )}

        {arrowPts && (
          <line
            x1={arrowPts.x1}
            y1={arrowPts.y1}
            x2={arrowPts.x2}
            y2={arrowPts.y2}
            stroke="#81B64C"
            strokeWidth={5.5}
            strokeLinecap="round"
            strokeOpacity={0.9}
            markerEnd="url(#hub-continue-arrow)"
          />
        )}

        {data.pieces.map((p) => {
          const lx = p.file - data.startF;
          const ly = p.rank - data.startR;
          if (lx < -0.5 || lx >= data.cols + 0.5 || ly < -0.5 || ly >= data.rows + 0.5) return null;
          return (
            <g
              key={p.square}
              transform={`translate(${lx * tile + 1}, ${ly * tile + 1}) scale(${(tile - 2) / 100})`}
            >
              <PieceGlyph type={p.type} color={p.color} />
            </g>
          );
        })}
      </svg>
    </div>
  );
};

/* ───────── SKELETON ───────── */
export const StudySideSkeleton: React.FC<{ heightClass?: string }> = ({ heightClass = 'h-[148px]' }) => (
  <div
    aria-hidden="true"
    className={`rounded-[12px] bg-[#262421] border border-[#3C3A37] p-3.5 ${heightClass} animate-study-shimmer`}
  >
    <div className="h-3.5 w-24 rounded bg-[#3C3A37]" />
    <div className="mt-3 h-16 w-full rounded-[8px] bg-[#312E2B]" />
  </div>
);

/* ───────── 1. CONTINUE LESSON ───────── */
export const ContinueLessonCard: React.FC<{
  lesson: ContinueLessonInfo | null;
  onStart: (id: string) => void;
}> = ({ lesson, onStart }) => {
  if (!lesson) {
    return <StudySideSkeleton heightClass="h-[214px]" />;
  }

  return (
    <section className="rounded-[12px] bg-[#262421] border border-[#3C3A37] p-3 flex flex-col gap-2 min-h-[214px]">
      <h2 className="text-[13px] font-semibold text-[#BABABA] leading-none">Продолжить</h2>
      <ContinueMiniBoard fen={lesson.fen} orientation={lesson.orientation} arrow={lesson.arrow} />
      <p className="text-[14px] font-bold text-[#FFFFFF] leading-snug break-words min-h-[34px]">
        {lesson.title}
      </p>
      <button
        type="button"
        onClick={() => {
          chessSounds.uiClick();
          onStart(lesson.id);
        }}
        className="btn-chess-primary w-full min-h-[36px] rounded-[8px] flex items-center justify-center gap-1.5 text-[14px] font-bold cursor-pointer mt-auto"
      >
        <Play className="w-4 h-4 fill-current" strokeWidth={1.75} />
        {lesson.completedAll ? 'Повторить' : 'Начать'}
      </button>
    </section>
  );
};

/* ───────── 2. TODAY'S GOAL ───────── */
export const DailyGoalCard: React.FC<{ completedToday: number }> = ({ completedToday }) => {
  const capped = Math.min(DAILY_GOAL_TARGET, Math.max(0, completedToday));
  const reached = completedToday >= DAILY_GOAL_TARGET;
  const r = 23;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - capped / DAILY_GOAL_TARGET);

  const [flash, setFlash] = useState(false);
  const prevReachedRef = useRef(reached);

  useEffect(() => {
    if (reached && !prevReachedRef.current) {
      setFlash(true);
      const t = window.setTimeout(() => setFlash(false), 950);
      prevReachedRef.current = reached;
      return () => window.clearTimeout(t);
    }
    prevReachedRef.current = reached;
  }, [reached]);

  return (
    <section
      className={`rounded-[12px] bg-[#262421] border border-[#3C3A37] p-3 min-h-[86px] flex flex-col justify-between transition-opacity ${
        flash ? 'animate-goal-flash' : ''
      }`}
    >
      <h2 className="text-[13px] font-semibold text-[#BABABA] leading-none">Цель на сегодня</h2>
      <div className="mt-2 flex items-center gap-2.5">
        <div className="relative h-12 w-12 shrink-0 flex items-center justify-center">
          <svg viewBox="0 0 56 56" className="h-12 w-12 -rotate-90" aria-hidden="true">
            <circle cx="28" cy="28" r={r} fill="none" stroke="#312E2B" strokeWidth="5.5" />
            <circle
              cx="28"
              cy="28"
              r={r}
              fill="none"
              stroke={reached ? '#F7C631' : '#81B64C'}
              strokeWidth="5.5"
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={dashOffset}
              className="transition-[stroke-dashoffset] duration-300 ease-out"
            />
          </svg>
          {reached ? (
            <span className="absolute flex h-7 w-7 items-center justify-center rounded-full bg-[#81B64C] text-[#FFFFFF] animate-star-pop">
              <Check className="w-4 h-4" strokeWidth={3} />
            </span>
          ) : (
            <span className="absolute font-mono text-[14px] font-bold text-[#FFFFFF] tabular-nums">
              {completedToday}/{DAILY_GOAL_TARGET}
            </span>
          )}
        </div>
        <div className="min-w-0">
          <p className="text-[16px] font-bold text-[#FFFFFF] leading-tight tabular-nums">
            {reached
              ? 'Цель выполнена!'
              : `${completedToday} из ${DAILY_GOAL_TARGET} уроков`}
          </p>
          <p className="mt-0.5 text-[12px] text-[#BABABA] leading-snug">
            {reached ? 'Можно отдохнуть или идти дальше' : 'Завершите уроки сегодня'}
          </p>
        </div>
      </div>
    </section>
  );
};

/* ───────── 3. WEAK TOPICS ───────── */
export const WeakTopicsCard: React.FC<{
  topics: WeakTopicItem[];
  onReviewTopic: (topicId: string) => void;
}> = ({ topics, onReviewTopic }) => {
  const top = topics.slice(0, 3);

  return (
    <section className="rounded-[12px] bg-[#262421] border border-[#3C3A37] p-3 min-h-[96px] flex flex-col gap-2">
      <h2 className="text-[13px] font-semibold text-[#BABABA] leading-none">Слабые темы</h2>

      {top.length === 0 ? (
        <div className="flex flex-1 items-center gap-2.5 rounded-[9px] bg-[#312E2B] px-2.5 py-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F7C631]/15 text-[#F7C631]">
            <Star className="w-4 h-4 fill-[#F7C631]" strokeWidth={1.75} />
          </span>
          <p className="text-[13px] font-semibold text-[#FFFFFF] leading-snug">Пока всё отлично</p>
        </div>
      ) : (
        <div className="space-y-2">
          {top.map((t) => (
            <div
              key={t.topicId}
              className="flex items-center justify-between gap-2 rounded-[9px] bg-[#312E2B] px-2.5 py-2"
            >
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-[#FFFFFF] leading-tight break-words">
                  {t.topicLabel}
                </p>
                <span className="font-mono text-[12px] font-bold text-[#F7C631] tabular-nums">
                  {t.computedAccuracy}%
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  chessSounds.uiClick();
                  onReviewTopic(t.topicId);
                }}
                className="btn-chess-secondary shrink-0 min-h-[32px] rounded-[7px] px-2.5 text-[12px] font-bold cursor-pointer"
              >
                Повторить
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};

/* ───────── 4. DAILY PUZZLE ───────── */
export const DailyPuzzleCard: React.FC<{
  solvedDates: string[];
  onPuzzleSolved: (dateKey: string) => void;
  boardSize?: number;
  boardId?: string;
}> = ({ solvedDates, onPuzzleSolved, boardSize = 228, boardId = 'daily-puzzle-board' }) => {
  const todayKey = getLocalDateKey();
  const puzzle = useMemo(() => getDailyPuzzleForDate(todayKey), [todayKey]);
  const alreadySolvedToday = solvedDates.includes(todayKey);

  const [fen, setFen] = useState(puzzle.fen);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [checking, setChecking] = useState(false);
  const [classification, setClassification] = useState<MoveClassificationId | null>(null);
  const [classificationSq, setClassificationSq] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string>('');
  const [justSolved, setJustSolved] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const solved = alreadySolvedToday || justSolved;

  // Reset if date rolls over while open
  useEffect(() => {
    setFen(puzzle.fen);
    setLastMove(null);
    setClassification(null);
    setClassificationSq(null);
    setFeedback('');
    setJustSolved(false);
    setShowHint(false);
  }, [puzzle.fen]);

  const solvedArrows: Arrow[] = useMemo(() => {
    if (!solved) return [];
    const from = puzzle.bestMoveUci.slice(0, 2);
    const to = puzzle.bestMoveUci.slice(2, 4);
    return [{ startSquare: from, endSquare: to, color: 'rgba(129, 182, 76, 0.85)' }];
  }, [solved, puzzle.bestMoveUci]);

  const handleUserMove = (move: { from: string; to: string; promotion?: string }): boolean => {
    if (solved || checking) return false;
    const ch = new Chess(fen);
    let played: ReturnType<Chess['move']> | null = null;
    try {
      played = ch.move({ from: move.from, to: move.to, promotion: move.promotion ?? 'q' });
    } catch {
      return false;
    }
    if (!played) return false;

    const playedUci = `${played.from}${played.to}${played.promotion ?? ''}`;
    const afterFen = ch.fen();
    setFen(afterFen);
    setLastMove({ from: played.from, to: played.to });
    setClassificationSq(played.to);
    setClassification(null);

    if (ch.isCheckmate()) {
      chessSounds.success?.();
      setClassification('best');
      setFeedback('Мат! Отличное решение (+1 ★)');
      setJustSolved(true);
      onPuzzleSolved(todayKey);
      return true;
    }

    setChecking(true);
    setFeedback('Проверяю ход...');

    void (async () => {
      try {
        const [beforeEval, afterEval] = await Promise.all([
          analysisEngine.analyzePosition(puzzle.fen, { depth: 11, maxTimeMs: 450, multiPV: 1 }),
          analysisEngine.analyzePosition(afterFen, { depth: 10, maxTimeMs: 400, multiPV: 1 }),
        ]);

        const isEngineBest =
          playedUci === puzzle.bestMoveUci ||
          Boolean(beforeEval?.bestMoveUci && playedUci === beforeEval.bestMoveUci);

        let cpLoss = 0;
        if (beforeEval && afterEval) {
          cpLoss =
            evalToMoverCp(beforeEval.score, puzzle.playerColor) -
            evalToMoverCp(afterEval.score, puzzle.playerColor);
        } else if (!isEngineBest) {
          cpLoss = 250;
        }

        const accepted = isEngineBest || cpLoss <= 50;
        const cls = classifyByLoss(Math.max(0, cpLoss), isEngineBest);
        setClassification(cls);

        if (accepted) {
          chessSounds.uiClick();
          setFeedback(
            isEngineBest
              ? `Лучший ход ${played.san}! (+1 ★)`
              : `Точный ход ${played.san}! (+1 ★)`
          );
          setJustSolved(true);
          onPuzzleSolved(todayKey);
        } else {
          setFeedback(`Неточно (${MOVE_CLASSIFICATIONS[cls].label.toLowerCase()}). Попробуйте ещё раз.`);
        }
      } catch {
        const fallbackOk = playedUci === puzzle.bestMoveUci;
        setClassification(fallbackOk ? 'best' : 'mistake');
        if (fallbackOk) {
          setFeedback(`Верно: ${played.san}! (+1 ★)`);
          setJustSolved(true);
          onPuzzleSolved(todayKey);
        } else {
          setFeedback('Есть ход сильнее. Попробуйте ещё раз.');
        }
      } finally {
        setChecking(false);
      }
    })();

    return true;
  };

  const handleRetry = () => {
    chessSounds.uiClick();
    setFen(puzzle.fen);
    setLastMove(null);
    setClassification(null);
    setClassificationSq(null);
    setFeedback('');
  };

  return (
    <section className="rounded-[12px] bg-[#262421] border border-[#3C3A37] p-3 flex flex-col gap-2 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[14px] font-semibold text-[#BABABA] leading-none">Задача дня</h2>
        {solved ? (
          <span className="inline-flex items-center gap-1 rounded-[6px] bg-[#81B64C]/20 px-2 py-0.5 text-[11px] font-bold text-[#9FD366]">
            <Check className="w-3 h-3" strokeWidth={2.5} />
            Решено
          </span>
        ) : (
          <span className="text-[12px] font-semibold text-[#F7C631] whitespace-nowrap">
            {puzzle.playerColor === 'w' ? 'Ход белых' : 'Ход чёрных'}
          </span>
        )}
      </div>

      <p className="text-[14px] font-bold text-[#FFFFFF] leading-tight">{puzzle.title}</p>

      <div
        className="mx-auto max-w-full flex items-center justify-center rounded-[8px] overflow-hidden border border-[#3C3A37]"
        style={{ width: boardSize, height: boardSize }}
      >
        <InteractiveBoard
          fen={solved && !justSolved ? puzzle.fen : fen}
          orientation={puzzle.playerColor}
          size={boardSize}
          lastMove={lastMove}
          lastMoveClassification={classification}
          classificationSquare={classificationSq}
          classificationPending={checking}
          arrows={solved && !justSolved ? solvedArrows : []}
          canMoveColor={solved || checking ? 'none' : puzzle.playerColor}
          onUserMove={handleUserMove}
          boardId={boardId}
        />
      </div>

      {/* Reserved feedback height so layout never shifts */}
      <div className="min-h-[42px] flex items-center justify-between gap-2 rounded-[8px] bg-[#312E2B] px-2.5 py-1.5">
        {feedback ? (
          <div className="flex items-center gap-2 min-w-0">
            {classification && <ClassificationBadge classification={classification} size="xs" />}
            <span className="text-[12px] font-semibold text-[#FFFFFF] leading-tight">
              {feedback}
            </span>
          </div>
        ) : solved ? (
          <span className="text-[12px] font-semibold text-[#9FD366] leading-tight">
            Ответ: {puzzle.bestMoveSan}. Новая задача завтра!
          </span>
        ) : showHint ? (
          <span className="text-[12px] text-[#E2E0DC] leading-tight">{puzzle.hint}</span>
        ) : (
          <button
            type="button"
            onClick={() => {
              chessSounds.uiClick();
              setShowHint(true);
            }}
            className="text-[12px] font-semibold text-[#BABABA] hover:text-[#FFFFFF] cursor-pointer"
          >
            Показать подсказку
          </button>
        )}

        {!solved && !checking && fen !== puzzle.fen && (
          <button
            type="button"
            onClick={handleRetry}
            aria-label="Сбросить позицию"
            className="shrink-0 flex h-7 w-7 items-center justify-center rounded-[6px] bg-[#3C3A37] text-[#FFFFFF] hover:bg-[#4A4743] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={2} />
          </button>
        )}
      </div>
    </section>
  );
};

/* ───────── 5. ACHIEVEMENTS (3×2) ───────── */
function AchievementGlyph({ icon, className }: { icon: AchievementDef['icon']; className?: string }) {
  switch (icon) {
    case 'footprints':
      return <Footprints className={className} strokeWidth={1.9} />;
    case 'flame':
      return <Flame className={className} strokeWidth={1.9} />;
    case 'target':
      return <Target className={className} strokeWidth={1.9} />;
    case 'puzzle':
      return <Puzzle className={className} strokeWidth={1.9} />;
    case 'chest':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect x="3" y="8" width="18" height="12" rx="2" />
          <path d="M3 13h18" />
          <path d="M7 8V6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v2" />
          <rect x="10.5" y="11" width="3" height="4" rx="0.8" />
        </svg>
      );
    case 'trophy':
      return <Trophy className={className} strokeWidth={1.9} />;
  }
}

export const AchievementsCard: React.FC<{ unlockedIds: string[]; stars: number }> = ({
  unlockedIds,
  stars,
}) => {
  const [selectedId, setSelectedId] = useState<string>(ACHIEVEMENTS[0].id);
  const selected = ACHIEVEMENTS.find((a) => a.id === selectedId) ?? ACHIEVEMENTS[0];
  const isSelectedUnlocked = unlockedIds.includes(selected.id);

  const unlockedCount = ACHIEVEMENTS.filter((a) => unlockedIds.includes(a.id)).length;

  return (
    <section className="w-full min-w-0 overflow-hidden rounded-[12px] bg-[#262421] border border-[#3C3A37] p-3 flex flex-col gap-2 min-h-[172px]">
      <div className="flex items-center justify-between gap-2 min-w-0">
        <h2 className="text-[13px] font-semibold text-[#BABABA] leading-none truncate">
          Достижения
        </h2>
        <div className="flex shrink-0 items-center gap-2 font-mono text-[12px] font-bold tabular-nums">
          <span className="text-[#9B9892]">
            {unlockedCount}/{ACHIEVEMENTS.length}
          </span>
          <span className="inline-flex items-center gap-1 text-[#F7C631]">
            <Star className="w-3.5 h-3.5 fill-[#F7C631]" strokeWidth={1.75} />
            {stars}
          </span>
        </div>
      </div>

      <div className="grid w-full min-w-0 grid-cols-3 gap-1.5">
        {ACHIEVEMENTS.map((ach) => {
          const unlocked = unlockedIds.includes(ach.id);
          const active = ach.id === selectedId;
          return (
            <button
              key={ach.id}
              type="button"
              onClick={() => {
                chessSounds.uiClick();
                setSelectedId(ach.id);
              }}
              aria-label={`${ach.title}${unlocked ? ' (получено)' : ' (закрыто)'}`}
              className={`relative flex h-11 w-full min-w-0 flex-col items-center justify-center rounded-[9px] border transition-[transform,border-color,background-color] duration-150 active:scale-[0.96] cursor-pointer ${
                active ? 'ring-1 ring-[#FFFFFF]/40' : ''
              } ${
                unlocked
                  ? 'bg-[#312E2B] border-[#4A4743]'
                  : 'bg-[#2B2926] border-[#3C3A37] text-[#6F6C66]'
              }`}
              style={unlocked ? { color: ach.color, borderColor: `${ach.color}66` } : undefined}
            >
              <AchievementGlyph icon={ach.icon} className="w-4 h-4 shrink-0" />
              {!unlocked && (
                <span className="absolute right-1 top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#262421] text-[#8E8A84]">
                  <Lock className="w-2 h-2" strokeWidth={2.2} />
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="min-w-0 rounded-[8px] bg-[#312E2B] px-2.5 py-1.5 min-h-[40px]">
        <p className="text-[12px] font-bold text-[#FFFFFF] leading-tight break-words">
          {selected.title}
          {isSelectedUnlocked && <span className="ml-1.5 text-[#81B64C]">✓</span>}
        </p>
        <p className="mt-0.5 text-[11px] text-[#BABABA] leading-snug break-words">{selected.description}</p>
      </div>
    </section>
  );
};

/* ───────── 6. COACH'S TIP (NO AI CALLS) ───────── */
export const CoachTipCard: React.FC = () => {
  const tip = useMemo(() => getCoachTipForDate(getLocalDateKey()), []);

  return (
    <section className="rounded-[12px] bg-[#262421] border border-[#3C3A37] p-3 min-h-[84px] flex flex-col gap-1.5">
      <h2 className="text-[13px] font-semibold text-[#BABABA] leading-none">Совет тренера</h2>
      <div className="flex items-start gap-2">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#312E2B] border border-[#81B64C]/50">
          <KnightMascotIcon className="h-7 w-7" />
        </div>
        <p className="text-[12px] font-medium text-[#E2E0DC] leading-snug">{tip}</p>
      </div>
    </section>
  );
};

/* ───────── MOBILE COMPACT ROW + "ЕЩЁ" BOTTOM SHEET ───────── */
export const StudyMobileSummaryBar: React.FC<{
  nextLesson: ContinueLessonInfo | null;
  hubState: StudyHubState;
  weakTopics: WeakTopicItem[];
  onStartLesson: (id: string) => void;
  onReviewTopic: (topicId: string) => void;
  onPuzzleSolved: (dateKey: string) => void;
}> = ({ nextLesson, hubState, weakTopics, onStartLesson, onReviewTopic, onPuzzleSolved }) => {
  const [sheetOpen, setSheetOpen] = useState(false);
  const completedToday = hubState.lessonsCompletedToday;
  const capped = Math.min(DAILY_GOAL_TARGET, Math.max(0, completedToday));
  const reached = completedToday >= DAILY_GOAL_TARGET;
  const r = 13;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - capped / DAILY_GOAL_TARGET);

  useEffect(() => {
    if (!sheetOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSheetOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sheetOpen]);

  return (
    <>
      <div className="flex items-center gap-2 rounded-[12px] bg-[#262421] border border-[#3C3A37] p-2">
        {/* Compact Continue button */}
        <button
          type="button"
          disabled={!nextLesson}
          onClick={() => {
            if (!nextLesson) return;
            chessSounds.uiClick();
            onStartLesson(nextLesson.id);
          }}
          className="btn-chess-primary flex-1 min-w-0 min-h-[42px] rounded-[9px] px-3 flex items-center gap-2 text-left cursor-pointer"
        >
          <Play className="w-4 h-4 shrink-0 fill-current" strokeWidth={1.75} />
          <span className="min-w-0 flex-1 text-[13px] font-bold truncate">
            {nextLesson ? nextLesson.title : 'Продолжить'}
          </span>
        </button>

        {/* Compact Goal ring */}
        <div
          className="flex h-[42px] shrink-0 items-center gap-1.5 rounded-[9px] bg-[#312E2B] px-2.5"
          aria-label={`Цель на сегодня: ${completedToday} из ${DAILY_GOAL_TARGET}`}
        >
          <div className="relative h-8 w-8 flex items-center justify-center">
            <svg viewBox="0 0 34 34" className="h-8 w-8 -rotate-90" aria-hidden="true">
              <circle cx="17" cy="17" r={r} fill="none" stroke="#3C3A37" strokeWidth="3.5" />
              <circle
                cx="17"
                cy="17"
                r={r}
                fill="none"
                stroke={reached ? '#F7C631' : '#81B64C'}
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray={circ}
                strokeDashoffset={dashOffset}
              />
            </svg>
            <span className="absolute font-mono text-[10px] font-bold text-[#FFFFFF] tabular-nums">
              {completedToday}/{DAILY_GOAL_TARGET}
            </span>
          </div>
        </div>

        {/* "Ещё" drawer trigger */}
        <button
          type="button"
          onClick={() => {
            chessSounds.uiClick();
            setSheetOpen(true);
          }}
          className="btn-chess-secondary shrink-0 min-h-[42px] rounded-[9px] px-3 text-[13px] font-bold cursor-pointer"
        >
          Ещё
        </button>
      </div>

      {sheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 pb-[calc(56px+env(safe-area-inset-bottom))]"
          onClick={() => setSheetOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Панель учёбы"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-h-[75dvh] rounded-t-[20px] bg-[#262421] border-t border-[#3C3A37] shadow-[0_-12px_36px_rgba(0,0,0,0.6)] flex flex-col animate-sheet-slide-up"
          >
            <div className="flex items-center justify-between px-4 pt-3 pb-2 border-b border-[#3C3A37]">
              <span className="text-[16px] font-bold text-[#FFFFFF]">Ещё</span>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                aria-label="Закрыть"
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#BABABA] hover:bg-[#312E2B] hover:text-[#FFFFFF] cursor-pointer"
              >
                <X className="w-5 h-5" strokeWidth={1.75} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-3 pb-5">
              <DailyPuzzleCard
                solvedDates={hubState.solvedPuzzleDates}
                onPuzzleSolved={onPuzzleSolved}
                boardSize={248}
                boardId="daily-puzzle-mobile"
              />
              <AchievementsCard unlockedIds={hubState.unlockedAchievements} stars={hubState.stars} />
              <WeakTopicsCard
                topics={weakTopics}
                onReviewTopic={(id) => {
                  setSheetOpen(false);
                  onReviewTopic(id);
                }}
              />
              <CoachTipCard />
            </div>
          </div>
        </div>
      )}
    </>
  );
};

/* Helper to build weak topics cleanly from progress store */
export function getWeakTopicsList(progress: UserProgressStore): WeakTopicItem[] {
  return Object.values(progress.topicStats ?? {})
    .map((t) => ({
      ...t,
      computedAccuracy: t.attempts > 0 ? Math.round((t.correct / t.attempts) * 100) : 0,
    }))
    .filter((t) => t.attempts > 0 && t.computedAccuracy < 75)
    .sort((a, b) => a.computedAccuracy - b.computedAccuracy || (b.attempts - b.correct) - (a.attempts - a.correct))
    .slice(0, 3);
}
