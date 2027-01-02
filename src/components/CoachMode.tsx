import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import type { Arrow } from 'react-chessboard';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  HelpCircle,
  LayoutGrid,
  Pencil,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AnalyzedMove, EngineLine, EvalScore, HintTimeMode, PieceColor } from '../types/chess';
import { InteractiveBoard } from './InteractiveBoard';
import { PositionEditorBoard, PositionEditorControls, type PositionEditorTool } from './PositionEditor';
import { EvalBar } from './EvalBar';
import { MoveList } from './MoveList';
import { MoveNavBar } from './MoveNavBar';
import { MobileBottomSheet } from './MobileBottomSheet';
import {
  CHECKMATE_BADGE_COLOR,
  CheckmateBadge,
  ClassificationBadge,
  ClassificationCard,
} from './ClassificationUI';
import { useBoardSize } from '../hooks/useBoardSize';
import { useIsMobileViewport } from '../hooks/useIsMobileViewport';
import { analysisEngine } from '../engine/analysisEngine';
import {
  HINT_MODE_CONFIGS,
  type HintSource,
  hintEngine,
} from '../engine/hintEngine';
import { formatEval, MOVE_CLASSIFICATIONS } from '../engine/classification';
import { lookupOpeningByFen } from '../data/ecoBook';
import { callGemini } from '../utils/aiExplain';
import { chessSounds } from '../utils/sounds';
import { loadHintTimeMode, saveHintTimeMode } from '../utils/storage';
import {
  type BoardMap,
  type SideColor,
  boardMapToFen,
  getStandardStartBoard,
  inferCastlingRights,
  parseFenToBoard,
  validatePositionForBot,
} from '../utils/positionValidation';

const BEST_ARROW_COLOR = 'rgba(38, 166, 91, 0.85)';
const DEFAULT_START_FEN = new Chess().fen();

interface CoachModeProps {
  onSwitchMode?: (m: 'play' | 'study' | 'coach') => void;
}

const HintModeIcon: React.FC<{ mode: HintTimeMode }> = ({ mode }) => {
  if (mode === 'bullet') {
    return (
      <svg
        viewBox="0 0 24 24"
        className="w-4 h-4 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M13 2 4 14h7l-1 8 10-12h-7l0-8z" />
      </svg>
    );
  }
  if (mode === 'blitz') {
    return (
      <svg
        viewBox="0 0 24 24"
        className="w-4 h-4 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 2c1.5 3.5 5 5.2 5 9.5a5 5 0 0 1-10 0c0-2.1.8-3.8 2-5.2.3 1.4 1.2 2.2 2.2 2.2C11.2 6.2 11.4 4.1 12 2z" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 24 24"
      className="w-4 h-4 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
};

const HINT_MODES_ORDER: HintTimeMode[] = ['bullet', 'blitz', 'rapid'];

export const CoachMode: React.FC<CoachModeProps> = ({ onSwitchMode: _onSwitchMode }) => {
  const [startFen, setStartFen] = useState<string>(DEFAULT_START_FEN);
  const [moves, setMoves] = useState<AnalyzedMove[]>([]);
  const [currentPly, setCurrentPly] = useState<number>(0); // 0 = startFen, 1..moves.length
  const [orientation, setOrientation] = useState<PieceColor>('w');

  const [hintMode, setHintMode] = useState<HintTimeMode>(() => loadHintTimeMode());
  const [modeSwitchSeq, setModeSwitchSeq] = useState(0);

  const [bestLine, setBestLine] = useState<EngineLine | null>(null);
  const [evalScore, setEvalScore] = useState<EvalScore>({ cp: 20, mate: null });
  const [analyzing, setAnalyzing] = useState(false);
  const [hintDepth, setHintDepth] = useState<number>(0);
  const [hintSource, setHintSource] = useState<HintSource | null>(null);
  const [tablebaseLabel, setTablebaseLabel] = useState<string>('');
  const [bookOpeningLabel, setBookOpeningLabel] = useState<string>('');

  const [engineLoading, setEngineLoading] = useState<boolean>(() => {
    const snap = hintEngine.getDebugSnapshot();
    return !snap.ready;
  });
  const [engineLoadPct, setEngineLoadPct] = useState<number>(() => {
    return hintEngine.getDebugSnapshot().loadProgressPct;
  });

  const [showDetails, setShowDetails] = useState(false);
  const [coachText, setCoachText] = useState('');
  const [coachLoading, setCoachLoading] = useState(false);
  const [coachError, setCoachError] = useState('');

  const [fenDraft, setFenDraft] = useState('');
  const [fenError, setFenError] = useState('');

  const [editorOpen, setEditorOpen] = useState(false);
  const [editorBoard, setEditorBoard] = useState<BoardMap>(() => getStandardStartBoard());
  const [editorTurn, setEditorTurn] = useState<SideColor>('w');
  const [editorOrientation, setEditorOrientation] = useState<'white' | 'black'>('white');
  const [editorTool, setEditorTool] = useState<PositionEditorTool>('wQ');
  const [editorMeta, setEditorMeta] = useState<{
    castling?: string;
    enPassant?: string;
    halfMove?: number;
    fullMove?: number;
  }>({ castling: 'KQkq', enPassant: '-', halfMove: 0, fullMove: 1 });
  const [editorSubmitAttempted, setEditorSubmitAttempted] = useState(false);

  const reqIdRef = useRef(0);
  const lastModeSeqRef = useRef(0);
  const bestLineRef = useRef<EngineLine | null>(bestLine);
  const evalScoreRef = useRef<EvalScore>(evalScore);
  const currentPlyRef = useRef<number>(currentPly);
  const openingNameRef = useRef<string>('');

  bestLineRef.current = bestLine;
  evalScoreRef.current = evalScore;
  currentPlyRef.current = currentPly;

  const { isMobile } = useIsMobileViewport();
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const { containerRef, boardSize } = useBoardSize({
    // No desktop top header: main py (20) + MoveNavBar (40) + gap/buffer (28)
    reservedVerticalPx: 88,
    mobileReservedVerticalPx: 300,
    // Thin EvalBar (24) + gap (10)
    reservedHorizontalPx: 34,
    mobileReservedHorizontalPx: 22,
    minSize: 220,
    maxSize: 820,
  });

  // Warm up Hint Worker asynchronously AFTER first render (never blocks UI paint)
  useEffect(() => {
    hintEngine.scheduleWarmup();
    const unsub = hintEngine.subscribeDebug((snap) => {
      setEngineLoading(!snap.ready);
      setEngineLoadPct((prev) => (prev !== snap.loadProgressPct ? snap.loadProgressPct : prev));
    });
    return () => {
      unsub();
    };
  }, []);

  // Derive viewed move and position purely from startFen + moves + currentPly
  const viewedMove = currentPly > 0 ? moves[currentPly - 1] ?? null : null;
  const displayedFen = viewedMove ? viewedMove.fenAfter : startFen;
  const displayedLastMove = useMemo(
    () => (viewedMove ? { from: viewedMove.from, to: viewedMove.to } : null),
    [viewedMove]
  );

  const openingName = useMemo(() => {
    for (let i = currentPly - 1; i >= 0; i--) {
      if (moves[i]?.openingName) return moves[i].openingName!;
    }
    return '';
  }, [moves, currentPly]);
  openingNameRef.current = openingName;

  // Run hint search ONLY when position or hintMode changes (paused while editing position)
  useEffect(() => {
    if (editorOpen) return;

    const isExplicitModeSwitch = modeSwitchSeq !== lastModeSeqRef.current;
    lastModeSeqRef.current = modeSwitchSeq;

    const rid = ++reqIdRef.current;
    setCoachText('');
    setCoachError('');
    setTablebaseLabel('');
    setBookOpeningLabel('');
    setAnalyzing(true);

    const cached = !isExplicitModeSwitch ? analysisEngine.getCachedEval(displayedFen) : null;
    if (cached && cached.lines[0]) {
      setBestLine(cached.lines[0]);
      setEvalScore(cached.score);
      setHintDepth(cached.depth);
      setHintSource(
        cached.source === 'tablebase' ? 'tablebase' : cached.source === 'book' ? 'book' : 'cache'
      );
      if (cached.tablebaseLabel) setTablebaseLabel(cached.tablebaseLabel);
    } else {
      setBestLine(null);
      setHintSource(null);
      setHintDepth(0);
    }

    let cancelled = false;

    void (async () => {
      try {
        const result = await hintEngine.getHint(displayedFen, hintMode, {
          plyCount: currentPlyRef.current,
          bypassCache: isExplicitModeSwitch,
          onProgress: ({ bestLine: liveLine, score, depth, source }) => {
            if (cancelled || rid !== reqIdRef.current) return;
            setBestLine(liveLine);
            setEvalScore(score);
            setHintDepth(depth);
            setHintSource(source);
          },
        });

        if (cancelled || rid !== reqIdRef.current) return;

        if (result) {
          setHintSource(result.source);
          setHintDepth(result.depth);
          setEvalScore(result.score);
          if (result.tablebaseLabel) setTablebaseLabel(result.tablebaseLabel);
          if (result.openingLabel) setBookOpeningLabel(result.openingLabel);
          if (result.bestLine) {
            setBestLine(result.bestLine);
          }
        }
      } catch {
        // Ignore cancelled worker search
      } finally {
        if (!cancelled && rid === reqIdRef.current) {
          setAnalyzing(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [displayedFen, hintMode, modeSwitchSeq, editorOpen]);

  useEffect(() => {
    return () => {
      reqIdRef.current++;
      hintEngine.stopActive();
    };
  }, []);

  const handleSelectHintMode = useCallback(
    (nextMode: HintTimeMode) => {
      saveHintTimeMode(nextMode);
      if (nextMode !== hintMode) {
        hintEngine.stopActive();
        setHintMode(nextMode);
      } else {
        // Clicking active mode cleanly restarts if needed
        hintEngine.stopActive();
        setModeSwitchSeq((s) => s + 1);
      }
    },
    [hintMode]
  );

  // Single arrow: ONLY the strongest move
  const bestMoveArrows = useMemo((): Arrow[] => {
    if (!bestLine || bestLine.bestMoveUci.length < 4) return [];
    return [
      {
        startSquare: bestLine.bestMoveUci.slice(0, 2),
        endSquare: bestLine.bestMoveUci.slice(2, 4),
        color: BEST_ARROW_COLOR,
      },
    ];
  }, [bestLine]);

  const handleJumpToPly = useCallback(
    (ply: number) => {
      const clamped = Math.max(0, Math.min(moves.length, ply));
      hintEngine.stopActive();
      setCurrentPly(clamped);
    },
    [moves.length]
  );

  // Stable callback depending ONLY on displayedFen so hint progress updates never re-render InteractiveBoard
  const handleUserMove = useCallback(
    ({ from, to, promotion }: { from: string; to: string; promotion?: string }): boolean => {
      const g = new Chess(displayedFen);
      const fenBefore = g.fen();
      const cachedBefore = analysisEngine.getCachedEval(fenBefore);
      const currentBest = bestLineRef.current;
      const currentEval = evalScoreRef.current;
      const linesBefore = currentBest ? [currentBest] : cachedBefore?.lines ?? [];
      const evalBefore = currentBest?.score ?? cachedBefore?.score ?? currentEval;

      let moved = null;
      try {
        moved = g.move({ from, to, promotion });
      } catch {
        return false;
      }
      if (!moved) return false;

      if (moved.san.includes('#')) chessSounds.checkmate();
      else if (moved.san.includes('+')) chessSounds.check();
      else if (moved.flags.includes('k') || moved.flags.includes('q')) chessSounds.castle();
      else if (moved.captured) chessSounds.capture();
      else chessSounds.move();

      const fenAfter = g.fen();
      const opening = lookupOpeningByFen(fenAfter);
      const basePly = currentPlyRef.current;
      const newPly = basePly + 1;
      const moveUci = `${moved.from}${moved.to}${moved.promotion || ''}`;
      const isInstant = Boolean(opening) || moved.san.endsWith('#');

      const tempRecord: AnalyzedMove = {
        ply: newPly,
        moveNumber: Math.ceil(newPly / 2),
        color: moved.color,
        san: moved.san,
        uci: moveUci,
        from: moved.from,
        to: moved.to,
        fenBefore,
        fenAfter,
        classification: opening ? 'book' : 'good',
        evalBefore,
        evalAfter: evalBefore,
        winProbBefore: 50,
        winProbAfter: 50,
        winProbLoss: 0,
        bestMoveUci: linesBefore[0]?.bestMoveUci,
        bestMoveSan: linesBefore[0]?.bestMoveSan,
        bestLinesBefore: linesBefore,
        openingName: opening ? `${opening.eco}: ${opening.name}` : openingNameRef.current || undefined,
        ecoCode: opening?.eco,
        isEvaluating: !isInstant,
      };

      // Truncate history after currentPly and append new move
      setMoves((prev) => [...prev.slice(0, basePly), tempRecord]);
      setCurrentPly(newPly);
      setCoachText('');
      setCoachError('');

      // Separate Move Evaluation Worker (fast two-stage), never competing with hintEngine
      const evalSessionId = reqIdRef.current + 1;
      analysisEngine.evaluateMoveTwoStage({
        ply: newPly,
        fenBefore,
        fenAfter,
        moveUci,
        moveSan: moved.san,
        moverColor: moved.color,
        isBookMove: Boolean(opening),
        hintLinesBefore: linesBefore,
        hintEvalBefore: evalBefore,
        sessionId: evalSessionId,
        isCurrentSession: () => true,
        onUpdate: (_stage, res) => {
          setMoves((prev) =>
            prev.map((m) =>
              m.ply === newPly && m.fenAfter === fenAfter
                ? {
                    ...m,
                    classification: res.classification,
                    evalBefore: res.evalBefore,
                    evalAfter: res.evalAfter,
                    winProbBefore: res.winProbBefore,
                    winProbAfter: res.winProbAfter,
                    winProbLoss: res.winProbLoss,
                    bestMoveUci: res.bestMoveUci ?? m.bestMoveUci,
                    bestMoveSan: res.bestMoveSan ?? m.bestMoveSan,
                    bestLinesBefore:
                      res.bestLinesBefore.length > 0 ? res.bestLinesBefore : m.bestLinesBefore,
                    isSacrifice: res.isSacrifice,
                    isEvaluating: false,
                  }
                : m
            )
          );
        },
      });

      return true;
    },
    [displayedFen]
  );

  // Async Gemini call ONLY when user clicks "Почему этот ход?"
  const handleWhyThisMove = async () => {
    if (!bestLine) return;
    setCoachLoading(true);
    setCoachError('');
    try {
      const turn = displayedFen.split(' ')[1] === 'b' ? 'b' : 'w';
      const res = await callGemini({
        mode: 'coach',
        fen: displayedFen,
        turnColor: turn,
        evalBefore: formatEval(evalScore),
        bestMoveSan: bestLine.bestMoveSan,
        bestLines: [bestLine],
        openingName: openingName || bookOpeningLabel || undefined,
      });
      setCoachText(res.text);
      if (res.notice) {
        setCoachError(
          res.notice === 'Объяснение без ИИ'
            ? res.notice
            : `${res.notice} Показан разбор Stockfish.`
        );
      }
    } finally {
      setCoachLoading(false);
    }
  };

  const handleUndo = () => {
    if (currentPly === 0) return;
    hintEngine.stopActive();
    const nextPly = currentPly - 1;
    setMoves((prev) => prev.slice(0, nextPly));
    setCurrentPly(nextPly);
  };

  const handleReset = () => {
    hintEngine.stopActive();
    // Return to the current startFen (placed custom position if set, otherwise standard start)
    setMoves([]);
    setCurrentPly(0);
    setCoachText('');
    setCoachError('');
    setFenError('');
  };

  const handleLoadFen = () => {
    try {
      const test = new Chess(fenDraft.trim());
      hintEngine.stopActive();
      setStartFen(test.fen());
      setMoves([]);
      setCurrentPly(0);
      setCoachText('');
      setCoachError('');
      setFenError('');
      setFenDraft('');
    } catch {
      setFenError('Некорректный формат FEN.');
    }
  };

  const handleOpenEditor = useCallback(() => {
    hintEngine.stopActive();
    const parsed = parseFenToBoard(displayedFen);
    if (parsed.ok) {
      setEditorBoard(parsed.board);
      setEditorTurn(parsed.turn);
      setEditorMeta({
        castling: parsed.castling,
        enPassant: parsed.enPassant,
        halfMove: parsed.halfMove,
        fullMove: parsed.fullMove,
      });
    } else {
      setEditorBoard(getStandardStartBoard());
      setEditorTurn('w');
      setEditorMeta({ castling: 'KQkq', enPassant: '-', halfMove: 0, fullMove: 1 });
    }
    setEditorOrientation(orientation === 'w' ? 'white' : 'black');
    setEditorSubmitAttempted(false);
    setMobileSheetOpen(false);
    setEditorOpen(true);
  }, [displayedFen, orientation]);

  const handleEditorBoardChange = useCallback(
    (
      next: BoardMap,
      meta?: {
        turn?: SideColor;
        castling?: string;
        enPassant?: string;
        halfMove?: number;
        fullMove?: number;
      }
    ) => {
      setEditorBoard(next);
      if (meta?.turn) {
        setEditorTurn(meta.turn);
      }
      if (meta) {
        setEditorMeta({
          castling: meta.castling ?? inferCastlingRights(next),
          enPassant: meta.enPassant ?? '-',
          halfMove: meta.halfMove ?? 0,
          fullMove: meta.fullMove ?? 1,
        });
      } else {
        setEditorMeta((prev) => ({
          castling: inferCastlingRights(next),
          enPassant: '-',
          halfMove: prev.halfMove ?? 0,
          fullMove: prev.fullMove ?? 1,
        }));
      }
    },
    []
  );

  const handleEditorTurnChange = useCallback((turn: SideColor) => {
    setEditorTurn(turn);
  }, []);

  const editorFen = useMemo(
    () => boardMapToFen(editorBoard, editorTurn, editorMeta),
    [editorBoard, editorTurn, editorMeta]
  );

  const editorValidation = useMemo(
    () => validatePositionForBot(editorBoard, editorTurn, editorMeta),
    [editorBoard, editorTurn, editorMeta]
  );

  const handleApplyEditorPosition = () => {
    if (!editorValidation.ok) {
      setEditorSubmitAttempted(true);
      return;
    }
    hintEngine.stopActive();
    setStartFen(editorValidation.fen);
    setOrientation(editorOrientation === 'white' ? 'w' : 'b');
    setMoves([]);
    setCurrentPly(0);
    setCoachText('');
    setCoachError('');
    setFenError('');
    setEditorSubmitAttempted(false);
    setEditorOpen(false);
  };

  const isCustomPosition = useMemo(
    () =>
      startFen.split(' ').slice(0, 4).join(' ') !==
      DEFAULT_START_FEN.split(' ').slice(0, 4).join(' '),
    [startFen]
  );

  const modeCfg = HINT_MODE_CONFIGS[hintMode];
  const turnColor: PieceColor = displayedFen.split(' ')[1] === 'b' ? 'b' : 'w';
  const viewedMeta = viewedMove ? MOVE_CLASSIFICATIONS[viewedMove.classification] : null;
  const isBookHint = hintSource === 'book';
  const isTablebaseHint = hintSource === 'tablebase';
  const isEngineWaiting = engineLoading && !bestLine && !isBookHint && !isTablebaseHint;
  const isRefiningDepth =
    analyzing &&
    !isEngineWaiting &&
    !isBookHint &&
    !isTablebaseHint &&
    hintSource !== 'mate' &&
    hintDepth < modeCfg.maxDepth;
  const depthProgressPct = Math.min(
    100,
    Math.max(8, Math.round(((hintDepth || bestLine?.depth || 0) / modeCfg.maxDepth) * 100))
  );

  if (isMobile) {
    if (editorOpen) {
      const editorBoardSize = Math.min(340, Math.max(256, boardSize + 18));
      return (
        <div
          ref={containerRef}
          className="flex h-full w-full flex-col items-center gap-2.5 overflow-y-auto overscroll-contain pb-4 px-1 pt-1"
        >
          <div className="flex w-full max-w-[380px] items-center justify-between gap-2 shrink-0 px-0.5">
            <div className="min-w-0">
              <h2 className="text-[16px] font-bold tracking-tight text-[#FFFFFF]">
                Редактор позиции
              </h2>
              <p className="text-[12px] text-[#BABABA]">
                {editorTurn === 'w' ? 'Ход белых' : 'Ход чёрных'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              className="btn-chess-secondary inline-flex h-[36px] items-center gap-1 rounded-[7px] px-2.5 text-[13px] font-bold shrink-0 cursor-pointer"
              aria-label="Закрыть редактор"
            >
              <X className="w-4 h-4" strokeWidth={2} />
              Отмена
            </button>
          </div>

          <div className="shrink-0">
            <PositionEditorBoard
              board={editorBoard}
              orientation={editorOrientation}
              selectedTool={editorTool}
              onBoardChange={(next) => handleEditorBoardChange(next)}
              size={editorBoardSize}
            />
          </div>

          <div className="w-full max-w-[380px] shrink-0 kn-subcard p-2.5 space-y-2.5">
            <PositionEditorControls
              board={editorBoard}
              turn={editorTurn}
              orientation={editorOrientation}
              selectedTool={editorTool}
              fen={editorFen}
              validationError={editorValidation.ok ? null : editorValidation.error}
              onSelectTool={setEditorTool}
              onBoardChange={handleEditorBoardChange}
              onTurnChange={handleEditorTurnChange}
              onOrientationChange={setEditorOrientation}
              compact
            />

            {editorSubmitAttempted && !editorValidation.ok && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-rose-500/45 bg-rose-500/15 px-2.5 py-2 text-[12px] leading-snug text-rose-100"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
                <span>{editorValidation.error}</span>
              </div>
            )}

            <div className="flex flex-col gap-2 pt-0.5">
              <button
                type="button"
                onClick={handleApplyEditorPosition}
                aria-disabled={!editorValidation.ok}
                className={`btn-chess-primary flex h-[48px] w-full items-center justify-center gap-2 rounded-[10px] border-b-[4px] border-[#45753C] text-[15px] font-bold cursor-pointer ${
                  !editorValidation.ok ? 'opacity-60' : ''
                }`}
              >
                <Check className="w-4 h-4" strokeWidth={2.25} />
                Показать подсказки
              </button>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="btn-chess-secondary flex h-[40px] w-full items-center justify-center rounded-[8px] text-[13px] font-bold cursor-pointer"
              >
                Отмена
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div
        ref={containerRef}
        className="flex h-full w-full flex-col items-center justify-between gap-1 overflow-hidden"
      >
        {/* 1. Horizontal moves ribbon */}
        <MoveList
          variant="horizontal"
          moves={moves}
          activePly={currentPly}
          onSelectPly={handleJumpToPly}
        />

        {/* 2. Segmented Pulya / Blitz / Rapid switcher */}
        <div
          role="radiogroup"
          aria-label="Время думания подсказок"
          style={{ width: `${boardSize + 22}px` }}
          className="grid grid-cols-3 h-[38px] shrink-0 bg-[#262421] border border-[#3C3A37] rounded-[6px] overflow-hidden"
        >
          {HINT_MODES_ORDER.map((mId) => {
            const cfg = HINT_MODE_CONFIGS[mId];
            const active = hintMode === mId;
            return (
              <button
                key={mId}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => handleSelectHintMode(mId)}
                className={`flex items-center justify-center gap-1.5 h-full text-[13px] font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#81B64C] text-[#FFFFFF] border-b-[3px] border-[#45753C]'
                    : 'bg-[#3C3A37] text-[#BABABA]'
                }`}
              >
                <HintModeIcon mode={mId} />
                <span>{cfg.label}</span>
              </button>
            );
          })}
        </div>

        {/* 3. EvalBar + Board */}
        <div className="flex items-stretch justify-center gap-1.5 shrink-0">
          <EvalBar score={evalScore} orientation={orientation} heightPx={boardSize} />
          <InteractiveBoard
            boardId="coach-board"
            fen={displayedFen}
            orientation={orientation}
            size={boardSize}
            lastMove={displayedLastMove}
            lastMoveClassification={viewedMove?.classification ?? null}
            classificationSquare={viewedMove?.to ?? null}
            classificationPending={Boolean(viewedMove?.isEvaluating)}
            arrows={bestMoveArrows}
            canMoveColor="both"
            onUserMove={handleUserMove}
          />
        </div>

        {/* 4. 4-button Action Row */}
        <div style={{ width: `${boardSize + 22}px` }} className="grid grid-cols-4 gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => handleJumpToPly(currentPly - 1)}
            disabled={currentPly <= 0}
            aria-label="Предыдущий ход"
            className="btn-chess-secondary flex h-[38px] items-center justify-center gap-1 rounded-[6px] px-1.5 text-[13px] font-bold disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4 shrink-0" strokeWidth={2} />
            <span className="truncate">Назад</span>
          </button>
          <button
            type="button"
            onClick={() => handleJumpToPly(currentPly + 1)}
            disabled={currentPly >= moves.length}
            aria-label="Следующий ход"
            className="btn-chess-secondary flex h-[38px] items-center justify-center gap-1 rounded-[6px] px-1.5 text-[13px] font-bold disabled:opacity-40 cursor-pointer"
          >
            <span className="truncate">Вперёд</span>
            <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={2} />
          </button>
          <button
            type="button"
            onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
            aria-label="Перевернуть доску"
            className="btn-chess-secondary flex h-[38px] items-center justify-center gap-1 rounded-[6px] px-1.5 text-[13px] font-bold cursor-pointer"
          >
            <RefreshCw className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span className="truncate">Доска</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            aria-label={isCustomPosition ? 'Сбросить к расставленной позиции' : 'Сбросить доску'}
            className="btn-chess-secondary flex h-[38px] items-center justify-center gap-1 rounded-[6px] px-1.5 text-[13px] font-bold cursor-pointer"
          >
            <Trash2 className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span className="truncate">Сброс</span>
          </button>
        </div>

        {/* 4b. Open Position Editor button */}
        <button
          type="button"
          onClick={handleOpenEditor}
          style={{ width: `${boardSize + 22}px` }}
          className="btn-chess-secondary flex h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-[6px] px-3 text-[13px] font-bold cursor-pointer"
        >
          {isCustomPosition ? (
            <>
              <Pencil className="w-3.5 h-3.5 shrink-0 text-[#81B64C]" strokeWidth={2} />
              <span className="truncate">Изменить позицию</span>
            </>
          ) : (
            <>
              <LayoutGrid className="w-3.5 h-3.5 shrink-0 text-[#BABABA]" strokeWidth={1.85} />
              <span className="truncate">С позиции</span>
            </>
          )}
        </button>

        {/* 5. Bottom sheet peek + drawer */}
        <MobileBottomSheet
          open={mobileSheetOpen}
          onOpenChange={setMobileSheetOpen}
          title="Подсказки"
          barProgressPct={isEngineWaiting ? Math.max(12, engineLoadPct) : isRefiningDepth ? depthProgressPct : null}
          collapsedContent={
            isEngineWaiting ? (
              <>
                <span className="font-semibold text-[#FFFFFF] truncate">Загрузка движка…</span>
                {engineLoadPct > 0 && (
                  <span className="ml-auto font-mono text-[14px] tabular-nums text-[#BABABA]">
                    {engineLoadPct}%
                  </span>
                )}
              </>
            ) : (
              <>
                {isBookHint && <ClassificationBadge classification="book" size="xs" />}
                <span className="font-mono text-[16px] font-bold text-[#81B64C] shrink-0">
                  {bestLine?.bestMoveSan || (analyzing ? '…' : '—')}
                </span>
                <span className="font-mono text-[14px] font-bold tabular-nums text-[#FFFFFF] shrink-0">
                  {tablebaseLabel || formatEval(evalScore)}
                </span>
                <span className="ml-auto font-mono text-[14px] tabular-nums text-[#BABABA] truncate">
                  {isTablebaseHint
                    ? 'таблица'
                    : isBookHint
                    ? 'книга'
                    : `гл. ${hintDepth || bestLine?.depth || 0}`}
                </span>
              </>
            )
          }
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#3C3A37]">
            <div className="min-w-0">
              <div className="text-[14px] font-bold text-[#FFFFFF] truncate">
                {openingName ||
                  bookOpeningLabel ||
                  `${isCustomPosition ? 'Своя позиция · ' : ''}${turnColor === 'w' ? 'Ход белых' : 'Ход чёрных'}`}
              </div>
              <div className="text-[14px] text-[#BABABA]">{modeCfg.subtitle}</div>
            </div>
            <button
              type="button"
              onClick={handleUndo}
              disabled={currentPly === 0}
              className="btn-chess-secondary flex min-h-[44px] items-center gap-1.5 rounded-[6px] px-3 text-[14px] font-bold disabled:opacity-40 shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" strokeWidth={1.75} />
              Отменить
            </button>
          </div>

          <div className="rounded-[10px] bg-[#2C3326]/75 border border-[#81B64C]/35 p-3.5 space-y-2.5">
            {isEngineWaiting ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[14px] font-semibold text-[#FFFFFF]">
                  <span>Загрузка движка…</span>
                  {engineLoadPct > 0 && (
                    <span className="font-mono text-[14px] tabular-nums text-[#BABABA]">
                      {engineLoadPct}%
                    </span>
                  )}
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#262421] overflow-hidden">
                  <div
                    className="h-full bg-[#81B64C] transition-all duration-200"
                    style={{ width: `${Math.max(12, engineLoadPct)}%` }}
                  />
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[14px] font-medium text-[#BABABA]">
                    {tablebaseLabel ? 'Таблица эндшпилей' : 'Лучший ход'}
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 flex-wrap">
                    {isBookHint && <ClassificationBadge classification="book" size="xs" />}
                    <span className="font-mono text-2xl font-bold text-[#81B64C]">
                      {bestLine?.bestMoveSan || (analyzing ? '…' : '—')}
                    </span>
                    <span className="font-mono text-[15px] font-bold tabular-nums text-[#FFFFFF]">
                      {tablebaseLabel || formatEval(evalScore)}
                    </span>
                  </div>
                </div>
                <div className="text-right font-mono text-[14px] tabular-nums text-[#BABABA] shrink-0">
                  {isTablebaseHint ? 'таблица' : isBookHint ? 'книга' : `гл. ${hintDepth || bestLine?.depth || 0}`}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleWhyThisMove}
              disabled={coachLoading || !bestLine?.bestMoveSan}
              className="btn-chess-primary flex min-h-[44px] items-center justify-center gap-2 w-full rounded-[6px] font-bold text-[14px] px-3 disabled:opacity-50 cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" strokeWidth={1.75} />
              {coachLoading ? 'Формулирую…' : 'Почему этот ход?'}
            </button>

            {coachText && (
              <p className="pt-2 border-t border-[#3C3A37] text-[14px] leading-relaxed text-[#FFFFFF]">
                {coachText}
              </p>
            )}
            {coachError && (
              <p className={`text-[12px] ${coachError === 'Объяснение без ИИ' ? 'text-[#9B9892]' : 'text-[#F7C631]'}`}>
                {coachError}
              </p>
            )}
          </div>

          {bestLine && bestLine.pvSan.length > 0 && (
            <div className="rounded-[5px] bg-[#312E2B] border border-[#3C3A37] p-2.5">
              <div className="text-[14px] font-medium text-[#BABABA] mb-1">
                Продолжение (Stockfish)
              </div>
              <div className="font-mono text-[14px] text-[#FFFFFF] leading-relaxed">
                {bestLine.pvSan.slice(0, 7).join(' ')}
              </div>
            </div>
          )}

          {viewedMove && (
            <ClassificationCard
              moveSan={viewedMove.san}
              classification={viewedMove.classification}
              moverColor={viewedMove.color}
              winProbBefore={viewedMove.winProbBefore}
              winProbAfter={viewedMove.winProbAfter}
              winProbLoss={viewedMove.winProbLoss}
              bestMoveSan={viewedMove.bestMoveSan}
              explanation={viewedMove.explanation}
              showExplainButton={false}
            />
          )}

          <div className="rounded-[5px] bg-[#312E2B] border border-[#3C3A37] p-2.5 space-y-2">
            <div className="flex items-center gap-1.5 text-[14px] font-bold text-[#FFFFFF]">
              <Upload className="w-4 h-4 text-[#BABABA]" strokeWidth={1.75} />
              Загрузить позицию (FEN)
            </div>
            <input
              type="text"
              value={fenDraft}
              onChange={(e) => setFenDraft(e.target.value)}
              placeholder="Вставьте строку FEN"
              className="w-full min-h-[44px] rounded-[5px] bg-[#262421] border border-[#3C3A37] px-3 py-2 font-mono text-[14px] text-[#FFFFFF] placeholder:text-[#BABABA]/60 focus:outline-none focus:border-[#81B64C]"
            />
            {fenError && <p className="text-[14px] text-[#FF7769]">{fenError}</p>}
            <button
              type="button"
              onClick={handleLoadFen}
              className="btn-chess-secondary min-h-[44px] w-full rounded-[5px] text-[14px] font-bold cursor-pointer"
            >
              Применить FEN
            </button>
          </div>

          <div className="rounded-[5px] bg-[#312E2B] border border-[#3C3A37] p-1 flex flex-col h-[196px] min-h-0 overflow-hidden">
            <MoveList
              moves={moves}
              activePly={currentPly}
              onSelectPly={(p) => {
                handleJumpToPly(p);
                setMobileSheetOpen(false);
              }}
            />
          </div>
        </MobileBottomSheet>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-3 lg:gap-4 lg:h-full lg:overflow-hidden items-start">
      {/* Left column: keeps containerRef mounted across coach & editor views */}
      <div ref={containerRef} className="flex flex-col items-center justify-center w-full lg:h-full min-h-0 gap-2">
        {editorOpen ? (
          <div className="flex flex-col items-center gap-2">
            <div style={{ width: `${boardSize}px` }} className="flex items-center justify-between max-w-full px-1 text-[12px] font-semibold text-[#BABABA]">
              <span>Редактор позиции</span>
              <span className="font-mono text-[11px]">
                {editorTurn === 'w' ? 'Ход белых' : 'Ход чёрных'}
              </span>
            </div>
            <PositionEditorBoard
              board={editorBoard}
              orientation={editorOrientation}
              selectedTool={editorTool}
              onBoardChange={(next) => handleEditorBoardChange(next)}
              size={boardSize}
            />
          </div>
        ) : (
          <>
            <div className="flex items-stretch gap-2">
              <EvalBar score={evalScore} orientation={orientation} heightPx={boardSize} />
              <InteractiveBoard
                boardId="coach-board"
                fen={displayedFen}
                orientation={orientation}
                size={boardSize}
                lastMove={displayedLastMove}
                lastMoveClassification={viewedMove?.classification ?? null}
                classificationSquare={viewedMove?.to ?? null}
                classificationPending={Boolean(viewedMove?.isEvaluating)}
                arrows={bestMoveArrows}
                canMoveColor="both"
                onUserMove={handleUserMove}
              />
            </div>

            <div style={{ maxWidth: `${boardSize + 34}px` }} className="w-full px-0.5">
              <MoveNavBar
                currentPly={currentPly}
                totalPlies={moves.length}
                onJumpToPly={handleJumpToPly}
                showReturnButton={true}
                onReturnToLive={() => handleJumpToPly(moves.length)}
                compact={true}
              />
            </div>
          </>
        )}
      </div>

      {/* Right panel: scrollable internally on desktop */}
      <aside className="kn-panel flex flex-col lg:h-full lg:max-h-full lg:overflow-hidden min-h-0">
        {editorOpen ? (
          <>
            <div className="p-3.5 flex flex-col gap-3 flex-1 min-h-0 overflow-y-auto overscroll-contain">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#3C3A37] shrink-0">
                <div className="min-w-0">
                  <h2 className="text-[16px] font-bold tracking-tight text-[#FFFFFF]">
                    С позиции
                  </h2>
                  <p className="text-[12px] text-[#BABABA] truncate">
                    Расставьте фигуры и выберите, чей ход
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="btn-chess-secondary p-1.5 rounded-[7px] cursor-pointer"
                  title="Закрыть редактор"
                  aria-label="Закрыть редактор"
                >
                  <X className="w-4 h-4" strokeWidth={1.75} />
                </button>
              </div>

              <PositionEditorControls
                board={editorBoard}
                turn={editorTurn}
                orientation={editorOrientation}
                selectedTool={editorTool}
                fen={editorFen}
                validationError={editorValidation.ok ? null : editorValidation.error}
                onSelectTool={setEditorTool}
                onBoardChange={handleEditorBoardChange}
                onTurnChange={handleEditorTurnChange}
                onOrientationChange={setEditorOrientation}
              />
            </div>

            <div className="shrink-0 border-t border-[#3C3A37] p-3 space-y-2 bg-[#262421]/60">
              {editorSubmitAttempted && !editorValidation.ok && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-rose-500/45 bg-rose-500/15 px-2.5 py-2 text-[11.5px] leading-snug text-rose-100"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
                  <span>{editorValidation.error}</span>
                </div>
              )}

              <button
                type="button"
                onClick={handleApplyEditorPosition}
                aria-disabled={!editorValidation.ok}
                className={`btn-chess-primary flex items-center justify-center gap-2 w-full rounded-[8px] border-b-[3px] border-[#45753C] font-bold text-[13.5px] py-2.5 px-3 cursor-pointer ${
                  !editorValidation.ok ? 'opacity-60' : ''
                }`}
              >
                <Check className="w-4 h-4" strokeWidth={2.25} />
                Показать подсказки
              </button>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="btn-chess-secondary w-full rounded-[7px] py-2 text-[12.5px] font-bold cursor-pointer"
              >
                Отмена
              </button>
            </div>
          </>
        ) : (
        <div className="p-3.5 flex flex-col gap-3 flex-1 min-h-0 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#3C3A37] shrink-0">
            <div className="min-w-0">
              <h2 className="text-[16px] font-bold tracking-tight text-[#FFFFFF]">Подсказки</h2>
              <p className="text-[12px] text-[#BABABA] truncate">
                {openingName ||
                  bookOpeningLabel ||
                  `${isCustomPosition ? 'Своя позиция · ' : ''}${turnColor === 'w' ? 'Ход белых' : 'Ход чёрных'}`}
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleUndo}
                disabled={currentPly === 0}
                className="btn-chess-secondary p-1.5 rounded-[7px] disabled:opacity-35 cursor-pointer"
                title="Отменить ход"
              >
                <RotateCcw className="w-4 h-4" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
                className="btn-chess-secondary p-1.5 rounded-[7px] cursor-pointer"
                title="Перевернуть доску"
              >
                <RefreshCw className="w-4 h-4" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="btn-chess-secondary p-1.5 rounded-[7px] cursor-pointer"
                title={isCustomPosition ? 'Сбросить к расставленной позиции' : 'Сбросить доску'}
              >
                <Trash2 className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>

          {/* Open Position Editor button */}
          <button
            type="button"
            onClick={handleOpenEditor}
            className="btn-chess-secondary flex items-center justify-center gap-2 w-full rounded-[7px] px-3 py-2 text-[12.5px] font-bold shrink-0 cursor-pointer"
          >
            {isCustomPosition ? (
              <>
                <Pencil className="w-3.5 h-3.5 text-[#81B64C]" strokeWidth={2} />
                <span>Изменить позицию</span>
              </>
            ) : (
              <>
                <LayoutGrid className="w-3.5 h-3.5 text-[#BABABA]" strokeWidth={1.85} />
                <span>С позиции</span>
              </>
            )}
          </button>

          {/* Segmented thinking-time switcher: Пуля / Блиц / Рапид */}
          <div className="space-y-1 shrink-0">
            <div
              role="radiogroup"
              aria-label="Время думания подсказок"
              className="grid grid-cols-3 w-full h-[38px] bg-[#312E2B] border border-[#3C3A37] rounded-[8px] p-0.5 gap-0.5"
            >
              {HINT_MODES_ORDER.map((mId) => {
                const cfg = HINT_MODE_CONFIGS[mId];
                const active = hintMode === mId;
                return (
                  <button
                    key={mId}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => handleSelectHintMode(mId)}
                    className={`flex items-center justify-center gap-1.5 h-full rounded-[6px] text-[12.5px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#81B64C] text-[#FFFFFF]'
                        : 'text-[#BABABA] hover:text-[#FFFFFF] hover:bg-[#3C3A37]/60'
                    }`}
                  >
                    <HintModeIcon mode={mId} />
                    <span>{cfg.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-[#9A9690] px-0.5 tabular-nums">
              {modeCfg.subtitle}
            </p>
          </div>

          {/* Elevated Best Move / Coach Card */}
          <div className="rounded-[10px] bg-[#2C3326]/75 border border-[#81B64C]/35 p-3 shrink-0">
            {isEngineWaiting ? (
              <div className="space-y-2 py-0.5">
                <div className="flex items-center justify-between text-[12px] font-semibold text-[#FFFFFF]">
                  <span>Загрузка движка…</span>
                  {engineLoadPct > 0 && (
                    <span className="font-mono text-[11px] tabular-nums text-[#BABABA]">
                      {engineLoadPct}%
                    </span>
                  )}
                </div>
                <div className="h-1 w-full rounded-full bg-[#262421] overflow-hidden">
                  <div
                    className="h-full bg-[#81B64C] transition-all duration-200"
                    style={{ width: `${Math.max(12, engineLoadPct)}%` }}
                  />
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-[#BABABA]">
                      {tablebaseLabel ? 'Таблица эндшпилей' : 'Лучший ход'}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 flex-wrap">
                      {isBookHint && <ClassificationBadge classification="book" size="xs" />}
                      <span className="font-mono text-2xl font-bold text-[#81B64C]">
                        {bestLine?.bestMoveSan || (analyzing ? '…' : '—')}
                      </span>
                      <span className="font-mono text-sm font-bold tabular-nums text-[#FFFFFF]">
                        {tablebaseLabel || formatEval(evalScore)}
                      </span>
                    </div>
                  </div>
                  <div className="text-right font-mono text-[11px] tabular-nums text-[#BABABA] shrink-0">
                    <div className="flex items-center justify-end gap-1.5">
                      {isTablebaseHint ? (
                        <span className="text-[#81B64C] font-semibold">таблица</span>
                      ) : isBookHint ? (
                        <span className="text-[#A88865] font-semibold">книга</span>
                      ) : (
                        <>
                          <span>глубина</span>
                          <span className="text-[#FFFFFF] font-bold">
                            {hintDepth || bestLine?.depth || 0}
                          </span>
                        </>
                      )}
                    </div>
                    {viewedMove && viewedMeta && (
                      <div className="mt-1 flex items-center justify-end gap-1.5">
                        {viewedMove.san.endsWith('#') ? (
                          <>
                            <CheckmateBadge size="xs" />
                            <span style={{ color: CHECKMATE_BADGE_COLOR }} className="font-sans font-bold">
                              Мат
                            </span>
                          </>
                        ) : (
                          <>
                            <ClassificationBadge classification={viewedMove.classification} size="xs" />
                            <span style={{ color: viewedMeta.color }} className="font-sans font-bold">
                              {viewedMove.san}
                            </span>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {isRefiningDepth && (
                  <div className="mt-2 h-[3px] w-full rounded-full bg-[#262421] overflow-hidden">
                    <div
                      className="h-full bg-[#81B64C] transition-all duration-150"
                      style={{ width: `${depthProgressPct}%` }}
                    />
                  </div>
                )}
              </>
            )}

            <button
              type="button"
              onClick={handleWhyThisMove}
              disabled={coachLoading || !bestLine?.bestMoveSan}
              className="btn-chess-primary mt-2.5 flex items-center justify-center gap-2 w-full rounded-[6px] font-bold text-xs py-2 px-3 disabled:opacity-50 cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
              {coachLoading ? 'Формулирую…' : 'Почему этот ход?'}
            </button>

            {coachText && (
              <p className="mt-2.5 pt-2.5 border-t border-[#3C3A37] text-[12.5px] leading-relaxed text-[#FFFFFF]">
                {coachText}
              </p>
            )}
            {coachError && (
              <p className={`mt-2 text-[11px] ${coachError === 'Объяснение без ИИ' ? 'text-[#9B9892]' : 'text-[#F7C631]'}`}>
                {coachError}
              </p>
            )}
          </div>

          {/* Toggle details (collapsed by default) */}
          <button
            type="button"
            onClick={() => setShowDetails((v) => !v)}
            className="btn-chess-secondary flex items-center justify-between w-full rounded-[5px] px-2.5 py-1.5 text-xs font-bold shrink-0 cursor-pointer"
          >
            <span>{showDetails ? 'Скрыть детали' : 'Показать детали'}</span>
            {showDetails ? (
              <ChevronUp className="w-4 h-4 text-[#BABABA]" strokeWidth={1.75} />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#BABABA]" strokeWidth={1.75} />
            )}
          </button>

          {/* Scrollable inner body: optional details + move list */}
          <div
            className={`flex-1 min-h-0 flex flex-col gap-2 ${
              showDetails ? 'overflow-y-auto overscroll-contain pr-0.5' : 'overflow-hidden'
            }`}
          >
            {showDetails && (
              <div className="space-y-2 animate-fade-slide shrink-0">
                {bestLine && bestLine.pvSan.length > 0 && (
                  <div className="rounded-[5px] bg-[#312E2B] border border-[#3C3A37] p-2.5">
                    <div className="text-[11px] font-medium text-[#BABABA] mb-1">
                      Продолжение (Stockfish)
                    </div>
                    <div className="font-mono text-xs text-[#FFFFFF] leading-relaxed">
                      {bestLine.pvSan.slice(0, 7).join(' ')}
                    </div>
                  </div>
                )}

                {viewedMove && (
                  <ClassificationCard
                    moveSan={viewedMove.san}
                    classification={viewedMove.classification}
                    moverColor={viewedMove.color}
                    winProbBefore={viewedMove.winProbBefore}
                    winProbAfter={viewedMove.winProbAfter}
                    winProbLoss={viewedMove.winProbLoss}
                    bestMoveSan={viewedMove.bestMoveSan}
                    explanation={viewedMove.explanation}
                    showExplainButton={false}
                  />
                )}

                <div className="rounded-[5px] bg-[#312E2B] border border-[#3C3A37] p-2.5 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#FFFFFF]">
                    <Upload className="w-3.5 h-3.5 text-[#BABABA]" strokeWidth={1.75} />
                    Загрузить позицию (FEN)
                  </div>
                  <input
                    type="text"
                    value={fenDraft}
                    onChange={(e) => setFenDraft(e.target.value)}
                    placeholder="Вставьте строку FEN"
                    className="w-full rounded-[5px] bg-[#262421] border border-[#3C3A37] px-2.5 py-1.5 font-mono text-xs text-[#FFFFFF] placeholder:text-[#BABABA]/60 focus:outline-none focus:border-[#81B64C]"
                  />
                  {fenError && <p className="text-xs text-[#FF7769]">{fenError}</p>}
                  <button
                    type="button"
                    onClick={handleLoadFen}
                    className="btn-chess-secondary w-full rounded-[5px] py-1.5 text-xs font-bold cursor-pointer"
                  >
                    Применить FEN
                  </button>
                </div>
              </div>
            )}

            {/* Move list — always scrollable inside right panel */}
            <div
              className={`rounded-[5px] bg-[#312E2B] border border-[#3C3A37] p-1 flex flex-col overflow-hidden ${
                showDetails ? 'h-[200px] shrink-0' : 'flex-1 min-h-0'
              }`}
            >
              <MoveList
                moves={moves}
                activePly={currentPly}
                onSelectPly={handleJumpToPly}
              />
            </div>
          </div>
        </div>
        )}
      </aside>
    </div>
  );
};
