import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import type { Arrow } from 'react-chessboard';
import {
  ChevronDown,
  ChevronUp,
  HelpCircle,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AnalyzedMove, EngineLine, EvalScore, PieceColor } from '../types/chess';
import { InteractiveBoard } from './InteractiveBoard';
import { EvalBar } from './EvalBar';
import { MoveList } from './MoveList';
import { MoveNavBar } from './MoveNavBar';
import {
  CHECKMATE_BADGE_COLOR,
  CheckmateBadge,
  ClassificationBadge,
  ClassificationCard,
} from './ClassificationUI';
import { useBoardSize } from '../hooks/useBoardSize';
import { stockfishEngine } from '../engine/stockfishService';
import { analysisEngine } from '../engine/analysisEngine';
import { countPieces } from '../engine/externalChessData';
import { formatEval, MOVE_CLASSIFICATIONS } from '../engine/classification';
import { lookupOpeningByFen } from '../data/ecoBook';
import { requestChessExplanation } from '../utils/aiExplain';
import { chessSounds } from '../utils/sounds';

const BEST_ARROW_COLOR = 'rgba(38, 166, 91, 0.85)';
const DEFAULT_START_FEN = new Chess().fen();

interface CoachModeProps {
  onSwitchMode?: (m: 'play' | 'study' | 'coach') => void;
}

export const CoachMode: React.FC<CoachModeProps> = ({ onSwitchMode }) => {
  const [startFen, setStartFen] = useState<string>(DEFAULT_START_FEN);
  const [moves, setMoves] = useState<AnalyzedMove[]>([]);
  const [currentPly, setCurrentPly] = useState<number>(0); // 0 = startFen, 1..moves.length
  const [orientation, setOrientation] = useState<PieceColor>('w');

  const [bestLine, setBestLine] = useState<EngineLine | null>(null);
  const [evalScore, setEvalScore] = useState<EvalScore>({ cp: 20, mate: null });
  const [analyzing, setAnalyzing] = useState(false);
  const [tablebaseLabel, setTablebaseLabel] = useState<string>('');
  const [targetDepth, setTargetDepth] = useState<number>(18);

  const [showDetails, setShowDetails] = useState(false);
  const [coachText, setCoachText] = useState('');
  const [coachLoading, setCoachLoading] = useState(false);
  const [coachError, setCoachError] = useState('');

  const [fenDraft, setFenDraft] = useState('');
  const [fenError, setFenError] = useState('');

  const reqIdRef = useRef(0);
  const { containerRef, boardSize } = useBoardSize({
    // No desktop top header: main py (20) + MoveNavBar (40) + gap/buffer (28)
    reservedVerticalPx: 88,
    // Thin EvalBar (24) + gap (10)
    reservedHorizontalPx: 34,
    minSize: 240,
    maxSize: 820,
  });

  // Disable pondering whenever entering "Подсказки"
  useEffect(() => {
    stockfishEngine.stopPonder();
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

  // Separate analysis Worker with shared FEN cache: depth 18 (endgame < 14 pieces: 24)
  const runHintAnalysis = useCallback(async (targetFen: string) => {
    analysisEngine.stopActive();
    const rid = ++reqIdRef.current;
    const pieces = countPieces(targetFen);
    const desiredDepth = pieces < 14 ? 24 : 18;
    setTargetDepth(desiredDepth);
    setTablebaseLabel('');

    // Fast cache hit (e.g. when rewinding)
    const cached = analysisEngine.getCachedEval(targetFen);
    if (cached && cached.lines[0]) {
      setBestLine(cached.lines[0]);
      setEvalScore(cached.score);
      if (cached.tablebaseLabel) setTablebaseLabel(cached.tablebaseLabel);
      if (cached.depth >= desiredDepth || cached.source === 'tablebase' || cached.source === 'mate') {
        setAnalyzing(false);
        return;
      }
    }

    setAnalyzing(true);
    try {
      const result = await analysisEngine.analyzePosition(targetFen, {
        depth: desiredDepth,
        multiPV: 1,
        useCacheMinDepth: desiredDepth,
        onProgress: ({ lines }) => {
          if (rid !== reqIdRef.current) return;
          const liveTop = lines[0];
          if (liveTop) {
            setBestLine(liveTop);
            setEvalScore(liveTop.score);
          }
        },
      });
      if (rid !== reqIdRef.current || !result) return;
      if (result.tablebaseLabel) setTablebaseLabel(result.tablebaseLabel);
      const top = result.lines[0] ?? null;
      if (top) {
        setBestLine(top);
        setEvalScore(top.score);
      }
    } catch {
      // ignore cancelled worker search
    } finally {
      if (rid === reqIdRef.current) setAnalyzing(false);
    }
  }, []);

  useEffect(() => {
    setCoachText('');
    setCoachError('');
    // When rewinding, use cached evals cleanly without re-evaluating past moves
    const cached = analysisEngine.getCachedEval(displayedFen);
    if (cached && cached.lines[0]) {
      setBestLine(cached.lines[0]);
      setEvalScore(cached.score);
    }
    void runHintAnalysis(displayedFen);
  }, [displayedFen, runHintAnalysis]);

  useEffect(() => {
    return () => {
      reqIdRef.current++;
      analysisEngine.stopActive();
    };
  }, []);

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
      analysisEngine.stopActive();
      setCurrentPly(clamped);
    },
    [moves.length]
  );

  // In "Подсказки" mode, playing from a past position replaces history from that point forward
  const handleUserMove = useCallback(
    ({ from, to, promotion }: { from: string; to: string; promotion?: string }): boolean => {
      const g = new Chess(displayedFen);
      const fenBefore = g.fen();
      const cachedBefore = analysisEngine.getCachedEval(fenBefore);
      const linesBefore = bestLine ? [bestLine] : cachedBefore?.lines ?? [];
      const evalBefore = bestLine?.score ?? cachedBefore?.score ?? evalScore;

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
      const newPly = currentPly + 1;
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
        openingName: opening ? `${opening.eco}: ${opening.name}` : openingName || undefined,
        ecoCode: opening?.eco,
        isEvaluating: !isInstant,
      };

      // Truncate history after currentPly and append new move
      setMoves((prev) => [...prev.slice(0, currentPly), tempRecord]);
      setCurrentPly(newPly);
      setCoachText('');
      setCoachError('');

      // Fast two-stage evaluation using cached hint BEFORE move (0 extra search on before!)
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
    [displayedFen, bestLine, evalScore, currentPly, openingName]
  );

  // Async Gemini call ONLY when user clicks "Почему этот ход?"
  const handleWhyThisMove = async () => {
    if (!bestLine) return;
    setCoachLoading(true);
    setCoachError('');
    try {
      const turn = displayedFen.split(' ')[1] === 'b' ? 'b' : 'w';
      const text = await requestChessExplanation({
        mode: 'coach',
        fen: displayedFen,
        turnColor: turn,
        evalBefore: formatEval(evalScore),
        bestMoveSan: bestLine.bestMoveSan,
        bestLines: [bestLine],
        openingName: openingName || undefined,
      });
      setCoachText(text);
    } catch (err) {
      setCoachError(err instanceof Error ? err.message : 'Ошибка запроса объяснения.');
    } finally {
      setCoachLoading(false);
    }
  };

  const handleUndo = () => {
    if (currentPly === 0) return;
    analysisEngine.stopActive();
    const nextPly = currentPly - 1;
    setMoves((prev) => prev.slice(0, nextPly));
    setCurrentPly(nextPly);
  };

  const handleReset = () => {
    analysisEngine.stopActive();
    setStartFen(DEFAULT_START_FEN);
    setMoves([]);
    setCurrentPly(0);
    setCoachText('');
    setCoachError('');
    setFenError('');
  };

  const handleLoadFen = () => {
    try {
      const test = new Chess(fenDraft.trim());
      analysisEngine.stopActive();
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

  const turnColor: PieceColor = displayedFen.split(' ')[1] === 'b' ? 'b' : 'w';
  const viewedMeta = viewedMove ? MOVE_CLASSIFICATIONS[viewedMove.classification] : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-3 lg:gap-4 lg:h-full lg:overflow-hidden items-start">
      {/* Left column: EvalBar + Board + MoveNavBar */}
      <div ref={containerRef} className="flex flex-col items-center justify-center w-full lg:h-full min-h-0 gap-2">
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
      </div>

      {/* Right panel: scrollable internally on desktop */}
      <aside className="rounded-[6px] bg-[#262421] border border-[#3C3A37] flex flex-col lg:h-full lg:max-h-full lg:overflow-hidden min-h-0">
        {onSwitchMode && (
          <div className="grid grid-cols-3 border-b border-[#3C3A37] shrink-0">
            {([
              { id: 'play', label: 'Играть' },
              { id: 'study', label: 'Учёба' },
              { id: 'coach', label: 'Подсказки' },
            ] as const).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onSwitchMode(t.id)}
                className={`py-2.5 text-[13px] font-bold transition-colors cursor-pointer ${
                  t.id === 'coach'
                    ? 'bg-[#312E2B] text-[#FFFFFF] shadow-[inset_0_-2px_0_#81B64C]'
                    : 'text-[#BABABA] hover:text-[#FFFFFF] hover:bg-[#2C2A27]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        <div className="p-3 flex flex-col gap-2.5 flex-1 min-h-0 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#3C3A37] shrink-0">
            <div className="min-w-0">
              <h2 className="text-[15px] font-bold text-[#FFFFFF]">Подсказки</h2>
              <p className="text-[11px] text-[#BABABA] truncate">
                {openingName || (turnColor === 'w' ? 'Ход белых' : 'Ход чёрных')}
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleUndo}
                disabled={currentPly === 0}
                className="btn-chess-secondary p-1.5 rounded-[5px] disabled:opacity-35 cursor-pointer"
                title="Отменить ход"
              >
                <RotateCcw className="w-4 h-4" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
                className="btn-chess-secondary p-1.5 rounded-[5px] cursor-pointer"
                title="Перевернуть доску"
              >
                <RefreshCw className="w-4 h-4" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="btn-chess-secondary p-1.5 rounded-[5px] cursor-pointer"
                title="Сбросить доску"
              >
                <Trash2 className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          </div>

          {/* ONE compact card: best move, eval, depth (plus Syzygy label if <= 7 pieces) */}
          <div className="rounded-[6px] bg-[#312E2B] border border-[#3C3A37] p-2.5 shrink-0">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-[#BABABA]">
                  {tablebaseLabel ? 'Таблица эндшпилей' : 'Лучший ход'}
                </div>
                <div className="mt-0.5 flex items-baseline gap-2.5 flex-wrap">
                  <span className="font-mono text-2xl font-bold text-[#81B64C]">
                    {bestLine?.bestMoveSan || (analyzing ? '…' : '—')}
                  </span>
                  <span className="font-mono text-sm font-bold tabular-nums text-[#FFFFFF]">
                    {tablebaseLabel || formatEval(evalScore)}
                  </span>
                </div>
              </div>
              <div className="text-right font-mono text-[11px] tabular-nums text-[#BABABA] shrink-0">
                <div>
                  {tablebaseLabel
                    ? 'Syzygy'
                    : analyzing
                    ? `глубина ${bestLine?.depth ?? 0}/${targetDepth}`
                    : `глубина ${bestLine?.depth ?? 0}`}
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
            {coachError && <p className="mt-2 text-xs text-[#FF7769]">{coachError}</p>}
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
          <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-0.5">
            {showDetails && (
              <div className="space-y-2 animate-fade-slide">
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
            <div className="rounded-[5px] bg-[#312E2B] border border-[#3C3A37] p-1">
              <MoveList
                moves={moves}
                activePly={currentPly}
                onSelectPly={handleJumpToPly}
              />
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
};
