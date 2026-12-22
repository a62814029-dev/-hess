import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import type { Arrow } from 'react-chessboard';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  HelpCircle,
  Lightbulb,
  RotateCcw,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Target,
  Trophy,
  Undo2,
} from 'lucide-react';
import { InteractiveBoard } from './InteractiveBoard';
import { ClassificationBadge } from './ClassificationUI';
import { MobileBottomSheet } from './MobileBottomSheet';
import { useBoardSize } from '../hooks/useBoardSize';
import { useIsMobileViewport } from '../hooks/useIsMobileViewport';
import type { EndgameLessonSpec, EndgamePuzzleSpec } from '../data/endgameData';
import type { MoveClassificationId, PieceColor } from '../types/chess';
import {
  checkPlayerEndgameMove,
  evaluateEndgamePosition,
  extractFiftyMoveRemaining,
  generateRandomMatePosition,
  pickIdealBotEndgameMove,
  type EndgameEvalSnapshot,
} from '../engine/endgameEngine';
import { callGemini } from '../utils/aiExplain';
import { chessSounds } from '../utils/sounds';

interface EndgameLessonPlayerProps {
  lesson: EndgameLessonSpec;
  onExit: () => void;
  onCompleteAttempt: (result: {
    lessonId: string;
    topicId: string;
    topicLabel: string;
    correct: number;
    total: number;
    accuracy: number;
    passed: boolean;
  }) => void;
}

type EndgamePhase = 'idea' | 'practice' | 'puzzle_done' | 'lesson_summary';

interface MistakeState {
  fenBefore: string;
  fenAfter: string;
  playedSan: string;
  classification: MoveClassificationId;
  message: string;
  bestMoveUci: string | null;
  bestMoveSan: string | null;
  lastMoveBefore: { from: string; to: string } | null;
  moveSquare: string | null;
}

interface PuzzleScoreRecord {
  puzzleId: string;
  label: string;
  accuracy: number;
  passed: boolean;
  mistakes: number;
  hintsUsed: number;
}

function uciToArrow(uci: string | null | undefined, color = 'rgba(129, 182, 76, 0.92)'): Arrow[] {
  if (!uci || uci.length < 4) return [];
  return [{ startSquare: uci.slice(0, 2), endSquare: uci.slice(2, 4), color }];
}

function buildSquareHighlightStyles(
  squares?: Array<{ square: string; color: 'green' | 'gold' | 'red' }>
): Record<string, React.CSSProperties> {
  if (!squares || squares.length === 0) return {};
  const map: Record<string, React.CSSProperties> = {};
  for (const item of squares) {
    const bg =
      item.color === 'green'
        ? 'rgba(129, 182, 76, 0.44)'
        : item.color === 'gold'
          ? 'rgba(247, 198, 49, 0.44)'
          : 'rgba(202, 52, 49, 0.42)';
    map[item.square] = {
      backgroundColor: bg,
      boxShadow: 'inset 0 0 0 2px rgba(255,255,255,0.22)',
    };
  }
  return map;
}

export const EndgameLessonPlayer: React.FC<EndgameLessonPlayerProps> = ({
  lesson,
  onExit,
  onCompleteAttempt,
}) => {
  const { isMobile } = useIsMobileViewport();
  const { containerRef, boardSize } = useBoardSize({
    reservedVerticalPx: 96,
    mobileReservedVerticalPx: 254,
    minSize: 220,
    maxSize: 640,
  });

  // Part 1: Idea on board
  const [phase, setPhase] = useState<EndgamePhase>('idea');
  const [ideaStepIdx, setIdeaStepIdx] = useState(0);
  const [ideaAiText, setIdeaAiText] = useState('');
  const [ideaAiLoading, setIdeaAiLoading] = useState(false);

  // Part 2: Practice state
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [fen, setFen] = useState(() => lesson.ideaSteps[0]?.fen || lesson.puzzles[0]?.fen || new Chess().fen());
  const [orientation, setOrientation] = useState<PieceColor>(
    lesson.ideaSteps[0]?.orientation || lesson.puzzles[0]?.playerColor || 'w'
  );
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [evalSnap, setEvalSnap] = useState<EndgameEvalSnapshot | null>(null);
  const [checkingMove, setCheckingMove] = useState(false);
  const [botThinking, setBotThinking] = useState(false);
  const [botSource, setBotSource] = useState<'tablebase' | 'stockfish' | null>(null);

  const [mistakeState, setMistakeState] = useState<MistakeState | null>(null);
  const [undoArrow, setUndoArrow] = useState<Arrow[]>([]);
  const [statusBanner, setStatusBanner] = useState<string>('');
  const [puzzleDoneTitle, setPuzzleDoneTitle] = useState<string>('');
  const [puzzleDoneReason, setPuzzleDoneReason] = useState<string>('');

  // Hints (2 levels: 1 = idea, 2 = exact move)
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [hintIdeaText, setHintIdeaText] = useState('');
  const [hintMoveSan, setHintMoveSan] = useState<string | null>(null);
  const [hintMoveArrow, setHintMoveArrow] = useState<Arrow[]>([]);
  const [hintLoading, setHintLoading] = useState(false);

  // Scoring per puzzle
  const [puzzleScores, setPuzzleScores] = useState<PuzzleScoreRecord[]>([]);
  const puzzlePenaltyRef = useRef<{
    mistakes: number;
    hintsUsed: number;
    penalizedFens: Set<string>;
    cleanDrawMoves: number;
    initialPieces: number;
  }>({
    mistakes: 0,
    hintsUsed: 0,
    penalizedFens: new Set(),
    cleanDrawMoves: 0,
    initialPieces: 0,
  });

  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const sessionTokenRef = useRef(0);
  const botTimerRef = useRef<number | null>(null);
  const submittedRef = useRef(false);

  const currentIdeaStep = lesson.ideaSteps[ideaStepIdx] ?? lesson.ideaSteps[0];
  const currentPuzzle: EndgamePuzzleSpec | undefined = lesson.puzzles[puzzleIdx];

  const clearBotTimer = useCallback(() => {
    if (botTimerRef.current !== null) {
      window.clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      sessionTokenRef.current++;
      clearBotTimer();
    };
  }, [clearBotTimer]);

  // Reset entire lesson when lesson changes
  useEffect(() => {
    sessionTokenRef.current++;
    clearBotTimer();
    submittedRef.current = false;
    setPhase('idea');
    setIdeaStepIdx(0);
    setIdeaAiText('');
    setIdeaAiLoading(false);
    setPuzzleIdx(0);
    setPuzzleScores([]);
    setMistakeState(null);
    setUndoArrow([]);
    setHintLevel(0);
    setHintIdeaText('');
    setHintMoveSan(null);
    setHintMoveArrow([]);
    const step0 = lesson.ideaSteps[0];
    if (step0) {
      setFen(step0.fen);
      setOrientation(step0.orientation || lesson.puzzles[0]?.playerColor || 'w');
      setLastMove(step0.lastMove ?? null);
    }
  }, [lesson, clearBotTimer]);

  // Sync board when browsing Idea Steps in Part 1
  useEffect(() => {
    if (phase !== 'idea' || !currentIdeaStep) return;
    setFen(currentIdeaStep.fen);
    setOrientation(currentIdeaStep.orientation || lesson.puzzles[0]?.playerColor || 'w');
    setLastMove(currentIdeaStep.lastMove ?? null);
    setIdeaAiText('');
    setIdeaAiLoading(false);
  }, [phase, ideaStepIdx, currentIdeaStep, lesson.puzzles]);

  // Start a specific practice puzzle
  const startPuzzle = useCallback(
    (idx: number) => {
      const spec = lesson.puzzles[idx];
      if (!spec) return;

      clearBotTimer();
      const token = ++sessionTokenRef.current;

      const startFen = spec.isRandomMate
        ? generateRandomMatePosition(spec.isRandomMate, spec.difficulty)
        : spec.fen;

      const pieceCount = (startFen.split(' ')[0] || '').replace(/[^pnbrqkPNBRQK]/g, '').length;

      puzzlePenaltyRef.current = {
        mistakes: 0,
        hintsUsed: 0,
        penalizedFens: new Set(),
        cleanDrawMoves: 0,
        initialPieces: pieceCount,
      };

      setPuzzleIdx(idx);
      setPhase('practice');
      setFen(startFen);
      setOrientation(spec.playerColor);
      setLastMove(null);
      setEvalSnap(null);
      setCheckingMove(false);
      setBotThinking(false);
      setBotSource(null);
      setMistakeState(null);
      setUndoArrow([]);
      setHintLevel(0);
      setHintIdeaText('');
      setHintMoveSan(null);
      setHintMoveArrow([]);
      setHintLoading(false);
      setPuzzleDoneTitle('');
      setPuzzleDoneReason('');
      setStatusBanner(
        spec.targetOutcome === 'win'
          ? `Задача ${idx + 1}/${lesson.puzzles.length}: доведите партию до победы`
          : `Задача ${idx + 1}/${lesson.puzzles.length}: удержите ничью`
      );

      void evaluateEndgamePosition(startFen, spec.playerColor, 18).then((snap) => {
        if (sessionTokenRef.current !== token) return;
        setEvalSnap(snap);
      });
    },
    [lesson.puzzles, clearBotTimer]
  );

  // Ask Gemini for deeper explanation on Idea Step (Part 1)
  const handleExplainIdeaStep = useCallback(async () => {
    if (!currentIdeaStep || ideaAiLoading) return;
    setIdeaAiLoading(true);
    const res = await callGemini({
      mode: 'endgame_idea',
      fen: currentIdeaStep.fen,
      turnColor: new Chess(currentIdeaStep.fen).turn(),
      lessonTitle: `${lesson.title} — ${currentIdeaStep.title}`,
      lessonIdea: currentIdeaStep.text,
    });
    setIdeaAiLoading(false);
    setIdeaAiText(res.text);
  }, [currentIdeaStep, ideaAiLoading, lesson.title]);

  // Finalize current puzzle & compute % score
  const completeCurrentPuzzle = useCallback(
    (title: string, reason: string, passed: boolean) => {
      if (!currentPuzzle) return;
      clearBotTimer();
      const rec = puzzlePenaltyRef.current;
      const rawAcc = Math.max(0, 100 - rec.mistakes * 12 - rec.hintsUsed * 5);
      const record: PuzzleScoreRecord = {
        puzzleId: currentPuzzle.id,
        label: currentPuzzle.label,
        accuracy: passed ? rawAcc : Math.min(rawAcc, 45),
        passed,
        mistakes: rec.mistakes,
        hintsUsed: rec.hintsUsed,
      };

      setPuzzleScores((prev) => {
        const filtered = prev.filter((p) => p.puzzleId !== currentPuzzle.id);
        return [...filtered, record];
      });
      setPuzzleDoneTitle(title);
      setPuzzleDoneReason(reason);
      setStatusBanner(title);
      setPhase('puzzle_done');
      if (isMobile) setMobileSheetOpen(true);
    },
    [currentPuzzle, clearBotTimer, isMobile]
  );

  // Trigger ideal Tablebase / Stockfish bot response
  const runBotReply = useCallback(
    (fenAfterPlayer: string, spec: EndgamePuzzleSpec, token: number, promotedQueenCheck = false) => {
      setBotThinking(true);
      botTimerRef.current = window.setTimeout(() => {
        void (async () => {
          const reply = await pickIdealBotEndgameMove(fenAfterPlayer);
          if (sessionTokenRef.current !== token) return;
          setBotThinking(false);

          if (!reply) return;

          try {
            const gameAfterBot = new Chess(fenAfterPlayer);
            const movedBot = gameAfterBot.move({
              from: reply.uci.slice(0, 2),
              to: reply.uci.slice(2, 4),
              promotion: reply.uci.length > 4 ? reply.uci[4] : undefined,
            });
            if (!movedBot) return;

            const nextFen = gameAfterBot.fen();
            setFen(nextFen);
            setLastMove({ from: movedBot.from, to: movedBot.to });
            setBotSource(reply.source);

            if (movedBot.captured) chessSounds.capture();
            else if (gameAfterBot.inCheck()) chessSounds.check();
            else chessSounds.move();

            // Refresh snapshot for student's upcoming move
            const nextSnap = await evaluateEndgamePosition(nextFen, spec.playerColor, 18);
            if (sessionTokenRef.current !== token) return;
            setEvalSnap(nextSnap);

            // Check terminal conditions after bot reply
            if (gameAfterBot.isCheckmate()) {
              completeCurrentPuzzle(
                'Партия проиграна',
                'Соперник поставил мат. Попробуйте задачу ещё раз!',
                false
              );
              return;
            }
            if (gameAfterBot.isDraw()) {
              if (spec.targetOutcome === 'draw') {
                completeCurrentPuzzle(
                  'Ничья достигнута!',
                  'Точная защита принесла теоретическую ничью.',
                  true
                );
              } else {
                completeCurrentPuzzle(
                  'Ничья — выигрыш упущен',
                  'Партия завершилась вничью вместо победы.',
                  false
                );
              }
              return;
            }

            // Winning promotion check (for pawn/rook endgames Lessons 3-10 where promoting safely seals the win)
            if (promotedQueenCheck && spec.targetOutcome === 'win') {
              const playerQueens = nextFen
                .split(' ')[0]
                .split('')
                .filter((ch) => (spec.playerColor === 'w' ? ch === 'Q' : ch === 'q')).length;
              if (playerQueens >= 1 && nextSnap.outcome === 'win') {
                completeCurrentPuzzle(
                  'Пешка проведена — победа!',
                  'Вы провели пешку в ферзи и сохранили решающий перевес.',
                  true
                );
                return;
              }
            }

            // Clean fortress draw completion (8 clean moves holding verified theoretical draw)
            if (spec.targetOutcome === 'draw' && puzzlePenaltyRef.current.cleanDrawMoves >= 8 && nextSnap.outcome === 'draw') {
              completeCurrentPuzzle(
                'Ничья уверенно удержана!',
                'Вы провели 8 точных защитных ходов без потери ничейной оценки.',
                true
              );
              return;
            }

            setStatusBanner(
              spec.targetOutcome === 'win' ? 'Ваш ход — продолжайте план' : 'Ваш ход — держите защиту'
            );
          } catch {
            // ignore illegal fallback
          }
        })();
      }, 240);
    },
    [completeCurrentPuzzle]
  );

  // Student moves on the board in Part 2
  const handleUserMove = useCallback(
    (move: { from: string; to: string; promotion?: string }): boolean => {
      if (phase !== 'practice' || !currentPuzzle || checkingMove || botThinking || mistakeState) {
        return false;
      }

      const game = new Chess(fen);
      if (game.turn() !== currentPuzzle.playerColor) return false;

      const prevLastMove = lastMove;
      const moved = game.move({
        from: move.from,
        to: move.to,
        promotion: move.promotion || 'q',
      });
      if (!moved) return false;

      const fenBefore = fen;
      const fenAfter = game.fen();
      const token = sessionTokenRef.current;

      setUndoArrow([]);
      setHintMoveArrow([]);
      setFen(fenAfter);
      setLastMove({ from: moved.from, to: moved.to });

      if (moved.captured) chessSounds.capture();
      else if (game.inCheck()) chessSounds.check();
      else if (moved.promotion) chessSounds.promote();
      else chessSounds.move();

      // Immediate terminal checkmate by student
      if (game.isCheckmate()) {
        chessSounds.checkmate();
        completeCurrentPuzzle(
          'Мат поставлен — победа!',
          'Блестящая реализация эндшпиля без шансов для соперника.',
          true
        );
        return true;
      }

      // Immediate draw by student
      if (game.isDraw()) {
        const isStalemate = game.isStalemate();
        if (currentPuzzle.targetOutcome === 'draw') {
          chessSounds.success();
          completeCurrentPuzzle(
            isStalemate ? 'Пат — ничья!' : 'Ничья достигнута!',
            isStalemate
              ? 'Отличная патовая защита спасла партию!'
              : 'Позиция сведена в точную теоретическую ничью.',
            true
          );
          return true;
        }
        // Student stalemated/drew a winning position -> show mistake & undo!
        chessSounds.error();
        const key = fenBefore.split(' ').slice(0, 4).join(' ');
        if (!puzzlePenaltyRef.current.penalizedFens.has(key)) {
          puzzlePenaltyRef.current.penalizedFens.add(key);
          puzzlePenaltyRef.current.mistakes += 1;
        }
        setMistakeState({
          fenBefore,
          fenAfter,
          playedSan: moved.san,
          classification: 'mistake',
          message: isStalemate
            ? 'Этот ход ставит пат и теряет выигрыш!'
            : 'Этот ход приводит к ничьей и теряет выигрыш.',
          bestMoveUci: evalSnap?.bestMoveUci ?? null,
          bestMoveSan: evalSnap?.bestMoveSan ?? null,
          lastMoveBefore: prevLastMove,
          moveSquare: moved.to,
        });
        setStatusBanner(isStalemate ? 'Пат! Отмените ход' : 'Ничья! Отмените ход');
        if (isMobile) setMobileSheetOpen(true);
        return true;
      }

      // Check theoretical outcome preservation via Tablebase / Stockfish
      setCheckingMove(true);
      setStatusBanner('Проверка хода по базе эндшпилей…');

      void checkPlayerEndgameMove({
        fenBefore,
        fenAfter,
        moveSan: moved.san,
        playerColor: currentPuzzle.playerColor,
        targetOutcome: currentPuzzle.targetOutcome,
        beforeSnapCached: evalSnap,
      }).then((res) => {
        if (sessionTokenRef.current !== token) return;
        setCheckingMove(false);

        if (res.lostOutcome) {
          chessSounds.error();
          const key = fenBefore.split(' ').slice(0, 4).join(' ');
          if (!puzzlePenaltyRef.current.penalizedFens.has(key)) {
            puzzlePenaltyRef.current.penalizedFens.add(key);
            puzzlePenaltyRef.current.mistakes += 1;
          }
          setMistakeState({
            fenBefore,
            fenAfter,
            playedSan: moved.san,
            classification: res.classification,
            message: res.message,
            bestMoveUci: res.bestMoveUci,
            bestMoveSan: res.bestMoveSan,
            lastMoveBefore: prevLastMove,
            moveSquare: moved.to,
          });
          setStatusBanner(res.message);
          if (isMobile) setMobileSheetOpen(true);
          return;
        }

        // Outcome preserved!
        setEvalSnap(res.afterSnap);
        if (currentPuzzle.targetOutcome === 'draw') {
          puzzlePenaltyRef.current.cleanDrawMoves += 1;
        }
        setStatusBanner('Соперник отвечает…');
        const didPromote = Boolean(moved.promotion);
        runBotReply(fenAfter, currentPuzzle, token, didPromote);
      });

      return true;
    },
    [
      phase,
      currentPuzzle,
      checkingMove,
      botThinking,
      mistakeState,
      fen,
      lastMove,
      evalSnap,
      isMobile,
      completeCurrentPuzzle,
      runBotReply,
    ]
  );

  // Undo mistake move without extra penalty & show green best-move arrow on the board before mistake
  const handleUndoMistake = useCallback(() => {
    if (!mistakeState) return;
    setFen(mistakeState.fenBefore);
    setLastMove(mistakeState.lastMoveBefore);
    if (mistakeState.bestMoveUci) {
      setUndoArrow(uciToArrow(mistakeState.bestMoveUci));
    }
    setStatusBanner(
      mistakeState.bestMoveSan
        ? `Сыграйте точнее — лучший ход: ${mistakeState.bestMoveSan}`
        : 'Попробуйте другой ход'
    );
    setMistakeState(null);
  }, [mistakeState]);

  // 2-level Hint button (1: Idea without move, 2: Exact move arrow + SAN)
  const handleHintClick = useCallback(async () => {
    if (phase !== 'practice' || !currentPuzzle || checkingMove || botThinking || mistakeState || hintLoading) {
      return;
    }

    if (hintLevel === 0) {
      puzzlePenaltyRef.current.hintsUsed += 1;
      setHintLevel(1);
      setHintIdeaText(currentPuzzle.hintIdea);
      setHintLoading(true);
      if (isMobile) setMobileSheetOpen(true);
      const res = await callGemini({
        mode: 'endgame_hint',
        fen,
        turnColor: currentPuzzle.playerColor,
        lessonTitle: lesson.title,
        lessonIdea: currentPuzzle.hintIdea,
      });
      setHintLoading(false);
      if (res.text && res.source !== 'fallback') {
        setHintIdeaText(res.text);
      }
      return;
    }

    if (hintLevel === 1) {
      puzzlePenaltyRef.current.hintsUsed += 1;
      setHintLevel(2);
      setHintLoading(true);
      let snap = evalSnap;
      if (!snap || !snap.bestMoveUci) {
        snap = await evaluateEndgamePosition(fen, currentPuzzle.playerColor, 18);
        setEvalSnap(snap);
      }
      setHintLoading(false);
      if (snap?.bestMoveUci) {
        setHintMoveSan(snap.bestMoveSan || snap.bestMoveUci);
        setHintMoveArrow(uciToArrow(snap.bestMoveUci));
      }
      if (isMobile) setMobileSheetOpen(true);
    }
  }, [
    phase,
    currentPuzzle,
    checkingMove,
    botThinking,
    mistakeState,
    hintLoading,
    hintLevel,
    isMobile,
    fen,
    lesson.title,
    evalSnap,
  ]);

  // Advance to next puzzle or final summary
  const handleNextAfterPuzzle = useCallback(() => {
    const nextIdx = puzzleIdx + 1;
    if (nextIdx < lesson.puzzles.length) {
      startPuzzle(nextIdx);
      return;
    }
    setPhase('lesson_summary');
    if (isMobile) setMobileSheetOpen(false);
  }, [puzzleIdx, lesson.puzzles.length, startPuzzle, isMobile]);

  // Aggregate final stats & submit once on entering summary
  const summaryStats = useMemo(() => {
    const total = lesson.puzzles.length;
    const passedCount = puzzleScores.filter((p) => p.passed).length;
    const avgAccuracy =
      puzzleScores.length > 0
        ? Math.round(puzzleScores.reduce((sum, p) => sum + p.accuracy, 0) / puzzleScores.length)
        : 0;
    return {
      total,
      passedCount,
      accuracy: avgAccuracy,
      passed: avgAccuracy >= 70,
    };
  }, [lesson.puzzles.length, puzzleScores]);

  useEffect(() => {
    if (phase === 'lesson_summary' && !submittedRef.current) {
      submittedRef.current = true;
      onCompleteAttempt({
        lessonId: lesson.id,
        topicId: lesson.topicId,
        topicLabel: lesson.topicLabel,
        correct: summaryStats.passedCount,
        total: summaryStats.total,
        accuracy: summaryStats.accuracy,
        passed: summaryStats.passed,
      });
    }
  }, [phase, lesson, summaryStats, onCompleteAttempt]);

  // Compute arrows & square highlights for current board
  const activeArrows = useMemo<Arrow[]>(() => {
    if (phase === 'idea' && currentIdeaStep?.arrows) {
      return currentIdeaStep.arrows;
    }
    if (undoArrow.length > 0) return undoArrow;
    if (hintMoveArrow.length > 0) return hintMoveArrow;
    return [];
  }, [phase, currentIdeaStep, undoArrow, hintMoveArrow]);

  const activeSquareStyles = useMemo<Record<string, React.CSSProperties>>(() => {
    if (phase === 'idea') {
      return buildSquareHighlightStyles(currentIdeaStep?.highlightSquares);
    }
    return {};
  }, [phase, currentIdeaStep]);

  const fiftyMoveInfo = useMemo(() => extractFiftyMoveRemaining(fen), [fen]);

  const canMoveNow =
    phase === 'practice' &&
    Boolean(currentPuzzle) &&
    !checkingMove &&
    !botThinking &&
    !mistakeState &&
    new Chess(fen).turn() === currentPuzzle?.playerColor;

  // ───────── SUMMARY SCREEN ─────────
  if (phase === 'lesson_summary') {
    return (
      <div className="h-full flex items-center justify-center p-2 overflow-y-auto">
        <div className="w-full max-w-[540px] rounded-[8px] bg-[#262421] border border-[#3C3A37] p-5 space-y-4">
          <div className="flex items-center gap-3">
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[8px] border border-[#3C3A37]"
              style={{
                backgroundColor: summaryStats.passed ? 'rgba(129, 182, 76, 0.18)' : 'rgba(247, 198, 49, 0.16)',
                color: summaryStats.passed ? '#81B64C' : '#F7C631',
              }}
            >
              <Trophy className="w-6 h-6" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-[#FFFFFF]">
                {summaryStats.passed ? 'Урок эндшпиля пройден!' : 'Урок завершён — повторите ещё раз'}
              </h2>
              <p className="text-xs text-[#BABABA] truncate">{lesson.title}</p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-[6px] bg-[#312E2B] border border-[#3C3A37] p-3 text-center">
              <div className="text-[11px] text-[#BABABA]">Точность</div>
              <div
                className="font-mono text-xl font-bold tabular-nums mt-0.5"
                style={{ color: summaryStats.passed ? '#81B64C' : '#F7C631' }}
              >
                {summaryStats.accuracy}%
              </div>
            </div>
            <div className="rounded-[6px] bg-[#312E2B] border border-[#3C3A37] p-3 text-center">
              <div className="text-[11px] text-[#BABABA]">Выполнено</div>
              <div className="font-mono text-xl font-bold tabular-nums text-[#FFFFFF] mt-0.5">
                {summaryStats.passedCount}/{summaryStats.total}
              </div>
            </div>
            <div className="rounded-[6px] bg-[#312E2B] border border-[#3C3A37] p-3 text-center">
              <div className="text-[11px] text-[#BABABA]">Порог</div>
              <div className="font-mono text-xl font-bold tabular-nums text-[#BABABA] mt-0.5">
                70%
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            {puzzleScores.map((rec, i) => (
              <div
                key={rec.puzzleId}
                className="flex items-center justify-between rounded-[5px] bg-[#312E2B] border border-[#3C3A37] px-3 py-2 text-xs"
              >
                <span className="font-bold text-[#FFFFFF]">
                  {i + 1}. {rec.label}
                </span>
                <div className="flex items-center gap-3 font-mono text-[11px]">
                  <span className="text-[#BABABA]">Ошибок: {rec.mistakes}</span>
                  <span
                    className="font-bold"
                    style={{ color: rec.accuracy >= 70 ? '#81B64C' : '#F7C631' }}
                  >
                    {rec.accuracy}%
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                submittedRef.current = false;
                setPuzzleScores([]);
                startPuzzle(0);
              }}
              className="btn-chess-secondary flex-1 flex items-center justify-center gap-1.5 rounded-[6px] py-2.5 text-xs font-bold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" strokeWidth={1.75} />
              Пройти практику заново
            </button>
            <button
              type="button"
              onClick={onExit}
              className="btn-chess-primary flex-1 flex items-center justify-center gap-1.5 rounded-[6px] py-2.5 text-xs font-bold cursor-pointer"
            >
              К списку уроков
              <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ───────── SIDE / SHEET CONTENT ─────────
  const panelContent =
    phase === 'idea' ? (
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs text-[#BABABA]">
          <span className="inline-flex items-center gap-1.5 font-bold text-[#81B64C]">
            <Sparkles className="w-3.5 h-3.5" strokeWidth={1.75} />
            Часть 1. Идея на доске
          </span>
          <span className="font-mono font-bold">
            Шаг {ideaStepIdx + 1}/{lesson.ideaSteps.length}
          </span>
        </div>

        <div className="rounded-[6px] bg-[#312E2B] border border-[#3C3A37] p-3 space-y-2">
          <h3 className="text-[14px] font-bold text-[#FFFFFF] leading-snug">
            {currentIdeaStep?.title}
          </h3>
          <p className="text-xs leading-relaxed text-[#E2E0DC]">{currentIdeaStep?.text}</p>

          {ideaAiText && (
            <div className="pt-2 border-t border-[#3C3A37] text-xs text-[#FFFFFF] leading-relaxed">
              {ideaAiText}
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleExplainIdeaStep()}
            disabled={ideaAiLoading}
            className="btn-chess-secondary inline-flex items-center gap-1.5 rounded-[5px] px-2.5 py-1 text-[11px] font-bold disabled:opacity-50 cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5 text-[#81B64C]" strokeWidth={1.75} />
            {ideaAiLoading ? 'Готовлю пояснение…' : 'Пояснить простыми словами (ИИ)'}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setIdeaStepIdx((i) => Math.max(0, i - 1))}
            disabled={ideaStepIdx === 0}
            className="btn-chess-secondary flex items-center justify-center gap-1 rounded-[6px] py-2 text-xs font-bold disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
            Назад
          </button>
          {ideaStepIdx < lesson.ideaSteps.length - 1 ? (
            <button
              type="button"
              onClick={() => setIdeaStepIdx((i) => Math.min(lesson.ideaSteps.length - 1, i + 1))}
              className="btn-chess-primary flex items-center justify-center gap-1 rounded-[6px] py-2 text-xs font-bold cursor-pointer"
            >
              Дальше
              <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => startPuzzle(0)}
              className="btn-chess-primary flex items-center justify-center gap-1 rounded-[6px] py-2 text-xs font-bold cursor-pointer"
            >
              К практике
              <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => startPuzzle(0)}
          className="w-full text-center text-[11px] font-bold text-[#BABABA] hover:text-[#FFFFFF] py-1 cursor-pointer"
        >
          Пропустить теорию и перейти к практике →
        </button>
      </div>
    ) : (
      <div className="space-y-3">
        {/* Practice Header */}
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-bold text-[#81B64C]">
            {currentPuzzle?.targetOutcome === 'win' ? (
              <Target className="w-3.5 h-3.5" strokeWidth={1.75} />
            ) : (
              <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.75} />
            )}
            Часть 2. {currentPuzzle?.targetOutcome === 'win' ? 'Выиграй' : 'Сделай ничью'}
          </span>
          <span className="font-mono text-[#BABABA] font-bold">
            {puzzleIdx + 1}/{lesson.puzzles.length} · {currentPuzzle?.label}
          </span>
        </div>

        {/* Puzzle Tabs (easy/medium/hard) */}
        <div className="grid grid-cols-3 gap-1 p-0.5 rounded-[5px] bg-[#312E2B] border border-[#3C3A37]">
          {lesson.puzzles.map((pz, i) => {
            const done = puzzleScores.find((s) => s.puzzleId === pz.id);
            const active = i === puzzleIdx;
            return (
              <button
                key={pz.id}
                type="button"
                onClick={() => startPuzzle(i)}
                className={`rounded-[4px] py-1 px-1.5 text-[11px] font-bold truncate cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#81B64C] text-[#FFFFFF]'
                    : done?.passed
                      ? 'text-[#96BC4B] hover:bg-[#3C3A37]/60'
                      : 'text-[#BABABA] hover:text-[#FFFFFF]'
                }`}
              >
                {pz.label}
              </button>
            );
          })}
        </div>

        {/* Objective & 50-move / Tablebase counter */}
        <div className="rounded-[6px] bg-[#312E2B] border border-[#3C3A37] p-2.5 space-y-2">
          <p className="text-xs text-[#FFFFFF] leading-relaxed">{currentPuzzle?.description}</p>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#3C3A37] text-[11px] font-mono">
            <span className="inline-flex items-center gap-1 text-[#BABABA]">
              <Clock className="w-3.5 h-3.5 text-[#F7C631]" strokeWidth={1.75} />
              Правило 50 ходов:
              <span
                className={`font-bold ${
                  fiftyMoveInfo.movesLeft <= 12 ? 'text-[#F7C631]' : 'text-[#FFFFFF]'
                }`}
              >
                {fiftyMoveInfo.movesUsed}/50
              </span>
            </span>

            {evalSnap?.dtmMoves !== null &&
            evalSnap?.dtmMoves !== undefined &&
            evalSnap.dtmMoves > 0 &&
            currentPuzzle?.targetOutcome === 'win' ? (
              <span className="font-bold text-[#81B64C]">
                До мата: {evalSnap.dtmMoves} ход.
              </span>
            ) : evalSnap?.dtzMoves !== null && evalSnap?.dtzMoves !== undefined && evalSnap.dtzMoves > 0 ? (
              <span className="font-bold text-[#BABABA]">DTZ: {evalSnap.dtzMoves} ход.</span>
            ) : (
              <span className="text-[#BABABA]">
                {evalSnap?.source === 'tablebase' ? 'База эндшпилей' : 'Stockfish'}
              </span>
            )}
          </div>
          {botSource && (
            <div className="text-[11px] text-[#BABABA]">
              Соперник играет идеально ({botSource === 'tablebase' ? '7-фигурная база' : 'Stockfish'}).
            </div>
          )}
        </div>

        {/* Mistake Alert Card */}
        {mistakeState && (
          <div className="rounded-[6px] bg-[#CA3431]/15 border border-[#CA3431]/70 p-3 space-y-2 animate-fade-slide">
            <div className="flex items-center gap-2">
              <ClassificationBadge classification={mistakeState.classification} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-[#FFFFFF]">{mistakeState.message}</div>
                <div className="text-[11px] font-mono text-[#BABABA]">
                  Ваш ход: <span className="text-[#FF7769] font-bold">{mistakeState.playedSan}</span>
                  {mistakeState.bestMoveSan && (
                    <>
                      {' · '}Лучше: <span className="text-[#81B64C] font-bold">{mistakeState.bestMoveSan}</span>
                    </>
                  )}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleUndoMistake}
              className="btn-chess-primary w-full flex items-center justify-center gap-1.5 rounded-[5px] py-2 text-xs font-bold cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" strokeWidth={1.75} />
              Отменить ход и попробовать снова
            </button>
          </div>
        )}

        {/* Puzzle Completed Card */}
        {phase === 'puzzle_done' && (
          <div className="rounded-[6px] bg-[#81B64C]/15 border border-[#81B64C]/70 p-3 space-y-2 animate-fade-slide">
            <div className="flex items-center gap-2 text-sm font-bold text-[#FFFFFF]">
              <CheckCircle2 className="w-4 h-4 text-[#81B64C] shrink-0" strokeWidth={2} />
              <span>{puzzleDoneTitle}</span>
            </div>
            <p className="text-xs text-[#E2E0DC] leading-relaxed">{puzzleDoneReason}</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => startPuzzle(puzzleIdx)}
                className="btn-chess-secondary flex-1 flex items-center justify-center gap-1 rounded-[5px] py-2 text-xs font-bold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                Ещё раз
              </button>
              <button
                type="button"
                onClick={handleNextAfterPuzzle}
                className="btn-chess-primary flex-1 flex items-center justify-center gap-1 rounded-[5px] py-2 text-xs font-bold cursor-pointer"
              >
                {puzzleIdx + 1 < lesson.puzzles.length ? 'Следующая' : 'Итоги урока'}
                <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        )}

        {/* 2-level Hint Box */}
        {hintLevel > 0 && (
          <div className="rounded-[6px] bg-[#312E2B] border border-[#F7C631]/45 p-2.5 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#F7C631]">
              <Lightbulb className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>Подсказка {hintLevel}/2</span>
            </div>
            {hintIdeaText && (
              <p className="text-xs text-[#FFFFFF] leading-relaxed">{hintIdeaText}</p>
            )}
            {hintLevel === 2 && hintMoveSan && (
              <p className="text-xs font-bold text-[#81B64C] pt-1 border-t border-[#3C3A37]">
                Лучший ход: <span className="font-mono">{hintMoveSan}</span> (показан стрелкой на доске)
              </p>
            )}
            {hintLoading && <p className="text-[11px] text-[#BABABA]">Уточняю позицию…</p>}
          </div>
        )}

        {/* Bottom Practice Controls */}
        {phase === 'practice' && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => void handleHintClick()}
              disabled={!canMoveNow || hintLoading || hintLevel >= 2}
              className="btn-chess-secondary flex items-center justify-center gap-1.5 rounded-[6px] py-2 px-2 text-xs font-bold disabled:opacity-45 cursor-pointer"
            >
              <Lightbulb className="w-3.5 h-3.5 text-[#F7C631]" strokeWidth={1.75} />
              {hintLevel === 0 ? 'Подсказка (идея)' : hintLevel === 1 ? 'Показать ход' : 'Подсказка 2/2'}
            </button>

            <button
              type="button"
              onClick={() => startPuzzle(puzzleIdx)}
              className="btn-chess-secondary flex items-center justify-center gap-1.5 rounded-[6px] py-2 px-2 text-xs font-bold cursor-pointer"
            >
              {currentPuzzle?.isRandomMate ? (
                <Shuffle className="w-3.5 h-3.5" strokeWidth={1.75} />
              ) : (
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
              )}
              {currentPuzzle?.isRandomMate ? 'Новая позиция' : 'Сначала'}
            </button>
          </div>
        )}
      </div>
    );

  // ───────── MOBILE VIEW (<= 768px): zero-scroll 1-screen ─────────
  if (isMobile) {
    const mobileHeaderLabel =
      phase === 'idea'
        ? `Идея ${ideaStepIdx + 1}/${lesson.ideaSteps.length}`
        : `Задача ${puzzleIdx + 1}/${lesson.puzzles.length} · ${currentPuzzle?.label || ''}`;

    const mobileBannerText =
      phase === 'idea'
        ? currentIdeaStep?.title || lesson.title
        : mistakeState
          ? mistakeState.message
          : statusBanner || (currentPuzzle?.targetOutcome === 'win' ? 'Цель: выиграть' : 'Цель: ничья');

    return (
      <div className="h-full flex flex-col justify-between overflow-hidden gap-1">
        {/* Top compact bar (34px) */}
        <div className="h-[34px] shrink-0 flex items-center justify-between gap-2 px-1">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex h-[34px] items-center gap-1 text-xs font-bold text-[#BABABA] active:text-[#FFFFFF] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
            Учёба
          </button>
          <span className="truncate text-xs font-bold text-[#FFFFFF]">{mobileHeaderLabel}</span>
          <button
            type="button"
            onClick={() => setPhase((p) => (p === 'idea' ? 'practice' : 'idea'))}
            className="inline-flex h-[30px] items-center gap-1 rounded-[5px] bg-[#262421] border border-[#3C3A37] px-2 text-[11px] font-bold text-[#FFFFFF] cursor-pointer"
          >
            {phase === 'idea' ? 'Практика' : 'Идея'}
          </button>
        </div>

        {/* Reserved 34px status bar + 50-move badge */}
        <div className="h-[34px] shrink-0 flex items-center justify-between gap-2 rounded-[5px] bg-[#262421] border border-[#3C3A37] px-2.5 overflow-hidden">
          <span
            className={`truncate text-xs font-bold ${
              mistakeState
                ? 'text-[#FF7769]'
                : phase === 'puzzle_done'
                  ? 'text-[#81B64C]'
                  : 'text-[#FFFFFF]'
            }`}
          >
            {mobileBannerText}
          </span>
          {phase !== 'idea' && (
            <span className="shrink-0 font-mono text-[11px] font-bold text-[#BABABA]">
              {evalSnap?.dtmMoves && currentPuzzle?.targetOutcome === 'win'
                ? `M${evalSnap.dtmMoves} · `
                : ''}
              {fiftyMoveInfo.movesUsed}/50
            </span>
          )}
        </div>

        {/* Fixed Board */}
        <div ref={containerRef} className="flex-1 min-h-0 flex items-center justify-center">
          <InteractiveBoard
            boardId="eg-lesson-mobile-board"
            fen={fen}
            orientation={orientation}
            size={boardSize}
            lastMove={lastMove}
            lastMoveClassification={mistakeState ? mistakeState.classification : null}
            classificationSquare={mistakeState ? mistakeState.moveSquare : null}
            arrows={activeArrows}
            customSquareStyles={activeSquareStyles}
            canMoveColor={canMoveNow ? currentPuzzle?.playerColor || 'w' : 'none'}
            onUserMove={handleUserMove}
          />
        </div>

        {/* 4-button Mobile Action Bar (44px) */}
        {phase === 'idea' ? (
          <div className="h-[44px] shrink-0 grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => setIdeaStepIdx((i) => Math.max(0, i - 1))}
              disabled={ideaStepIdx === 0}
              className="btn-chess-secondary flex items-center justify-center gap-1 rounded-[6px] text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
              Назад
            </button>
            <button
              type="button"
              onClick={() => setMobileSheetOpen(true)}
              className="btn-chess-secondary flex items-center justify-center gap-1 rounded-[6px] text-xs font-bold cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5 text-[#81B64C]" strokeWidth={1.75} />
              Идея
            </button>
            {ideaStepIdx < lesson.ideaSteps.length - 1 ? (
              <button
                type="button"
                onClick={() => setIdeaStepIdx((i) => i + 1)}
                className="btn-chess-primary flex items-center justify-center gap-1 rounded-[6px] text-xs font-bold cursor-pointer"
              >
                Дальше
                <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => startPuzzle(0)}
                className="btn-chess-primary flex items-center justify-center gap-1 rounded-[6px] text-xs font-bold cursor-pointer"
              >
                Практика
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
              </button>
            )}
          </div>
        ) : (
          <div className="h-[44px] shrink-0 grid grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={() => void handleHintClick()}
              disabled={!canMoveNow || hintLoading || hintLevel >= 2}
              className="btn-chess-secondary flex items-center justify-center gap-1 rounded-[6px] text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              <Lightbulb className="w-3.5 h-3.5 text-[#F7C631]" strokeWidth={1.75} />
              <span>{hintLevel === 0 ? 'Подсказка' : hintLevel === 1 ? 'Ход' : '2/2'}</span>
            </button>

            {mistakeState ? (
              <button
                type="button"
                onClick={handleUndoMistake}
                className="btn-chess-primary col-span-2 flex items-center justify-center gap-1 rounded-[6px] text-xs font-bold cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                Отменить ход
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => startPuzzle(puzzleIdx)}
                  className="btn-chess-secondary flex items-center justify-center gap-1 rounded-[6px] text-xs font-bold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Сброс</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen(true)}
                  className="btn-chess-secondary flex items-center justify-center gap-1 rounded-[6px] text-xs font-bold cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
                  <span>Детали</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handleNextAfterPuzzle}
              disabled={phase !== 'puzzle_done'}
              className={`flex items-center justify-center gap-1 rounded-[6px] text-xs font-bold cursor-pointer disabled:opacity-40 ${
                phase === 'puzzle_done' ? 'btn-chess-primary' : 'btn-chess-secondary'
              }`}
            >
              <span>Далее</span>
              <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </div>
        )}

        {/* Bottom Sheet (44px collapsed, 60% drawer expanded) */}
        <MobileBottomSheet
          open={mobileSheetOpen}
          onOpenChange={setMobileSheetOpen}
          title={lesson.title}
          collapsedContent={
            <span className="truncate text-xs text-[#BABABA]">
              {phase === 'idea'
                ? currentIdeaStep?.text
                : mistakeState
                  ? `${mistakeState.message} ${mistakeState.bestMoveSan ? `Лучше: ${mistakeState.bestMoveSan}` : ''}`
                  : hintIdeaText || currentPuzzle?.description}
            </span>
          }
        >
          {panelContent}
        </MobileBottomSheet>
      </div>
    );
  }

  // ───────── DESKTOP VIEW (> 768px) ─────────
  return (
    <div className="h-full flex flex-col gap-2.5 overflow-hidden">
      {/* Top compact header */}
      <div className="flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#BABABA] hover:text-[#FFFFFF] transition-colors shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
            К урокам
          </button>
          <span className="text-[#3C3A37]">|</span>
          <h2 className="text-[16px] font-bold text-[#FFFFFF] truncate">{lesson.title}</h2>
        </div>

        {/* Mode Switcher: Часть 1 (Идея) / Часть 2 (Практика) */}
        <div className="inline-flex items-center gap-1 p-0.5 rounded-[5px] bg-[#262421] border border-[#3C3A37] shrink-0">
          <button
            type="button"
            onClick={() => setPhase('idea')}
            className={`px-3 py-1 rounded-[4px] text-xs font-bold cursor-pointer transition-colors ${
              phase === 'idea' ? 'bg-[#81B64C] text-[#FFFFFF]' : 'text-[#BABABA] hover:text-[#FFFFFF]'
            }`}
          >
            1. Идея на доске
          </button>
          <button
            type="button"
            onClick={() => {
              if (phase === 'idea') startPuzzle(puzzleIdx);
            }}
            className={`px-3 py-1 rounded-[4px] text-xs font-bold cursor-pointer transition-colors ${
              phase !== 'idea' ? 'bg-[#81B64C] text-[#FFFFFF]' : 'text-[#BABABA] hover:text-[#FFFFFF]'
            }`}
          >
            2. Практика ({lesson.targetOutcome === 'win' ? 'Выиграй' : 'Сделай ничью'})
          </button>
        </div>
      </div>

      {/* Main 2-column grid */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_370px] gap-4 items-start">
        <div ref={containerRef} className="flex items-center justify-center w-full h-full">
          <InteractiveBoard
            boardId="eg-lesson-desktop-board"
            fen={fen}
            orientation={orientation}
            size={boardSize}
            lastMove={lastMove}
            lastMoveClassification={mistakeState ? mistakeState.classification : null}
            classificationSquare={mistakeState ? mistakeState.moveSquare : null}
            arrows={activeArrows}
            customSquareStyles={activeSquareStyles}
            canMoveColor={canMoveNow ? currentPuzzle?.playerColor || 'w' : 'none'}
            onUserMove={handleUserMove}
          />
        </div>

        <aside className="rounded-[6px] bg-[#262421] border border-[#3C3A37] p-3.5 space-y-3 max-h-full overflow-y-auto overscroll-contain">
          {panelContent}
        </aside>
      </div>
    </div>
  );
};
