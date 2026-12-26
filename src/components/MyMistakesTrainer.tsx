import React, { useCallback, useMemo, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import type { Arrow } from 'react-chessboard';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Lightbulb,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { InteractiveBoard } from './InteractiveBoard';
import { ClassificationBadge } from './ClassificationUI';
import { KnEmptyState } from './ui/Primitives';
import { useBoardSize } from '../hooks/useBoardSize';
import { useIsMobileViewport } from '../hooks/useIsMobileViewport';
import { chessSounds } from '../utils/sounds';
import { getPieceLabelRu } from '../utils/lichessPuzzles';
import {
  getLocalDateKey,
  recordMistakeSolved,
  type SavedMistake,
} from '../utils/myMistakes';

type TrainerPhase = 'solving' | 'solved' | 'done';

interface TrainerFeedback {
  tone: 'neutral' | 'mistake' | 'hint' | 'solved' | 'mastered';
  title: string;
  text?: string;
}

const HINT_ARROW_COLOR = 'rgba(129, 182, 76, 0.9)';
const HINT_SQUARE_STYLE: React.CSSProperties = {
  backgroundColor: 'rgba(245, 158, 11, 0.34)',
  boxShadow: 'inset 0 0 0 2px rgba(245, 158, 11, 0.78)',
};

interface MyMistakesTrainerProps {
  initialMistakes: SavedMistake[];
  onMistakesChange: (next: SavedMistake[]) => void;
  onExit: () => void;
}

export const MyMistakesTrainer: React.FC<MyMistakesTrainerProps> = ({
  initialMistakes,
  onMistakesChange,
  onExit,
}) => {
  const todayKey = useMemo(() => getLocalDateKey(), []);

  // Order positions: unsolved-today first, preserving saved order within each group
  const [queue, setQueue] = useState<SavedMistake[]>(() => {
    const due: SavedMistake[] = [];
    const alreadyToday: SavedMistake[] = [];
    for (const m of initialMistakes) {
      if (m.solvedDates.includes(todayKey)) alreadyToday.push(m);
      else due.push(m);
    }
    return [...due, ...alreadyToday];
  });
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [phase, setPhase] = useState<TrainerPhase>(
    initialMistakes.length > 0 ? 'solving' : 'done'
  );
  const [orientation, setOrientation] = useState<'w' | 'b'>(
    () => queue[0]?.playerColor ?? 'w'
  );
  const [solvedFen, setSolvedFen] = useState<string | null>(null);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [masteredCount, setMasteredCount] = useState<number>(0);
  const [solvedInSession, setSolvedInSession] = useState<number>(0);
  const [feedback, setFeedback] = useState<TrainerFeedback | null>(() => {
    const first = queue[0];
    if (!first) return null;
    const solvedToday = first.solvedDates.includes(todayKey);
    return {
      tone: 'neutral',
      title: first.playerColor === 'w' ? 'Ход белых' : 'Ход чёрных',
      text: solvedToday
        ? `Вы уже решали эту позицию сегодня (${first.solvedDates.length}/2 дн.). Найдите лучший ход снова.`
        : `В партии был ход ${first.myMoveSan}. Найдите лучший ход Stockfish.`,
    };
  });

  const { isMobile } = useIsMobileViewport();
  const { containerRef, boardSize } = useBoardSize({
    reservedVerticalPx: 112,
    mobileReservedVerticalPx: 292,
    minSize: 220,
    maxSize: 700,
  });

  const currentItem = queue[currentIdx] ?? null;
  const displayedFen = solvedFen ?? currentItem?.fen ?? new Chess().fen();

  const loadItem = useCallback(
    (item: SavedMistake | undefined) => {
      if (!item) {
        setPhase('done');
        setSolvedFen(null);
        setLastMove(null);
        setHintLevel(0);
        setFeedback(null);
        return;
      }
      setOrientation(item.playerColor);
      setSolvedFen(null);
      setLastMove(null);
      setHintLevel(0);
      setPhase('solving');
      const solvedToday = item.solvedDates.includes(todayKey);
      setFeedback({
        tone: 'neutral',
        title: item.playerColor === 'w' ? 'Ход белых' : 'Ход чёрных',
        text: solvedToday
          ? `Вы уже решали эту позицию сегодня (${item.solvedDates.length}/2 дн.). Найдите лучший ход снова.`
          : `В партии был ход ${item.myMoveSan}. Найдите лучший ход Stockfish.`,
      });
    },
    [todayKey]
  );

  const handleNext = useCallback(() => {
    chessSounds.uiClick();
    const nextIdx = currentIdx + 1;
    if (nextIdx >= queue.length) {
      setPhase('done');
      setSolvedFen(null);
      setLastMove(null);
      setHintLevel(0);
      return;
    }
    setCurrentIdx(nextIdx);
    loadItem(queue[nextIdx]);
  }, [currentIdx, queue, loadItem]);

  const handleRestart = useCallback(() => {
    chessSounds.uiClick();
    const freshDue: SavedMistake[] = [];
    const freshToday: SavedMistake[] = [];
    // Keep only non-mastered items currently remaining in storage
    for (const m of initialMistakes) {
      if (m.solvedDates.includes(todayKey)) freshToday.push(m);
      else freshDue.push(m);
    }
    const nextQueue = [...freshDue, ...freshToday];
    setQueue(nextQueue);
    setCurrentIdx(0);
    loadItem(nextQueue[0]);
  }, [initialMistakes, todayKey, loadItem]);

  const handleUserMove = useCallback(
    ({ from, to, promotion }: { from: string; to: string; promotion?: string }): boolean => {
      if (phase !== 'solving' || !currentItem) return false;
      const g = new Chess(currentItem.fen);
      let moved;
      try {
        moved = g.move({ from, to, promotion: promotion ?? 'q' });
      } catch {
        return false;
      }
      if (!moved) return false;

      const playedUci = `${moved.from}${moved.to}${moved.promotion ?? ''}`.toLowerCase();
      const expectedUci = currentItem.bestMoveUci.toLowerCase();
      const expectedFromTo = expectedUci.slice(0, 4);
      const playedFromTo = playedUci.slice(0, 4);
      const isCorrect =
        playedUci === expectedUci ||
        (expectedUci.length === 4 && playedFromTo === expectedFromTo);

      if (isCorrect) {
        if (moved.san.includes('#')) chessSounds.checkmate();
        else if (moved.san.includes('+')) chessSounds.check();
        else if (moved.captured) chessSounds.capture();
        else chessSounds.move();
        chessSounds.success();

        setSolvedFen(g.fen());
        setLastMove({ from: moved.from, to: moved.to });
        setHintLevel(0);
        setPhase('solved');
        setSolvedInSession((c) => c + 1);

        const res = recordMistakeSolved(currentItem.id, todayKey);
        onMistakesChange(res.list);

        if (res.removed) {
          setMasteredCount((c) => c + 1);
          setFeedback({
            tone: 'mastered',
            title: `Верно! ${currentItem.bestMoveSan}`,
            text: 'Решено в 2 разных дня — позиция убрана из списка «Мои ошибки».',
          });
        } else {
          const alreadySolvedToday = currentItem.solvedDates.includes(todayKey);
          setFeedback({
            tone: 'solved',
            title: `Верно! ${currentItem.bestMoveSan}`,
            text: alreadySolvedToday
              ? 'Прогресс 1/2 дня. Вернитесь к этой позиции в другой день, чтобы убрать её из списка.'
              : 'Прогресс 1/2 дня. Повторите в другой день — и позиция уберётся из списка.',
          });
          setQueue((prev) =>
            prev.map((it) =>
              it.id === currentItem.id && !it.solvedDates.includes(todayKey)
                ? { ...it, solvedDates: [...it.solvedDates, todayKey] }
                : it
            )
          );
        }
        return true;
      }

      chessSounds.error();
      if (playedUci === currentItem.myMoveUci.toLowerCase()) {
        setFeedback({
          tone: 'mistake',
          title: 'Это ваш прежний ход',
          text: `Ход ${moved.san} был ошибкой в партии. Попробуйте найти сильнейший вариант.`,
        });
      } else {
        setFeedback({
          tone: 'mistake',
          title: 'Попробуй ещё',
          text: `Ход ${moved.san} — не лучший в этой позиции.`,
        });
      }
      return false;
    },
    [phase, currentItem, todayKey, onMistakesChange]
  );

  const handleHint = useCallback(() => {
    if (phase !== 'solving' || !currentItem) return;
    const from = currentItem.bestMoveUci.slice(0, 2);
    const to = currentItem.bestMoveUci.slice(2, 4);
    chessSounds.uiClick();
    const nextLevel: 1 | 2 = hintLevel === 0 ? 1 : 2;
    setHintLevel(nextLevel);

    const g = new Chess(currentItem.fen);
    const piece = g.get(from as Square);
    const pieceLabel = getPieceLabelRu(piece?.type);

    if (nextLevel === 1) {
      setFeedback({
        tone: 'hint',
        title: 'Подсказка',
        text: `Походите ${pieceLabel} с поля ${from.toUpperCase()}. Нажмите ещё раз, чтобы увидеть стрелку.`,
      });
    } else {
      setFeedback({
        tone: 'hint',
        title: 'Подсказка',
        text: `Лучший ход: ${from.toUpperCase()} → ${to.toUpperCase()} (${currentItem.bestMoveSan}).`,
      });
    }
  }, [phase, currentItem, hintLevel]);

  const hintArrows = useMemo<Arrow[]>(() => {
    if (phase !== 'solving' || !currentItem || hintLevel < 2) return [];
    const from = currentItem.bestMoveUci.slice(0, 2);
    const to = currentItem.bestMoveUci.slice(2, 4);
    return [{ startSquare: from, endSquare: to, color: HINT_ARROW_COLOR }];
  }, [phase, currentItem, hintLevel]);

  const hintSquareStyles = useMemo<Record<string, React.CSSProperties>>(() => {
    if (phase !== 'solving' || !currentItem || hintLevel < 1) return {};
    const from = currentItem.bestMoveUci.slice(0, 2);
    return { [from]: HINT_SQUARE_STYLE };
  }, [phase, currentItem, hintLevel]);

  const renderFeedbackCard = (compact?: boolean) => {
    if (!feedback) return null;
    const surfaceClass =
      feedback.tone === 'solved' || feedback.tone === 'mastered'
        ? 'bg-[#2C3326]/75 border-[#81B64C]/45'
        : feedback.tone === 'mistake'
        ? 'bg-[#3A2726]/75 border-[#CA3431]/55'
        : feedback.tone === 'hint'
        ? 'bg-[#352E22]/75 border-[#F59E0B]/45'
        : 'bg-[#312E2B] border-[#3C3A37]';

    const icon =
      feedback.tone === 'solved' || feedback.tone === 'mastered' ? (
        <CheckCircle2 className="w-4 h-4 text-[#81B64C] shrink-0 mt-0.5" strokeWidth={2} />
      ) : feedback.tone === 'mistake' ? (
        <XCircle className="w-4 h-4 text-[#FF7769] shrink-0 mt-0.5" strokeWidth={2} />
      ) : feedback.tone === 'hint' ? (
        <Lightbulb className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" strokeWidth={2} />
      ) : (
        <span
          aria-hidden="true"
          className={`mt-1 h-3 w-3 rounded-full shrink-0 border ${
            currentItem?.playerColor === 'w'
              ? 'bg-[#FFFFFF] border-[#BABABA]'
              : 'bg-[#262421] border-[#BABABA]'
          }`}
        />
      );

    return (
      <div
        className={`rounded-[10px] border ${surfaceClass} ${compact ? 'px-3 py-2.5' : 'p-3.5'}`}
      >
        <div className="flex items-start gap-2.5">
          {icon}
          <div className="min-w-0 space-y-0.5">
            <div className="text-[14px] font-bold text-[#FFFFFF] leading-snug">
              {feedback.title}
            </div>
            {feedback.text && (
              <p className="text-[12.5px] leading-relaxed text-[#E2E0DC]">{feedback.text}</p>
            )}
          </div>
        </div>
      </div>
    );
  };

  if (phase === 'done' || !currentItem) {
    const remainingCount = initialMistakes.length;
    return (
      <div className="flex h-full w-full items-center justify-center p-4">
        <div className="w-full max-w-[460px]">
          <KnEmptyState
            icon={<CheckCircle2 className="w-7 h-7 text-[#81B64C]" strokeWidth={1.85} />}
            title={
              remainingCount === 0
                ? 'Все ошибки проработаны!'
                : 'Тренировка завершена'
            }
            description={
              remainingCount === 0
                ? 'Вы решили сохранённые позиции в 2 разных дня — список «Мои ошибки» пуст.'
                : `Решено за тренировку: ${solvedInSession}${
                    masteredCount > 0 ? ` · убрано из списка: ${masteredCount}` : ''
                  }. Осталось позиций: ${remainingCount}.`
            }
            action={
              <div className="flex flex-wrap items-center justify-center gap-2">
                {remainingCount > 0 && (
                  <button
                    type="button"
                    onClick={handleRestart}
                    className="btn-chess-primary inline-flex min-h-[44px] items-center gap-2 rounded-[8px] px-4 text-[14px] font-bold cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" strokeWidth={1.85} />
                    Пройти ещё раз
                  </button>
                )}
                <button
                  type="button"
                  onClick={onExit}
                  className="btn-chess-secondary inline-flex min-h-[44px] items-center gap-2 rounded-[8px] px-4 text-[14px] font-bold cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" strokeWidth={1.85} />
                  К разбору
                </button>
              </div>
            }
          />
        </div>
      </div>
    );
  }

  const solvedDaysLabel = `${Math.min(2, currentItem.solvedDates.length)}/2 дн.`;
  const isLast = currentIdx >= queue.length - 1;

  if (isMobile) {
    return (
      <div
        ref={containerRef}
        className="flex h-full w-full flex-col items-center justify-between gap-1.5 overflow-hidden py-0.5"
      >
        {/* Top bar */}
        <div
          style={{ width: `${boardSize}px` }}
          className="flex h-[40px] shrink-0 items-center justify-between gap-2 max-w-full"
        >
          <button
            type="button"
            onClick={onExit}
            className="btn-chess-secondary inline-flex h-[36px] items-center gap-1 rounded-[7px] px-2.5 text-[13px] font-semibold shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.9} />
            Назад
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <ClassificationBadge classification={currentItem.classification} size="xs" />
            <span className="font-mono text-[13px] font-bold text-[#FFFFFF] tabular-nums">
              {currentIdx + 1}/{queue.length}
            </span>
            <span className="font-mono text-[12px] text-[#81B64C] tabular-nums">
              {solvedDaysLabel}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
            aria-label="Перевернуть доску"
            className="btn-chess-secondary flex h-[36px] w-[36px] items-center justify-center rounded-[7px] shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.85} />
          </button>
        </div>

        {/* Board */}
        <InteractiveBoard
          boardId="mistakes-board"
          fen={displayedFen}
          orientation={orientation}
          size={boardSize}
          lastMove={lastMove}
          arrows={hintArrows}
          customSquareStyles={hintSquareStyles}
          canMoveColor={phase === 'solving' ? currentItem.playerColor : 'none'}
          onUserMove={handleUserMove}
        />

        {/* Feedback */}
        <div style={{ width: `${boardSize}px` }} className="max-w-full shrink-0">
          {renderFeedbackCard(true)}
        </div>

        {/* Controls */}
        <div
          style={{ width: `${boardSize}px` }}
          className="grid grid-cols-2 gap-2 max-w-full shrink-0"
        >
          <button
            type="button"
            onClick={handleHint}
            disabled={phase !== 'solving'}
            className="btn-chess-secondary flex h-[46px] items-center justify-center gap-1.5 rounded-[8px] text-[14px] font-semibold disabled:opacity-40 cursor-pointer"
          >
            <Lightbulb className="w-4 h-4 text-[#F59E0B]" strokeWidth={1.85} />
            Подсказка
          </button>
          <button
            type="button"
            onClick={handleNext}
            className="btn-chess-primary flex h-[46px] items-center justify-center gap-1.5 rounded-[8px] text-[14px] font-bold cursor-pointer"
          >
            {isLast ? 'Завершить' : 'Следующая'}
            <ArrowRight className="w-4 h-4" strokeWidth={2} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-3 lg:gap-4 lg:h-full lg:overflow-hidden items-start">
      {/* Left: Board */}
      <div
        ref={containerRef}
        className="flex flex-col items-center justify-center w-full lg:h-full min-h-0"
      >
        <InteractiveBoard
          boardId="mistakes-board"
          fen={displayedFen}
          orientation={orientation}
          size={boardSize}
          lastMove={lastMove}
          arrows={hintArrows}
          customSquareStyles={hintSquareStyles}
          canMoveColor={phase === 'solving' ? currentItem.playerColor : 'none'}
          onUserMove={handleUserMove}
        />
      </div>

      {/* Right: Panel */}
      <aside className="kn-panel flex flex-col lg:h-full lg:max-h-full lg:overflow-hidden min-h-0">
        <div className="p-4 flex flex-col gap-4 flex-1 min-h-0 overflow-y-auto">
          <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#3C3A37]">
            <div className="min-w-0">
              <h1 className="text-[19px] font-bold tracking-tight text-[#FFFFFF] leading-tight">
                Мои ошибки
              </h1>
              <p className="mt-0.5 text-[12.5px] text-[#BABABA] truncate">
                {currentItem.sourceTitle || `Ход ${currentItem.moveNumber}`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
              title="Перевернуть доску"
              aria-label="Перевернуть доску"
              className="btn-chess-secondary p-2 rounded-[7px] shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="kn-subcard p-3">
              <div className="text-[11.5px] font-medium text-[#BABABA]">Позиция</div>
              <div className="mt-1 font-mono text-[20px] font-bold leading-none text-[#FFFFFF] tabular-nums">
                {currentIdx + 1} / {queue.length}
              </div>
            </div>
            <div className="kn-subcard p-3">
              <div className="text-[11.5px] font-medium text-[#BABABA]">Закреплено</div>
              <div className="mt-1 font-mono text-[20px] font-bold leading-none text-[#81B64C] tabular-nums">
                {phase === 'solved' && currentItem.solvedDates.length < 2
                  ? Math.min(2, currentItem.solvedDates.length + (currentItem.solvedDates.includes(todayKey) ? 0 : 1))
                  : Math.min(2, currentItem.solvedDates.length)}
                /2 дн.
              </div>
            </div>
          </div>

          <div className="kn-subcard px-3 py-2.5 flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-[13px] font-semibold text-[#FFFFFF] min-w-0">
              <ClassificationBadge classification={currentItem.classification} size="xs" />
              <span className="truncate">
                {currentItem.classification === 'blunder' ? 'Зевок' : 'Ошибка'} в партии
              </span>
            </span>
            <span className="font-mono text-[12.5px] font-bold text-[#BABABA] shrink-0">
              {currentItem.moveNumber}
              {currentItem.playerColor === 'b' ? '…' : '.'} {currentItem.myMoveSan}
            </span>
          </div>

          {renderFeedbackCard(false)}

          <div className="mt-auto space-y-2 pt-2">
            <button
              type="button"
              onClick={handleHint}
              disabled={phase !== 'solving'}
              className="btn-chess-secondary flex h-[44px] w-full items-center justify-center gap-2 rounded-[8px] text-[14px] font-semibold disabled:opacity-40 cursor-pointer"
            >
              <Lightbulb className="w-4 h-4 text-[#F59E0B]" strokeWidth={1.85} />
              Подсказка
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="btn-chess-primary flex h-[48px] w-full items-center justify-center gap-2 rounded-[8px] text-[15px] font-bold cursor-pointer"
            >
              {isLast ? 'Завершить тренировку' : 'Следующая'}
              <ArrowRight className="w-4 h-4" strokeWidth={2} />
            </button>
            <button
              type="button"
              onClick={onExit}
              className="btn-chess-secondary flex h-[40px] w-full items-center justify-center gap-1.5 rounded-[8px] text-[13px] font-semibold cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={1.8} />
              Вернуться к разбору
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
};
