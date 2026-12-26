import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import type { Arrow } from 'react-chessboard';
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Lightbulb,
  Play,
  RefreshCw,
  Square,
  Target,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AnalyzedMove,
  EvalScore,
  PieceColor,
  SavedGameRecord,
} from '../types/chess';
import { InteractiveBoard } from './InteractiveBoard';
import { EvalBar } from './EvalBar';
import { MoveList } from './MoveList';
import { MoveNavBar } from './MoveNavBar';
import { MobileBottomSheet } from './MobileBottomSheet';
import { ClassificationBadge, ClassificationCard } from './ClassificationUI';
import { KnEmptyState } from './ui/Primitives';
import { useBoardSize } from '../hooks/useBoardSize';
import { useIsMobileViewport } from '../hooks/useIsMobileViewport';
import {
  CLASSIFICATION_ORDER,
  classifyMove,
  createEmptyCounts,
  evalToWhiteWinProb,
  formatEval,
  MOVE_CLASSIFICATIONS,
  moveAccuracyFromLoss,
} from '../engine/classification';
import { analysisEngine } from '../engine/analysisEngine';
import { countPieces } from '../engine/externalChessData';
import { lookupOpeningByFen } from '../data/ecoBook';
import { callGemini } from '../utils/aiExplain';
import { MyMistakesTrainer } from './MyMistakesTrainer';
import {
  loadMyMistakes,
  recordMistakesFromMoves,
  removeMyMistake,
  type SavedMistake,
} from '../utils/myMistakes';

export interface ReviewSessionInput {
  moves: AnalyzedMove[];
  pgn: string;
  playerColor: PieceColor;
  botLevel?: number;
  result?: string;
  resultReason?: string;
  openingName?: string;
}

interface GameReviewModeProps {
  initialSession: ReviewSessionInput | null;
  savedGames: SavedGameRecord[];
}

export const GameReviewMode: React.FC<GameReviewModeProps> = ({
  initialSession,
  savedGames,
}) => {
  const [moves, setMoves] = useState<AnalyzedMove[]>(initialSession?.moves ?? []);
  const [activePly, setActivePly] = useState<number>(
    initialSession?.moves.length ? initialSession.moves[0].ply : 0
  );
  const [orientation, setOrientation] = useState<PieceColor>(initialSession?.playerColor ?? 'w');
  const [title, setTitle] = useState(
    initialSession?.openingName || (initialSession?.result ? `Партия (${initialSession.result})` : 'Разбор партии')
  );
  const [subtitle, setSubtitle] = useState(initialSession?.resultReason || '');

  const [analyzing, setAnalyzing] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [pgnOpen, setPgnOpen] = useState(false);
  const [pgnDraft, setPgnDraft] = useState('');
  const [pgnError, setPgnError] = useState('');

  const [explainLoading, setExplainLoading] = useState(false);
  const [explainError, setExplainError] = useState('');

  const [mistakes, setMistakes] = useState<SavedMistake[]>(() => loadMyMistakes());
  const [trainingOpen, setTrainingOpen] = useState(false);
  const [mistakesNotice, setMistakesNotice] = useState('');

  const cancelRef = useRef(0);
  const playerColorRef = useRef<PieceColor>(initialSession?.playerColor ?? 'w');
  const { isMobile } = useIsMobileViewport();
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const { containerRef, boardSize } = useBoardSize({
    reservedVerticalPx: 235,
    mobileReservedVerticalPx: 254,
    reservedHorizontalPx: 34,
    mobileReservedHorizontalPx: 22,
    minSize: 220,
    maxSize: 680,
  });

  const handleJumpToPly = useCallback((ply: number) => {
    setActivePly(ply);
    setExplainError('');
  }, []);

  const stopAnalysis = useCallback(() => {
    cancelRef.current++;
    analysisEngine.cancelAll();
    setAnalyzing(false);
  }, []);

  // Run full Stockfish NNUE analysis on dedicated analysis Worker: depth >= 18 (endgame < 14 pieces: 24)
  const runDeepAnalysis = useCallback(
    async (sourceMoves: AnalyzedMove[], targetColor?: PieceColor, sourceTitle?: string) => {
      if (sourceMoves.length === 0) return;
      analysisEngine.cancelAll();
      const jobId = ++cancelRef.current;
      setAnalyzing(true);
      setProgressPct(0);
      setMistakesNotice('');

      const ownerColor = targetColor ?? playerColorRef.current;
      const gameLabel = sourceTitle ?? title;

      try {
        const updated: AnalyzedMove[] = sourceMoves.map((m) => ({ ...m }));
        const startDepth = countPieces(updated[0].fenBefore) < 14 ? 24 : 18;
        let prevRes = await analysisEngine.analyzePosition(updated[0].fenBefore, {
          depth: startDepth,
          multiPV: 1,
          useCacheMinDepth: startDepth,
        });

        for (let i = 0; i < updated.length; i++) {
          if (jobId !== cancelRef.current) return;
          const m = updated[i];
          const moveDepth = countPieces(m.fenAfter) < 14 ? 24 : 18;
          const resAfter = await analysisEngine.analyzePosition(m.fenAfter, {
            depth: moveDepth,
            multiPV: 1,
            useCacheMinDepth: moveDepth,
          });
          if (jobId !== cancelRef.current) return;

          const prevLines = prevRes?.lines ?? [];
          const linesAfter = resAfter?.lines ?? [];
          const evalBefore: EvalScore = prevRes?.score ?? { cp: 0, mate: null };
          const evalAfter: EvalScore = resAfter?.score ?? evalBefore;
          const isBook = Boolean(lookupOpeningByFen(m.fenAfter));

          const cls = classifyMove({
            fenBefore: m.fenBefore,
            fenAfter: m.fenAfter,
            moveUci: m.uci,
            moveSan: m.san,
            moverColor: m.color,
            evalBefore,
            evalAfter,
            bestLinesBefore: prevLines,
            isBookMove: isBook,
            ply: m.ply,
            bestReplyUci: linesAfter[0]?.bestMoveUci,
          });

          updated[i] = {
            ...m,
            classification: cls.classification,
            evalBefore,
            evalAfter,
            winProbBefore: cls.winProbBefore,
            winProbAfter: cls.winProbAfter,
            winProbLoss: cls.winProbLoss,
            bestMoveUci: prevLines[0]?.bestMoveUci,
            bestMoveSan: prevLines[0]?.bestMoveSan,
            bestLinesBefore: prevLines,
            isSacrifice: cls.isSacrifice,
            isEvaluating: false,
          };

          prevRes = resAfter;
          setProgressPct(Math.round(((i + 1) / updated.length) * 100));
          setMoves([...updated]);
        }

        if (jobId === cancelRef.current) {
          const saved = recordMistakesFromMoves(updated, ownerColor, gameLabel);
          setMistakes(saved.list);
          if (saved.addedCount > 0) {
            setMistakesNotice(`В «Мои ошибки» добавлено позиций: ${saved.addedCount}`);
          }
        }
      } finally {
        if (jobId === cancelRef.current) setAnalyzing(false);
      }
    },
    [title]
  );

  // Load initial session
  useEffect(() => {
    if (!initialSession) return;
    playerColorRef.current = initialSession.playerColor;
    if (initialSession.moves.length > 0) {
      const sessionTitle =
        initialSession.openingName || `Партия (${initialSession.result || '—'})`;
      setMoves(initialSession.moves);
      setOrientation(initialSession.playerColor);
      setTitle(sessionTitle);
      setSubtitle(initialSession.resultReason || '');
      setActivePly(initialSession.moves[0]?.ply ?? 0);
      setTrainingOpen(false);
      const saved = recordMistakesFromMoves(
        initialSession.moves,
        initialSession.playerColor,
        sessionTitle
      );
      setMistakes(saved.list);
      if (saved.addedCount > 0) {
        setMistakesNotice(`В «Мои ошибки» добавлено позиций: ${saved.addedCount}`);
      }
    } else if (initialSession.pgn) {
      setTrainingOpen(false);
      loadFromPgn(initialSession.pgn, {
        title:
          initialSession.openingName ||
          (initialSession.botLevel === 0
            ? 'Партия вдвоём'
            : `Партия · Уровень ${initialSession.botLevel ?? ''}`),
        subtitle: [initialSession.result, initialSession.resultReason].filter(Boolean).join(' · '),
        color: initialSession.playerColor,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSession]);

  useEffect(() => {
    return () => {
      cancelRef.current++;
      analysisEngine.stopActive();
    };
  }, []);

  const loadFromPgn = (pgnText: string, meta?: { title?: string; subtitle?: string; color?: PieceColor }) => {
    try {
      const g = new Chess();
      g.loadPgn(pgnText.trim());
      const verbose = g.history({ verbose: true });
      if (verbose.length === 0) {
        setPgnError('В PGN нет ходов.');
        return;
      }

      const replay = new Chess();
      const parsed: AnalyzedMove[] = [];
      let lastOpening = '';
      for (let i = 0; i < verbose.length; i++) {
        const mv = verbose[i];
        const fenBefore = replay.fen();
        replay.move({ from: mv.from, to: mv.to, promotion: mv.promotion });
        const fenAfter = replay.fen();
        const op = lookupOpeningByFen(fenAfter);
        if (op) lastOpening = `${op.eco}: ${op.name}`;
        parsed.push({
          ply: i + 1,
          moveNumber: Math.ceil((i + 1) / 2),
          color: mv.color,
          san: mv.san,
          uci: `${mv.from}${mv.to}${mv.promotion || ''}`,
          from: mv.from,
          to: mv.to,
          fenBefore,
          fenAfter,
          classification: op ? 'book' : 'good',
          evalBefore: { cp: 0, mate: null },
          evalAfter: { cp: 0, mate: null },
          winProbBefore: 50,
          winProbAfter: 50,
          winProbLoss: 0,
          bestLinesBefore: [],
          openingName: lastOpening || undefined,
          ecoCode: op?.eco,
        });
      }

      const ownerColor = meta?.color ?? 'w';
      const resolvedTitle = meta?.title || lastOpening || 'Разобранная партия';
      playerColorRef.current = ownerColor;
      setMoves(parsed);
      setActivePly(parsed[0].ply);
      setOrientation(ownerColor);
      setTitle(resolvedTitle);
      setSubtitle(meta?.subtitle || `${Math.ceil(parsed.length / 2)} ходов`);
      setPgnError('');
      setPgnOpen(false);
      setTrainingOpen(false);
      void runDeepAnalysis(parsed, ownerColor, resolvedTitle);
    } catch {
      setPgnError('Не удалось прочитать PGN. Проверьте корректность записи.');
    }
  };

  // Summary metrics
  const stats = useMemo(() => {
    const whiteCounts = createEmptyCounts();
    const blackCounts = createEmptyCounts();
    const whiteAccs: number[] = [];
    const blackAccs: number[] = [];

    for (const m of moves) {
      if (m.color === 'w') {
        whiteCounts[m.classification]++;
        if (m.classification !== 'book') whiteAccs.push(moveAccuracyFromLoss(m.winProbLoss));
      } else {
        blackCounts[m.classification]++;
        if (m.classification !== 'book') blackAccs.push(moveAccuracyFromLoss(m.winProbLoss));
      }
    }

    const avg = (arr: number[]) =>
      arr.length === 0 ? 100 : Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10;

    return {
      whiteCounts,
      blackCounts,
      whiteAccuracy: avg(whiteAccs),
      blackAccuracy: avg(blackAccs),
    };
  }, [moves]);

  // Real improvement summary derived strictly from analyzed moves
  const improvementSummary = useMemo(() => {
    const hasEval = moves.some(
      (m) => m.winProbLoss > 0 || m.evalAfter.cp !== 0 || m.evalAfter.mate !== null
    );
    if (!hasEval || moves.length === 0) {
      return null;
    }

    const errors = moves.filter(
      (m) =>
        m.classification === 'blunder' ||
        m.classification === 'mistake' ||
        m.classification === 'miss' ||
        m.classification === 'inaccuracy'
    );

    const turningPoints = [...errors]
      .sort((a, b) => b.winProbLoss - a.winProbLoss)
      .slice(0, 3);

    const blunders = errors.filter((m) => m.classification === 'blunder').length;
    const mistakes = errors.filter((m) => m.classification === 'mistake').length;
    const misses = errors.filter((m) => m.classification === 'miss').length;
    const openingErrors = errors.filter(
      (m) => m.ply <= 14 && (m.classification === 'blunder' || m.classification === 'mistake')
    ).length;
    const endgameErrors = errors.filter(
      (m) => m.ply > 40 && (m.classification === 'blunder' || m.classification === 'mistake')
    ).length;

    const tips: string[] = [];
    if (blunders > 0) {
      tips.push('Перед каждым ходом проверяйте, не остаётся ли фигура без защиты и нет ли шаха у соперника.');
    }
    if (openingErrors > 0) {
      tips.push('Есть ошибки в дебюте — попробуйте повторить базовые принципы развития фигур в разделе «Учёба».');
    } else if (endgameErrors > 0) {
      tips.push('Решающий момент пришёлся на эндшпиль — потренируйте короля и пешки в разделе «Эндшпиль».');
    } else if (misses > 0) {
      tips.push('Были упущенные возможности — обращайте внимание на тактику соперника после его неточных ходов.');
    } else if (mistakes > 0) {
      tips.push('В целом партия ровная, но пара ошибок стоила преимущества. Разберите переломные моменты ниже.');
    }

    if (tips.length === 0) {
      tips.push('Очень чистая партия без грубых ошибок — отличное понимание позиции.');
    }

    return { turningPoints, blunders, mistakes, misses, tips };
  }, [moves]);

  const activeMove = useMemo(
    () => (activePly > 0 ? moves.find((m) => m.ply === activePly) ?? null : null),
    [moves, activePly]
  );

  const displayedFen = useMemo(
    () => (activeMove ? activeMove.fenAfter : (moves[0]?.fenBefore ?? new Chess().fen())),
    [activeMove, moves]
  );

  const evalScore: EvalScore = useMemo(
    () => (activeMove ? activeMove.evalAfter : (moves[0]?.evalBefore ?? { cp: 0, mate: null })),
    [activeMove, moves]
  );

  const reviewArrows = useMemo((): Arrow[] => {
    if (!activeMove) return [];
    const isError =
      activeMove.classification === 'inaccuracy' ||
      activeMove.classification === 'mistake' ||
      activeMove.classification === 'miss' ||
      activeMove.classification === 'blunder';

    if (isError && activeMove.bestMoveUci && activeMove.bestMoveUci.length >= 4 && activeMove.bestMoveUci !== activeMove.uci) {
      return [
        {
          startSquare: activeMove.bestMoveUci.slice(0, 2),
          endSquare: activeMove.bestMoveUci.slice(2, 4),
          color: 'rgba(38, 166, 91, 0.85)',
        },
      ];
    }
    return [];
  }, [activeMove]);

  const handleExplainActive = async () => {
    if (!activeMove) return;
    setExplainLoading(true);
    setExplainError('');
    try {
      const res = await callGemini({
        mode: 'review',
        fen: activeMove.fenBefore,
        fenAfter: activeMove.fenAfter,
        moveSan: activeMove.san,
        moveUci: activeMove.uci,
        turnColor: activeMove.color,
        evalBefore: formatEval(activeMove.evalBefore),
        evalAfter: formatEval(activeMove.evalAfter),
        winProbBefore: activeMove.winProbBefore,
        winProbAfter: activeMove.winProbAfter,
        classification: MOVE_CLASSIFICATIONS[activeMove.classification].label,
        bestMoveSan: activeMove.bestMoveSan,
        bestLines: activeMove.bestLinesBefore,
        openingName: activeMove.openingName,
      });
      setMoves((prev) =>
        prev.map((m) => (m.ply === activeMove.ply ? { ...m, explanation: res.text } : m))
      );
      if (res.notice) {
        setExplainError(
          res.notice === 'Объяснение без ИИ'
            ? res.notice
            : `${res.notice} Показан разбор Stockfish.`
        );
      }
    } finally {
      setExplainLoading(false);
    }
  };

  // Build SVG evaluation graph path
  const graphWidth = 640;
  const graphHeight = 110;
  const graphPoints = useMemo(() => {
    if (moves.length === 0) return [];
    const pts = [{ ply: 0, whiteProb: 50, x: 0, y: graphHeight / 2 }];
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      const wp = evalToWhiteWinProb(m.evalAfter);
      const x = ((i + 1) / moves.length) * graphWidth;
      const y = graphHeight - (wp / 100) * graphHeight;
      pts.push({ ply: m.ply, whiteProb: wp, x, y });
    }
    return pts;
  }, [moves]);

  const areaPath = useMemo(() => {
    if (graphPoints.length < 2) return '';
    const line = graphPoints.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    return `${line} L ${graphWidth} ${graphHeight} L 0 ${graphHeight} Z`;
  }, [graphPoints]);

  const linePath = useMemo(() => {
    if (graphPoints.length < 2) return '';
    return graphPoints.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  }, [graphPoints]);

  const activePoint = graphPoints.find((p) => p.ply === activePly) ?? null;

  const pgnModal = isMobile && pgnOpen ? (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      onClick={() => setPgnOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Загрузить PGN"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-[8px] bg-[#262421] border border-[#3C3A37] shadow-[0_12px_36px_rgba(0,0,0,0.65)] p-4 space-y-3 animate-fade-slide"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-[16px] font-bold text-[#FFFFFF]">Вставить PGN</h3>
          <button
            type="button"
            onClick={() => setPgnOpen(false)}
            aria-label="Закрыть"
            className="flex h-[44px] w-[44px] items-center justify-center rounded-[6px] text-[#BABABA]"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>
        <textarea
          rows={5}
          value={pgnDraft}
          onChange={(e) => setPgnDraft(e.target.value)}
          placeholder="1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 ..."
          className="w-full rounded-[5px] bg-[#312E2B] border border-[#3C3A37] p-2.5 font-mono text-[14px] text-[#FFFFFF] placeholder:text-[#BABABA]/60 focus:outline-none focus:border-[#81B64C]"
        />
        {pgnError && <p className="text-[14px] text-[#FF7769]">{pgnError}</p>}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setPgnOpen(false)}
            className="btn-chess-secondary min-h-[48px] rounded-[6px] text-[14px] font-bold cursor-pointer"
          >
            Отмена
          </button>
          <button
            type="button"
            onClick={() => loadFromPgn(pgnDraft)}
            className="btn-chess-primary min-h-[48px] rounded-[6px] text-[14px] font-bold cursor-pointer"
          >
            Разобрать
          </button>
        </div>
      </div>
    </div>
  ) : null;

  if (trainingOpen) {
    return (
      <MyMistakesTrainer
        initialMistakes={mistakes}
        onMistakesChange={setMistakes}
        onExit={() => setTrainingOpen(false)}
      />
    );
  }

  const renderMyMistakesCard = () => (
    <section className="kn-panel p-3.5 sm:p-4 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[#3A2726]/80 border border-[#CA3431]/40 text-[#FF7769]">
            <Target className="w-4 h-4" strokeWidth={1.9} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-bold text-[#FFFFFF]">Мои ошибки</h2>
              <span className="font-mono text-[12px] font-semibold tabular-nums text-[#BABABA]">
                {mistakes.length}
              </span>
            </div>
            <p className="text-[12px] text-[#BABABA] leading-snug">
              {mistakes.length > 0
                ? 'Найдите лучший ход Stockfish. После 2 правильных решений в разные дни позиция убирается.'
                : 'После анализа партии сюда сохраняются ваши ошибки и зевки для тренировки.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setTrainingOpen(true)}
          disabled={mistakes.length === 0}
          className={`btn-chess-primary inline-flex items-center justify-center gap-1.5 rounded-[7px] font-bold shrink-0 disabled:opacity-40 cursor-pointer ${
            isMobile ? 'min-h-[44px] px-4 text-[14px] w-full sm:w-auto' : 'h-[36px] px-3.5 text-xs'
          }`}
        >
          <Play className="w-3.5 h-3.5 fill-current" strokeWidth={1.75} />
          Тренироваться
        </button>
      </div>

      {mistakes.length > 0 && (
        <div className="space-y-1.5">
          {mistakes.slice(0, 5).map((m) => (
            <div
              key={m.id}
              className="flex items-center justify-between gap-2 rounded-[7px] bg-[#262421] border border-[#3C3A37] px-3 py-2"
            >
              <div className="flex items-center gap-2 min-w-0">
                <ClassificationBadge classification={m.classification} size="xs" />
                <span className="font-mono text-[12.5px] font-bold text-[#FFFFFF] shrink-0">
                  {m.moveNumber}
                  {m.playerColor === 'b' ? '…' : '.'} {m.myMoveSan}
                </span>
                <span className="text-[12px] text-[#BABABA] truncate">
                  {m.sourceTitle || (m.playerColor === 'w' ? 'Белые' : 'Чёрные')}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono text-[11.5px] font-semibold tabular-nums text-[#81B64C]">
                  {Math.min(2, m.solvedDates.length)}/2 дн.
                </span>
                <button
                  type="button"
                  onClick={() => setMistakes(removeMyMistake(m.id))}
                  aria-label="Убрать из списка"
                  title="Убрать из списка"
                  className="p-1 text-[#77736D] hover:text-[#FF7769] transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                </button>
              </div>
            </div>
          ))}
          {mistakes.length > 5 && (
            <p className="text-[11.5px] text-[#9A9690] pl-1">
              И ещё {mistakes.length - 5} позиций в очереди тренировки.
            </p>
          )}
        </div>
      )}
    </section>
  );

  // Empty state if no moves loaded
  if (moves.length === 0) {
    return (
      <div className={isMobile ? 'h-full overflow-y-auto overscroll-contain space-y-3 py-1' : 'space-y-4'}>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3 border-b border-[#3C3A37]">
          <div>
            <h1 className="text-[20px] font-bold text-[#FFFFFF]">Разбор партии</h1>
            <p className="mt-0.5 text-xs text-[#BABABA]">
              Выберите сыгранную партию или вставьте PGN для анализа со Stockfish.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPgnOpen((v) => !v)}
            className={`btn-chess-primary inline-flex items-center gap-1.5 rounded-[6px] font-bold self-start cursor-pointer ${
              isMobile ? 'min-h-[44px] text-[14px] px-4' : 'text-xs py-2 px-3.5'
            }`}
          >
            <Upload className="w-4 h-4" strokeWidth={1.75} />
            Вставить PGN
          </button>
        </div>

        {!isMobile && pgnOpen && (
          <div className="rounded-[6px] bg-[#262421] border border-[#3C3A37] p-3 space-y-2.5">
            <textarea
              rows={5}
              value={pgnDraft}
              onChange={(e) => setPgnDraft(e.target.value)}
              placeholder="1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 ..."
              className="w-full rounded-[5px] bg-[#312E2B] border border-[#3C3A37] p-2.5 font-mono text-xs text-[#FFFFFF] placeholder:text-[#BABABA]/60 focus:outline-none focus:border-[#81B64C]"
            />
            {pgnError && <p className="text-xs text-[#FF7769]">{pgnError}</p>}
            <button
              type="button"
              onClick={() => loadFromPgn(pgnDraft)}
              className="btn-chess-primary rounded-[6px] py-2 px-3.5 text-xs font-bold cursor-pointer"
            >
              Разобрать партию
            </button>
          </div>
        )}

        {renderMyMistakesCard()}

        {savedGames.length > 0 ? (
          <div className="space-y-2">
            {savedGames.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() =>
                  loadFromPgn(g.pgn, {
                    title:
                      g.openingName ||
                      (g.botLevel === 0 ? 'Партия вдвоём' : `Партия · ${g.botLevel}`),
                    subtitle: `${g.result} · ${g.resultReason}`,
                    color: g.playerColor,
                  })
                }
                className="w-full min-h-[52px] text-left rounded-[6px] bg-[#262421] hover:bg-[#2F2D29] border border-[#3C3A37] px-3.5 py-3 transition-colors flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-[14px] font-bold text-[#FFFFFF] truncate">
                    {g.openingName ||
                      (g.botLevel === 0 ? 'Партия вдвоём' : `Stockfish · ${g.botLevel}`)}
                  </div>
                  <div className="text-[14px] text-[#BABABA] truncate">{g.resultReason}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono text-[14px] font-bold text-[#FFFFFF] tabular-nums">{g.result}</div>
                  <div className="font-mono text-[12px] text-[#BABABA] tabular-nums">{g.movesCount} х.</div>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <KnEmptyState
            icon={<BarChart3 className="w-6 h-6 text-[#81B64C]" strokeWidth={1.75} />}
            title="Сохранённых партий пока нет"
            description="Сыграйте партию в разделе «Играть» или вставьте запись PGN, чтобы разобрать ошибки со Stockfish."
            action={
              <button
                type="button"
                onClick={() => setPgnOpen(true)}
                className="btn-chess-primary inline-flex min-h-[44px] items-center gap-2 rounded-[8px] px-4 text-[13.5px] font-bold cursor-pointer"
              >
                <Upload className="w-4 h-4" strokeWidth={1.75} />
                Вставить PGN
              </button>
            }
          />
        )}

        {pgnModal}
      </div>
    );
  }

  if (isMobile) {
    return (
      <div
        ref={containerRef}
        className="flex h-full w-full flex-col items-center justify-between gap-1 overflow-hidden"
      >
        {/* 1. Horizontal moves ribbon */}
        <MoveList
          variant="horizontal"
          moves={moves}
          activePly={activePly}
          onSelectPly={handleJumpToPly}
        />

        {/* 2. Compact Review Toolbar */}
        <div
          style={{ width: `${boardSize + 22}px` }}
          className="relative flex h-[44px] shrink-0 items-center justify-between gap-2 overflow-hidden"
        >
          {analyzing ? (
            <button
              type="button"
              onClick={stopAnalysis}
              className="inline-flex h-[44px] flex-1 items-center justify-center gap-1.5 rounded-[6px] bg-[#CA3431] border-b-[3px] border-[#8f2220] text-white font-bold text-[14px] px-3 whitespace-nowrap cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              Стоп ({progressPct}%)
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void runDeepAnalysis(moves)}
              className="btn-chess-primary inline-flex h-[44px] flex-1 items-center justify-center gap-1.5 rounded-[6px] font-bold text-[14px] px-3 whitespace-nowrap cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" strokeWidth={1.75} />
              Глубокий анализ
            </button>
          )}
          <button
            type="button"
            onClick={() => setTrainingOpen(true)}
            disabled={mistakes.length === 0}
            aria-label="Тренироваться на моих ошибках"
            className="btn-chess-secondary inline-flex h-[44px] items-center justify-center gap-1 rounded-[6px] font-bold text-[13px] px-2.5 shrink-0 disabled:opacity-40 cursor-pointer"
          >
            <Target className="w-4 h-4 text-[#FF7769]" strokeWidth={1.85} />
            <span className="font-mono tabular-nums">{mistakes.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setPgnOpen(true)}
            className="btn-chess-secondary inline-flex h-[44px] items-center justify-center gap-1.5 rounded-[6px] font-bold text-[14px] px-3 shrink-0 cursor-pointer"
          >
            <Upload className="w-4 h-4" strokeWidth={1.75} />
            PGN
          </button>

          {analyzing && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-[#262421]">
              <div
                className="h-full bg-[#81B64C] transition-all duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}
        </div>

        {/* 3. EvalBar + Board */}
        <div className="flex items-stretch justify-center gap-1.5 shrink-0">
          <EvalBar score={evalScore} orientation={orientation} heightPx={boardSize} />
          <InteractiveBoard
            boardId="review-board"
            fen={displayedFen}
            orientation={orientation}
            size={boardSize}
            lastMove={activeMove ? { from: activeMove.from, to: activeMove.to } : null}
            lastMoveClassification={activeMove?.classification ?? null}
            classificationSquare={activeMove?.to ?? null}
            classificationPending={Boolean(activeMove?.isEvaluating)}
            isDrawPosition={
              activePly === moves.length &&
              moves.length > 0 &&
              (title.includes('1/2-1/2') ||
                subtitle.toLowerCase().includes('ничья') ||
                subtitle.toLowerCase().includes('пат') ||
                subtitle.toLowerCase().includes('повторение') ||
                subtitle.includes('1/2-1/2'))
            }
            arrows={reviewArrows}
            canMoveColor="none"
          />
        </div>

        {/* 4. 4-button Action Row */}
        <div style={{ width: `${boardSize + 22}px` }} className="grid grid-cols-4 gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => handleJumpToPly(Math.max(0, activePly - 1))}
            disabled={activePly <= 0}
            aria-label="Предыдущий ход"
            className="btn-chess-secondary flex h-[44px] items-center justify-center gap-1 rounded-[6px] px-1.5 text-[14px] font-bold disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4 shrink-0" strokeWidth={2} />
            <span className="truncate">Назад</span>
          </button>
          <button
            type="button"
            onClick={() => handleJumpToPly(Math.min(moves.length, activePly + 1))}
            disabled={activePly >= moves.length}
            aria-label="Следующий ход"
            className="btn-chess-secondary flex h-[44px] items-center justify-center gap-1 rounded-[6px] px-1.5 text-[14px] font-bold disabled:opacity-40 cursor-pointer"
          >
            <span className="truncate">Вперёд</span>
            <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={2} />
          </button>
          <button
            type="button"
            onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
            aria-label="Перевернуть доску"
            className="btn-chess-secondary flex h-[44px] items-center justify-center gap-1 rounded-[6px] px-1.5 text-[14px] font-bold cursor-pointer"
          >
            <RefreshCw className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span className="truncate">Доска</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileSheetOpen(true)}
            aria-label="Подробный разбор"
            className="btn-chess-secondary flex h-[44px] items-center justify-center gap-1 rounded-[6px] px-1.5 text-[14px] font-bold cursor-pointer"
          >
            <span className="truncate">График</span>
          </button>
        </div>

        {/* 5. Bottom sheet peek + drawer */}
        <MobileBottomSheet
          open={mobileSheetOpen}
          onOpenChange={setMobileSheetOpen}
          title={title}
          collapsedContent={
            activeMove ? (
              <>
                <ClassificationBadge classification={activeMove.classification} size="xs" />
                <span className="font-bold text-[#FFFFFF] truncate">
                  {activeMove.moveNumber}
                  {activeMove.color === 'b' ? '…' : '.'} {activeMove.san}
                </span>
                <span className="font-mono text-[14px] tabular-nums text-[#81B64C] shrink-0">
                  {formatEval(activeMove.evalAfter)}
                </span>
                <span className="ml-auto font-mono text-[14px] tabular-nums text-[#BABABA] shrink-0">
                  Б {stats.whiteAccuracy.toFixed(0)}% · Ч {stats.blackAccuracy.toFixed(0)}%
                </span>
              </>
            ) : (
              <>
                <span className="font-bold text-[#FFFFFF] truncate">Начальная позиция</span>
                <span className="ml-auto font-mono text-[14px] tabular-nums text-[#BABABA] shrink-0">
                  Б {stats.whiteAccuracy.toFixed(0)}% · Ч {stats.blackAccuracy.toFixed(0)}%
                </span>
              </>
            )
          }
        >
          {activeMove ? (
            <ClassificationCard
              moveSan={activeMove.san}
              classification={activeMove.classification}
              moverColor={activeMove.color}
              winProbBefore={activeMove.winProbBefore}
              winProbAfter={activeMove.winProbAfter}
              winProbLoss={activeMove.winProbLoss}
              bestMoveSan={activeMove.bestMoveSan}
              explanation={activeMove.explanation}
              loadingExplanation={explainLoading}
              explanationError={explainError}
              onExplainClick={handleExplainActive}
            />
          ) : (
            <div className="rounded-[5px] bg-[#312E2B] border border-[#3C3A37] p-3 text-[14px] text-[#BABABA]">
              Начальная позиция. Используйте кнопки «Назад» / «Вперёд» или нажмите на ход.
            </div>
          )}

          {/* Interactive SVG Evaluation Graph */}
          <div className="w-full rounded-[6px] bg-[#312E2B] border border-[#3C3A37] p-2.5">
            <div className="flex items-center justify-between mb-1.5 text-[14px] text-[#BABABA]">
              <span className="font-bold text-[#FFFFFF]">График оценки</span>
              <span className="font-mono text-[14px] tabular-nums">
                {formatEval(evalScore)}
              </span>
            </div>
            <svg
              viewBox={`0 0 ${graphWidth} ${graphHeight}`}
              className="w-full h-[80px] rounded-[3px] bg-[#1D1B19] overflow-hidden cursor-pointer"
              preserveAspectRatio="none"
            >
              <line
                x1={0}
                y1={graphHeight / 2}
                x2={graphWidth}
                y2={graphHeight / 2}
                stroke="#3C3A37"
                strokeDasharray="4 4"
                strokeWidth={1}
              />
              {areaPath && <path d={areaPath} fill="#FFFFFF" fillOpacity={0.88} />}
              {linePath && <path d={linePath} fill="none" stroke="#81B64C" strokeWidth={2} />}
              {activePoint && (
                <>
                  <line
                    x1={activePoint.x}
                    y1={0}
                    x2={activePoint.x}
                    y2={graphHeight}
                    stroke="#81B64C"
                    strokeWidth={2}
                  />
                  <circle
                    cx={activePoint.x}
                    cy={activePoint.y}
                    r={4}
                    fill="#81B64C"
                    stroke="#1D1B19"
                    strokeWidth={2}
                  />
                </>
              )}
              {moves.map((m, idx) => {
                const segW = graphWidth / moves.length;
                const x = idx * segW;
                return (
                  <rect
                    key={m.ply}
                    x={x}
                    y={0}
                    width={Math.max(segW, 4)}
                    height={graphHeight}
                    fill="transparent"
                    onClick={() => {
                      handleJumpToPly(m.ply);
                      setMobileSheetOpen(false);
                    }}
                  />
                );
              })}
            </svg>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-[5px] bg-[#312E2B] border border-[#3C3A37] p-2.5 text-center">
              <div className="text-[14px] text-[#BABABA]">Точность белых</div>
              <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-[#FFFFFF]">
                {stats.whiteAccuracy.toFixed(1)}%
              </div>
            </div>
            <div className="rounded-[5px] bg-[#312E2B] border border-[#3C3A37] p-2.5 text-center">
              <div className="text-[14px] text-[#BABABA]">Точность чёрных</div>
              <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-[#FFFFFF]">
                {stats.blackAccuracy.toFixed(1)}%
              </div>
            </div>
          </div>

          <div className="kn-subcard p-2.5 space-y-1">
            <div className="grid grid-cols-[1fr_36px_36px] items-center text-[13px] font-semibold text-[#BABABA] pb-1 border-b border-[#3C3A37]">
              <span>Категория</span>
              <span className="text-center">Б</span>
              <span className="text-center">Ч</span>
            </div>
            {CLASSIFICATION_ORDER.map((id) => {
              const meta = MOVE_CLASSIFICATIONS[id];
              return (
                <div
                  key={id}
                  className="grid grid-cols-[1fr_36px_36px] items-center text-[13.5px] py-0.5"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <ClassificationBadge classification={id} size="xs" />
                    <span className="font-semibold truncate" style={{ color: meta.color }}>
                      {meta.label}
                    </span>
                  </div>
                  <span className="text-center font-mono tabular-nums text-[#FFFFFF]">
                    {stats.whiteCounts[id]}
                  </span>
                  <span className="text-center font-mono tabular-nums text-[#BABABA]">
                    {stats.blackCounts[id]}
                  </span>
                </div>
              );
            })}
          </div>

          {improvementSummary && (
            <div className="rounded-[10px] bg-[#2C3326]/60 border border-[#81B64C]/30 p-3 space-y-2">
              <div className="flex items-center gap-2 text-[14px] font-bold text-[#FFFFFF]">
                <Lightbulb className="w-4 h-4 text-[#F59E0B] shrink-0" strokeWidth={1.85} />
                Что улучшить дальше
              </div>
              <p className="text-[13px] leading-relaxed text-[#E2E0DC]">
                {improvementSummary.tips[0]}
              </p>
              {improvementSummary.turningPoints.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {improvementSummary.turningPoints.map((tp) => (
                    <button
                      key={tp.ply}
                      type="button"
                      onClick={() => {
                        handleJumpToPly(tp.ply);
                        setMobileSheetOpen(false);
                      }}
                      className="flex min-h-[42px] w-full items-center justify-between gap-2 rounded-[8px] bg-[#262421] border border-[#3C3A37] px-2.5 text-left cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <ClassificationBadge classification={tp.classification} size="xs" />
                        <span className="font-mono text-[13px] font-bold text-[#FFFFFF] truncate">
                          {tp.moveNumber}
                          {tp.color === 'b' ? '…' : '.'} {tp.san}
                        </span>
                      </span>
                      <span className="font-mono text-[12px] tabular-nums text-[#BABABA] shrink-0">
                        {tp.bestMoveSan ? `лучше ${tp.bestMoveSan}` : `-${Math.round(tp.winProbLoss)}%`}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {mistakes.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setMobileSheetOpen(false);
                setTrainingOpen(true);
              }}
              className="btn-chess-primary flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[8px] text-[14px] font-bold cursor-pointer"
            >
              <Target className="w-4 h-4" strokeWidth={1.9} />
              Тренироваться ({mistakes.length})
            </button>
          )}

          {activeMove && !activeMove.explanation && (
            <button
              type="button"
              onClick={handleExplainActive}
              disabled={explainLoading}
              className="btn-chess-secondary flex min-h-[44px] items-center justify-center gap-1.5 w-full rounded-[6px] text-[14px] font-bold disabled:opacity-50 cursor-pointer"
            >
              <HelpCircle className="w-4 h-4 text-[#BABABA]" strokeWidth={1.75} />
              {explainLoading ? 'Готовлю пояснение…' : 'Объяснить этот ход'}
            </button>
          )}

          <div className="rounded-[5px] bg-[#312E2B] border border-[#3C3A37] p-1 flex flex-col h-[196px] min-h-0 overflow-hidden">
            <MoveList
              moves={moves}
              activePly={activePly}
              onSelectPly={(p) => {
                handleJumpToPly(p);
                setMobileSheetOpen(false);
              }}
            />
          </div>
        </MobileBottomSheet>

        {pgnModal}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5 lg:h-full lg:overflow-hidden">
      {/* Header + Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <h1 className="text-[18px] font-bold text-[#FFFFFF] truncate">{title}</h1>
          {subtitle && <p className="text-[11px] text-[#BABABA] truncate">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
          {analyzing ? (
            <button
              type="button"
              onClick={stopAnalysis}
              className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#CA3431] hover:bg-[#d84340] border-b-[3px] border-[#8f2220] text-white font-bold text-xs py-1.5 px-3 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Square className="w-3 h-3 fill-current" />
              Стоп ({progressPct}%)
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void runDeepAnalysis(moves)}
              className="btn-chess-primary inline-flex items-center gap-1.5 rounded-[6px] font-bold text-xs py-1.5 px-3 whitespace-nowrap cursor-pointer"
            >
              <Play className="w-3 h-3 fill-current" strokeWidth={1.75} />
              Глубокий анализ
            </button>
          )}
          <button
            type="button"
            onClick={() => setTrainingOpen(true)}
            disabled={mistakes.length === 0}
            className="btn-chess-secondary inline-flex items-center gap-1.5 rounded-[6px] font-bold text-xs py-1.5 px-2.5 whitespace-nowrap disabled:opacity-40 cursor-pointer"
            title="Мои ошибки — тренировка"
          >
            <Target className="w-3.5 h-3.5 text-[#FF7769]" strokeWidth={1.85} />
            Мои ошибки
            <span className="font-mono tabular-nums text-[#BABABA]">{mistakes.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setPgnOpen((v) => !v)}
            className="btn-chess-secondary inline-flex items-center gap-1.5 rounded-[6px] font-bold text-xs py-1.5 px-2.5 whitespace-nowrap cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" strokeWidth={1.75} />
            PGN
          </button>
          <button
            type="button"
            onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
            className="btn-chess-secondary p-1.5 rounded-[6px] cursor-pointer"
            title="Перевернуть доску"
          >
            <RefreshCw className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {mistakesNotice && (
        <div className="flex items-center justify-between gap-2 rounded-[6px] bg-[#2C3326]/75 border border-[#81B64C]/40 px-3 py-1.5 text-xs text-[#E2E0DC] shrink-0">
          <span>{mistakesNotice}</span>
          <button
            type="button"
            onClick={() => setTrainingOpen(true)}
            className="font-bold text-[#81B64C] hover:text-[#FFFFFF] whitespace-nowrap cursor-pointer"
          >
            Тренироваться
          </button>
        </div>
      )}

      {pgnOpen && (
        <div className="rounded-[6px] bg-[#262421] border border-[#3C3A37] p-2.5 space-y-2 shrink-0">
          <textarea
            rows={3}
            value={pgnDraft}
            onChange={(e) => setPgnDraft(e.target.value)}
            placeholder="Вставьте PGN партии для нового разбора…"
            className="w-full rounded-[5px] bg-[#312E2B] border border-[#3C3A37] p-2 font-mono text-xs text-[#FFFFFF] focus:outline-none focus:border-[#81B64C]"
          />
          {pgnError && <p className="text-xs text-[#FF7769]">{pgnError}</p>}
          <button
            type="button"
            onClick={() => loadFromPgn(pgnDraft)}
            className="btn-chess-primary rounded-[6px] py-1.5 px-3 text-xs font-bold cursor-pointer"
          >
            Загрузить и разобрать
          </button>
        </div>
      )}

      {/* Analysis progress bar */}
      {analyzing && (
        <div className="h-1.5 w-full rounded-[2px] bg-[#262421] overflow-hidden shrink-0">
          <div
            className="h-full bg-[#81B64C] transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-3 lg:gap-4 lg:flex-1 lg:min-h-0 lg:overflow-hidden items-start">
        {/* Left: EvalBar + Board + MoveNavBar + Compact Eval Graph */}
        <div ref={containerRef} className="flex flex-col items-center w-full lg:h-full min-h-0 gap-2">
          <div className="flex items-stretch gap-2 justify-center">
            <EvalBar score={evalScore} orientation={orientation} heightPx={boardSize} />
            <div style={{ width: boardSize, height: boardSize }} className="shrink-0">
              <InteractiveBoard
                boardId="review-board"
                fen={displayedFen}
                orientation={orientation}
                size={boardSize}
                lastMove={activeMove ? { from: activeMove.from, to: activeMove.to } : null}
                lastMoveClassification={activeMove?.classification ?? null}
                classificationSquare={activeMove?.to ?? null}
                classificationPending={Boolean(activeMove?.isEvaluating)}
                isDrawPosition={
                  activePly === moves.length &&
                  moves.length > 0 &&
                  (title.includes('1/2-1/2') ||
                    subtitle.toLowerCase().includes('ничья') ||
                    subtitle.toLowerCase().includes('пат') ||
                    subtitle.toLowerCase().includes('повторение') ||
                    subtitle.includes('1/2-1/2'))
                }
                arrows={reviewArrows}
                canMoveColor="none"
              />
            </div>
          </div>

          <div className="w-full" style={{ maxWidth: boardSize + 34 }}>
            <MoveNavBar
              currentPly={activePly}
              totalPlies={moves.length}
              onJumpToPly={handleJumpToPly}
              compact
            />
          </div>

          {/* Interactive compact SVG Evaluation Graph */}
          <div
            className="w-full rounded-[6px] bg-[#262421] border border-[#3C3A37] p-2 shrink-0"
            style={{ maxWidth: boardSize + 34 }}
          >
            <div className="flex items-center justify-between mb-1 text-[11px] text-[#BABABA]">
              <span className="font-bold text-[#FFFFFF]">График оценки</span>
              <span className="font-mono tabular-nums">
                {activeMove
                  ? `Ход ${activeMove.moveNumber}${activeMove.color === 'b' ? '…' : '.'} ${activeMove.san} (${formatEval(activeMove.evalAfter)})`
                  : `Начальная позиция (${formatEval(evalScore)})`}
              </span>
            </div>
            <svg
              viewBox={`0 0 ${graphWidth} ${graphHeight}`}
              className="w-full h-[76px] rounded-[3px] bg-[#1D1B19] overflow-hidden cursor-pointer"
              preserveAspectRatio="none"
            >
              {/* Midline (0.0) */}
              <line
                x1={0}
                y1={graphHeight / 2}
                x2={graphWidth}
                y2={graphHeight / 2}
                stroke="#3C3A37"
                strokeDasharray="4 4"
                strokeWidth={1}
              />
              {/* White advantage fill */}
              {areaPath && <path d={areaPath} fill="#FFFFFF" fillOpacity={0.88} />}
              {linePath && <path d={linePath} fill="none" stroke="#81B64C" strokeWidth={2} />}

              {/* Active move vertical marker */}
              {activePoint && (
                <>
                  <line
                    x1={activePoint.x}
                    y1={0}
                    x2={activePoint.x}
                    y2={graphHeight}
                    stroke="#81B64C"
                    strokeWidth={2}
                  />
                  <circle
                    cx={activePoint.x}
                    cy={activePoint.y}
                    r={4}
                    fill="#81B64C"
                    stroke="#1D1B19"
                    strokeWidth={2}
                  />
                </>
              )}

              {/* Clickable hit strips per move */}
              {moves.map((m, idx) => {
                const segW = graphWidth / moves.length;
                const x = idx * segW;
                return (
                  <rect
                    key={m.ply}
                    x={x}
                    y={0}
                    width={Math.max(segW, 4)}
                    height={graphHeight}
                    fill="transparent"
                    onClick={() => handleJumpToPly(m.ply)}
                  />
                );
              })}
            </svg>
          </div>
        </div>

        {/* Right: Internally scrollable review panel */}
        <aside className="kn-panel p-3.5 flex flex-col gap-2.5 lg:h-full lg:max-h-full lg:overflow-hidden min-h-0">
          <div className="flex-1 min-h-0 overflow-y-auto space-y-2.5 pr-0.5">
            {activeMove ? (
              <ClassificationCard
                moveSan={activeMove.san}
                classification={activeMove.classification}
                moverColor={activeMove.color}
                winProbBefore={activeMove.winProbBefore}
                winProbAfter={activeMove.winProbAfter}
                winProbLoss={activeMove.winProbLoss}
                bestMoveSan={activeMove.bestMoveSan}
                explanation={activeMove.explanation}
                loadingExplanation={explainLoading}
                explanationError={explainError}
                onExplainClick={handleExplainActive}
              />
            ) : (
              <div className="kn-subcard p-3 text-[12.5px] text-[#BABABA]">
                Начальная позиция. Используйте кнопки перемотки или нажмите на ход.
              </div>
            )}

            {/* Accuracy comparison */}
            <div className="grid grid-cols-2 gap-2">
              <div className="kn-subcard p-2.5 text-center">
                <div className="text-[11px] text-[#BABABA]">Точность белых</div>
                <div className="mt-0.5 font-mono text-[19px] font-bold tabular-nums text-[#FFFFFF]">
                  {stats.whiteAccuracy.toFixed(1)}%
                </div>
              </div>
              <div className="kn-subcard p-2.5 text-center">
                <div className="text-[11px] text-[#BABABA]">Точность чёрных</div>
                <div className="mt-0.5 font-mono text-[19px] font-bold tabular-nums text-[#FFFFFF]">
                  {stats.blackAccuracy.toFixed(1)}%
                </div>
              </div>
            </div>

            {/* Real "What to improve" block */}
            {improvementSummary && (
              <div className="rounded-[10px] bg-[#2C3326]/60 border border-[#81B64C]/30 p-3 space-y-2">
                <div className="flex items-center gap-2 text-[13px] font-bold text-[#FFFFFF]">
                  <Lightbulb className="w-4 h-4 text-[#F59E0B] shrink-0" strokeWidth={1.85} />
                  Что улучшить дальше
                </div>
                <p className="text-[12px] leading-relaxed text-[#E2E0DC]">
                  {improvementSummary.tips[0]}
                </p>
                {improvementSummary.turningPoints.length > 0 && (
                  <div className="space-y-1 pt-0.5">
                    {improvementSummary.turningPoints.map((tp) => (
                      <button
                        key={tp.ply}
                        type="button"
                        onClick={() => handleJumpToPly(tp.ply)}
                        className="flex w-full items-center justify-between gap-2 rounded-[7px] bg-[#262421] hover:bg-[#312E2B] border border-[#3C3A37] px-2.5 py-1.5 text-left transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <ClassificationBadge classification={tp.classification} size="xs" />
                          <span className="font-mono text-[12px] font-bold text-[#FFFFFF] truncate">
                            {tp.moveNumber}
                            {tp.color === 'b' ? '…' : '.'} {tp.san}
                          </span>
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-[#BABABA] shrink-0">
                          {tp.bestMoveSan ? `лучше ${tp.bestMoveSan}` : `-${Math.round(tp.winProbLoss)}%`}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Classification breakdown table */}
            <div className="kn-subcard p-2.5 space-y-0.5">
              <div className="grid grid-cols-[1fr_32px_32px] items-center text-[11px] font-semibold text-[#BABABA] pb-1 border-b border-[#3C3A37]">
                <span>Категория</span>
                <span className="text-center">Б</span>
                <span className="text-center">Ч</span>
              </div>
              {CLASSIFICATION_ORDER.map((id) => {
                const meta = MOVE_CLASSIFICATIONS[id];
                return (
                  <div
                    key={id}
                    className="grid grid-cols-[1fr_32px_32px] items-center text-xs py-0.5"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <ClassificationBadge classification={id} size="xs" />
                      <span className="font-semibold truncate" style={{ color: meta.color }}>
                        {meta.label}
                      </span>
                    </div>
                    <span className="text-center font-mono tabular-nums text-[#FFFFFF]">
                      {stats.whiteCounts[id]}
                    </span>
                    <span className="text-center font-mono tabular-nums text-[#BABABA]">
                      {stats.blackCounts[id]}
                    </span>
                  </div>
                );
              })}
            </div>

            {activeMove && !activeMove.explanation && (
              <button
                type="button"
                onClick={handleExplainActive}
                disabled={explainLoading}
                className="btn-chess-secondary flex items-center justify-center gap-1.5 w-full rounded-[6px] py-2 text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5 text-[#BABABA]" strokeWidth={1.75} />
                {explainLoading ? 'Готовлю пояснение…' : 'Объяснить этот ход'}
              </button>
            )}

            {/* Clickable move list */}
            <div className="rounded-[5px] bg-[#312E2B] border border-[#3C3A37] p-1 flex flex-col h-[220px] min-h-0 overflow-hidden">
              <MoveList
                moves={moves}
                activePly={activePly}
                onSelectPly={handleJumpToPly}
              />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
