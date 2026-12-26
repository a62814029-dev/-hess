import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import type { Arrow } from 'react-chessboard';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Flame,
  Lightbulb,
  Loader2,
  RefreshCw,
  Trophy,
  WifiOff,
  XCircle,
} from 'lucide-react';
import type { PieceColor } from '../types/chess';
import { InteractiveBoard } from './InteractiveBoard';
import { KnEmptyState } from './ui/Primitives';
import { useBoardSize } from '../hooks/useBoardSize';
import { useIsMobileViewport } from '../hooks/useIsMobileViewport';
import { chessSounds } from '../utils/sounds';
import {
  fetchLichessPuzzle,
  getPieceLabelRu,
  loadPuzzleStats,
  loadSavedPuzzleAngle,
  parseUci,
  PUZZLE_ANGLES,
  PuzzleFetchError,
  savePuzzleAngle,
  savePuzzleStats,
  type LoadedLichessPuzzle,
  type PuzzleAngle,
  type PuzzleStreakStats,
} from '../utils/lichessPuzzles';

type PuzzlePhase = 'loading' | 'error' | 'solving' | 'opponent_turn' | 'solved';

interface FeedbackState {
  tone: 'neutral' | 'correct' | 'mistake' | 'hint' | 'solved';
  title: string;
  text?: string;
}

const HINT_ARROW_COLOR = 'rgba(129, 182, 76, 0.9)';
const HINT_SQUARE_STYLE: React.CSSProperties = {
  backgroundColor: 'rgba(245, 158, 11, 0.34)',
  boxShadow: 'inset 0 0 0 2px rgba(245, 158, 11, 0.78)',
};

export const PuzzlesMode: React.FC = () => {
  const [angle, setAngle] = useState<PuzzleAngle>(() => loadSavedPuzzleAngle());
  const [stats, setStats] = useState<PuzzleStreakStats>(() => loadPuzzleStats());
  const [puzzle, setPuzzle] = useState<LoadedLichessPuzzle | null>(null);
  const [fen, setFen] = useState<string>(() => new Chess().fen());
  const [orientation, setOrientation] = useState<PieceColor>('w');
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [solutionIdx, setSolutionIdx] = useState<number>(0);
  const [phase, setPhase] = useState<PuzzlePhase>('loading');
  const [errorInfo, setErrorInfo] = useState<{
    kind: 'offline' | 'timeout' | 'server' | 'invalid';
    message: string;
  } | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [hadMistake, setHadMistake] = useState<boolean>(false);

  const abortRef = useRef<AbortController | null>(null);
  const replyTimerRef = useRef<number | null>(null);
  const sessionRef = useRef<number>(0);
  const seenIdsRef = useRef<Set<string>>(new Set());

  const { isMobile } = useIsMobileViewport();
  const { containerRef, boardSize } = useBoardSize({
    reservedVerticalPx: 96,
    mobileReservedVerticalPx: 300,
    minSize: 220,
    maxSize: 720,
  });

  const clearTimersAndAbort = useCallback(() => {
    if (replyTimerRef.current !== null) {
      window.clearTimeout(replyTimerRef.current);
      replyTimerRef.current = null;
    }
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  const loadNextPuzzle = useCallback(
    async (targetAngle: PuzzleAngle) => {
      clearTimersAndAbort();
      const sid = ++sessionRef.current;
      const controller = new AbortController();
      abortRef.current = controller;

      setPhase('loading');
      setErrorInfo(null);
      setFeedback(null);
      setHintLevel(0);
      setHadMistake(false);

      try {
        const loaded = await fetchLichessPuzzle(targetAngle, {
          signal: controller.signal,
          excludeIds: seenIdsRef.current,
        });
        if (sid !== sessionRef.current) return;

        seenIdsRef.current.add(loaded.id);
        if (seenIdsRef.current.size > 50) {
          const oldest = seenIdsRef.current.values().next().value;
          if (oldest) seenIdsRef.current.delete(oldest);
        }

        const angleMeta = PUZZLE_ANGLES.find((a) => a.id === targetAngle);
        setPuzzle(loaded);
        setFen(loaded.fen);
        setOrientation(loaded.playerColor);
        setLastMove(loaded.lastMove);
        setSolutionIdx(0);
        setPhase('solving');
        setFeedback({
          tone: 'neutral',
          title: loaded.playerColor === 'w' ? 'Ход белых' : 'Ход чёрных',
          text: angleMeta?.hint ?? 'Найдите лучший ход.',
        });
      } catch (err) {
        if (sid !== sessionRef.current) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (err instanceof PuzzleFetchError) {
          setErrorInfo({ kind: err.kind, message: err.message });
        } else {
          setErrorInfo({
            kind: 'offline',
            message: 'Не удалось загрузить задачу. Проверьте интернет и попробуйте снова.',
          });
        }
        setPuzzle(null);
        setPhase('error');
      }
    },
    [clearTimersAndAbort]
  );

  useEffect(() => {
    void loadNextPuzzle(angle);
    return () => {
      sessionRef.current++;
      clearTimersAndAbort();
    };
  }, [angle, loadNextPuzzle, clearTimersAndAbort]);

  const handleSelectAngle = useCallback(
    (nextAngle: PuzzleAngle) => {
      chessSounds.uiClick();
      savePuzzleAngle(nextAngle);
      if (nextAngle === angle) {
        void loadNextPuzzle(nextAngle);
      } else {
        setAngle(nextAngle);
      }
    },
    [angle, loadNextPuzzle]
  );

  const commitStats = useCallback((updater: (prev: PuzzleStreakStats) => PuzzleStreakStats) => {
    setStats((prev) => {
      const next = updater(prev);
      savePuzzleStats(next);
      return next;
    });
  }, []);

  const handlePuzzleSolved = useCallback(
    (solvedCleanly: boolean) => {
      setPhase('solved');
      setHintLevel(0);
      chessSounds.success();
      if (solvedCleanly) {
        commitStats((prev) => {
          const nextCurrent = prev.currentStreak + 1;
          return {
            currentStreak: nextCurrent,
            bestStreak: Math.max(prev.bestStreak, nextCurrent),
            totalSolved: prev.totalSolved + 1,
          };
        });
        setFeedback({
          tone: 'solved',
          title: 'Задача решена!',
          text: 'Серия увеличена. Нажмите «Следующая», чтобы продолжить.',
        });
      } else {
        commitStats((prev) => ({
          ...prev,
          totalSolved: prev.totalSolved + 1,
        }));
        setFeedback({
          tone: 'solved',
          title: 'Задача решена!',
          text: 'Отлично! В следующей задаче попробуйте решить без ошибок.',
        });
      }
    },
    [commitStats]
  );

  const playOpponentReply = useCallback(
    (currentFen: string, replyUci: string, nextIdxAfterReply: number, sid: number) => {
      const parsed = parseUci(replyUci);
      if (!parsed) {
        setPhase('solving');
        return;
      }
      setPhase('opponent_turn');
      setFeedback({
        tone: 'correct',
        title: 'Верно!',
        text: 'Соперник отвечает…',
      });

      replyTimerRef.current = window.setTimeout(() => {
        if (sid !== sessionRef.current) return;
        const g = new Chess(currentFen);
        try {
          const moved = g.move({
            from: parsed.from,
            to: parsed.to,
            promotion: parsed.promotion,
          });
          if (!moved) {
            setPhase('solving');
            return;
          }
          if (moved.san.includes('#')) chessSounds.checkmate();
          else if (moved.san.includes('+')) chessSounds.check();
          else if (moved.flags.includes('k') || moved.flags.includes('q')) chessSounds.castle();
          else if (moved.captured) chessSounds.capture();
          else chessSounds.move();

          setFen(g.fen());
          setLastMove({ from: moved.from, to: moved.to });
          setSolutionIdx(nextIdxAfterReply);
          setPhase('solving');
          setFeedback({
            tone: 'neutral',
            title: 'Продолжайте!',
            text: `Соперник сыграл ${moved.san}. Найдите следующий ход.`,
          });
        } catch {
          setPhase('solving');
        }
      }, 480);
    },
    []
  );

  const handleUserMove = useCallback(
    ({ from, to, promotion }: { from: string; to: string; promotion?: string }): boolean => {
      if (phase !== 'solving' || !puzzle) return false;
      const expectedRaw = puzzle.solutionUci[solutionIdx];
      if (!expectedRaw) return false;

      const g = new Chess(fen);
      let moved;
      try {
        moved = g.move({ from, to, promotion: promotion ?? 'q' });
      } catch {
        return false;
      }
      if (!moved) return false;

      const playedUci = `${moved.from}${moved.to}${moved.promotion ?? ''}`.toLowerCase();
      const expectedUci = expectedRaw.toLowerCase();
      const isMateEnding = g.isCheckmate() && (angle === 'mateIn1' || angle === 'mateIn2' || solutionIdx >= puzzle.solutionUci.length - 1);

      if (playedUci === expectedUci || isMateEnding) {
        if (moved.san.includes('#')) chessSounds.checkmate();
        else if (moved.san.includes('+')) chessSounds.check();
        else if (moved.flags.includes('k') || moved.flags.includes('q')) chessSounds.castle();
        else if (moved.captured) chessSounds.capture();
        else chessSounds.move();

        const nextFen = g.fen();
        setFen(nextFen);
        setLastMove({ from: moved.from, to: moved.to });
        setHintLevel(0);

        const nextIdx = solutionIdx + 1;
        if (nextIdx >= puzzle.solutionUci.length || g.isCheckmate()) {
          setSolutionIdx(nextIdx);
          handlePuzzleSolved(!hadMistake);
        } else {
          setSolutionIdx(nextIdx);
          playOpponentReply(nextFen, puzzle.solutionUci[nextIdx], nextIdx + 1, sessionRef.current);
        }
        return true;
      }

      // Wrong move
      chessSounds.error();
      setFeedback({
        tone: 'mistake',
        title: 'Попробуй ещё',
        text: `Ход ${moved.san} не решает задачу. Найдите сильнейшее продолжение.`,
      });
      if (!hadMistake) {
        setHadMistake(true);
        commitStats((prev) => ({
          ...prev,
          currentStreak: 0,
        }));
      }
      return false;
    },
    [phase, puzzle, solutionIdx, fen, angle, hadMistake, handlePuzzleSolved, playOpponentReply, commitStats]
  );

  const handleHint = useCallback(() => {
    if (phase !== 'solving' || !puzzle) return;
    const expectedRaw = puzzle.solutionUci[solutionIdx];
    if (!expectedRaw) return;
    const parsed = parseUci(expectedRaw);
    if (!parsed) return;

    chessSounds.uiClick();
    const nextLevel: 1 | 2 = hintLevel === 0 ? 1 : 2;
    setHintLevel(nextLevel);

    const g = new Chess(fen);
    const piece = g.get(parsed.from as Square);
    const pieceLabel = getPieceLabelRu(piece?.type);

    if (nextLevel === 1) {
      setFeedback({
        tone: 'hint',
        title: 'Подсказка',
        text: `Походите ${pieceLabel} с поля ${parsed.from.toUpperCase()}. Нажмите ещё раз, чтобы увидеть стрелку.`,
      });
    } else {
      setFeedback({
        tone: 'hint',
        title: 'Подсказка',
        text: `Лучший ход: ${parsed.from.toUpperCase()} → ${parsed.to.toUpperCase()}.`,
      });
    }
  }, [phase, puzzle, solutionIdx, fen, hintLevel]);

  const hintArrows = useMemo<Arrow[]>(() => {
    if (phase !== 'solving' || !puzzle || hintLevel < 2) return [];
    const expectedRaw = puzzle.solutionUci[solutionIdx];
    if (!expectedRaw) return [];
    const parsed = parseUci(expectedRaw);
    if (!parsed) return [];
    return [
      {
        startSquare: parsed.from,
        endSquare: parsed.to,
        color: HINT_ARROW_COLOR,
      },
    ];
  }, [phase, puzzle, solutionIdx, hintLevel]);

  const hintSquareStyles = useMemo<Record<string, React.CSSProperties>>(() => {
    if (phase !== 'solving' || !puzzle || hintLevel < 1) return {};
    const expectedRaw = puzzle.solutionUci[solutionIdx];
    if (!expectedRaw) return {};
    const parsed = parseUci(expectedRaw);
    if (!parsed) return {};
    return {
      [parsed.from]: HINT_SQUARE_STYLE,
    };
  }, [phase, puzzle, solutionIdx, hintLevel]);

  const angleMeta = PUZZLE_ANGLES.find((a) => a.id === angle) ?? PUZZLE_ANGLES[0];
  const playerMovesTotal = puzzle ? Math.ceil(puzzle.solutionUci.length / 2) : 0;
  const playerMovesDone = Math.min(playerMovesTotal, Math.floor(solutionIdx / 2));

  const renderFeedbackCard = (compact?: boolean) => {
    if (phase === 'loading') {
      return (
        <div className={`kn-subcard flex items-center gap-2.5 ${compact ? 'px-3 py-2.5' : 'p-3.5'}`}>
          <Loader2 className="w-4 h-4 animate-spin text-[#81B64C] shrink-0" strokeWidth={2} />
          <span className="text-[13.5px] text-[#BABABA]">Загружаем задачу с Lichess…</span>
        </div>
      );
    }

    if (!feedback) return null;

    const surfaceClass =
      feedback.tone === 'solved' || feedback.tone === 'correct'
        ? 'bg-[#2C3326]/75 border-[#81B64C]/40'
        : feedback.tone === 'mistake'
        ? 'bg-[#3A2726]/75 border-[#CA3431]/55'
        : feedback.tone === 'hint'
        ? 'bg-[#352E22]/75 border-[#F59E0B]/45'
        : 'bg-[#312E2B] border-[#3C3A37]';

    const icon =
      feedback.tone === 'solved' || feedback.tone === 'correct' ? (
        <CheckCircle2 className="w-4 h-4 text-[#81B64C] shrink-0 mt-0.5" strokeWidth={2} />
      ) : feedback.tone === 'mistake' ? (
        <XCircle className="w-4 h-4 text-[#FF7769] shrink-0 mt-0.5" strokeWidth={2} />
      ) : feedback.tone === 'hint' ? (
        <Lightbulb className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" strokeWidth={2} />
      ) : (
        <span
          aria-hidden="true"
          className={`mt-1 h-3 w-3 rounded-full shrink-0 border ${
            puzzle?.playerColor === 'w'
              ? 'bg-[#FFFFFF] border-[#BABABA]'
              : 'bg-[#262421] border-[#BABABA]'
          }`}
        />
      );

    return (
      <div
        className={`rounded-[10px] border ${surfaceClass} ${compact ? 'px-3 py-2.5' : 'p-3.5'} transition-colors`}
      >
        <div className="flex items-start gap-2.5">
          {icon}
          <div className="min-w-0 space-y-0.5">
            <div className="text-[14px] font-bold text-[#FFFFFF] leading-snug">{feedback.title}</div>
            {feedback.text && (
              <p className="text-[12.5px] leading-relaxed text-[#E2E0DC]">{feedback.text}</p>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderErrorView = () => (
    <KnEmptyState
      icon={
        errorInfo?.kind === 'offline' ? (
          <WifiOff className="w-6 h-6 text-[#FF7769]" strokeWidth={1.75} />
        ) : (
          <AlertTriangle className="w-6 h-6 text-[#F59E0B]" strokeWidth={1.75} />
        )
      }
      title={errorInfo?.kind === 'offline' ? 'Нет подключения к сети' : 'Не удалось загрузить задачу'}
      description={
        errorInfo?.message || 'Сервер Lichess сейчас не отвечает. Попробуйте ещё раз чуть позже.'
      }
      action={
        <button
          type="button"
          onClick={() => void loadNextPuzzle(angle)}
          className="btn-chess-primary inline-flex min-h-[44px] items-center gap-2 rounded-[8px] px-5 text-[14px] font-bold cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" strokeWidth={1.9} />
          Повторить попытку
        </button>
      }
    />
  );

  // Mobile layout
  if (isMobile) {
    return (
      <div
        ref={containerRef}
        className="flex h-full w-full flex-col items-center justify-between gap-1.5 overflow-hidden py-0.5"
      >
        {/* Top row: counters + board flip */}
        <div
          style={{ width: `${boardSize}px` }}
          className="flex h-[38px] shrink-0 items-center justify-between gap-2 max-w-full"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[#FFFFFF]">
              <Flame
                className={`w-4 h-4 shrink-0 ${
                  stats.currentStreak > 0 ? 'text-[#F59E0B]' : 'text-[#77736D]'
                }`}
                strokeWidth={2}
              />
              <span className="font-mono tabular-nums">{stats.currentStreak}</span>
            </div>
            <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[#BABABA]">
              <Trophy
                className={`w-4 h-4 shrink-0 ${
                  stats.bestStreak > 0 ? 'text-[#81B64C]' : 'text-[#77736D]'
                }`}
                strokeWidth={2}
              />
              <span className="font-mono tabular-nums">{stats.bestStreak}</span>
            </div>
            {puzzle && puzzle.rating > 0 && (
              <span className="font-mono text-[12px] text-[#9A9690] tabular-nums truncate">
                {puzzle.rating}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
            aria-label="Перевернуть доску"
            className="btn-chess-secondary flex h-[34px] w-[34px] items-center justify-center rounded-[7px] shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.85} />
          </button>
        </div>

        {/* Theme selector */}
        <div
          role="tablist"
          aria-label="Тема задач"
          style={{ width: `${boardSize}px` }}
          className="grid grid-cols-4 gap-1 max-w-full rounded-[8px] bg-[#262421] border border-[#3C3A37] p-1 shrink-0"
        >
          {PUZZLE_ANGLES.map((opt) => {
            const active = angle === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectAngle(opt.id)}
                className={`h-[34px] rounded-[6px] px-1 text-[12px] font-semibold transition-colors whitespace-nowrap truncate cursor-pointer ${
                  active
                    ? 'bg-[#81B64C] text-[#FFFFFF]'
                    : 'text-[#BABABA] hover:text-[#FFFFFF] active:bg-[#312E2B]'
                }`}
              >
                {opt.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Board or Error */}
        {phase === 'error' ? (
          <div style={{ width: `${boardSize}px` }} className="max-w-full my-auto">
            {renderErrorView()}
          </div>
        ) : (
          <div className="relative shrink-0">
            <InteractiveBoard
              boardId="puzzles-board"
              fen={fen}
              orientation={orientation}
              size={boardSize}
              lastMove={lastMove}
              arrows={hintArrows}
              customSquareStyles={hintSquareStyles}
              canMoveColor={phase === 'solving' && puzzle ? puzzle.playerColor : 'none'}
              onUserMove={handleUserMove}
            />
            {phase === 'loading' && (
              <div className="absolute inset-0 flex items-center justify-center bg-[#262421]/70 rounded-[2px]">
                <Loader2 className="w-7 h-7 animate-spin text-[#81B64C]" strokeWidth={2} />
              </div>
            )}
          </div>
        )}

        {/* Status banner */}
        {phase !== 'error' && (
          <div style={{ width: `${boardSize}px` }} className="max-w-full shrink-0">
            {renderFeedbackCard(true)}
          </div>
        )}

        {/* Action buttons: Подсказка + Следующая */}
        <div
          style={{ width: `${boardSize}px` }}
          className="grid grid-cols-2 gap-2 max-w-full shrink-0"
        >
          <button
            type="button"
            onClick={handleHint}
            disabled={phase !== 'solving' || !puzzle}
            className="btn-chess-secondary flex h-[46px] items-center justify-center gap-1.5 rounded-[8px] text-[14px] font-semibold disabled:opacity-40 cursor-pointer"
          >
            <Lightbulb className="w-4 h-4 text-[#F59E0B]" strokeWidth={1.85} />
            Подсказка
          </button>
          <button
            type="button"
            onClick={() => void loadNextPuzzle(angle)}
            disabled={phase === 'loading'}
            className="btn-chess-primary flex h-[46px] items-center justify-center gap-1.5 rounded-[8px] text-[14px] font-bold disabled:opacity-50 cursor-pointer"
          >
            Следующая
            <ArrowRight className="w-4 h-4" strokeWidth={2} />
          </button>
        </div>
      </div>
    );
  }

  // Desktop / Tablet layout
  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-3 lg:gap-4 lg:h-full lg:overflow-hidden items-start">
      {/* Left: Chessboard */}
      <div
        ref={containerRef}
        className="flex flex-col items-center justify-center w-full lg:h-full min-h-0"
      >
        {phase === 'error' ? (
          <div className="w-full max-w-[520px]">{renderErrorView()}</div>
        ) : (
          <div className="relative" style={{ width: `${boardSize}px`, maxWidth: '100%' }}>
            <InteractiveBoard
              boardId="puzzles-board"
              fen={fen}
              orientation={orientation}
              size={boardSize}
              lastMove={lastMove}
              arrows={hintArrows}
              customSquareStyles={hintSquareStyles}
              canMoveColor={phase === 'solving' && puzzle ? puzzle.playerColor : 'none'}
              onUserMove={handleUserMove}
            />
            {phase === 'loading' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#262421]/72 rounded-[2px]">
                <Loader2 className="w-8 h-8 animate-spin text-[#81B64C]" strokeWidth={2} />
                <span className="text-[13px] font-medium text-[#FFFFFF]">Загрузка задачи…</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right: Control Panel */}
      <aside className="kn-panel flex flex-col lg:h-full lg:max-h-full lg:overflow-hidden min-h-0">
        <div className="p-4 flex flex-col gap-4 flex-1 min-h-0 overflow-y-auto">
          {/* Header */}
          <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#3C3A37]">
            <div className="min-w-0">
              <h1 className="text-[19px] font-bold tracking-tight text-[#FFFFFF] leading-tight">
                Задачи
              </h1>
              <p className="mt-0.5 text-[12.5px] text-[#BABABA]">
                {angleMeta.label}
                {puzzle && puzzle.rating > 0 && (
                  <span className="font-mono tabular-nums text-[#9A9690]">
                    {' '}· рейтинг {puzzle.rating}
                  </span>
                )}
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

          {/* Streak counters */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="kn-subcard p-3">
              <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#BABABA]">
                <Flame
                  className={`w-3.5 h-3.5 ${
                    stats.currentStreak > 0 ? 'text-[#F59E0B]' : 'text-[#77736D]'
                  }`}
                  strokeWidth={2}
                />
                Подряд
              </div>
              <div className="mt-1 font-mono text-[22px] font-bold leading-none text-[#FFFFFF] tabular-nums">
                {stats.currentStreak}
              </div>
            </div>
            <div className="kn-subcard p-3">
              <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#BABABA]">
                <Trophy
                  className={`w-3.5 h-3.5 ${
                    stats.bestStreak > 0 ? 'text-[#81B64C]' : 'text-[#77736D]'
                  }`}
                  strokeWidth={2}
                />
                Лучший результат
              </div>
              <div className="mt-1 font-mono text-[22px] font-bold leading-none text-[#FFFFFF] tabular-nums">
                {stats.bestStreak}
              </div>
            </div>
          </div>

          {/* Theme selector */}
          <div className="space-y-2">
            <span className="block text-[13px] font-semibold text-[#FFFFFF]">Тема</span>
            <div role="tablist" aria-label="Тема задач" className="grid grid-cols-2 gap-1.5">
              {PUZZLE_ANGLES.map((opt) => {
                const active = angle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleSelectAngle(opt.id)}
                    className={`h-[40px] rounded-[8px] px-3 text-[13px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#363430] text-[#FFFFFF] ring-1 ring-inset ring-[#81B64C]'
                        : 'btn-chess-secondary text-[#BABABA] hover:text-[#FFFFFF]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Status / Feedback */}
          {phase !== 'error' && renderFeedbackCard(false)}

          {/* Small progress readout for multi-move puzzles */}
          {puzzle && phase !== 'error' && phase !== 'loading' && playerMovesTotal > 1 && (
            <div className="flex items-center justify-between text-[12px] text-[#BABABA] px-0.5">
              <span>Ходы задачи</span>
              <span className="font-mono font-semibold tabular-nums text-[#FFFFFF]">
                {phase === 'solved' ? playerMovesTotal : playerMovesDone} / {playerMovesTotal}
              </span>
            </div>
          )}

          {/* Action buttons */}
          <div className="mt-auto space-y-2 pt-2">
            <button
              type="button"
              onClick={handleHint}
              disabled={phase !== 'solving' || !puzzle}
              className="btn-chess-secondary flex h-[44px] w-full items-center justify-center gap-2 rounded-[8px] text-[14px] font-semibold disabled:opacity-40 cursor-pointer"
            >
              <Lightbulb className="w-4 h-4 text-[#F59E0B]" strokeWidth={1.85} />
              Подсказка
            </button>
            <button
              type="button"
              onClick={() => void loadNextPuzzle(angle)}
              disabled={phase === 'loading'}
              className="btn-chess-primary flex h-[48px] w-full items-center justify-center gap-2 rounded-[8px] text-[15px] font-bold disabled:opacity-50 cursor-pointer"
            >
              Следующая
              <ArrowRight className="w-4 h-4" strokeWidth={2} />
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
};
