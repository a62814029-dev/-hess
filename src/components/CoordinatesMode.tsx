import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Crosshair,
  Play,
  RotateCcw,
  Shuffle,
  Trophy,
  X,
} from 'lucide-react';
import type { PieceColor } from '../types/chess';
import { BOARD_THEMES, useBoardSettings } from '../contexts/BoardSettingsContext';
import { useBoardSize } from '../hooks/useBoardSize';
import { chessSounds } from '../utils/sounds';

type CoordsSideChoice = 'w' | 'b' | 'random';

interface CoordsRecords {
  w: number;
  b: number;
  random: number;
}

const COORDS_RECORDS_KEY = 'knightly_coords_best_v1';
const ROUND_SECONDS = 30;
const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['1', '2', '3', '4', '5', '6', '7', '8'];

function loadCoordsRecords(): CoordsRecords {
  try {
    const raw = localStorage.getItem(COORDS_RECORDS_KEY);
    if (!raw) return { w: 0, b: 0, random: 0 };
    const parsed = JSON.parse(raw) as Partial<CoordsRecords>;
    return {
      w: typeof parsed.w === 'number' && parsed.w >= 0 ? Math.floor(parsed.w) : 0,
      b: typeof parsed.b === 'number' && parsed.b >= 0 ? Math.floor(parsed.b) : 0,
      random:
        typeof parsed.random === 'number' && parsed.random >= 0 ? Math.floor(parsed.random) : 0,
    };
  } catch {
    return { w: 0, b: 0, random: 0 };
  }
}

function saveCoordsRecords(records: CoordsRecords): void {
  try {
    localStorage.setItem(COORDS_RECORDS_KEY, JSON.stringify(records));
  } catch {
    // ignore storage quota errors
  }
}

function pickRandomSquare(exclude?: string): string {
  let next = '';
  do {
    const f = FILES[Math.floor(Math.random() * 8)];
    const r = RANKS[Math.floor(Math.random() * 8)];
    next = `${f}${r}`;
  } while (next === exclude);
  return next;
}

function PawnDotIcon({ color }: { color: PieceColor }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block h-3.5 w-3.5 rounded-full border shrink-0 ${
        color === 'w'
          ? 'bg-[#FFFFFF] border-[#262421]'
          : 'bg-[#262421] border-[#BABABA]'
      }`}
    />
  );
}

export const CoordinatesMode: React.FC = () => {
  const { boardTheme } = useBoardSettings();
  const activeTheme = BOARD_THEMES[boardTheme] ?? BOARD_THEMES.knightly;
  const { containerRef, boardSize } = useBoardSize({
    reservedVerticalPx: 145,
    mobileReservedVerticalPx: 295,
    minSize: 240,
    maxSize: 640,
  });

  const [sideChoice, setSideChoice] = useState<CoordsSideChoice>('w');
  const [orientation, setOrientation] = useState<PieceColor>('w');
  const [phase, setPhase] = useState<'idle' | 'playing' | 'ended'>('idle');
  const [targetSquare, setTargetSquare] = useState<string>('e4');
  const [timeLeftMs, setTimeLeftMs] = useState<number>(ROUND_SECONDS * 1000);
  const [score, setScore] = useState<number>(0);
  const [attempts, setAttempts] = useState<number>(0);
  const [records, setRecords] = useState<CoordsRecords>(() => loadCoordsRecords());
  const [isNewRecord, setIsNewRecord] = useState<boolean>(false);
  const [flash, setFlash] = useState<{
    square: string;
    kind: 'correct' | 'wrong';
    token: number;
  } | null>(null);
  const [history, setHistory] = useState<Array<{ square: string; ok: boolean }>>([]);

  const endTimeRef = useRef<number>(0);
  const flashTimerRef = useRef<number | null>(null);
  const scoreRef = useRef<number>(0);
  const sideChoiceRef = useRef<CoordsSideChoice>(sideChoice);

  useEffect(() => {
    sideChoiceRef.current = sideChoice;
  }, [sideChoice]);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
    };
  }, []);

  const currentRecord = records[sideChoice];

  const finishRound = useCallback(() => {
    setPhase('ended');
    setTimeLeftMs(0);
    chessSounds.gameEnd();

    const finalScore = scoreRef.current;
    const key = sideChoiceRef.current;
    setRecords((prev) => {
      if (finalScore > prev[key]) {
        const updated = { ...prev, [key]: finalScore };
        saveCoordsRecords(updated);
        setIsNewRecord(true);
        return updated;
      }
      setIsNewRecord(false);
      return prev;
    });
  }, []);

  useEffect(() => {
    if (phase !== 'playing') return;
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, endTimeRef.current - Date.now());
      setTimeLeftMs(remaining);
      if (remaining <= 0) {
        window.clearInterval(timer);
        finishRound();
      }
    }, 50);
    return () => window.clearInterval(timer);
  }, [phase, finishRound]);

  const startRound = useCallback(
    (choice: CoordsSideChoice = sideChoice) => {
      const resolvedOrientation: PieceColor =
        choice === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : choice;
      setOrientation(resolvedOrientation);
      setTargetSquare(pickRandomSquare());
      setScore(0);
      scoreRef.current = 0;
      setAttempts(0);
      setHistory([]);
      setIsNewRecord(false);
      setFlash(null);
      endTimeRef.current = Date.now() + ROUND_SECONDS * 1000;
      setTimeLeftMs(ROUND_SECONDS * 1000);
      setPhase('playing');
      chessSounds.uiClick();
    },
    [sideChoice]
  );

  const handleSelectSide = (next: CoordsSideChoice) => {
    if (phase === 'playing') return;
    chessSounds.uiClick();
    setSideChoice(next);
    if (next === 'w' || next === 'b') {
      setOrientation(next);
    }
  };

  const handleSquarePress = useCallback(
    (square: string) => {
      if (phase !== 'playing') return;
      const isCorrect = square === targetSquare;
      setAttempts((a) => a + 1);
      setHistory((prev) => [{ square: targetSquare, ok: isCorrect }, ...prev].slice(0, 12));

      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
      setFlash({
        square,
        kind: isCorrect ? 'correct' : 'wrong',
        token: Date.now(),
      });
      flashTimerRef.current = window.setTimeout(() => {
        setFlash(null);
        flashTimerRef.current = null;
      }, 260);

      if (isCorrect) {
        chessSounds.move();
        scoreRef.current += 1;
        setScore(scoreRef.current);
        setTargetSquare((prev) => pickRandomSquare(prev));
      } else {
        chessSounds.capture();
      }
    },
    [phase, targetSquare]
  );

  const boardSquares = useMemo(() => {
    const ranks = orientation === 'w' ? [...RANKS].reverse() : [...RANKS];
    const files = orientation === 'w' ? [...FILES] : [...FILES].reverse();
    const list: Array<{ square: string; isLight: boolean; row: number; col: number }> = [];
    for (let rIdx = 0; rIdx < 8; rIdx++) {
      for (let fIdx = 0; fIdx < 8; fIdx++) {
        const file = files[fIdx];
        const rank = ranks[rIdx];
        const fileNum = file.charCodeAt(0) - 97;
        const rankNum = Number(rank) - 1;
        const isLight = (fileNum + rankNum) % 2 === 1;
        list.push({ square: `${file}${rank}`, isLight, row: rIdx, col: fIdx });
      }
    }
    return list;
  }, [orientation]);

  const secondsDisplay = Math.ceil(timeLeftMs / 1000);
  const progressPct = Math.max(0, Math.min(100, (timeLeftMs / (ROUND_SECONDS * 1000)) * 100));
  const accuracy = attempts > 0 ? Math.round((score / attempts) * 100) : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-3 lg:gap-4 lg:h-full lg:overflow-hidden items-start">
      {/* Left: Interactive coordinate board */}
      <div
        ref={containerRef}
        className="flex flex-col items-center justify-center w-full lg:h-full min-h-0 gap-2"
      >
        {/* Mobile/top prompt bar during playing */}
        <div
          style={{ width: `${boardSize}px` }}
          className="max-w-full flex items-center justify-between gap-2 px-0.5"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Crosshair className="w-4 h-4 text-[#81B64C] shrink-0" strokeWidth={2} />
            <span className="text-[13.5px] font-bold text-[#FFFFFF] truncate">
              {phase === 'playing'
                ? 'Найдите поле:'
                : phase === 'ended'
                  ? 'Раунд завершён'
                  : 'Тренажёр координат'}
            </span>
            {phase === 'playing' && (
              <span className="font-mono text-[18px] font-bold text-[#81B64C] tabular-nums leading-none">
                {targetSquare}
              </span>
            )}
          </div>

          <div
            className={`flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 font-mono text-[14px] font-bold tabular-nums shrink-0 ${
              phase === 'playing' && secondsDisplay <= 5
                ? 'bg-[#CA3431] text-white'
                : phase === 'playing'
                  ? 'bg-[#FFFFFF] text-[#262421]'
                  : 'bg-[#262421] border border-[#3C3A37] text-[#BABABA]'
            }`}
          >
            <Clock className="w-3.5 h-3.5 opacity-75" strokeWidth={1.9} />
            {phase === 'idle' ? ROUND_SECONDS : secondsDisplay}с
          </div>
        </div>

        {/* 8x8 Board */}
        <div
          style={{ width: `${boardSize}px`, height: `${boardSize}px` }}
          className="relative grid grid-cols-8 grid-rows-8 rounded-[6px] overflow-hidden border border-[#3C3A37] shadow-[0_8px_28px_rgba(0,0,0,0.4)] select-none shrink-0"
        >
          {boardSquares.map(({ square, isLight, row, col }) => {
            const isFlashed = flash?.square === square;
            const flashBg =
              isFlashed && flash.kind === 'correct'
                ? 'rgba(129, 182, 76, 0.78)'
                : isFlashed && flash.kind === 'wrong'
                  ? 'rgba(202, 52, 49, 0.78)'
                  : undefined;
            const showRankLabel = phase !== 'playing' && col === 0;
            const showFileLabel = phase !== 'playing' && row === 7;
            const labelColor = isLight ? activeTheme.dark : activeTheme.light;

            return (
              <button
                key={square}
                type="button"
                onClick={() => handleSquarePress(square)}
                aria-label={phase === 'playing' ? 'Клетка доски' : square}
                style={{
                  backgroundColor: isLight ? activeTheme.light : activeTheme.dark,
                  touchAction: 'manipulation',
                }}
                className={`relative w-full h-full focus:outline-none ${
                  phase === 'playing'
                    ? 'cursor-pointer active:brightness-95'
                    : 'cursor-default'
                }`}
              >
                {flashBg && (
                  <span
                    className="pointer-events-none absolute inset-0"
                    style={{ backgroundColor: flashBg }}
                  />
                )}
                {showRankLabel && (
                  <span
                    style={{ color: labelColor }}
                    className="pointer-events-none absolute top-[2px] left-[3px] text-[10px] sm:text-[11px] font-bold leading-none opacity-90"
                  >
                    {square[1]}
                  </span>
                )}
                {showFileLabel && (
                  <span
                    style={{ color: labelColor }}
                    className="pointer-events-none absolute bottom-[2px] right-[3px] text-[10px] sm:text-[11px] font-bold leading-none opacity-90"
                  >
                    {square[0]}
                  </span>
                )}
              </button>
            );
          })}

          {/* Centered live target watermark during play */}
          {phase === 'playing' && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="rounded-[12px] bg-[#262421]/78 backdrop-blur-[1px] border border-[#FFFFFF]/15 px-5 py-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.45)]">
                <span className="font-mono text-[40px] sm:text-[52px] font-bold tracking-wider text-[#FFFFFF] leading-none">
                  {targetSquare}
                </span>
              </div>
            </div>
          )}

          {/* Idle start overlay */}
          {phase === 'idle' && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/45 p-4">
              <div className="rounded-[12px] bg-[#262421]/95 border border-[#3C3A37] p-5 text-center space-y-3 shadow-[0_14px_36px_rgba(0,0,0,0.6)] max-w-[270px] w-full">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-[10px] bg-[#81B64C]/20 border border-[#81B64C]/60 text-[#81B64C]">
                  <Crosshair className="w-5 h-5" strokeWidth={2} />
                </div>
                <div className="space-y-1">
                  <h2 className="text-[18px] font-bold text-[#FFFFFF]">Координаты</h2>
                  <p className="text-[12.5px] text-[#BABABA]">
                    Нажимайте на названное поле. У вас {ROUND_SECONDS} секунд.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => startRound()}
                  className="btn-chess-primary flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[8px] text-[15px] font-bold cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" strokeWidth={2} />
                  Начать
                </button>
              </div>
            </div>
          )}

          {/* End overlay */}
          {phase === 'ended' && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/55 p-4">
              <div className="rounded-[12px] bg-[#262421]/95 border border-[#81B64C]/60 p-5 text-center space-y-3 shadow-[0_14px_36px_rgba(0,0,0,0.65)] max-w-[280px] w-full animate-badge-pop">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#81B64C]/20 border border-[#81B64C]/60 text-[#81B64C]">
                  <Trophy className="w-5 h-5" strokeWidth={2} />
                </div>
                <div className="space-y-0.5">
                  {isNewRecord && score > 0 && (
                    <span className="inline-block mb-1 rounded-[5px] bg-[#F59E0B]/20 px-2 py-0.5 text-[11px] font-bold text-[#F59E0B]">
                      Новый рекорд!
                    </span>
                  )}
                  <div className="font-mono text-[38px] font-bold text-[#FFFFFF] leading-none tabular-nums">
                    {score}
                  </div>
                  <p className="text-[12.5px] text-[#BABABA] font-mono tabular-nums pt-1">
                    Точность: {attempts > 0 ? `${accuracy}%` : '—'} · Рекорд: {currentRecord}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => startRound()}
                  className="btn-chess-primary flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[8px] text-[15px] font-bold cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" strokeWidth={2} />
                  Играть снова
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Thin timer progress bar */}
        <div
          style={{ width: `${boardSize}px` }}
          className="max-w-full h-1.5 rounded-full bg-[#262421] overflow-hidden shrink-0"
        >
          <div
            style={{ width: `${phase === 'idle' ? 100 : progressPct}%` }}
            className={`h-full transition-[width] duration-75 ${
              phase === 'playing' && secondsDisplay <= 5 ? 'bg-[#CA3431]' : 'bg-[#81B64C]'
            }`}
          />
        </div>
      </div>

      {/* Right panel: Score, Record, Side selector, History */}
      <aside className="kn-panel flex flex-col lg:h-full lg:max-h-full lg:overflow-hidden min-h-0">
        <div className="p-4 flex flex-col gap-4 flex-1 min-h-0 overflow-y-auto">
          <div className="pb-3 border-b border-[#3C3A37]">
            <h1 className="text-[19px] font-bold tracking-tight text-[#FFFFFF] leading-tight">
              Координаты
            </h1>
            <p className="text-[12.5px] text-[#BABABA] mt-1">
              Быстрый тренажёр зрения доски: {ROUND_SECONDS} секунд на максимум верных кликов.
            </p>
          </div>

          {/* Score & Record */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="kn-subcard p-3">
              <span className="block text-[11.5px] font-semibold text-[#BABABA]">Счёт</span>
              <span className="mt-1 block font-mono text-[28px] font-bold text-[#FFFFFF] leading-none tabular-nums">
                {score}
              </span>
            </div>
            <div className="kn-subcard p-3">
              <span className="flex items-center gap-1 text-[11.5px] font-semibold text-[#BABABA]">
                <Trophy className="w-3.5 h-3.5 text-[#F59E0B]" strokeWidth={1.9} />
                Рекорд
              </span>
              <span className="mt-1 block font-mono text-[28px] font-bold text-[#F59E0B] leading-none tabular-nums">
                {currentRecord}
              </span>
            </div>
          </div>

          {/* Board side selector */}
          <div className="space-y-2">
            <span className="block text-[13px] font-semibold text-[#FFFFFF]">Сторона доски</span>
            <div className="grid grid-cols-3 gap-1.5">
              {([
                { id: 'w', label: 'Белые', icon: <PawnDotIcon color="w" /> },
                { id: 'random', label: 'Случайно', icon: <Shuffle className="w-3.5 h-3.5" strokeWidth={1.8} /> },
                { id: 'b', label: 'Чёрные', icon: <PawnDotIcon color="b" /> },
              ] as const).map((opt) => {
                const active = sideChoice === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={phase === 'playing'}
                    onClick={() => handleSelectSide(opt.id)}
                    className={`flex items-center justify-center gap-1.5 h-[40px] px-2 rounded-[8px] text-[12.5px] font-semibold transition-colors whitespace-nowrap disabled:opacity-50 cursor-pointer ${
                      active
                        ? 'bg-[#363430] text-[#FFFFFF] ring-1 ring-inset ring-[#81B64C]'
                        : 'btn-chess-secondary text-[#BABABA] hover:text-[#FFFFFF]'
                    }`}
                  >
                    {opt.icon}
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Recent answers */}
          {history.length > 0 && (
            <div className="space-y-2">
              <span className="block text-[12px] font-semibold text-[#BABABA]">
                Последние ответы
              </span>
              <div className="flex flex-wrap gap-1.5">
                {history.map((item, idx) => (
                  <span
                    key={`${item.square}-${idx}`}
                    className={`inline-flex items-center gap-1 rounded-[6px] px-2 py-1 font-mono text-[12px] font-bold border ${
                      item.ok
                        ? 'bg-[#81B64C]/15 border-[#81B64C]/45 text-[#9AD15C]'
                        : 'bg-[#CA3431]/15 border-[#CA3431]/45 text-[#F07A77]'
                    }`}
                  >
                    {item.ok ? (
                      <Check className="w-3 h-3" strokeWidth={2.5} />
                    ) : (
                      <X className="w-3 h-3" strokeWidth={2.5} />
                    )}
                    {item.square}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Start / Restart button */}
          <button
            type="button"
            onClick={() => startRound()}
            className="btn-chess-primary mt-auto flex items-center justify-center gap-2 w-full rounded-[8px] font-bold text-[15px] h-[48px] cursor-pointer"
          >
            {phase === 'playing' ? (
              <>
                <RotateCcw className="w-4 h-4" strokeWidth={2} />
                Начать заново
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" strokeWidth={2} />
                {phase === 'ended' ? 'Играть снова' : 'Старт (30 сек)'}
              </>
            )}
          </button>
        </div>
      </aside>
    </div>
  );
};
