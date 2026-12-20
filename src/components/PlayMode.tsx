import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  Flag,
  Handshake,
  RotateCcw,
  RefreshCw,
  BarChart3,
  Bot,
  Clock,
  User,
  Play,
  Shuffle,
  Circle,
} from 'lucide-react';
import type {
  AnalyzedMove,
  EngineLine,
  EvalScore,
  PieceColor,
  TimeControl,
} from '../types/chess';
import { InteractiveBoard } from './InteractiveBoard';
import { CapturedPieces } from './CapturedPieces';
import { MoveList } from './MoveList';
import { MoveNavBar } from './MoveNavBar';
import { CheckmateBadge, ClassificationCard } from './ClassificationUI';
import { useBoardSize } from '../hooks/useBoardSize';
import {
  classifyMove,
  evalToMoverWinProb,
  formatEval,
  MOVE_CLASSIFICATIONS,
} from '../engine/classification';
import { estimateBotElo, getBotTitle, stockfishEngine } from '../engine/stockfishService';
import { lookupOpeningByFen } from '../data/ecoBook';
import { chessSounds } from '../utils/sounds';
import { requestChessExplanation } from '../utils/aiExplain';

const TIME_CONTROLS: TimeControl[] = [
  { id: 'none', label: 'Без часов', initialSeconds: 0, incrementSeconds: 0 },
  { id: '3+0', label: '3 мин', initialSeconds: 180, incrementSeconds: 0 },
  { id: '5+0', label: '5 мин', initialSeconds: 300, incrementSeconds: 0 },
  { id: '10+0', label: '10 мин', initialSeconds: 600, incrementSeconds: 0 },
  { id: '15+10', label: '15+10', initialSeconds: 900, incrementSeconds: 10 },
];

function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

interface PlayModeProps {
  initialBotLevel: number;
  ponderEnabled: boolean;
  onBotLevelChange: (level: number) => void;
  onOpenReview: (payload: {
    moves: AnalyzedMove[];
    pgn: string;
    playerColor: PieceColor;
    botLevel: number;
    result: string;
    resultReason: string;
    openingName?: string;
  }) => void;
  onSaveGame: (record: {
    playerColor: PieceColor;
    botLevel: number;
    result: string;
    resultReason: string;
    pgn: string;
    movesCount: number;
    openingName?: string;
  }) => void;
  onSwitchMode?: (m: 'play' | 'study' | 'coach') => void;
}

export const PlayMode: React.FC<PlayModeProps> = ({
  initialBotLevel,
  ponderEnabled,
  onBotLevelChange,
  onOpenReview,
  onSaveGame,
  onSwitchMode,
}) => {
  const [phase, setPhase] = useState<'setup' | 'playing' | 'ended'>('setup');
  const [botLevel, setBotLevel] = useState<number>(initialBotLevel);
  const [colorChoice, setColorChoice] = useState<'w' | 'b' | 'random'>('w');
  const [playerColor, setPlayerColor] = useState<PieceColor>('w');
  const [timeControl, setTimeControl] = useState<TimeControl>(TIME_CONTROLS[3]);
  const [orientation, setOrientation] = useState<PieceColor>('w');

  const gameRef = useRef<Chess>(new Chess());
  const startFen = useRef<string>(new Chess().fen()).current;
  const [fen, setFen] = useState<string>(gameRef.current.fen());
  const [moves, setMoves] = useState<AnalyzedMove[]>([]);
  const [viewedPly, setViewedPly] = useState<number | null>(null); // null = live latest, 0 = start, 1..N
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const { containerRef, boardSize } = useBoardSize({
    // No desktop top header: main py (20) + top/bottom player bars (88) + MoveNavBar (40) + gap (22)
    reservedVerticalPx: 170,
    minSize: 240,
    maxSize: 780,
  });
  const [openingName, setOpeningName] = useState<string | undefined>(undefined);
  const [botThinking, setBotThinking] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [resultText, setResultText] = useState<string>('');
  const [resultReason, setResultReason] = useState<string>('');
  const [drawMessage, setDrawMessage] = useState<string>('');
  const [resignConfirm, setResignConfirm] = useState(false);
  const [mateModalOpen, setMateModalOpen] = useState(false);
  const [mateWinner, setMateWinner] = useState<PieceColor | null>(null);

  const [whiteTime, setWhiteTime] = useState(timeControl.initialSeconds);
  const [blackTime, setBlackTime] = useState(timeControl.initialSeconds);

  const [loadingExplain, setLoadingExplain] = useState(false);
  const [explainError, setExplainError] = useState('');

  const lastLinesBeforeRef = useRef<EngineLine[]>([]);
  const lastEvalBeforeRef = useRef<EvalScore>({ cp: 20, mate: null });
  const gameSessionIdRef = useRef(0);
  const savedEndRef = useRef(false);
  const whiteTimeRef = useRef(whiteTime);
  const blackTimeRef = useRef(blackTime);
  const ponderEnabledRef = useRef(ponderEnabled);

  useEffect(() => {
    whiteTimeRef.current = whiteTime;
  }, [whiteTime]);

  useEffect(() => {
    blackTimeRef.current = blackTime;
  }, [blackTime]);

  useEffect(() => {
    ponderEnabledRef.current = ponderEnabled;
    if (!ponderEnabled) {
      stockfishEngine.stopPonder();
    }
  }, [ponderEnabled]);

  useEffect(() => {
    return () => {
      stockfishEngine.stopPonder();
    };
  }, []);

  const endGame = useCallback(
    (result: string, reason: string, finalMoves: AnalyzedMove[], currentOpening?: string) => {
      if (savedEndRef.current) return;
      savedEndRef.current = true;
      stockfishEngine.stopPonder();
      setPhase('ended');
      setBotThinking(false);
      setResultText(result);
      setResultReason(reason);
      chessSounds.gameEnd();
      onSaveGame({
        playerColor,
        botLevel,
        result,
        resultReason: reason,
        pgn: gameRef.current.pgn(),
        movesCount: Math.ceil(finalMoves.length / 2),
        openingName: currentOpening,
      });
    },
    [playerColor, botLevel, onSaveGame]
  );

  // Chess clock timer
  useEffect(() => {
    if (phase !== 'playing' || timeControl.initialSeconds === 0) return;
    const interval = window.setInterval(() => {
      const turn = gameRef.current.turn();
      if (turn === 'w') {
        setWhiteTime((prev) => {
          if (prev <= 1) {
            window.clearInterval(interval);
            endGame('0-1', 'Время белых вышло', moves, openingName);
            return 0;
          }
          return prev - 1;
        });
      } else {
        setBlackTime((prev) => {
          if (prev <= 1) {
            window.clearInterval(interval);
            endGame('1-0', 'Время чёрных вышло', moves, openingName);
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [phase, timeControl.initialSeconds, moves, openingName, endGame]);

  const checkGameOver = useCallback(
    (updatedMoves: AnalyzedMove[], currentOpening?: string): boolean => {
      const g = gameRef.current;
      if (!g.isGameOver()) return false;
      if (g.isCheckmate()) {
        const winnerColor: PieceColor = g.turn() === 'w' ? 'b' : 'w';
        const winner = winnerColor === 'w' ? '1-0' : '0-1';
        const reason = winnerColor === 'w' ? 'Мат! Победили белые' : 'Мат! Победили чёрные';
        setMateWinner(winnerColor);
        setMateModalOpen(true);
        endGame(winner, reason, updatedMoves, currentOpening);
      } else if (g.isStalemate()) {
        endGame('1/2-1/2', 'Пат — ничья', updatedMoves, currentOpening);
      } else if (g.isThreefoldRepetition()) {
        endGame('1/2-1/2', 'Троекратное повторение позиции', updatedMoves, currentOpening);
      } else if (g.isInsufficientMaterial()) {
        endGame('1/2-1/2', 'Недостаточно фигур для мата', updatedMoves, currentOpening);
      } else {
        endGame('1/2-1/2', 'Ничья по правилу 50 ходов', updatedMoves, currentOpening);
      }
      return true;
    },
    [endGame]
  );

  const playMoveSound = (san: string, isCapture: boolean, isCastle: boolean, isPromo: boolean) => {
    if (san.includes('#')) chessSounds.checkmate();
    else if (san.includes('+')) chessSounds.check();
    else if (isPromo) chessSounds.promote();
    else if (isCastle) chessSounds.castle();
    else if (isCapture) chessSounds.capture();
    else chessSounds.move();
  };

  const evaluateMoveAsync = useCallback(
    async (
      sessionId: number,
      ply: number,
      fenBefore: string,
      fenAfter: string,
      moveUci: string,
      moveSan: string,
      moverColor: PieceColor,
      isBookMove: boolean
    ) => {
      setEvaluating(true);
      try {
        // Analyze position before (if not cached) and after
        const linesBefore =
          lastLinesBeforeRef.current.length > 0 && gameRef.current.history().length === ply
            ? lastLinesBeforeRef.current
            : await stockfishEngine.analyzePosition(fenBefore, { depth: 12, movetime: 600, multiPV: 1 });

        if (sessionId !== gameSessionIdRef.current) return;

        const evalBefore: EvalScore = linesBefore[0]?.score ?? lastEvalBeforeRef.current;

        const linesAfter = await stockfishEngine.analyzePosition(fenAfter, {
          depth: 12,
          movetime: 600,
          multiPV: 1,
        });

        if (sessionId !== gameSessionIdRef.current) return;

        const evalAfter: EvalScore = linesAfter[0]?.score ?? evalBefore;
        const bestReplyUci = linesAfter[0]?.bestMoveUci;

        // Cache for next move
        lastLinesBeforeRef.current = linesAfter;
        lastEvalBeforeRef.current = evalAfter;

        const cls = classifyMove({
          fenBefore,
          fenAfter,
          moveUci,
          moveSan,
          moverColor,
          evalBefore,
          evalAfter,
          bestLinesBefore: linesBefore,
          isBookMove,
          ply,
          bestReplyUci,
        });

        setMoves((prev) =>
          prev.map((m) =>
            m.ply === ply
              ? {
                  ...m,
                  classification: cls.classification,
                  evalBefore,
                  evalAfter,
                  winProbBefore: cls.winProbBefore,
                  winProbAfter: cls.winProbAfter,
                  winProbLoss: cls.winProbLoss,
                  bestMoveUci: linesBefore[0]?.bestMoveUci,
                  bestMoveSan: linesBefore[0]?.bestMoveSan,
                  bestLinesBefore: linesBefore,
                  isSacrifice: cls.isSacrifice,
                }
              : m
          )
        );
      } catch {
        // Leave default classification on engine timeout
      } finally {
        if (sessionId === gameSessionIdRef.current) {
          setEvaluating(false);
        }
      }
    },
    []
  );

  const tryStartPonder = useCallback(
    (sessionId: number, expectedFen: string, level: number, pvUci?: string[]) => {
      if (!ponderEnabledRef.current) return;
      if (!pvUci || pvUci.length < 2) return;
      if (sessionId !== gameSessionIdRef.current) return;
      const g = gameRef.current;
      if (g.isGameOver() || g.turn() !== playerColor || g.fen() !== expectedFen) return;

      const predictedMoveUci = pvUci[1];
      if (!predictedMoveUci || predictedMoveUci.length < 4) return;

      try {
        const cloned = new Chess(expectedFen);
        const moved = cloned.move({
          from: predictedMoveUci.slice(0, 2),
          to: predictedMoveUci.slice(2, 4),
          promotion: predictedMoveUci.length > 4 ? predictedMoveUci[4] : undefined,
        });
        if (!moved) return;

        const baseMovesUci = g
          .history({ verbose: true })
          .map((m) => `${m.from}${m.to}${m.promotion || ''}`);

        stockfishEngine.startPonder({
          predictedFen: cloned.fen(),
          predictedMoveUci,
          movesUci: [...baseMovesUci, predictedMoveUci],
          level1To20: level,
        });
      } catch {
        // Ignore invalid ponder prediction
      }
    },
    [playerColor]
  );

  const makeBotMove = useCallback(
    async (
      sessionId: number,
      level: number,
      lastUserMoveUci?: string,
      options?: { skipAutoPonder?: boolean }
    ): Promise<{
      fenBefore: string;
      fenAfter: string;
      ply: number;
      uci: string;
      san: string;
      color: PieceColor;
      isBook: boolean;
      pvUci?: string[];
    } | null> => {
      const g = gameRef.current;
      if (g.isGameOver()) return null;
      setBotThinking(true);
      const startTime = Date.now();
      try {
        const fenBefore = g.fen();
        const historyVerbose = g.history({ verbose: true });
        const movesUci = historyVerbose.map((m) => `${m.from}${m.to}${m.promotion || ''}`);
        const lastMoveObj = historyVerbose[historyVerbose.length - 1];
        const lastMoveWasCapture = Boolean(lastMoveObj?.captured);

        const botSide = g.turn();
        const remainingMs =
          timeControl.initialSeconds > 0
            ? (botSide === 'w' ? whiteTimeRef.current : blackTimeRef.current) * 1000
            : undefined;
        const incrementMs =
          timeControl.initialSeconds > 0 ? timeControl.incrementSeconds * 1000 : undefined;

        const botRes = await stockfishEngine.getBotMove(fenBefore, level, {
          movesUci,
          lastMoveWasCapture,
          remainingMs,
          incrementMs,
          lastUserMoveUci,
        });
        const uci = botRes.uci;
        if (sessionId !== gameSessionIdRef.current || !uci) return null;

        if (botRes.bookLabel) {
          setOpeningName(botRes.bookLabel);
        }

        // Play forced, cloud, and ponderhit replies immediately; gentle minimum only for book/tablebase
        const elapsed = Date.now() - startTime;
        if ((botRes.source === 'book' || botRes.source === 'tablebase') && elapsed < 160) {
          await new Promise((r) => window.setTimeout(r, 160 - elapsed));
        }
        if (sessionId !== gameSessionIdRef.current) return null;

        const from = uci.slice(0, 2);
        const to = uci.slice(2, 4);
        const promotion = uci.length > 4 ? uci[4] : undefined;

        const moved = g.move({ from, to, promotion });
        if (!moved) return null;

        if (timeControl.incrementSeconds > 0) {
          if (moved.color === 'w') setWhiteTime((t) => t + timeControl.incrementSeconds);
          else setBlackTime((t) => t + timeControl.incrementSeconds);
        }

        const fenAfter = g.fen();
        const opening = lookupOpeningByFen(fenAfter);
        if (opening) setOpeningName(`${opening.eco}: ${opening.name}`);
        const ply = g.history().length;

        playMoveSound(
          moved.san,
          Boolean(moved.captured),
          moved.flags.includes('k') || moved.flags.includes('q'),
          Boolean(moved.promotion)
        );

        const newRecord: AnalyzedMove = {
          ply,
          moveNumber: Math.ceil(ply / 2),
          color: moved.color,
          san: moved.san,
          uci: `${moved.from}${moved.to}${moved.promotion || ''}`,
          from: moved.from,
          to: moved.to,
          fenBefore,
          fenAfter,
          classification: opening ? 'book' : 'good',
          evalBefore: lastEvalBeforeRef.current,
          evalAfter: lastEvalBeforeRef.current,
          winProbBefore: evalToMoverWinProb(lastEvalBeforeRef.current, moved.color),
          winProbAfter: evalToMoverWinProb(lastEvalBeforeRef.current, moved.color),
          winProbLoss: 0,
          bestLinesBefore: lastLinesBeforeRef.current,
          openingName: opening ? `${opening.eco}: ${opening.name}` : openingName,
          ecoCode: opening?.eco,
        };

        setFen(fenAfter);
        setLastMove({ from: moved.from, to: moved.to });
        setViewedPly(ply);
        setDrawMessage('');

        setMoves((prev) => {
          const next = [...prev, newRecord];
          if (!checkGameOver(next, newRecord.openingName) && !options?.skipAutoPonder) {
            void evaluateMoveAsync(
              sessionId,
              ply,
              fenBefore,
              fenAfter,
              newRecord.uci,
              newRecord.san,
              moved.color,
              Boolean(opening)
            ).then(() => {
              tryStartPonder(sessionId, fenAfter, level, botRes.pvUci);
            });
          }
          return next;
        });

        return {
          fenBefore,
          fenAfter,
          ply,
          uci: newRecord.uci,
          san: newRecord.san,
          color: moved.color,
          isBook: Boolean(opening),
          pvUci: botRes.pvUci,
        };
      } finally {
        if (sessionId === gameSessionIdRef.current) {
          setBotThinking(false);
        }
      }
    },
    [
      checkGameOver,
      evaluateMoveAsync,
      openingName,
      timeControl.incrementSeconds,
      timeControl.initialSeconds,
      tryStartPonder,
    ]
  );

  const startGame = () => {
    stockfishEngine.clearQueue();
    const sessionId = ++gameSessionIdRef.current;
    savedEndRef.current = false;

    const assigned: PieceColor =
      colorChoice === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : colorChoice;

    onBotLevelChange(botLevel);
    gameRef.current = new Chess();
    lastLinesBeforeRef.current = [];
    lastEvalBeforeRef.current = { cp: 20, mate: null };

    setPlayerColor(assigned);
    setOrientation(assigned);
    setFen(gameRef.current.fen());
    setMoves([]);
    setViewedPly(null);
    setLastMove(null);
    setOpeningName(undefined);
    setResultText('');
    setResultReason('');
    setDrawMessage('');
    setResignConfirm(false);
    setMateModalOpen(false);
    setMateWinner(null);
    setExplainError('');
    setWhiteTime(timeControl.initialSeconds);
    setBlackTime(timeControl.initialSeconds);
    setPhase('playing');

    void stockfishEngine.newGame().catch(() => {});

    if (assigned === 'b') {
      void makeBotMove(sessionId, botLevel);
    }
  };

  const handleUserMove = ({ from, to, promotion }: { from: string; to: string; promotion?: string }): boolean => {
    if (phase !== 'playing' || botThinking) return false;
    const g = gameRef.current;
    if (g.turn() !== playerColor) return false;

    const fenBefore = g.fen();
    let moved = null;
    try {
      moved = g.move({ from, to, promotion });
    } catch {
      return false;
    }
    if (!moved) return false;

    if (timeControl.incrementSeconds > 0) {
      if (moved.color === 'w') setWhiteTime((t) => t + timeControl.incrementSeconds);
      else setBlackTime((t) => t + timeControl.incrementSeconds);
    }

    const sessionId = gameSessionIdRef.current;
    const fenAfter = g.fen();
    const opening = lookupOpeningByFen(fenAfter);
    if (opening) setOpeningName(`${opening.eco}: ${opening.name}`);
    const ply = g.history().length;

    playMoveSound(
      moved.san,
      Boolean(moved.captured),
      moved.flags.includes('k') || moved.flags.includes('q'),
      Boolean(moved.promotion)
    );

    const newRecord: AnalyzedMove = {
      ply,
      moveNumber: Math.ceil(ply / 2),
      color: moved.color,
      san: moved.san,
      uci: `${moved.from}${moved.to}${moved.promotion || ''}`,
      from: moved.from,
      to: moved.to,
      fenBefore,
      fenAfter,
      classification: opening ? 'book' : 'good',
      evalBefore: lastEvalBeforeRef.current,
      evalAfter: lastEvalBeforeRef.current,
      winProbBefore: evalToMoverWinProb(lastEvalBeforeRef.current, moved.color),
      winProbAfter: evalToMoverWinProb(lastEvalBeforeRef.current, moved.color),
      winProbLoss: 0,
      bestLinesBefore: lastLinesBeforeRef.current,
      openingName: opening ? `${opening.eco}: ${opening.name}` : openingName,
      ecoCode: opening?.eco,
    };

    setFen(fenAfter);
    setLastMove({ from: moved.from, to: moved.to });
    setViewedPly(ply);
    setDrawMessage('');
    setResignConfirm(false);
    setExplainError('');

    const nextMoves = [...moves, newRecord];
    setMoves(nextMoves);

    if (!checkGameOver(nextMoves, newRecord.openingName)) {
      const isPonderHit = stockfishEngine.hasPonderHit(newRecord.uci);
      if (isPonderHit) {
        // Consume ponderhit immediately BEFORE evaluateMoveAsync touches the worker
        void (async () => {
          const botOut = await makeBotMove(sessionId, botLevel, newRecord.uci, {
            skipAutoPonder: true,
          });
          if (sessionId !== gameSessionIdRef.current) return;
          // Evaluate player's move and bot's move after the instant ponderhit reply
          await evaluateMoveAsync(
            sessionId,
            ply,
            fenBefore,
            fenAfter,
            newRecord.uci,
            newRecord.san,
            moved.color,
            Boolean(opening)
          );
          if (botOut && sessionId === gameSessionIdRef.current && !gameRef.current.isGameOver()) {
            await evaluateMoveAsync(
              sessionId,
              botOut.ply,
              botOut.fenBefore,
              botOut.fenAfter,
              botOut.uci,
              botOut.san,
              botOut.color,
              botOut.isBook
            );
            tryStartPonder(sessionId, botOut.fenAfter, botLevel, botOut.pvUci);
          }
        })();
      } else {
        stockfishEngine.stopPonder();
        void (async () => {
          await evaluateMoveAsync(
            sessionId,
            ply,
            fenBefore,
            fenAfter,
            newRecord.uci,
            newRecord.san,
            moved.color,
            Boolean(opening)
          );
          if (sessionId === gameSessionIdRef.current && !gameRef.current.isGameOver()) {
            void makeBotMove(sessionId, botLevel, newRecord.uci);
          }
        })();
      }
    } else {
      stockfishEngine.stopPonder();
    }

    return true;
  };

  const handleUndo = () => {
    if (phase !== 'playing' || botThinking || moves.length === 0) return;
    stockfishEngine.stopPonder();
    stockfishEngine.clearQueue();
    const g = gameRef.current;

    // Undo bot move + player move so it's player's turn again
    if (g.turn() === playerColor && moves.length >= 2) {
      g.undo();
      g.undo();
      setMoves((prev) => prev.slice(0, -2));
    } else if (g.turn() !== playerColor && moves.length >= 1) {
      g.undo();
      setMoves((prev) => prev.slice(0, -1));
    } else {
      return;
    }

    const hist = g.history({ verbose: true });
    const newFen = g.fen();
    setFen(newFen);
    setLastMove(hist.length > 0 ? { from: hist[hist.length - 1].from, to: hist[hist.length - 1].to } : null);
    setViewedPly(hist.length > 0 ? hist.length : null);
    lastLinesBeforeRef.current = [];
    setDrawMessage('Ход отменён');
  };

  const handleOfferDraw = async () => {
    if (phase !== 'playing' || botThinking) return;
    stockfishEngine.stopPonder();
    setDrawMessage('Бот оценивает предложение ничьей…');
    try {
      const lines = await stockfishEngine.analyzePosition(gameRef.current.fen(), {
        depth: 10,
        movetime: 500,
        multiPV: 1,
      });
      const score = lines[0]?.score ?? { cp: 0, mate: null };
      const botProb = evalToMoverWinProb(score, playerColor === 'w' ? 'b' : 'w');
      if (botProb <= 53 && moves.length >= 8) {
        endGame('1/2-1/2', 'Бот принял предложение ничьей', moves, openingName);
      } else if (moves.length < 8) {
        setDrawMessage('Рано предлагать ничью — сыграйте ещё несколько ходов.');
      } else {
        setDrawMessage('Бот отклонил ничью — он считает свою позицию лучше.');
      }
    } catch {
      setDrawMessage('Бот отклонил ничью.');
    }
  };

  const handleResign = () => {
    if (phase !== 'playing') return;
    if (!resignConfirm) {
      setResignConfirm(true);
      return;
    }
    const result = playerColor === 'w' ? '0-1' : '1-0';
    endGame(result, 'Вы сдались', moves, openingName);
  };

  const effectivePly = viewedPly === null ? moves.length : viewedPly;
  const activeViewedMove =
    effectivePly > 0 ? moves.find((m) => m.ply === effectivePly) ?? null : null;

  const displayedFen =
    effectivePly === 0 && moves.length > 0
      ? startFen
      : activeViewedMove
      ? activeViewedMove.fenAfter
      : fen;
  const displayedLastMove = activeViewedMove
    ? { from: activeViewedMove.from, to: activeViewedMove.to }
    : effectivePly === 0
    ? null
    : lastMove;

  const isViewingLatest = effectivePly === moves.length;

  const handleJumpToPly = useCallback(
    (ply: number) => {
      const clamped = Math.max(0, Math.min(moves.length, ply));
      setViewedPly(clamped === moves.length ? null : clamped);
      setExplainError('');
    },
    [moves.length]
  );

  const handleExplainViewedMove = async () => {
    if (!activeViewedMove) return;
    setLoadingExplain(true);
    setExplainError('');
    try {
      const text = await requestChessExplanation({
        mode: 'move',
        fen: activeViewedMove.fenBefore,
        fenAfter: activeViewedMove.fenAfter,
        moveSan: activeViewedMove.san,
        moveUci: activeViewedMove.uci,
        turnColor: activeViewedMove.color,
        evalBefore: formatEval(activeViewedMove.evalBefore),
        evalAfter: formatEval(activeViewedMove.evalAfter),
        winProbBefore: activeViewedMove.winProbBefore,
        winProbAfter: activeViewedMove.winProbAfter,
        classification: MOVE_CLASSIFICATIONS[activeViewedMove.classification].label,
        bestMoveSan: activeViewedMove.bestMoveSan,
        bestLines: activeViewedMove.bestLinesBefore,
        openingName: activeViewedMove.openingName,
      });
      setMoves((prev) =>
        prev.map((m) => (m.ply === activeViewedMove.ply ? { ...m, explanation: text } : m))
      );
    } catch (err) {
      setExplainError(err instanceof Error ? err.message : 'Ошибка запроса объяснения.');
    } finally {
      setLoadingExplain(false);
    }
  };

  const opponentColor: PieceColor = playerColor === 'w' ? 'b' : 'w';
  const topColor: PieceColor = orientation === 'w' ? 'b' : 'w';
  const bottomColor: PieceColor = orientation;

  const renderPlayerBar = (side: PieceColor) => {
    const isBot = side === opponentColor;
    const isTurn = phase === 'playing' && gameRef.current.turn() === side;
    const clock = side === 'w' ? whiteTime : blackTime;

    return (
      <div className="py-1 px-0.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[5px] border ${
                isTurn
                  ? 'bg-[#81B64C]/20 border-[#81B64C] text-[#81B64C]'
                  : 'bg-[#262421] border-[#3C3A37] text-[#BABABA]'
              }`}
            >
              {isBot ? <Bot className="w-4 h-4" strokeWidth={1.75} /> : <User className="w-4 h-4" strokeWidth={1.75} />}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#FFFFFF] leading-tight">
                <span className="truncate">
                  {isBot ? `Stockfish · ${botLevel}` : 'Вы'}
                </span>
                {isBot && (
                  <span className="font-mono text-[11px] font-normal tabular-nums text-[#BABABA]">
                    {botLevel === 20 ? '(макс.)' : `(${estimateBotElo(botLevel)})`}
                  </span>
                )}
                {isBot && botThinking && (
                  <span className="text-[11px] font-medium text-[#81B64C]">думает…</span>
                )}
              </div>
              <CapturedPieces fen={displayedFen} side={side} />
            </div>
          </div>

          {timeControl.initialSeconds > 0 && (
            <div
              className={`flex items-center gap-1.5 rounded-[5px] px-2.5 py-1 font-mono text-[14px] font-bold tabular-nums shrink-0 transition-colors ${
                isTurn
                  ? 'bg-[#FFFFFF] text-[#262421]'
                  : 'bg-[#262421] border border-[#3C3A37] text-[#BABABA]'
              } ${clock < 20 && isTurn ? '!bg-[#CA3431] !text-white !border-[#CA3431]' : ''}`}
            >
              <Clock className="w-3.5 h-3.5 opacity-70" strokeWidth={1.75} />
              {formatClock(clock)}
            </div>
          )}
        </div>
        {isBot && (
          <div
            aria-hidden="true"
            className={`mt-1 h-[2px] w-full overflow-hidden rounded-full ${
              botThinking ? 'bg-[#3C3A37]' : 'bg-transparent'
            }`}
          >
            {botThinking && (
              <div className="h-full w-1/3 rounded-full bg-[#81B64C] animate-engine-bar" />
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-3 lg:gap-4 lg:h-full lg:overflow-hidden items-start">
      {/* Left: Chessboard column */}
      <div ref={containerRef} className="flex flex-col items-center justify-center w-full lg:h-full min-h-0">
        <div style={{ width: `${boardSize}px` }} className="max-w-full">
          {renderPlayerBar(topColor)}

          <InteractiveBoard
            boardId="play-board"
            fen={displayedFen}
            orientation={orientation}
            size={boardSize}
            lastMove={displayedLastMove}
            lastMoveClassification={activeViewedMove?.classification ?? null}
            classificationSquare={activeViewedMove?.to ?? null}
            isDrawPosition={phase === 'ended' && isViewingLatest && resultText === '1/2-1/2'}
            canMoveColor={phase === 'playing' && isViewingLatest && !botThinking ? playerColor : 'none'}
            onUserMove={handleUserMove}
          />

          {renderPlayerBar(bottomColor)}

          {phase !== 'setup' && (
            <div className="mt-1">
              <MoveNavBar
                currentPly={effectivePly}
                totalPlies={moves.length}
                onJumpToPly={handleJumpToPly}
                showReturnButton={!isViewingLatest}
                onReturnToLive={() => setViewedPly(null)}
                compact={true}
              />
            </div>
          )}
        </div>
      </div>

      {/* Right: Tabbed panel (Играть / Учёба / Тренер) */}
      <aside className="rounded-[6px] bg-[#262421] border border-[#3C3A37] flex flex-col lg:h-full lg:max-h-full lg:overflow-hidden min-h-0">
        {/* Top tabs inside right panel */}
        {onSwitchMode && (
          <div className="grid grid-cols-3 border-b border-[#3C3A37] shrink-0">
            {([
              { id: 'play', label: 'Играть' },
              { id: 'study', label: 'Учёба' },
              { id: 'coach', label: 'Тренер' },
            ] as const).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onSwitchMode(t.id)}
                className={`py-2.5 text-[13px] font-bold transition-colors cursor-pointer ${
                  t.id === 'play'
                    ? 'bg-[#312E2B] text-[#FFFFFF] shadow-[inset_0_-2px_0_#81B64C]'
                    : 'text-[#BABABA] hover:text-[#FFFFFF] hover:bg-[#2C2A27]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        <div className="p-3 flex flex-col gap-3 flex-1 min-h-0 overflow-hidden">
          {phase === 'setup' ? (
            <>
              <div className="space-y-0.5">
                <h2 className="text-[18px] font-bold text-[#FFFFFF] leading-tight">
                  Играть со Stockfish
                </h2>
                <p className="text-xs text-[#BABABA]">
                  Выберите уровень, цвет фигур и контроль времени.
                </p>
              </div>

              {/* Skill level 1–20 */}
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <label htmlFor="bot-level" className="text-xs font-bold text-[#FFFFFF]">
                    Уровень
                  </label>
                  <span className="font-mono text-xs font-bold tabular-nums text-[#81B64C]">
                    {botLevel}/20 · {getBotTitle(botLevel)}{botLevel < 20 ? ` (${estimateBotElo(botLevel)})` : ''}
                  </span>
                </div>
                <input
                  id="bot-level"
                  type="range"
                  min={1}
                  max={20}
                  value={botLevel}
                  onChange={(e) => setBotLevel(Number(e.target.value))}
                  className="w-full accent-[#81B64C] cursor-pointer h-1.5 bg-[#312E2B] rounded-[3px]"
                />
                <div className="flex justify-between text-[10px] font-mono tabular-nums text-[#BABABA]">
                  <span>1 · 800</span>
                  <span>10 · 1800</span>
                  <span>20 · макс.</span>
                </div>
              </div>

              {/* Color selector */}
              <div className="space-y-1.5">
                <span className="block text-xs font-bold text-[#FFFFFF]">Цвет</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {([
                    { id: 'w', label: 'Белые', icon: <Circle className="w-3 h-3 fill-[#FFFFFF] text-[#FFFFFF]" strokeWidth={1.75} /> },
                    { id: 'random', label: 'Случайно', icon: <Shuffle className="w-3 h-3" strokeWidth={1.75} /> },
                    { id: 'b', label: 'Чёрные', icon: <Circle className="w-3 h-3 fill-[#262421] text-[#BABABA]" strokeWidth={1.75} /> },
                  ] as const).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setColorChoice(opt.id)}
                      className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-[6px] text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                        colorChoice === opt.id
                          ? 'bg-[#3C3A37] text-[#FFFFFF] ring-2 ring-inset ring-[#81B64C]'
                          : 'btn-chess-secondary text-[#BABABA] hover:text-[#FFFFFF]'
                      }`}
                    >
                      {opt.icon}
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Time control */}
              <div className="space-y-1.5">
                <span className="block text-xs font-bold text-[#FFFFFF]">Контроль времени</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {TIME_CONTROLS.map((tc) => (
                    <button
                      key={tc.id}
                      type="button"
                      onClick={() => setTimeControl(tc)}
                      className={`py-2 px-2 rounded-[6px] text-xs font-bold font-mono tabular-nums transition-colors whitespace-nowrap cursor-pointer ${
                        timeControl.id === tc.id
                          ? 'bg-[#3C3A37] text-[#FFFFFF] ring-2 ring-inset ring-[#81B64C]'
                          : 'btn-chess-secondary text-[#BABABA] hover:text-[#FFFFFF]'
                      }`}
                    >
                      {tc.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={startGame}
                className="btn-chess-primary mt-1 flex items-center justify-center gap-2 w-full rounded-[6px] font-bold text-[18px] py-3.5 cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" strokeWidth={1.75} />
                Играть
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#3C3A37] shrink-0">
                <div className="min-w-0">
                  <h2 className="text-[14px] font-bold text-[#FFFFFF] truncate">
                    {openingName || 'Партия со Stockfish'}
                  </h2>
                  <p className="text-[11px] text-[#BABABA] tabular-nums">
                    {evaluating
                      ? 'Оценка хода…'
                      : botThinking
                      ? 'Соперник думает…'
                      : phase === 'ended'
                      ? resultReason
                      : gameRef.current.turn() === playerColor
                      ? 'Ваш ход'
                      : 'Ход бота'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
                  className="btn-chess-secondary p-1.5 rounded-[5px] shrink-0 cursor-pointer"
                  title="Перевернуть доску"
                >
                  <RefreshCw className="w-4 h-4" strokeWidth={1.75} />
                </button>
              </div>

              {/* Game end banner */}
              {phase === 'ended' && (
                <div className="rounded-[6px] bg-[#312E2B] border border-[#81B64C]/70 p-2.5 text-center space-y-2 animate-fade-slide shrink-0">
                  <div className="font-mono text-xl font-bold text-[#FFFFFF] tabular-nums">
                    {resultText}
                  </div>
                  <p className="text-xs text-[#BABABA]">{resultReason}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenReview({
                          moves,
                          pgn: gameRef.current.pgn(),
                          playerColor,
                          botLevel,
                          result: resultText,
                          resultReason,
                          openingName,
                        })
                      }
                      className="btn-chess-primary flex items-center justify-center gap-1.5 rounded-[6px] font-bold text-xs py-2 px-3 whitespace-nowrap cursor-pointer"
                    >
                      <BarChart3 className="w-3.5 h-3.5" strokeWidth={1.75} />
                      Разбор
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhase('setup')}
                      className="btn-chess-secondary flex items-center justify-center gap-1.5 rounded-[6px] font-bold text-xs py-2 px-3 whitespace-nowrap cursor-pointer"
                    >
                      Новая партия
                    </button>
                  </div>
                </div>
              )}

              {/* Classification card */}
              {activeViewedMove && (
                <div className="shrink-0">
                  <ClassificationCard
                    moveSan={activeViewedMove.san}
                    classification={activeViewedMove.classification}
                    moverColor={activeViewedMove.color}
                    winProbBefore={activeViewedMove.winProbBefore}
                    winProbAfter={activeViewedMove.winProbAfter}
                    winProbLoss={activeViewedMove.winProbLoss}
                    bestMoveSan={activeViewedMove.bestMoveSan}
                    explanation={activeViewedMove.explanation}
                    loadingExplanation={loadingExplain}
                    explanationError={explainError}
                    onExplainClick={handleExplainViewedMove}
                  />
                </div>
              )}

              {/* Move list — internal scroll inside right panel */}
              <div className="rounded-[5px] bg-[#312E2B] border border-[#3C3A37] p-1 flex-1 min-h-[100px] overflow-y-auto">
                <MoveList
                  moves={moves}
                  activePly={effectivePly}
                  onSelectPly={handleJumpToPly}
                />
              </div>

              {drawMessage && (
                <p className="text-xs text-[#FFFFFF] bg-[#312E2B] border border-[#3C3A37] rounded-[5px] px-2.5 py-1.5 shrink-0">
                  {drawMessage}
                </p>
              )}

              {/* Action controls */}
              {phase === 'playing' && (
                <div className="grid grid-cols-3 gap-1.5 pt-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={botThinking || moves.length === 0}
                    className="btn-chess-secondary flex items-center justify-center gap-1 rounded-[6px] py-2 px-2 text-xs font-bold disabled:opacity-40 whitespace-nowrap cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                    Назад
                  </button>
                  <button
                    type="button"
                    onClick={handleOfferDraw}
                    disabled={botThinking}
                    className="btn-chess-secondary flex items-center justify-center gap-1 rounded-[6px] py-2 px-2 text-xs font-bold disabled:opacity-40 whitespace-nowrap cursor-pointer"
                  >
                    <Handshake className="w-3.5 h-3.5" strokeWidth={1.75} />
                    Ничья
                  </button>
                  <button
                    type="button"
                    onClick={handleResign}
                    className={`flex items-center justify-center gap-1 rounded-[6px] py-2 px-2 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                      resignConfirm
                        ? 'bg-[#CA3431] hover:bg-[#d84340] border-b-[3px] border-[#8f2220] text-white'
                        : 'btn-chess-secondary'
                    }`}
                  >
                    <Flag className="w-3.5 h-3.5" strokeWidth={1.75} />
                    {resignConfirm ? 'Точно?' : 'Сдаться'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </aside>

      {/* Checkmate modal window */}
      {mateModalOpen && mateWinner && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
          onClick={() => setMateModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Мат"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-[6px] bg-[#262421] border border-[#D9534F]/70 shadow-[0_8px_32px_rgba(0,0,0,0.55)] p-5 text-center animate-badge-pop space-y-3.5"
          >
            <div className="flex justify-center">
              <CheckmateBadge size="lg" />
            </div>
            <div className="space-y-1">
              <h3 className="text-[19px] font-bold text-[#FFFFFF]">
                Мат! Победили {mateWinner === 'w' ? 'белые' : 'чёрные'}
              </h3>
              <p className="text-xs text-[#BABABA] font-mono tabular-nums">
                {resultText} · {Math.ceil(moves.length / 2)} ходов
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setMateModalOpen(false);
                  onOpenReview({
                    moves,
                    pgn: gameRef.current.pgn(),
                    playerColor,
                    botLevel,
                    result: resultText,
                    resultReason,
                    openingName,
                  });
                }}
                className="btn-chess-primary flex items-center justify-center gap-1.5 rounded-[6px] font-bold text-xs py-2.5 px-3 cursor-pointer"
              >
                <BarChart3 className="w-3.5 h-3.5" strokeWidth={1.75} />
                Разбор партии
              </button>
              <button
                type="button"
                onClick={() => {
                  setMateModalOpen(false);
                  setPhase('setup');
                }}
                className="btn-chess-secondary flex items-center justify-center gap-1.5 rounded-[6px] font-bold text-xs py-2.5 px-3 cursor-pointer"
              >
                Новая партия
              </button>
            </div>
            <button
              type="button"
              onClick={() => setMateModalOpen(false)}
              className="text-xs text-[#BABABA] hover:text-[#FFFFFF] transition-colors cursor-pointer"
            >
              Посмотреть доску
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
