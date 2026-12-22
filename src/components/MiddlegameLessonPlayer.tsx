import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import type { Arrow } from 'react-chessboard';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  FastForward,
  HelpCircle,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Target,
  Trophy,
  X,
} from 'lucide-react';
import { InteractiveBoard } from './InteractiveBoard';
import { EvalBar } from './EvalBar';
import { ClassificationBadge } from './ClassificationUI';
import { MobileBottomSheet } from './MobileBottomSheet';
import { useBoardSize } from '../hooks/useBoardSize';
import { useIsMobileViewport } from '../hooks/useIsMobileViewport';
import {
  getMasterGameById,
  parseValidatedGamePlies,
  type MasterGameRecord,
  type ValidatedGamePly,
} from '../data/masterGames';
import {
  THINKING_CHECKLIST,
  type MiddlegameLessonSpec,
  type ReinforcementPositionSpec,
} from '../data/middlegameData';
import {
  analyzeSingleKeyPosition,
  evaluateGuessMove,
  findStockfishKeyPositionsForGame,
  type GuessMoveVerdict,
  type StockfishKeyPosition,
} from '../engine/keyPositionFinder';
import {
  evaluateCandidateMoves,
  generateOpponentReadPrompt,
  getCalc3Sequence,
  type Calc3Sequence,
  type CandidateEvalResult,
  type OpponentReadPrompt,
} from '../engine/trainerHelpers';
import { formatEval } from '../engine/classification';
import {
  buildStockfishFallbackExplanation,
  callGemini,
  type ExplainPayload,
} from '../utils/aiExplain';
import { chessSounds } from '../utils/sounds';

interface MiddlegameLessonPlayerProps {
  lesson: MiddlegameLessonSpec;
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

type PlayerPhase =
  | 'scanning'
  | 'playing_to_key'
  | 'trainer_candidates'
  | 'trainer_opponent'
  | 'guessing'
  | 'evaluating'
  | 'reviewed'
  | 'summary'
  | 'reinforce_loading'
  | 'reinforce_guessing'
  | 'reinforce_reviewed'
  | 'reinforce_done';

interface RecordedQuestionOutcome {
  id: string;
  verdict: 'exact' | 'close' | 'wrong';
  scorePoints: number; // exact=1, close=0.7, wrong=0
  playedSan: string;
  bestSan: string;
}

export const MiddlegameLessonPlayer: React.FC<MiddlegameLessonPlayerProps> = ({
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

  const games = useMemo<MasterGameRecord[]>(() => {
    return lesson.gameIds
      .map((id) => getMasterGameById(id))
      .filter((g): g is MasterGameRecord => Boolean(g));
  }, [lesson.gameIds]);

  const [gameIdx, setGameIdx] = useState(0);
  const [restartCount, setRestartCount] = useState(0);
  const currentGame = games[gameIdx] ?? null;

  const currentGamePlies = useMemo<ValidatedGamePly[]>(() => {
    return currentGame ? parseValidatedGamePlies(currentGame) : [];
  }, [currentGame]);

  const [phase, setPhase] = useState<PlayerPhase>('scanning');
  const [scanProgress, setScanProgress] = useState({ scanned: 0, total: 1 });
  const [keyPositions, setKeyPositions] = useState<StockfishKeyPosition[]>([]);
  const [keyIdx, setKeyIdx] = useState(0);

  // Board display state
  const [fen, setFen] = useState(() => new Chess().fen());
  const [displayPly, setDisplayPly] = useState(0);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [orientation, setOrientation] = useState<'w' | 'b'>('w');

  // Hints & Checklist
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [hintLoading, setHintLoading] = useState(false);
  const [hintQuestionText, setHintQuestionText] = useState('');
  const [hintIdeaText, setHintIdeaText] = useState('');
  const [hintError, setHintError] = useState('');
  const [checklistOpen, setChecklistOpen] = useState(false);
  const [checkedChecklist, setCheckedChecklist] = useState<Record<string, boolean>>({});

  // Move Verdict & Stockfish/Gemini idea explanation
  const [verdict, setVerdict] = useState<GuessMoveVerdict | null>(null);
  const [ideaText, setIdeaText] = useState('');
  const [ideaLoading, setIdeaLoading] = useState(false);
  const [ideaError, setIdeaError] = useState('');
  const [ideaPayload, setIdeaPayload] = useState<ExplainPayload | null>(null);
  const [ideaCanAskAi, setIdeaCanAskAi] = useState(false);

  // Lesson score tracking
  const [outcomes, setOutcomes] = useState<RecordedQuestionOutcome[]>([]);
  const lessonSubmittedRef = useRef(false);

  // Reinforcement positions state
  const [reinforceIdx, setReinforceIdx] = useState(0);
  const [reinforceKeyPos, setReinforceKeyPos] = useState<StockfishKeyPosition | null>(null);
  const [reinforceOutcomes, setReinforceOutcomes] = useState<RecordedQuestionOutcome[]>([]);

  // Mobile sheet open state
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  // Thinking Trainers state (Candidates, Calc-3, Opponent Threat / Read Opponent)
  const [candidatePicks, setCandidatePicks] = useState<Array<{ uci: string; san: string; from: string; to: string }>>([]);
  const [candidateEval, setCandidateEval] = useState<CandidateEvalResult | null>(null);
  const [opponentPrompt, setOpponentPrompt] = useState<OpponentReadPrompt | null>(null);
  const [opponentLoading, setOpponentLoading] = useState(false);
  const [opponentSelectedId, setOpponentSelectedId] = useState<string | null>(null);
  const [calc3Seq, setCalc3Seq] = useState<Calc3Sequence | null>(null);
  const [calc3Step, setCalc3Step] = useState<1 | 2 | 3>(1);

  const sessionTokenRef = useRef(0);
  const playbackTimerRef = useRef<number | null>(null);

  const clearPlaybackTimer = useCallback(() => {
    if (playbackTimerRef.current !== null) {
      window.clearTimeout(playbackTimerRef.current);
      playbackTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      sessionTokenRef.current++;
      clearPlaybackTimer();
    };
  }, [clearPlaybackTimer]);

  const activeKeyPos: StockfishKeyPosition | null =
    phase === 'reinforce_guessing' ||
    phase === 'reinforce_reviewed' ||
    phase === 'reinforce_loading'
      ? reinforceKeyPos
      : keyPositions[keyIdx] ?? null;

  const resetPositionFeedback = useCallback(() => {
    setHintLevel(0);
    setHintLoading(false);
    setHintQuestionText('');
    setHintIdeaText('');
    setHintError('');
    setVerdict(null);
    setIdeaText('');
    setIdeaLoading(false);
    setIdeaError('');
    setIdeaPayload(null);
    setIdeaCanAskAi(false);
    setCandidatePicks([]);
    setCandidateEval(null);
    setOpponentPrompt(null);
    setOpponentLoading(false);
    setOpponentSelectedId(null);
    setCalc3Seq(null);
    setCalc3Step(1);
  }, []);

  const enterKeyPositionInteractive = useCallback(
    (targetKey: StockfishKeyPosition, token: number) => {
      const tMode = lesson.trainerMode;
      if (tMode === 'candidates') {
        setPhase('trainer_candidates');
        return;
      }
      if (tMode === 'opponent_threat' || tMode === 'read_opponent') {
        setOpponentLoading(true);
        setPhase('trainer_opponent');
        void generateOpponentReadPrompt(targetKey.fen, tMode).then((prompt) => {
          if (sessionTokenRef.current !== token) return;
          setOpponentLoading(false);
          if (!prompt) {
            setPhase('guessing');
            return;
          }
          setOpponentPrompt(prompt);
          if (isMobile) setMobileSheetOpen(true);
        });
        return;
      }
      if (tMode === 'calc3') {
        const seq = getCalc3Sequence(targetKey);
        setCalc3Seq(seq);
        setCalc3Step(1);
      }
      setPhase('guessing');
    },
    [lesson.trainerMode, isMobile]
  );

  // Animate real validated master moves cleanly up to targetPly - 1
  const animateToKeyPosition = useCallback(
    (
      plies: ValidatedGamePly[],
      fromPlyCount: number,
      targetKey: StockfishKeyPosition,
      token: number
    ) => {
      clearPlaybackTimer();
      const targetBeforePlyCount = Math.max(0, targetKey.ply - 1);
      setOrientation(targetKey.turn);
      resetPositionFeedback();

      if (fromPlyCount >= targetBeforePlyCount) {
        const prev = targetBeforePlyCount > 0 ? plies[targetBeforePlyCount - 1] : null;
        setFen(targetKey.fen);
        setDisplayPly(targetBeforePlyCount);
        setLastMove(prev ? { from: prev.from, to: prev.to } : null);
        enterKeyPositionInteractive(targetKey, token);
        return;
      }

      setPhase('playing_to_key');
      let cursor = fromPlyCount;

      const step = () => {
        if (sessionTokenRef.current !== token) return;
        if (cursor >= targetBeforePlyCount) {
          setFen(targetKey.fen);
          setDisplayPly(targetBeforePlyCount);
          enterKeyPositionInteractive(targetKey, token);
          return;
        }
        const mv = plies[cursor];
        if (!mv) {
          setFen(targetKey.fen);
          enterKeyPositionInteractive(targetKey, token);
          return;
        }
        cursor++;
        setFen(mv.fenAfter);
        setDisplayPly(cursor);
        setLastMove({ from: mv.from, to: mv.to });
        if (mv.isCheck) chessSounds.check();
        else if (mv.isCapture) chessSounds.capture();
        else chessSounds.move();

        if (cursor >= targetBeforePlyCount) {
          playbackTimerRef.current = window.setTimeout(() => {
            if (sessionTokenRef.current !== token) return;
            enterKeyPositionInteractive(targetKey, token);
          }, 260);
        } else {
          // Fast crisp playback in opening, slightly smoother near key moment
          const delay = targetBeforePlyCount - cursor <= 3 ? 280 : 110;
          playbackTimerRef.current = window.setTimeout(step, delay);
        }
      };

      playbackTimerRef.current = window.setTimeout(step, 180);
    },
    [clearPlaybackTimer, resetPositionFeedback, enterKeyPositionInteractive]
  );

  // Load & Stockfish-scan current master game whenever gameIdx changes
  useEffect(() => {
    if (!currentGame || currentGamePlies.length === 0) return;

    const targetPosCount = lesson.targetKeyPositionsPerGame ?? 3;
    const maxScan = targetPosCount >= 4 ? 22 : 14;
    const token = ++sessionTokenRef.current;
    const abortCtrl = new AbortController();
    clearPlaybackTimer();
    resetPositionFeedback();
    setPhase('scanning');
    setScanProgress({ scanned: 0, total: maxScan });
    setKeyPositions([]);
    setKeyIdx(0);
    setDisplayPly(0);
    setLastMove(null);
    setFen(new Chess().fen());
    setOrientation(currentGame.winner === 'black' ? 'b' : 'w');

    void findStockfishKeyPositionsForGame(currentGame, {
      targetCount: targetPosCount,
      maxCandidatesToScan: maxScan,
      multiPV: 3,
      signal: abortCtrl.signal,
      onProgress: (scanned, total) => {
        if (sessionTokenRef.current === token) {
          setScanProgress({ scanned, total });
        }
      },
    }).then((found) => {
      if (sessionTokenRef.current !== token || abortCtrl.signal.aborted) return;
      if (found.length === 0) {
        if (gameIdx + 1 < games.length) {
          setGameIdx((idx) => idx + 1);
        } else {
          setPhase('summary');
        }
        return;
      }
      setKeyPositions(found);
      setKeyIdx(0);
      animateToKeyPosition(currentGamePlies, 0, found[0], token);
    });

    return () => {
      abortCtrl.abort();
    };
  }, [
    currentGame,
    currentGamePlies,
    gameIdx,
    games.length,
    restartCount,
    lesson.targetKeyPositionsPerGame,
    clearPlaybackTimer,
    resetPositionFeedback,
    animateToKeyPosition,
  ]);

  const handleSkipPlayback = () => {
    const targetKey = keyPositions[keyIdx];
    if (!targetKey || phase !== 'playing_to_key') return;
    clearPlaybackTimer();
    const targetBeforePlyCount = Math.max(0, targetKey.ply - 1);
    const prev = targetBeforePlyCount > 0 ? currentGamePlies[targetBeforePlyCount - 1] : null;
    setFen(targetKey.fen);
    setDisplayPly(targetBeforePlyCount);
    setLastMove(prev ? { from: prev.from, to: prev.to } : null);
    enterKeyPositionInteractive(targetKey, sessionTokenRef.current);
  };

  // Candidate trainer controls
  const handleConfirmCandidates = () => {
    if (!activeKeyPos || phase !== 'trainer_candidates') return;
    const result = evaluateCandidateMoves(activeKeyPos, candidatePicks);
    setCandidateEval(result);
    chessSounds.success();
    setPhase('guessing');
  };

  const handleSkipCandidatePhase = () => {
    if (phase !== 'trainer_candidates') return;
    setCandidatePicks([]);
    setPhase('guessing');
  };

  const handleSelectOpponentOption = (optionId: string) => {
    if (!opponentPrompt) return;
    setOpponentSelectedId(optionId);
    const picked = opponentPrompt.options.find((o) => o.id === optionId);
    if (picked?.isCorrect) chessSounds.success();
    else chessSounds.error();
    setPhase('guessing');
  };

  // Request Level 1 or Level 2 hint ONLY on user button click
  const handleHintClick = async () => {
    if (!activeKeyPos || hintLoading) return;
    if (hintLevel >= 2) {
      if (isMobile) setMobileSheetOpen(true);
      return;
    }

    const nextLevel: 1 | 2 = hintLevel === 0 ? 1 : 2;
    setHintLoading(true);
    setHintError('');

    try {
      const gem = await callGemini({
        mode: nextLevel === 1 ? 'middlegame_hint_q' : 'middlegame_hint_idea',
        fen: activeKeyPos.fen,
        turnColor: activeKeyPos.turn,
        evalBefore: formatEval(activeKeyPos.evalBefore),
        bestMoveSan: activeKeyPos.bestMoveSan,
        bestLines: activeKeyPos.bestLines,
        lessonTitle: lesson.title,
        lessonIdea: lesson.goalSummary,
        topicId: lesson.topicId,
      });
      setHintLevel(nextLevel);
      if (nextLevel === 1) {
        setHintQuestionText(gem.text);
      } else {
        setHintIdeaText(gem.text);
      }
      if (gem.notice) {
        setHintError(`${gem.notice} Показана подсказка по теме урока.`);
      }
      if (isMobile) setMobileSheetOpen(true);
    } finally {
      setHintLoading(false);
    }
  };

  // Manual Gemini button click for deeper positional explanation
  const handleExplainIdeaClick = async () => {
    if (!ideaPayload || ideaLoading) return;
    setIdeaLoading(true);
    setIdeaError('');
    const token = sessionTokenRef.current;
    try {
      const gem = await callGemini(ideaPayload);
      if (sessionTokenRef.current !== token) return;
      setIdeaText(gem.text);
      if (gem.notice) {
        setIdeaError(`${gem.notice} Показан разбор Stockfish.`);
        setIdeaCanAskAi(true);
      } else {
        setIdeaCanAskAi(false);
      }
    } finally {
      if (sessionTokenRef.current === token) {
        setIdeaLoading(false);
      }
    }
  };

  // Evaluate player's move in Candidates / Calc-3 / Guess-the-Move / Reinforcement mode
  const handleUserMove = useCallback(
    ({ from, to, promotion }: { from: string; to: string; promotion?: string }): boolean => {
      if (!activeKeyPos) return false;

      // 1. Candidates trainer mode: toggle blue candidate arrow without changing board state
      if (phase === 'trainer_candidates') {
        const chess = new Chess(activeKeyPos.fen);
        let legal;
        try {
          legal = chess.move({ from, to, promotion: promotion ?? 'q' });
        } catch {
          return false;
        }
        if (!legal) return false;

        const uci = `${legal.from}${legal.to}${legal.promotion ?? ''}`;
        chessSounds.move();
        setCandidatePicks((prev) => {
          const exists = prev.some((p) => p.uci === uci);
          if (exists) {
            return prev.filter((p) => p.uci !== uci);
          }
          if (prev.length >= 3) {
            return [...prev.slice(1), { uci, san: legal.san, from: legal.from, to: legal.to }];
          }
          return [...prev, { uci, san: legal.san, from: legal.from, to: legal.to }];
        });
        return true;
      }

      if (phase !== 'guessing' && phase !== 'reinforce_guessing') return false;

      const isReinforce = phase === 'reinforce_guessing';

      // 2. Calc-3 tactical continuation (Lesson 3)
      if (!isReinforce && calc3Seq && calc3Step === 1) {
        const chess = new Chess(activeKeyPos.fen);
        let legal;
        try {
          legal = chess.move({ from, to, promotion: promotion ?? 'q' });
        } catch {
          return false;
        }
        if (!legal) return false;
        const playedUci = `${legal.from}${legal.to}${legal.promotion ?? ''}`;
        if (playedUci === calc3Seq.uci0) {
          if (legal.san.includes('+') || legal.san.includes('#')) chessSounds.check();
          else if (legal.captured) chessSounds.capture();
          else chessSounds.move();

          setFen(calc3Seq.fenAfter0);
          setLastMove({ from: calc3Seq.from0, to: calc3Seq.to0 });
          setCalc3Step(2);

          const token = sessionTokenRef.current;
          playbackTimerRef.current = window.setTimeout(() => {
            if (sessionTokenRef.current !== token) return;
            chessSounds.move();
            setFen(calc3Seq.fenAfter1);
            setLastMove({ from: calc3Seq.from1, to: calc3Seq.to1 });
            setCalc3Step(3);
          }, 460);
          return true;
        }
        // If move 1 deviates from calc3Seq.uci0, fall through to regular Stockfish evaluation
      }

      if (!isReinforce && calc3Seq && calc3Step === 3) {
        const chess = new Chess(calc3Seq.fenAfter1);
        let legal;
        try {
          legal = chess.move({ from, to, promotion: promotion ?? 'q' });
        } catch {
          return false;
        }
        if (!legal) return false;

        if (legal.san.includes('+') || legal.san.includes('#')) chessSounds.check();
        else if (legal.captured) chessSounds.capture();
        else chessSounds.move();

        const fenAfter = chess.fen();
        setFen(fenAfter);
        setLastMove({ from: legal.from, to: legal.to });
        setPhase('evaluating');
        const token = sessionTokenRef.current;
        const playedUci3 = `${legal.from}${legal.to}${legal.promotion ?? ''}`;
        const exactFollowUp = playedUci3 === calc3Seq.uci2;

        // Evaluate 3rd ply on fenAfter1 cleanly
        const subKeyPos: StockfishKeyPosition = {
          ...activeKeyPos,
          fen: calc3Seq.fenAfter1,
          bestMoveSan: calc3Seq.san2,
          bestMoveUci: calc3Seq.uci2,
          gameMoveSan: calc3Seq.san2,
          gameMoveUci: calc3Seq.uci2,
        };

        void evaluateGuessMove(subKeyPos, from, to, promotion).then((res) => {
          if (sessionTokenRef.current !== token || !res) {
            setPhase('guessing');
            return;
          }
          const finalVerdict: GuessMoveVerdict = {
            ...res,
            verdict: exactFollowUp ? 'exact' : res.verdict === 'exact' ? 'exact' : 'close',
            label: exactFollowUp
              ? `Точный расчёт 3/3: ${calc3Seq.san0} … ${calc3Seq.san2}`
              : `Хороший расчёт 3 ходов (лучшее добивание: ${calc3Seq.san2})`,
            bestMoveSan: `${calc3Seq.san0} → ${calc3Seq.san1} → ${calc3Seq.san2}`,
            bestMoveUci: calc3Seq.uci0,
          };
          chessSounds.success();
          setVerdict(finalVerdict);

          const payload: ExplainPayload = {
            mode: 'middlegame_idea',
            fen: activeKeyPos.fen,
            fenAfter,
            moveSan: `${calc3Seq.san0} … ${legal.san}`,
            moveUci: playedUci3,
            turnColor: activeKeyPos.turn,
            evalBefore: formatEval(activeKeyPos.evalBefore),
            evalAfter: finalVerdict.evalAfterText,
            winProbBefore: finalVerdict.winProbBefore,
            winProbAfter: finalVerdict.winProbAfter,
            classification: finalVerdict.verdict === 'exact' ? 'Лучший' : 'Хороший',
            bestMoveSan: finalVerdict.bestMoveSan,
            expectedMoveSan: activeKeyPos.gameMoveSan,
            bestLines: activeKeyPos.bestLines,
            lessonTitle: lesson.title,
            lessonIdea: lesson.goalSummary,
            topicId: lesson.topicId,
          };
          setIdeaPayload(payload);
          setIdeaText(buildStockfishFallbackExplanation(payload));
          setIdeaCanAskAi(true);

          const outcome: RecordedQuestionOutcome = {
            id: activeKeyPos.id,
            verdict: finalVerdict.verdict,
            scorePoints: finalVerdict.verdict === 'exact' ? 1 : 0.7,
            playedSan: `${calc3Seq.san0}…${legal.san}`,
            bestSan: calc3Seq.san0,
          };
          setOutcomes((prev) => [...prev.filter((o) => o.id !== outcome.id), outcome]);
          setPhase('reviewed');
        });
        return true;
      }

      // If waiting for automated step 2 reply in calc3, block clicks briefly
      if (!isReinforce && calc3Seq && calc3Step === 2) return false;

      // 3. Standard Guess-the-Move / Reinforcement evaluation
      const chess = new Chess(activeKeyPos.fen);
      let legal;
      try {
        legal = chess.move({ from, to, promotion: promotion ?? 'q' });
      } catch {
        return false;
      }
      if (!legal) return false;

      if (legal.san.includes('+') || legal.san.includes('#')) chessSounds.check();
      else if (legal.flags.includes('k') || legal.flags.includes('q')) chessSounds.castle();
      else if (legal.captured) chessSounds.capture();
      else chessSounds.move();

      const fenAfter = chess.fen();
      setFen(fenAfter);
      setLastMove({ from: legal.from, to: legal.to });
      const prevPhase = phase;
      setPhase('evaluating');
      setIdeaText('');
      setIdeaError('');
      setIdeaLoading(false);
      setIdeaCanAskAi(false);

      const token = sessionTokenRef.current;

      void evaluateGuessMove(activeKeyPos, from, to, promotion).then((res) => {
        if (sessionTokenRef.current !== token || !res) {
          setPhase(prevPhase);
          return;
        }

        if (res.verdict === 'exact') chessSounds.success();
        else if (res.verdict === 'wrong') chessSounds.error();

        setVerdict(res);

        const payload: ExplainPayload = {
          mode: 'middlegame_idea',
          fen: activeKeyPos.fen,
          fenAfter,
          moveSan: res.playedSan,
          moveUci: res.playedUci,
          turnColor: activeKeyPos.turn,
          evalBefore: formatEval(activeKeyPos.evalBefore),
          evalAfter: res.evalAfterText,
          winProbBefore: res.winProbBefore,
          winProbAfter: res.winProbAfter,
          classification:
            res.verdict === 'exact' ? 'Лучший' : res.verdict === 'close' ? 'Хороший' : 'Ошибка',
          bestMoveSan: res.bestMoveSan,
          expectedMoveSan: activeKeyPos.gameMoveSan,
          bestLines: activeKeyPos.bestLines,
          lessonTitle: lesson.title,
          lessonIdea: lesson.goalSummary,
          topicId: lesson.topicId,
        };

        setIdeaPayload(payload);
        setIdeaText(buildStockfishFallbackExplanation(payload));
        setIdeaCanAskAi(true);

        const points = res.verdict === 'exact' ? 1 : res.verdict === 'close' ? 0.7 : 0;
        const outcome: RecordedQuestionOutcome = {
          id: activeKeyPos.id,
          verdict: res.verdict,
          scorePoints: points,
          playedSan: res.playedSan,
          bestSan: res.bestMoveSan,
        };

        if (isReinforce) {
          setReinforceOutcomes((prev) => [...prev.filter((o) => o.id !== outcome.id), outcome]);
          setPhase('reinforce_reviewed');
        } else {
          setOutcomes((prev) => [...prev.filter((o) => o.id !== outcome.id), outcome]);
          setPhase('reviewed');
        }
      });

      return true;
    },
    [activeKeyPos, phase, calc3Seq, calc3Step, lesson.title, lesson.goalSummary, lesson.topicId]
  );

  // Finalize main lesson accuracy into localStorage when reaching summary
  const mainStats = useMemo(() => {
    const exactCount = outcomes.filter((o) => o.verdict === 'exact').length;
    const closeCount = outcomes.filter((o) => o.verdict === 'close').length;
    const wrongCount = outcomes.filter((o) => o.verdict === 'wrong').length;
    const total = Math.max(1, outcomes.length);
    const points = outcomes.reduce((acc, o) => acc + o.scorePoints, 0);
    const accuracy = Math.round((points / total) * 100);
    const passed = accuracy >= 70;
    return { exactCount, closeCount, wrongCount, total: outcomes.length, accuracy, passed };
  }, [outcomes]);

  useEffect(() => {
    if (phase === 'summary' && !lessonSubmittedRef.current && mainStats.total > 0) {
      lessonSubmittedRef.current = true;
      onCompleteAttempt({
        lessonId: lesson.id,
        topicId: lesson.topicId,
        topicLabel: lesson.topicLabel,
        correct: mainStats.exactCount + mainStats.closeCount,
        total: mainStats.total,
        accuracy: mainStats.accuracy,
        passed: mainStats.passed,
      });
    }
  }, [phase, mainStats, onCompleteAttempt, lesson.id, lesson.topicId, lesson.topicLabel]);

  // Advance to next key position or next game
  const handleNext = () => {
    if (phase === 'reviewed') {
      const nextKeyIdx = keyIdx + 1;
      if (nextKeyIdx < keyPositions.length) {
        const nextKey = keyPositions[nextKeyIdx];
        setKeyIdx(nextKeyIdx);
        animateToKeyPosition(currentGamePlies, displayPly, nextKey, sessionTokenRef.current);
      } else if (gameIdx + 1 < games.length) {
        setGameIdx((g) => g + 1);
      } else {
        setPhase('summary');
      }
      return;
    }

    if (phase === 'reinforce_reviewed') {
      const nextRIdx = reinforceIdx + 1;
      if (nextRIdx < lesson.reinforcementPositions.length) {
        void loadReinforcementAt(nextRIdx);
      } else {
        setPhase('reinforce_done');
      }
    }
  };

  const loadReinforcementAt = async (idx: number) => {
    const spec: ReinforcementPositionSpec | undefined = lesson.reinforcementPositions[idx];
    if (!spec) {
      setPhase('reinforce_done');
      return;
    }
    const token = ++sessionTokenRef.current;
    resetPositionFeedback();
    setReinforceIdx(idx);
    setPhase('reinforce_loading');
    setFen(spec.fen);
    setLastMove(null);
    const chess = new Chess(spec.fen);
    setOrientation(chess.turn());

    const keyPos = await analyzeSingleKeyPosition({
      id: spec.id,
      gameId: spec.gameId,
      ply: spec.ply,
      fen: spec.fen,
      gameMoveSan: spec.gameMoveSan,
      gameMoveUci: spec.gameMoveUci,
    });
    if (sessionTokenRef.current !== token) return;
    if (!keyPos) {
      setPhase('reinforce_done');
      return;
    }
    setReinforceKeyPos(keyPos);
    setPhase('reinforce_guessing');
  };

  const handleRestartLesson = () => {
    sessionTokenRef.current++;
    clearPlaybackTimer();
    lessonSubmittedRef.current = false;
    setOutcomes([]);
    setReinforceOutcomes([]);
    setKeyIdx(0);
    setGameIdx(0);
    setRestartCount((c) => c + 1);
  };

  // Board arrows: blue candidate arrows while selecting candidates, green best arrow after verdict
  const reviewArrows = useMemo<Arrow[]>(() => {
    if (phase === 'trainer_candidates') {
      return candidatePicks.map((p) => ({
        startSquare: p.from,
        endSquare: p.to,
        color: 'rgba(74, 144, 226, 0.9)',
      }));
    }
    if ((phase !== 'reviewed' && phase !== 'reinforce_reviewed') || !verdict || !activeKeyPos) {
      return [];
    }
    const arrows: Arrow[] = [];
    if (verdict.verdict !== 'exact' && verdict.bestMoveUci.length >= 4) {
      arrows.push({
        startSquare: verdict.bestMoveUci.slice(0, 2),
        endSquare: verdict.bestMoveUci.slice(2, 4),
        color: 'rgba(129, 182, 76, 0.92)',
      });
    }
    return arrows;
  }, [phase, candidatePicks, verdict, activeKeyPos]);

  const currentReinforceSpec =
    phase === 'reinforce_loading' ||
    phase === 'reinforce_guessing' ||
    phase === 'reinforce_reviewed'
      ? lesson.reinforcementPositions[reinforceIdx]
      : null;

  const isReinforcePhase =
    phase === 'reinforce_loading' ||
    phase === 'reinforce_guessing' ||
    phase === 'reinforce_reviewed' ||
    phase === 'reinforce_done';

  const canMoveNow =
    phase === 'trainer_candidates' ||
    (phase === 'guessing' && !(calc3Seq && calc3Step === 2)) ||
    phase === 'reinforce_guessing';

  const evalScoreToShow = useMemo(() => {
    if ((phase === 'reviewed' || phase === 'reinforce_reviewed') && verdict) {
      return verdict.evalAfter;
    }
    return { cp: 0, mate: null };
  }, [phase, verdict]);

  const showEvalBar = phase === 'reviewed' || phase === 'reinforce_reviewed';

  const statusText = useMemo(() => {
    if (phase === 'scanning') {
      return `Stockfish ищет ключевые моменты (${scanProgress.scanned}/${scanProgress.total})…`;
    }
    if (phase === 'playing_to_key') {
      return `Партия ${gameIdx + 1}/${games.length}: перематываем к ключевому моменту…`;
    }
    if (phase === 'trainer_candidates') {
      return `Кандидаты (${candidatePicks.length}/3): выбери 2–3 хода на доске`;
    }
    if (phase === 'trainer_opponent') {
      return opponentLoading
        ? 'Анализируем замысел соперника…'
        : opponentPrompt?.title || 'Что хочет соперник?';
    }
    if (phase === 'guessing' && calc3Seq) {
      if (calc3Step === 2) return `Ответ соперника: ${calc3Seq.san1}…`;
      if (calc3Step === 3) return `Считай на 3 хода (3/3): найди продолжение!`;
      return `Считай на 3 хода (1/3) · ${orientation === 'w' ? 'Ход белых' : 'Ход чёрных'}`;
    }
    if (phase === 'guessing' || phase === 'reinforce_guessing') {
      const turnLabel = orientation === 'w' ? 'Ход белых' : 'Ход чёрных';
      return `Что бы ты сыграл? · ${turnLabel}`;
    }
    if (phase === 'evaluating') {
      return 'Оцениваем твой ход через Stockfish…';
    }
    if ((phase === 'reviewed' || phase === 'reinforce_reviewed') && verdict) {
      return verdict.label;
    }
    if (phase === 'reinforce_loading') {
      return 'Загружаем позицию закрепления…';
    }
    if (phase === 'summary') {
      return `Урок завершён · Точность ${mainStats.accuracy}%`;
    }
    return 'Закрепление пройдено';
  }, [
    phase,
    scanProgress,
    gameIdx,
    games.length,
    candidatePicks.length,
    opponentLoading,
    opponentPrompt?.title,
    calc3Seq,
    calc3Step,
    orientation,
    verdict,
    mainStats.accuracy,
  ]);

  // ───────── SUMMARY / REINFORCE DONE VIEWS ─────────
  if (phase === 'summary' || phase === 'reinforce_done') {
    const isFinalReinforce = phase === 'reinforce_done';
    const reinfExact = reinforceOutcomes.filter((o) => o.verdict === 'exact').length;
    const reinfClose = reinforceOutcomes.filter((o) => o.verdict === 'close').length;
    const reinfTotal = Math.max(1, reinforceOutcomes.length);
    const reinfScore = Math.round(
      (reinforceOutcomes.reduce((a, b) => a + b.scorePoints, 0) / reinfTotal) * 100
    );

    return (
      <div className="h-full flex flex-col items-center justify-center p-3 overflow-y-auto overscroll-contain">
        <div className="w-full max-w-[520px] rounded-[8px] bg-[#262421] border border-[#3C3A37] p-4 sm:p-6 space-y-4 animate-fade-slide">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#BABABA] hover:text-[#FFFFFF] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
              К урокам миттельшпиля
            </button>
            <span
              className={`rounded-[4px] px-2 py-0.5 text-[11px] font-bold ${
                (isFinalReinforce ? reinfScore >= 70 : mainStats.passed)
                  ? 'bg-[#81B64C]/20 text-[#81B64C]'
                  : 'bg-[#F7C631]/20 text-[#F7C631]'
              }`}
            >
              {(isFinalReinforce ? reinfScore >= 70 : mainStats.passed)
                ? 'Урок засчитан (≥ 70%)'
                : 'Нужно ≥ 70% для зачёта'}
            </span>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[8px] bg-[#312E2B] border border-[#3C3A37]">
              <Trophy
                className={`w-7 h-7 ${
                  (isFinalReinforce ? reinfScore >= 70 : mainStats.passed)
                    ? 'text-[#81B64C]'
                    : 'text-[#F7C631]'
                }`}
                strokeWidth={1.75}
              />
            </div>
            <div>
              <h2 className="text-[19px] font-bold text-[#FFFFFF]">
                {isFinalReinforce ? 'Закрепление завершено!' : lesson.title}
              </h2>
              <p className="mt-0.5 text-xs text-[#BABABA]">
                {isFinalReinforce
                  ? `Результат по ${reinforceOutcomes.length} похожим позициям: ${reinfScore}%`
                  : mainStats.passed
                    ? 'Отличный результат! Следующий урок открыт в программе.'
                    : 'Хорошая тренировка! Закрепи идеи на похожих позициях или повтори урок.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-[6px] bg-[#312E2B] border border-[#3C3A37] p-2.5 text-center">
              <div className="text-[11px] text-[#BABABA]">Точность</div>
              <div className="mt-0.5 font-mono text-[22px] font-bold tabular-nums text-[#FFFFFF]">
                {isFinalReinforce ? reinfScore : mainStats.accuracy}%
              </div>
            </div>
            <div className="rounded-[6px] bg-[#312E2B] border border-[#3C3A37] p-2.5 text-center">
              <div className="text-[11px] text-[#BABABA]">Верно / Почти</div>
              <div className="mt-0.5 font-mono text-[22px] font-bold tabular-nums text-[#81B64C]">
                {isFinalReinforce
                  ? reinfExact + reinfClose
                  : mainStats.exactCount + mainStats.closeCount}
                /{isFinalReinforce ? reinforceOutcomes.length : mainStats.total}
              </div>
            </div>
            <div className="rounded-[6px] bg-[#312E2B] border border-[#3C3A37] p-2.5 text-center">
              <div className="text-[11px] text-[#BABABA]">Ошибок</div>
              <div className="mt-0.5 font-mono text-[22px] font-bold tabular-nums text-[#FF7769]">
                {isFinalReinforce
                  ? reinforceOutcomes.filter((o) => o.verdict === 'wrong').length
                  : mainStats.wrongCount}
              </div>
            </div>
          </div>

          {/* Outcome list */}
          <div className="space-y-1.5 max-h-[170px] overflow-y-auto overscroll-contain pr-1">
            {(isFinalReinforce ? reinforceOutcomes : outcomes).map((item, idx) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-[5px] bg-[#312E2B] border border-[#3C3A37] px-3 py-1.5 text-xs"
              >
                <span className="text-[#BABABA]">Позиция {idx + 1}</span>
                <div className="flex items-center gap-2 font-mono">
                  <span className="text-[#FFFFFF]">Ты: {item.playedSan}</span>
                  {item.verdict !== 'exact' && (
                    <span className="text-[#81B64C]">Лучше: {item.bestSan}</span>
                  )}
                  <span
                    className={`font-sans font-bold ${
                      item.verdict === 'exact'
                        ? 'text-[#81B64C]'
                        : item.verdict === 'close'
                          ? 'text-[#F7C631]'
                          : 'text-[#FF7769]'
                    }`}
                  >
                    {item.verdict === 'exact'
                      ? 'Верно'
                      : item.verdict === 'close'
                        ? 'Почти'
                        : 'Неверно'}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-2 pt-1">
            {!isFinalReinforce && lesson.reinforcementPositions.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setReinforceOutcomes([]);
                  void loadReinforcementAt(0);
                }}
                className="btn-chess-primary flex-1 flex items-center justify-center gap-2 rounded-[6px] py-2.5 px-3 text-xs font-bold cursor-pointer"
              >
                <Target className="w-4 h-4" strokeWidth={1.75} />
                Закрепить ({lesson.reinforcementPositions.length} похожие позиции)
              </button>
            )}
            <button
              type="button"
              onClick={handleRestartLesson}
              className="btn-chess-secondary flex items-center justify-center gap-1.5 rounded-[6px] py-2.5 px-3 text-xs font-bold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
              Пройти заново
            </button>
            <button
              type="button"
              onClick={onExit}
              className="btn-chess-secondary flex items-center justify-center gap-1.5 rounded-[6px] py-2.5 px-3 text-xs font-bold cursor-pointer"
            >
              К урокам
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Shared Checklist Modal
  const checklistModal = checklistOpen && (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3"
      onClick={() => setChecklistOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Чек-лист оценки позиции"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[8px] bg-[#262421] border border-[#3C3A37] shadow-[0_12px_36px_rgba(0,0,0,0.65)] p-4 space-y-3 animate-fade-slide"
      >
        <div className="flex items-center justify-between pb-2 border-b border-[#3C3A37]">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-[#81B64C]" strokeWidth={1.75} />
            <h3 className="text-[15px] font-bold text-[#FFFFFF]">
              Чек-лист оценки за 30 секунд
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setChecklistOpen(false)}
            aria-label="Закрыть"
            className="flex h-8 w-8 items-center justify-center rounded-[5px] text-[#BABABA] hover:text-[#FFFFFF] cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="space-y-1.5 max-h-[60dvh] overflow-y-auto overscroll-contain">
          {THINKING_CHECKLIST.map((item) => {
            const checked = Boolean(checkedChecklist[item.id]);
            return (
              <label
                key={item.id}
                className="flex items-start gap-2.5 rounded-[6px] bg-[#312E2B] border border-[#3C3A37] p-2.5 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    setCheckedChecklist((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                  }
                  className="mt-0.5 h-4 w-4 accent-[#81B64C] rounded-[2px] shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#FFFFFF]">{item.question}</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-[#BABABA]">{item.tip}</div>
                </div>
              </label>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setChecklistOpen(false)}
          className="btn-chess-primary w-full rounded-[6px] py-2 text-xs font-bold cursor-pointer"
        >
          Понятно, к позиции
        </button>
      </div>
    </div>
  );

  // Detail content reused inside Desktop Sidebar & MobileBottomSheet
  const lessonAnalysisPanel = (
    <div className="space-y-2.5">
      {/* Prompt or Verdict */}
      {phase === 'scanning' && (
        <div className="rounded-[5px] bg-[#312E2B] border border-[#3C3A37] p-3 space-y-2">
          <div className="text-xs font-bold text-[#FFFFFF]">
            Stockfish анализирует партию…
          </div>
          <div className="h-1.5 w-full rounded-[2px] bg-[#262421] overflow-hidden">
            <div
              className="h-full bg-[#81B64C] transition-all duration-200"
              style={{
                width: `${Math.max(
                  8,
                  Math.round((scanProgress.scanned / Math.max(1, scanProgress.total)) * 100)
                )}%`,
              }}
            />
          </div>
          <p className="text-[11px] text-[#BABABA]">
            Выбираем позиции, где лучший ход даёт перевес более 1 пешки или меняет оценку.
          </p>
        </div>
      )}

      {/* Trainer: Candidates selection (Lessons 2 & 5) */}
      {phase === 'trainer_candidates' && (
        <div className="rounded-[5px] bg-[#312E2B] border border-[#4A90E2]/60 p-3 space-y-2.5 animate-fade-slide">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-bold text-[#FFFFFF]">
              Тренажёр «Кандидаты»
            </span>
            <span className="font-mono text-xs font-bold text-[#4A90E2]">
              {candidatePicks.length}/3
            </span>
          </div>
          <p className="text-xs text-[#BABABA] leading-snug">
            Отметь на доске 2–3 возможных хода-кандидата (синие стрелки) — позиция не изменится, пока ты сравниваешь идеи.
          </p>
          {candidatePicks.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {candidatePicks.map((p) => (
                <button
                  key={p.uci}
                  type="button"
                  onClick={() =>
                    setCandidatePicks((prev) => prev.filter((item) => item.uci !== p.uci))
                  }
                  className="inline-flex items-center gap-1 rounded-[4px] bg-[#262421] border border-[#4A90E2]/50 px-2 py-0.5 font-mono text-xs font-bold text-[#FFFFFF] cursor-pointer"
                >
                  <span>{p.san}</span>
                  <X className="w-3 h-3 text-[#BABABA]" strokeWidth={1.75} />
                </button>
              ))}
            </div>
          )}
          <div className="flex items-center gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={handleConfirmCandidates}
              disabled={candidatePicks.length === 0}
              className="btn-chess-primary flex-1 rounded-[5px] py-1.5 px-2.5 text-xs font-bold disabled:opacity-40 cursor-pointer"
            >
              Проверить кандидатов
            </button>
            <button
              type="button"
              onClick={handleSkipCandidatePhase}
              className="btn-chess-secondary rounded-[5px] py-1.5 px-2.5 text-xs font-bold cursor-pointer"
            >
              К ходу
            </button>
          </div>
        </div>
      )}

      {/* Candidate evaluation summary shown once guessing starts */}
      {candidateEval && (phase === 'guessing' || phase === 'evaluating') && (
        <div className="rounded-[5px] bg-[#262421] border border-[#4A90E2]/50 p-2.5 text-xs text-[#FFFFFF]/90 leading-relaxed animate-fade-slide">
          <div className="font-bold text-[#4A90E2] mb-0.5">Кандидаты Stockfish</div>
          {candidateEval.summaryText}
        </div>
      )}

      {/* Trainer: Opponent Threat / Read Opponent (Lessons 4, 7, 8) */}
      {phase === 'trainer_opponent' && (
        <div className="rounded-[5px] bg-[#312E2B] border border-[#E58F2A]/60 p-3 space-y-2.5 animate-fade-slide">
          {opponentLoading ? (
            <p className="text-xs text-[#BABABA]">Stockfish оценивает главный замысел соперника…</p>
          ) : opponentPrompt ? (
            <>
              <div>
                <div className="text-[13px] font-bold text-[#E58F2A]">{opponentPrompt.title}</div>
                <p className="mt-0.5 text-xs text-[#BABABA] leading-snug">{opponentPrompt.subtitle}</p>
              </div>
              <div className="space-y-1.5">
                {opponentPrompt.options.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectOpponentOption(opt.id)}
                    className="w-full text-left rounded-[5px] bg-[#262421] hover:bg-[#3A3733] border border-[#3C3A37] px-2.5 py-2 text-xs text-[#FFFFFF] transition-colors cursor-pointer"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setPhase('guessing')}
                className="text-[11px] font-bold text-[#BABABA] hover:text-[#FFFFFF] cursor-pointer"
              >
                Пропустить вопрос →
              </button>
            </>
          ) : null}
        </div>
      )}

      {/* Opponent read answer feedback kept visible while making the move */}
      {opponentPrompt && opponentSelectedId && (phase === 'guessing' || phase === 'evaluating') && (
        <div
          className={`rounded-[5px] p-2.5 border text-xs leading-relaxed animate-fade-slide ${
            opponentPrompt.options.find((o) => o.id === opponentSelectedId)?.isCorrect
              ? 'bg-[#81B64C]/15 border-[#81B64C]/55 text-[#FFFFFF]'
              : 'bg-[#F7C631]/12 border-[#F7C631]/55 text-[#FFFFFF]'
          }`}
        >
          <div className="font-bold mb-0.5">
            {opponentPrompt.options.find((o) => o.id === opponentSelectedId)?.isCorrect
              ? 'Верно прочитал соперника!'
              : 'Обрати внимание на угрозу:'}
          </div>
          {opponentPrompt.explanation}
          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileSheetOpen(false)}
              className="btn-chess-primary mt-2 w-full rounded-[5px] py-1.5 text-xs font-bold cursor-pointer"
            >
              Сделать ход на доске
            </button>
          )}
        </div>
      )}

      {(phase === 'guessing' || phase === 'reinforce_guessing' || phase === 'evaluating') && (
        <div className="rounded-[5px] bg-[#312E2B] border border-[#81B64C]/45 p-3 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-bold text-[#FFFFFF]">
              {calc3Seq && phase === 'guessing'
                ? `Считай на 3 хода · Шаг ${calc3Step}/3`
                : 'Что бы ты сыграл?'}
            </span>
            <span className="text-[11px] font-mono text-[#81B64C]">
              {orientation === 'w' ? 'Ход белых' : 'Ход чёрных'}
            </span>
          </div>
          <p className="text-xs text-[#BABABA]">
            {currentReinforceSpec
              ? currentReinforceSpec.focusPrompt
              : calc3Seq && phase === 'guessing'
                ? calc3Step === 3
                  ? `Соперник ответил ${calc3Seq.san1}. Сделай 3-й ход варианта!`
                  : 'Найди первый ход форсированной 3-полуходовой комбинации.'
                : 'Оцени безопасность королей, слабые поля и сделай лучший ход на доске.'}
          </p>
        </div>
      )}

      {(phase === 'reviewed' || phase === 'reinforce_reviewed') && verdict && (
        <div
          className={`rounded-[5px] p-3 border space-y-2 animate-fade-slide ${
            verdict.verdict === 'exact'
              ? 'bg-[#81B64C]/15 border-[#81B64C]/60'
              : verdict.verdict === 'close'
                ? 'bg-[#F7C631]/15 border-[#F7C631]/60'
                : 'bg-[#CA3431]/15 border-[#CA3431]/60'
          }`}
        >
          <div className="flex items-center gap-2">
            <ClassificationBadge classification={verdict.classification} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-bold text-[#FFFFFF] leading-tight">
                {verdict.label}
              </div>
              <div className="text-[11px] font-mono text-[#BABABA] mt-0.5">
                Твой ход: <span className="text-[#FFFFFF] font-bold">{verdict.playedSan}</span> ·
                Оценка: <span className="text-[#FFFFFF]">{verdict.evalAfterText}</span>
              </div>
            </div>
          </div>

          <div className="rounded-[4px] bg-[#262421]/80 border border-[#3C3A37] px-2.5 py-1.5 text-xs space-y-0.5">
            <div>
              <span className="text-[#BABABA]">Сильнейший ход: </span>
              <span className="font-mono font-bold text-[#81B64C]">{verdict.bestMoveSan}</span>
              {activeKeyPos && activeKeyPos.gameMoveSan !== verdict.bestMoveSan && (
                <span className="text-[#BABABA]">
                  {' '}
                  (в партии: <span className="font-mono text-[#FFFFFF]">{activeKeyPos.gameMoveSan}</span>)
                </span>
              )}
            </div>
            {verdict.bestLineSan.length > 0 && (
              <div className="font-mono text-[11px] text-[#BABABA] truncate">
                Линия Stockfish: {verdict.bestLineSan.join(' ')}
              </div>
            )}
          </div>

          {/* Stockfish instant explanation + manual Gemini button */}
          <div className="pt-1 border-t border-[#3C3A37]/70 text-xs leading-relaxed space-y-2">
            {ideaText && <p className="text-[#FFFFFF]">{ideaText}</p>}
            {ideaError && <p className="text-[11px] text-[#F7C631]">{ideaError}</p>}
            {ideaCanAskAi && ideaPayload && (
              <button
                type="button"
                onClick={() => void handleExplainIdeaClick()}
                disabled={ideaLoading}
                className="btn-chess-secondary inline-flex items-center gap-1.5 rounded-[5px] px-2.5 py-1 text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5 text-[#BABABA]" strokeWidth={1.75} />
                {ideaLoading
                  ? 'Тренер формулирует…'
                  : ideaError
                    ? 'Повторить через ИИ'
                    : 'Объяснить идею (ИИ)'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* 2-stage Hints block */}
      {(hintLevel > 0 || hintLoading || hintError) && (
        <div className="rounded-[5px] bg-[#312E2B] border border-[#3C3A37] p-2.5 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#F7C631]">
            <Lightbulb className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Подсказка {hintLevel}/2</span>
          </div>
          {hintQuestionText && (
            <div className="text-xs text-[#FFFFFF]/90 leading-relaxed">
              <span className="font-bold text-[#BABABA]">Наводящий вопрос: </span>
              {hintQuestionText}
            </div>
          )}
          {hintIdeaText && (
            <div className="text-xs text-[#FFFFFF] leading-relaxed pt-1.5 border-t border-[#3C3A37]">
              <span className="font-bold text-[#81B64C]">Идея позиции: </span>
              {hintIdeaText}
            </div>
          )}
          {hintLoading && <p className="text-xs text-[#BABABA]">Готовлю подсказку…</p>}
          {hintError && <p className="text-[11px] text-[#F7C631]">{hintError}</p>}
        </div>
      )}
    </div>
  );

  // ───────── MOBILE VIEW (<= 768px): fixed 1-screen, zero scroll ─────────
  if (isMobile) {
    const headerLabel = isReinforcePhase
      ? `Закрепление ${reinforceIdx + 1}/${lesson.reinforcementPositions.length}`
      : `Партия ${gameIdx + 1}/${games.length} · Поз. ${Math.min(keyIdx + 1, Math.max(1, keyPositions.length))}/${Math.max(1, keyPositions.length)}`;

    const sheetProgress =
      phase === 'scanning'
        ? Math.round((scanProgress.scanned / Math.max(1, scanProgress.total)) * 100)
        : null;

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
          <span className="truncate text-xs font-bold text-[#FFFFFF]">{headerLabel}</span>
          <button
            type="button"
            onClick={() => setChecklistOpen(true)}
            className="inline-flex h-[32px] items-center gap-1 rounded-[5px] bg-[#262421] border border-[#3C3A37] px-2 text-[11px] font-bold text-[#FFFFFF] cursor-pointer"
          >
            <ClipboardList className="w-3.5 h-3.5 text-[#81B64C]" strokeWidth={1.75} />
            Чек-лист
          </button>
        </div>

        {/* Reserved height 34px status banner */}
        <div className="h-[34px] shrink-0 flex items-center justify-between gap-2 rounded-[5px] bg-[#262421] border border-[#3C3A37] px-2.5 overflow-hidden">
          <span
            className={`truncate text-xs font-bold ${
              verdict?.verdict === 'exact'
                ? 'text-[#81B64C]'
                : verdict?.verdict === 'close'
                  ? 'text-[#F7C631]'
                  : verdict?.verdict === 'wrong'
                    ? 'text-[#FF7769]'
                    : 'text-[#FFFFFF]'
            }`}
          >
            {statusText}
          </span>
          {showEvalBar && verdict && (
            <span className="shrink-0 font-mono text-xs font-bold text-[#BABABA]">
              {verdict.evalAfterText}
            </span>
          )}
        </div>

        {/* Board */}
        <div ref={containerRef} className="flex-1 min-h-0 flex items-center justify-center">
          <InteractiveBoard
            boardId="mg-lesson-mobile-board"
            fen={fen}
            orientation={orientation}
            size={boardSize}
            lastMove={lastMove}
            lastMoveClassification={verdict ? verdict.classification : null}
            arrows={reviewArrows}
            canMoveColor={canMoveNow ? orientation : 'none'}
            onUserMove={handleUserMove}
          />
        </div>

        {/* 4-button Action Bar (44px) */}
        <div className="h-[44px] shrink-0 grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={() => void handleHintClick()}
            disabled={!canMoveNow || hintLoading}
            className="btn-chess-secondary flex items-center justify-center gap-1 rounded-[6px] text-xs font-bold disabled:opacity-40 cursor-pointer"
          >
            <Lightbulb className="w-3.5 h-3.5 text-[#F7C631]" strokeWidth={1.75} />
            <span>{hintLevel === 0 ? 'Подсказка' : `Идея ${hintLevel}/2`}</span>
          </button>

          <button
            type="button"
            onClick={() => setChecklistOpen(true)}
            className="btn-chess-secondary flex items-center justify-center gap-1 rounded-[6px] text-xs font-bold cursor-pointer"
          >
            <ClipboardList className="w-3.5 h-3.5 text-[#81B64C]" strokeWidth={1.75} />
            <span>Чек-лист</span>
          </button>

          {phase === 'playing_to_key' ? (
            <button
              type="button"
              onClick={handleSkipPlayback}
              className="btn-chess-secondary flex items-center justify-center gap-1 rounded-[6px] text-xs font-bold cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>К ходу</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMobileSheetOpen(true)}
              className={`flex items-center justify-center gap-1 rounded-[6px] text-xs font-bold cursor-pointer ${
                phase === 'trainer_opponent' ? 'btn-chess-primary' : 'btn-chess-secondary'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{phase === 'trainer_opponent' ? 'Вопрос' : 'Разбор'}</span>
            </button>
          )}

          {phase === 'trainer_candidates' ? (
            <button
              type="button"
              onClick={
                candidatePicks.length > 0 ? handleConfirmCandidates : handleSkipCandidatePhase
              }
              className="btn-chess-primary flex items-center justify-center gap-1 rounded-[6px] text-xs font-bold cursor-pointer"
            >
              <span>{candidatePicks.length > 0 ? `Проверить (${candidatePicks.length})` : 'К ходу'}</span>
              <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleNext}
              disabled={phase !== 'reviewed' && phase !== 'reinforce_reviewed'}
              className={`flex items-center justify-center gap-1 rounded-[6px] text-xs font-bold cursor-pointer disabled:opacity-40 ${
                phase === 'reviewed' || phase === 'reinforce_reviewed'
                  ? 'btn-chess-primary'
                  : 'btn-chess-secondary'
              }`}
            >
              <span>Далее</span>
              <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          )}
        </div>

        {/* Bottom Sheet (44px collapsed, 60% drawer expanded) */}
        <MobileBottomSheet
          open={mobileSheetOpen}
          onOpenChange={setMobileSheetOpen}
          title={lesson.title}
          barProgressPct={sheetProgress}
          collapsedContent={
            <span className="truncate text-xs text-[#BABABA]">
              {ideaText
                ? ideaText
                : hintIdeaText
                  ? hintIdeaText
                  : hintQuestionText
                    ? hintQuestionText
                    : currentGame
                      ? `${currentGame.white} — ${currentGame.black} (${currentGame.year})`
                      : lesson.subtitle}
            </span>
          }
        >
          {currentGame && !isReinforcePhase && (
            <div className="text-[11px] text-[#BABABA]">
              Партия: <span className="text-[#FFFFFF] font-bold">{currentGame.white} — {currentGame.black}</span> ({currentGame.year})
            </div>
          )}
          {currentReinforceSpec && (
            <div className="text-[11px] text-[#BABABA]">
              Позиция из партии: <span className="text-[#FFFFFF] font-bold">{currentReinforceSpec.gameLabel}</span>
            </div>
          )}
          {lessonAnalysisPanel}
        </MobileBottomSheet>

        {checklistModal}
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
          <div className="min-w-0">
            <h2 className="text-[16px] font-bold text-[#FFFFFF] truncate">{lesson.title}</h2>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="rounded-[5px] bg-[#262421] border border-[#3C3A37] px-2.5 py-1 text-xs font-mono text-[#BABABA]">
            {isReinforcePhase
              ? `Закрепление ${reinforceIdx + 1}/${lesson.reinforcementPositions.length}`
              : `Партия ${gameIdx + 1}/${games.length} · Позиция ${Math.min(keyIdx + 1, Math.max(1, keyPositions.length))}/${Math.max(1, keyPositions.length)}`}
          </span>

          <button
            type="button"
            onClick={() => setChecklistOpen(true)}
            className="btn-chess-secondary inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-xs font-bold cursor-pointer"
          >
            <ClipboardList className="w-3.5 h-3.5 text-[#81B64C]" strokeWidth={1.75} />
            Чек-лист
          </button>
        </div>
      </div>

      {/* Main 2-column grid */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_370px] gap-4 items-start">
        <div ref={containerRef} className="flex items-center justify-center gap-2.5 w-full h-full">
          {showEvalBar && (
            <EvalBar
              score={evalScoreToShow}
              orientation={orientation}
              heightPx={boardSize}
            />
          )}
          <InteractiveBoard
            boardId="mg-lesson-desktop-board"
            fen={fen}
            orientation={orientation}
            size={boardSize}
            lastMove={lastMove}
            lastMoveClassification={verdict ? verdict.classification : null}
            arrows={reviewArrows}
            canMoveColor={canMoveNow ? orientation : 'none'}
            onUserMove={handleUserMove}
          />
        </div>

        <aside className="rounded-[6px] bg-[#262421] border border-[#3C3A37] p-3.5 space-y-3 max-h-full overflow-y-auto overscroll-contain">
          {/* Game header */}
          <div className="pb-2.5 border-b border-[#3C3A37]">
            <div className="flex items-center justify-between text-[11px] text-[#BABABA]">
              <span>
                {isReinforcePhase
                  ? 'Закрепление на похожих позициях'
                  : `Партия ${gameIdx + 1} из ${games.length}`}
              </span>
              {activeKeyPos && (
                <span className="font-mono text-[#81B64C]">
                  Перевес лучшего хода: +{(activeKeyPos.gapCp / 100).toFixed(1)}
                </span>
              )}
            </div>
            <div className="mt-1 text-sm font-bold text-[#FFFFFF] truncate">
              {currentReinforceSpec
                ? currentReinforceSpec.gameLabel
                : currentGame
                  ? `${currentGame.white} — ${currentGame.black} (${currentGame.year})`
                  : lesson.title}
            </div>
          </div>

          {lessonAnalysisPanel}

          {/* Controls */}
          <div className="space-y-2 pt-1">
            {phase === 'playing_to_key' && (
              <button
                type="button"
                onClick={handleSkipPlayback}
                className="btn-chess-secondary w-full flex items-center justify-center gap-1.5 rounded-[6px] py-2 text-xs font-bold cursor-pointer"
              >
                <FastForward className="w-3.5 h-3.5" strokeWidth={1.75} />
                Перейти сразу к ключевой позиции
              </button>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void handleHintClick()}
                disabled={!canMoveNow || hintLoading || hintLevel >= 2}
                className="btn-chess-secondary flex items-center justify-center gap-1.5 rounded-[6px] py-2 px-3 text-xs font-bold disabled:opacity-45 cursor-pointer"
              >
                <Lightbulb className="w-3.5 h-3.5 text-[#F7C631]" strokeWidth={1.75} />
                {hintLevel === 0
                  ? 'Подсказка (вопрос)'
                  : hintLevel === 1
                    ? 'Ещё (идея)'
                    : 'Подсказки открыты'}
              </button>

              <button
                type="button"
                onClick={handleNext}
                disabled={phase !== 'reviewed' && phase !== 'reinforce_reviewed'}
                className={`flex items-center justify-center gap-1.5 rounded-[6px] py-2 px-3 text-xs font-bold cursor-pointer disabled:opacity-40 ${
                  phase === 'reviewed' || phase === 'reinforce_reviewed'
                    ? 'btn-chess-primary'
                    : 'btn-chess-secondary'
                }`}
              >
                <span>Далее</span>
                <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>

          {/* Running lesson stats */}
          {outcomes.length > 0 && !isReinforcePhase && (
            <div className="pt-2 border-t border-[#3C3A37] flex items-center justify-between text-xs text-[#BABABA]">
              <span className="inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-[#81B64C]" strokeWidth={1.75} />
                Решено позиций: {outcomes.length}
              </span>
              <span className="font-mono font-bold text-[#FFFFFF]">
                {mainStats.accuracy}%
              </span>
            </div>
          )}
        </aside>
      </div>

      {checklistModal}
    </div>
  );
};
