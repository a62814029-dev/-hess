import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import type { Arrow } from 'react-chessboard';
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Castle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Compass,
  Crown,
  Flag,
  Flame,
  Footprints,
  HelpCircle,
  Layers,
  Lock,
  Map as MapIcon,
  Repeat,
  RotateCcw,
  Scale,
  Search,
  Shield,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Split,
  Swords,
  Target,
  Trophy,
  Wind,
  Zap,
} from 'lucide-react';
import type {
  DifficultyLevel,
  LessonBranch,
  LessonDefinition,
  PieceColor,
  SacrificeLesson,
  UserProgressStore,
} from '../types/chess';
import {
  LESSONS_CATALOG,
  SACRIFICE_CHECKLIST,
  SACRIFICE_LESSONS,
} from '../data/lessonsData';
import {
  MIDDLEGAME_LESSONS,
  type MiddlegameLessonSpec,
} from '../data/middlegameData';
import {
  ENDGAME_LESSONS,
  type EndgameLessonSpec,
} from '../data/endgameData';
import { InteractiveBoard } from './InteractiveBoard';
import { MiddlegameLessonPlayer } from './MiddlegameLessonPlayer';
import { EndgameLessonPlayer } from './EndgameLessonPlayer';
import { useBoardSize } from '../hooks/useBoardSize';
import { analysisEngine } from '../engine/analysisEngine';
import { formatEval } from '../engine/classification';
import { callGemini } from '../utils/aiExplain';
import { chessSounds } from '../utils/sounds';

interface StudyModeProps {
  progress: UserProgressStore;
  onStudyColorChange: (color: PieceColor) => void;
  onUpdateLesson: (
    lessonId: string,
    patch: {
      completed?: boolean;
      quizPassed?: boolean;
      bestQuizAccuracy?: number;
      completedBranchKey?: string;
    }
  ) => void;
  onCompleteSacrifice: (sacrificeId: string) => void;
  onRecordStudyAttempt: (
    section: 'middlegame' | 'endgame',
    result: {
      lessonId: string;
      topicId: string;
      topicLabel: string;
      correct: number;
      total: number;
      accuracy: number;
      passed: boolean;
    }
  ) => void;
  onLessonViewportLockChange?: (locked: boolean) => void;
}

type SectionTab = 'openings' | 'middlegame' | 'endgame';
type OpeningsSubTab = 'openings' | 'sacrifices';
type DifficultyFilter = 'Все' | 'Новичок' | 'Средний' | 'Продвинутый';

function difficultyMeta(diff: DifficultyLevel): { label: string; color: string } {
  if (diff === 'beginner') return { label: 'Новичок', color: '#96BC4B' };
  if (diff === 'intermediate') return { label: 'Средний', color: '#F7C631' };
  return { label: 'Продвинутый', color: '#E58F2A' };
}

function MiddlegameIcon({ name, className }: { name: MiddlegameLessonSpec['iconName']; className?: string }) {
  switch (name) {
    case 'compass':
      return <Compass className={className} strokeWidth={1.75} />;
    case 'map':
      return <MapIcon className={className} strokeWidth={1.75} />;
    case 'zap':
      return <Zap className={className} strokeWidth={1.75} />;
    case 'flame':
      return <Flame className={className} strokeWidth={1.75} />;
    case 'layers':
      return <Layers className={className} strokeWidth={1.75} />;
    case 'repeat':
      return <Repeat className={className} strokeWidth={1.75} />;
    case 'wind':
      return <Wind className={className} strokeWidth={1.75} />;
    case 'shield':
      return <Shield className={className} strokeWidth={1.75} />;
  }
}

function EndgameIcon({ name, className }: { name: EndgameLessonSpec['iconName']; className?: string }) {
  switch (name) {
    case 'crown':
      return <Crown className={className} strokeWidth={1.75} />;
    case 'castle':
      return <Castle className={className} strokeWidth={1.75} />;
    case 'footprints':
      return <Footprints className={className} strokeWidth={1.75} />;
    case 'arrowUpRight':
      return <ArrowUpRight className={className} strokeWidth={1.75} />;
    case 'shieldCheck':
      return <ShieldCheck className={className} strokeWidth={1.75} />;
    case 'swords':
      return <Swords className={className} strokeWidth={1.75} />;
    case 'sparkles':
      return <Sparkles className={className} strokeWidth={1.75} />;
    case 'scale':
      return <Scale className={className} strokeWidth={1.75} />;
    case 'split':
      return <Split className={className} strokeWidth={1.75} />;
    case 'flag':
      return <Flag className={className} strokeWidth={1.75} />;
  }
}

function calcLessonProgressPct(
  lesson: LessonDefinition,
  color: PieceColor,
  progress: UserProgressStore
): number {
  const entry = progress.lessons[lesson.id];
  if (!entry) return 0;
  const completedBranches = entry.completedBranches ?? {};
  const doneCount = lesson.branches.filter(
    (b) => completedBranches[`${b.id}:${color}`]
  ).length;
  if (doneCount > 0) {
    return Math.min(100, Math.round((doneCount / lesson.branches.length) * 100));
  }
  if (entry.quizPassed) return 100;
  if (entry.completed && lesson.playerColor === color) return 100;
  return 0;
}

export const StudyMode: React.FC<StudyModeProps> = ({
  progress,
  onStudyColorChange,
  onUpdateLesson,
  onCompleteSacrifice,
  onRecordStudyAttempt,
  onLessonViewportLockChange,
}) => {
  const selectedColor: PieceColor = progress.preferredStudyColor;
  const [sectionTab, setSectionTab] = useState<SectionTab>('openings');
  const [openingsSubTab, setOpeningsSubTab] = useState<OpeningsSubTab>('openings');
  const [searchQuery, setSearchQuery] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyFilter>('Все');

  const [activeMiddlegameLesson, setActiveMiddlegameLesson] =
    useState<MiddlegameLessonSpec | null>(null);
  const [activeEndgameLesson, setActiveEndgameLesson] =
    useState<EndgameLessonSpec | null>(null);
  const [catalogNotice, setCatalogNotice] = useState<string | null>(null);

  const [activeLesson, setActiveLesson] = useState<LessonDefinition | null>(null);
  const [activeColor, setActiveColor] = useState<PieceColor>(selectedColor);
  const [activeBranchIdx, setActiveBranchIdx] = useState<number>(0);
  const [lessonMode, setLessonMode] = useState<'learn' | 'quiz'>('learn');

  const [activeSacrifice, setActiveSacrifice] = useState<SacrificeLesson | null>(null);
  const [sacStepIdx, setSacStepIdx] = useState(0);
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});

  useEffect(() => {
    onLessonViewportLockChange?.(Boolean(activeMiddlegameLesson || activeEndgameLesson));
    return () => {
      onLessonViewportLockChange?.(false);
    };
  }, [activeMiddlegameLesson, activeEndgameLesson, onLessonViewportLockChange]);

  // Interactive lesson state
  const gameRef = useRef<Chess>(new Chess());
  const [fen, setFen] = useState(new Chess().fen());
  const [plyIndex, setPlyIndex] = useState(0); // next expected ply (0-based into movesSan)
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'neutral' | 'correct' | 'mistake' | 'done';
    title: string;
    text: string;
  } | null>(null);
  const [mistakeArrow, setMistakeArrow] = useState<Arrow[]>([]);
  const [mistakeCount, setMistakeCount] = useState(0);
  const [botPlaying, setBotPlaying] = useState(false);

  // AI explanation state (on-demand only)
  const [aiExplanation, setAiExplanation] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [lastExplainContext, setLastExplainContext] = useState<{
    mode: 'lesson' | 'lesson_mistake';
    fenBefore: string;
    moveSan: string;
    expectedSan?: string;
    noteIdea?: string;
  } | null>(null);

  const sessionRef = useRef(0);
  const { containerRef, boardSize } = useBoardSize({
    reservedVerticalPx: 112,
    mobileReservedVerticalPx: 250,
    minSize: 220,
    maxSize: 700,
  });

  const activeBranch: LessonBranch | null = activeLesson
    ? activeLesson.branches[activeBranchIdx] ?? activeLesson.branches[0] ?? null
    : null;

  const getMoveNote = useCallback(
    (branch: LessonBranch, ply: number, color: PieceColor) => {
      if (color === 'b' && branch.blackMoveNotes?.[ply]) {
        return branch.blackMoveNotes[ply];
      }
      return branch.moveNotes[ply];
    },
    []
  );

  const finishLesson = useCallback(
    (lesson: LessonDefinition, branch: LessonBranch, color: PieceColor, mode: 'learn' | 'quiz', mistakes: number) => {
      chessSounds.success();
      const playerMovesTotal = branch.movesSan.filter(
        (_, i) => (i % 2 === 0 ? 'w' : 'b') === color
      ).length;
      const accuracy = Math.max(
        0,
        Math.round(((playerMovesTotal - Math.min(playerMovesTotal, mistakes)) / Math.max(1, playerMovesTotal)) * 100)
      );
      const branchKey = `${branch.id}:${color}`;

      if (mode === 'quiz') {
        const passed = mistakes <= 1;
        onUpdateLesson(lesson.id, {
          completed: true,
          quizPassed: passed,
          bestQuizAccuracy: accuracy,
          completedBranchKey: branchKey,
        });
        setFeedback({
          type: 'done',
          title: passed ? 'Мини-тест пройден' : 'Тест завершён',
          text: `Ветка «${branch.name}». Точность: ${accuracy}%. Ошибок: ${mistakes}.`,
        });
      } else {
        onUpdateLesson(lesson.id, {
          completed: true,
          completedBranchKey: branchKey,
        });
        setFeedback({
          type: 'done',
          title: 'Ветка пройдена',
          text:
            lesson.branches.length > 1
              ? 'Выберите другой ответ соперника выше или закрепите линию в мини-тесте.'
              : 'Теперь можно пройти мини-тест без подсказок.',
        });
      }
    },
    [onUpdateLesson]
  );

  const playOpponentIfNeeded = useCallback(
    (
      lesson: LessonDefinition,
      branch: LessonBranch,
      color: PieceColor,
      nextPly: number,
      sessionId: number,
      mode: 'learn' | 'quiz',
      mistakes: number
    ) => {
      if (nextPly >= branch.movesSan.length) return;
      const g = gameRef.current;
      if (g.turn() === color) return;

      setBotPlaying(true);
      window.setTimeout(() => {
        if (sessionId !== sessionRef.current) return;
        try {
          const san = branch.movesSan[nextPly];
          const moved = g.move(san);
          if (!moved) return;
          if (moved.san.includes('+') || moved.san.includes('#')) chessSounds.check();
          else if (moved.flags.includes('k') || moved.flags.includes('q')) chessSounds.castle();
          else if (moved.captured) chessSounds.capture();
          else chessSounds.move();

          setFen(g.fen());
          setLastMove({ from: moved.from, to: moved.to });
          const afterPly = nextPly + 1;
          setPlyIndex(afterPly);
          setMistakeArrow([]);

          if (afterPly >= branch.movesSan.length) {
            finishLesson(lesson, branch, color, mode, mistakes);
          }
        } finally {
          if (sessionId === sessionRef.current) setBotPlaying(false);
        }
      }, 460);
    },
    [finishLesson]
  );

  const startLesson = useCallback(
    (
      lesson: LessonDefinition,
      color: PieceColor,
      mode: 'learn' | 'quiz' = 'learn',
      branchIdx = 0
    ) => {
      const sid = ++sessionRef.current;
      const safeIdx = Math.max(0, Math.min(lesson.branches.length - 1, branchIdx));
      const branch = lesson.branches[safeIdx];
      gameRef.current = new Chess();

      setActiveSacrifice(null);
      setActiveLesson(lesson);
      setActiveColor(color);
      setActiveBranchIdx(safeIdx);
      setLessonMode(mode);
      setFen(gameRef.current.fen());
      setPlyIndex(0);
      setLastMove(null);
      setMistakeArrow([]);
      setMistakeCount(0);
      setAiExplanation('');
      setAiError('');
      setLastExplainContext(null);
      setBotPlaying(false);

      setFeedback({
        type: 'neutral',
        title: mode === 'quiz' ? 'Мини-тест без подсказок' : branch.name,
        text:
          mode === 'quiz'
            ? `Повторите ветку за ${color === 'w' ? 'белых' : 'чёрных'} самостоятельно.`
            : color === 'b'
            ? 'Робот делает первый ход за белых — повторяйте правильные ответы за чёрных.'
            : 'Сделайте ход по уроку — я покажу его главную идею.',
      });

      if (color === 'b') {
        playOpponentIfNeeded(lesson, branch, color, 0, sid, mode, 0);
      }
    },
    [playOpponentIfNeeded]
  );

  const handleRandomBranch = () => {
    if (!activeLesson || activeLesson.branches.length <= 1) return;
    const candidates = activeLesson.branches
      .map((_, i) => i)
      .filter((i) => i !== activeBranchIdx);
    const pick = candidates[Math.floor(Math.random() * candidates.length)] ?? 0;
    startLesson(activeLesson, activeColor, lessonMode, pick);
  };

  // Hint arrow for learn mode
  const expectedMoveArrow = useMemo((): Arrow[] => {
    if (!activeLesson || !activeBranch || lessonMode === 'quiz' || botPlaying) return [];
    if (plyIndex >= activeBranch.movesSan.length) return [];
    if (gameRef.current.turn() !== activeColor) return [];
    if (mistakeArrow.length > 0) return mistakeArrow;

    try {
      const temp = new Chess(fen);
      const legal = temp.move(activeBranch.movesSan[plyIndex]);
      if (legal) {
        return [{ startSquare: legal.from, endSquare: legal.to, color: 'rgba(129, 182, 76, 0.8)' }];
      }
    } catch {
      // ignore
    }
    return [];
  }, [activeLesson, activeBranch, activeColor, lessonMode, botPlaying, plyIndex, mistakeArrow, fen]);

  const fetchLessonGemini = async (opts: {
    mode: 'lesson' | 'lesson_mistake';
    lesson: LessonDefinition;
    branch: LessonBranch;
    color: PieceColor;
    fenBefore: string;
    moveSan: string;
    expectedSan?: string;
    noteIdea?: string;
  }) => {
    setAiLoading(true);
    setAiError('');
    try {
      const res = await analysisEngine
        .analyzePosition(opts.fenBefore, { depth: 9, maxTimeMs: 400, multiPV: 1 })
        .catch(() => null);
      const lines = res?.lines ?? [];
      const gem = await callGemini({
        mode: opts.mode,
        fen: opts.fenBefore,
        moveSan: opts.moveSan,
        turnColor: opts.color,
        evalBefore: lines[0] ? formatEval(lines[0].score) : '0.0',
        bestMoveSan: lines[0]?.bestMoveSan || opts.expectedSan,
        bestLines: lines,
        lessonTitle: `${opts.lesson.title} — ${opts.branch.name}`,
        lessonIdea: opts.noteIdea,
        expectedMoveSan: opts.expectedSan,
      });
      setAiExplanation(gem.text);
      if (gem.notice) {
        setAiError(`${gem.notice} Показано пояснение по Stockfish.`);
      }
    } finally {
      setAiLoading(false);
    }
  };

  const handleLessonMove = ({ from, to, promotion }: { from: string; to: string; promotion?: string }): boolean => {
    if (!activeLesson || !activeBranch || botPlaying) return false;
    if (plyIndex >= activeBranch.movesSan.length) return false;
    const g = gameRef.current;
    if (g.turn() !== activeColor) return false;

    const fenBefore = g.fen();
    const expectedSan = activeBranch.movesSan[plyIndex];

    const test = new Chess(fenBefore);
    let attempted = null;
    try {
      attempted = test.move({ from, to, promotion: promotion ?? 'q' });
    } catch {
      return false;
    }
    if (!attempted) return false;

    if (attempted.san === expectedSan) {
      const moved = g.move({ from, to, promotion: promotion ?? 'q' });
      if (!moved) return false;

      if (moved.san.includes('+') || moved.san.includes('#')) chessSounds.check();
      else if (moved.flags.includes('k') || moved.flags.includes('q')) chessSounds.castle();
      else if (moved.captured) chessSounds.capture();
      else chessSounds.move();

      const note = getMoveNote(activeBranch, plyIndex, activeColor);
      const nextPly = plyIndex + 1;

      setFen(g.fen());
      setLastMove({ from: moved.from, to: moved.to });
      setPlyIndex(nextPly);
      setMistakeArrow([]);
      setAiExplanation('');
      setAiError('');

      if (lessonMode === 'learn') {
        setFeedback({
          type: 'correct',
          title: note ? `Верно. ${note.title}` : `Верно: ${moved.san}`,
          text: note?.idea || 'Точный ход по теоретической линии.',
        });
        setLastExplainContext({
          mode: 'lesson',
          fenBefore,
          moveSan: moved.san,
          expectedSan,
          noteIdea: note?.idea,
        });
      } else {
        setFeedback({
          type: 'correct',
          title: `Верно: ${moved.san}`,
          text: 'Продолжайте по линии.',
        });
        setLastExplainContext(null);
      }

      if (nextPly >= activeBranch.movesSan.length) {
        finishLesson(activeLesson, activeBranch, activeColor, lessonMode, mistakeCount);
      } else {
        playOpponentIfNeeded(
          activeLesson,
          activeBranch,
          activeColor,
          nextPly,
          sessionRef.current,
          lessonMode,
          mistakeCount
        );
      }
      return true;
    } else {
      chessSounds.error();
      const nextMistakes = mistakeCount + 1;
      setMistakeCount(nextMistakes);

      const expectedObj = new Chess(fenBefore);
      try {
        const exp = expectedObj.move(expectedSan);
        if (exp) {
          setMistakeArrow([
            { startSquare: from, endSquare: to, color: 'rgba(202, 52, 49, 0.85)' },
            { startSquare: exp.from, endSquare: exp.to, color: 'rgba(129, 182, 76, 0.95)' },
          ]);
        }
      } catch {
        // ignore
      }

      setFeedback({
        type: 'mistake',
        title: `Попробуйте ещё раз (не ${attempted.san})`,
        text: `В этой позиции лучше ход ${expectedSan}. Зелёная стрелка показывает правильное продолжение.`,
      });
      setLastExplainContext({
        mode: 'lesson_mistake',
        fenBefore,
        moveSan: attempted.san,
        expectedSan,
      });

      return false;
    }
  };

  const currentSacrificeStep = activeSacrifice ? activeSacrifice.steps[sacStepIdx] : null;

  const handleExplainSacrifice = async () => {
    if (!activeSacrifice || !currentSacrificeStep) return;
    setAiLoading(true);
    setAiError('');
    try {
      const res = await analysisEngine
        .analyzePosition(currentSacrificeStep.fen, { depth: 10, maxTimeMs: 450, multiPV: 1 })
        .catch(() => null);
      const lines = res?.lines ?? [];
      const gem = await callGemini({
        mode: 'sacrifice',
        fen: currentSacrificeStep.fen,
        moveSan: currentSacrificeStep.moveSan,
        turnColor: activeSacrifice.playerColor,
        evalBefore: lines[0] ? formatEval(lines[0].score) : '0.0',
        bestLines: lines,
        sacrificeTitle: activeSacrifice.title,
        question: `${currentSacrificeStep.title}. ${currentSacrificeStep.whyGood || ''}`,
      });
      setAiExplanation(gem.text);
      if (gem.notice) {
        setAiError(`${gem.notice} Показан разбор Stockfish.`);
      }
    } finally {
      setAiLoading(false);
    }
  };

  // ───────── VIEW: ACTIVE MIDDLEGAME LESSON ─────────
  if (activeMiddlegameLesson) {
    return (
      <MiddlegameLessonPlayer
        lesson={activeMiddlegameLesson}
        onExit={() => setActiveMiddlegameLesson(null)}
        onCompleteAttempt={(res) => onRecordStudyAttempt('middlegame', res)}
      />
    );
  }

  // ───────── VIEW: ACTIVE ENDGAME LESSON ─────────
  if (activeEndgameLesson) {
    return (
      <EndgameLessonPlayer
        lesson={activeEndgameLesson}
        onExit={() => setActiveEndgameLesson(null)}
        onCompleteAttempt={(res) => onRecordStudyAttempt('endgame', res)}
      />
    );
  }

  // ───────── VIEW: ACTIVE OPENING LESSON ─────────
  if (activeLesson && activeBranch) {
    const doneMoves = Math.min(plyIndex, activeBranch.movesSan.length);
    const pct = Math.round((doneMoves / Math.max(1, activeBranch.movesSan.length)) * 100);
    const branchCompletedMap = progress.lessons[activeLesson.id]?.completedBranches ?? {};

    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <button
            type="button"
            onClick={() => {
              sessionRef.current++;
              setActiveLesson(null);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#BABABA] hover:text-[#FFFFFF] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
            К урокам
          </button>

          <div className="flex items-center gap-2 flex-wrap">
            {activeLesson.playableColors.length === 2 && (
              <div className="flex items-center gap-1 p-0.5 rounded-[5px] bg-[#262421] border border-[#3C3A37]">
                {(['w', 'b'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => startLesson(activeLesson, c, lessonMode, activeBranchIdx)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                      activeColor === c ? 'bg-[#3C3A37] text-[#FFFFFF]' : 'text-[#BABABA] hover:text-[#FFFFFF]'
                    }`}
                  >
                    <Circle
                      className={`w-2.5 h-2.5 ${
                        c === 'w' ? 'fill-[#FFFFFF] text-[#FFFFFF]' : 'fill-[#262421] text-[#BABABA]'
                      }`}
                      strokeWidth={1.75}
                    />
                    {c === 'w' ? 'Белые' : 'Чёрные'}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-1 p-0.5 rounded-[5px] bg-[#262421] border border-[#3C3A37]">
              <button
                type="button"
                onClick={() => startLesson(activeLesson, activeColor, 'learn', activeBranchIdx)}
                className={`px-2.5 py-1 rounded-[4px] text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  lessonMode === 'learn' ? 'bg-[#81B64C] text-[#FFFFFF]' : 'text-[#BABABA] hover:text-[#FFFFFF]'
                }`}
              >
                Обучение
              </button>
              <button
                type="button"
                onClick={() => startLesson(activeLesson, activeColor, 'quiz', activeBranchIdx)}
                className={`px-2.5 py-1 rounded-[4px] text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  lessonMode === 'quiz' ? 'bg-[#81B64C] text-[#FFFFFF]' : 'text-[#BABABA] hover:text-[#FFFFFF]'
                }`}
              >
                Мини-тест
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-4 items-start">
          <div ref={containerRef} className="flex justify-center w-full">
            <InteractiveBoard
              boardId="study-board"
              fen={fen}
              orientation={activeColor}
              size={boardSize}
              lastMove={lastMove}
              arrows={lessonMode === 'learn' ? expectedMoveArrow : mistakeArrow}
              canMoveColor={botPlaying || plyIndex >= activeBranch.movesSan.length ? 'none' : activeColor}
              onUserMove={handleLessonMove}
            />
          </div>

          <aside className="rounded-[6px] bg-[#262421] border border-[#3C3A37] p-3 space-y-3">
            <div>
              <div className="flex items-center gap-2 text-[11px] text-[#BABABA] flex-wrap">
                <span className="font-mono">{activeBranch.eco || activeLesson.eco}</span>
                <span aria-hidden="true">·</span>
                <span>{activeLesson.difficulty}</span>
                <span aria-hidden="true">·</span>
                <span>{activeColor === 'w' ? 'За белых' : 'За чёрных'}</span>
              </div>
              <h2 className="mt-1 text-[18px] font-bold text-[#FFFFFF]">{activeLesson.title}</h2>
              <div className="mt-0.5 text-xs font-semibold text-[#81B64C]">
                {activeBranch.name}
              </div>
            </div>

            {/* Branch selector */}
            {activeLesson.branches.length > 1 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-[#BABABA]">
                  <span className="font-bold">Ответ соперника</span>
                  <button
                    type="button"
                    onClick={handleRandomBranch}
                    className="inline-flex items-center gap-1 text-[#81B64C] hover:text-[#90C35B] font-bold cursor-pointer"
                  >
                    <Shuffle className="w-3 h-3" strokeWidth={1.75} />
                    Случайный
                  </button>
                </div>
                <div className="space-y-1">
                  {activeLesson.branches.map((b, idx) => {
                    const isSelected = idx === activeBranchIdx;
                    const isDone = Boolean(branchCompletedMap[`${b.id}:${activeColor}`]);
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => startLesson(activeLesson, activeColor, lessonMode, idx)}
                        className={`w-full text-left flex items-center justify-between gap-2 rounded-[5px] px-2.5 py-1.5 text-xs border transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#81B64C]/18 border-[#81B64C] text-[#FFFFFF] font-bold'
                            : 'bg-[#312E2B] border-[#3C3A37] text-[#BABABA] hover:text-[#FFFFFF]'
                        }`}
                      >
                        <span className="truncate">{b.name}</span>
                        {isDone && <CheckCircle2 className="w-3.5 h-3.5 text-[#81B64C] shrink-0" strokeWidth={1.75} />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Progress bar */}
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] font-mono tabular-nums text-[#BABABA]">
                <span>Прогресс ветки</span>
                <span>{pct}% · ошибок: {mistakeCount}</span>
              </div>
              <div className="h-1.5 w-full rounded-[2px] bg-[#312E2B] overflow-hidden">
                <div
                  className="h-full bg-[#81B64C] transition-all duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>

            {/* Feedback card */}
            {feedback && (
              <div
                className={`rounded-[5px] p-2.5 border animate-fade-slide ${
                  feedback.type === 'correct' || feedback.type === 'done'
                    ? 'bg-[#81B64C]/15 border-[#81B64C]/55'
                    : feedback.type === 'mistake'
                    ? 'bg-[#CA3431]/15 border-[#CA3431]/55'
                    : 'bg-[#312E2B] border-[#3C3A37]'
                }`}
              >
                <div className="text-[13px] font-bold text-[#FFFFFF]">{feedback.title}</div>
                <p className="mt-1 text-xs leading-relaxed text-[#FFFFFF]/90">{feedback.text}</p>

                {aiLoading && (
                  <p className="mt-2 pt-2 border-t border-[#3C3A37] text-xs text-[#BABABA]">
                    Готовлю пояснение…
                  </p>
                )}
                {aiExplanation && (
                  <p className="mt-2 pt-2 border-t border-[#3C3A37] text-xs leading-relaxed text-[#FFFFFF]">
                    {aiExplanation}
                  </p>
                )}
                {aiError && <p className="mt-1.5 text-[11px] text-[#F7C631]">{aiError}</p>}

                {lastExplainContext && (!aiExplanation || Boolean(aiError)) && (
                  <button
                    type="button"
                    onClick={() =>
                      void fetchLessonGemini({
                        ...lastExplainContext,
                        lesson: activeLesson,
                        branch: activeBranch,
                        color: activeColor,
                      })
                    }
                    disabled={aiLoading}
                    className="btn-chess-secondary mt-2 inline-flex items-center gap-1.5 rounded-[5px] px-2.5 py-1 text-xs font-bold disabled:opacity-50 cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5 text-[#BABABA]" strokeWidth={1.75} />
                    {aiLoading ? 'Объясняю…' : aiError ? 'Повторить через ИИ' : 'Почему этот ход?'}
                  </button>
                )}
              </div>
            )}

            {/* Next move hint strip (only learn mode) */}
            {lessonMode === 'learn' && plyIndex < activeBranch.movesSan.length && gameRef.current.turn() === activeColor && (
              <div className="flex items-center justify-between rounded-[5px] bg-[#312E2B] border border-[#3C3A37] px-3 py-2">
                <span className="text-xs text-[#BABABA]">Ожидаемый ход</span>
                <span className="font-mono text-sm font-bold text-[#81B64C]">
                  {activeBranch.movesSan[plyIndex]}
                </span>
              </div>
            )}

            {/* Key ideas */}
            <div className="space-y-1">
              <div className="text-xs font-bold text-[#FFFFFF]">Ключевые идеи</div>
              <ul className="space-y-1 text-xs leading-snug text-[#BABABA] list-disc pl-4">
                {activeLesson.keyIdeas.map((idea) => (
                  <li key={idea}>{idea}</li>
                ))}
              </ul>
            </div>

            {/* Action buttons */}
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => startLesson(activeLesson, activeColor, lessonMode, activeBranchIdx)}
                className="btn-chess-secondary flex items-center justify-center gap-1.5 rounded-[6px] py-2 px-3 text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                Сначала
              </button>
              <button
                type="button"
                onClick={() =>
                  startLesson(
                    activeLesson,
                    activeColor,
                    lessonMode === 'learn' ? 'quiz' : 'learn',
                    activeBranchIdx
                  )
                }
                className="btn-chess-primary flex items-center justify-center gap-1.5 rounded-[6px] py-2 px-3 text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                <Target className="w-3.5 h-3.5" strokeWidth={1.75} />
                {lessonMode === 'learn' ? 'Пройти тест' : 'В обучение'}
              </button>
            </div>
          </aside>
        </div>
      </div>
    );
  }

  // ───────── VIEW: ACTIVE SACRIFICE LESSON ─────────
  if (activeSacrifice && currentSacrificeStep) {
    const isLast = sacStepIdx === activeSacrifice.steps.length - 1;
    return (
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => {
            setActiveSacrifice(null);
            setAiExplanation('');
            setAiError('');
          }}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#BABABA] hover:text-[#FFFFFF] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
          К жертвам фигур
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-4 items-start">
          <div ref={containerRef} className="flex justify-center w-full">
            <InteractiveBoard
              boardId="sacrifice-board"
              fen={currentSacrificeStep.fen}
              orientation={activeSacrifice.playerColor}
              size={boardSize}
              lastMove={
                currentSacrificeStep.from && currentSacrificeStep.to
                  ? { from: currentSacrificeStep.from, to: currentSacrificeStep.to }
                  : null
              }
              arrows={currentSacrificeStep.arrows ?? []}
              canMoveColor="none"
            />
          </div>

          <aside className="rounded-[6px] bg-[#262421] border border-[#3C3A37] p-3 space-y-3">
            <div>
              <div className="text-[11px] text-[#BABABA]">
                <span className="text-[#26C2A3] font-bold">{activeSacrifice.categoryLabel}</span>
                {' · '}
                {activeSacrifice.playerColor === 'w' ? 'За белых' : 'За чёрных'}
                {' · '}
                Шаг {sacStepIdx + 1} из {activeSacrifice.steps.length}
              </div>
              <h2 className="mt-1 text-[18px] font-bold text-[#FFFFFF]">{activeSacrifice.title}</h2>
            </div>

            <div className="rounded-[5px] bg-[#312E2B] border border-[#3C3A37] p-3 space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-bold text-[#FFFFFF]">{currentSacrificeStep.title}</h3>
                {currentSacrificeStep.moveSan && (
                  <span className="font-mono text-sm font-bold text-[#26C2A3]">
                    {currentSacrificeStep.moveSan}
                  </span>
                )}
              </div>
              <p className="text-xs leading-relaxed text-[#FFFFFF]/90">
                {currentSacrificeStep.description}
              </p>

              <div className="space-y-1.5 pt-2 border-t border-[#3C3A37] text-xs">
                {currentSacrificeStep.whatWeGive && (
                  <div>
                    <span className="font-bold text-[#FF7769]">Что отдаём: </span>
                    <span className="text-[#FFFFFF]/85">{currentSacrificeStep.whatWeGive}</span>
                  </div>
                )}
                {currentSacrificeStep.whatWeGet && (
                  <div>
                    <span className="font-bold text-[#81B64C]">Что получаем взамен: </span>
                    <span className="text-[#FFFFFF]/85">{currentSacrificeStep.whatWeGet}</span>
                  </div>
                )}
                {currentSacrificeStep.whyGood && (
                  <div>
                    <span className="font-bold text-[#F7C631]">Почему выгодно: </span>
                    <span className="text-[#FFFFFF]/85">{currentSacrificeStep.whyGood}</span>
                  </div>
                )}
              </div>
            </div>

            {aiExplanation && (
              <div className="rounded-[5px] bg-[#312E2B] border border-[#3C3A37] p-2.5 text-xs leading-relaxed text-[#FFFFFF]">
                {aiExplanation}
              </div>
            )}
            {aiError && <p className="text-[11px] text-[#F7C631]">{aiError}</p>}

            <button
              type="button"
              onClick={handleExplainSacrifice}
              disabled={aiLoading}
              className="btn-chess-secondary flex items-center justify-center gap-1.5 w-full rounded-[6px] py-2 text-xs font-bold disabled:opacity-50 cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5 text-[#BABABA]" strokeWidth={1.75} />
              {aiLoading ? 'Готовлю пояснение…' : aiError ? 'Повторить через ИИ' : 'Спросить подробнее'}
            </button>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setSacStepIdx((i) => Math.max(0, i - 1));
                  setAiExplanation('');
                  setAiError('');
                }}
                disabled={sacStepIdx === 0}
                className="btn-chess-secondary flex items-center gap-1 rounded-[6px] py-2 px-3 text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
                Назад
              </button>

              {isLast ? (
                <button
                  type="button"
                  onClick={() => {
                    onCompleteSacrifice(activeSacrifice.id);
                    chessSounds.success();
                    setActiveSacrifice(null);
                  }}
                  className="btn-chess-primary flex items-center gap-1.5 rounded-[6px] py-2 px-3.5 text-xs font-bold cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                  Завершить
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSacStepIdx((i) => Math.min(activeSacrifice.steps.length - 1, i + 1));
                    setAiExplanation('');
                    setAiError('');
                  }}
                  className="btn-chess-primary flex items-center gap-1 rounded-[6px] py-2 px-3.5 text-xs font-bold cursor-pointer"
                >
                  Дальше
                  <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
                </button>
              )}
            </div>
          </aside>
        </div>
      </div>
    );
  }

  // ───────── VIEW: CATALOG ─────────
  const openingsForColor = LESSONS_CATALOG.filter((l) =>
    l.playableColors.includes(selectedColor)
  );
  const filteredOpenings = openingsForColor.filter((l) => {
    const matchDiff = difficultyFilter === 'Все' || l.difficulty === difficultyFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchSearch =
      !q ||
      l.title.toLowerCase().includes(q) ||
      l.eco.toLowerCase().includes(q) ||
      l.shortIdea.toLowerCase().includes(q);
    return matchDiff && matchSearch;
  });

  const sacrificesForColor = SACRIFICE_LESSONS.filter((s) => s.playerColor === selectedColor);
  const checkedCount = Object.values(checkedItems).filter(Boolean).length;

  const weakTopics = Object.values(progress.topicStats ?? {})
    .map((t) => ({
      ...t,
      computedAccuracy: t.attempts > 0 ? Math.round((t.correct / t.attempts) * 100) : 0,
    }))
    .filter((t) => t.attempts > 0 && t.computedAccuracy < 75);
  const streakDays = progress.dailyStreak?.currentStreak ?? 0;

  const handleOpenTopicForReview = (topicId: string) => {
    const mgMatch = MIDDLEGAME_LESSONS.find((l) => l.topicId === topicId && l.isInteractive);
    if (mgMatch) {
      setSectionTab('middlegame');
      setActiveMiddlegameLesson(mgMatch);
      return;
    }
    const egMatch = ENDGAME_LESSONS.find((l) => l.topicId === topicId && l.isInteractive);
    if (egMatch) {
      setSectionTab('endgame');
      setActiveEndgameLesson(egMatch);
      return;
    }
    setSectionTab('endgame');
  };

  return (
    <div className="space-y-4">
      {/* Header + 3 Main Section Tabs + Side Switcher */}
      <div className="flex flex-col gap-3 pb-3 border-b border-[#3C3A37]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <h1 className="text-[20px] font-bold text-[#FFFFFF]">Учёба</h1>
            <p className="mt-0.5 text-xs text-[#BABABA]">
              Дебюты, реальные партии миттельшпиля и ключевые эндшпили.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Daily streak badge */}
            <div className="inline-flex items-center gap-1.5 rounded-[5px] bg-[#262421] border border-[#3C3A37] px-2.5 py-1.5 text-xs">
              <Flame
                className={`w-3.5 h-3.5 ${streakDays > 0 ? 'text-[#E58F2A]' : 'text-[#BABABA]'}`}
                strokeWidth={1.75}
              />
              <span className="text-[#BABABA]">Серия:</span>
              <span className="font-mono font-bold text-[#FFFFFF]">{streakDays} дн.</span>
            </div>

            {sectionTab === 'openings' && (
              <div
                role="group"
                aria-label="Выбор стороны"
                className="inline-flex items-center gap-1 p-1 rounded-[6px] bg-[#262421] border border-[#3C3A37]"
              >
                <button
                  type="button"
                  onClick={() => onStudyColorChange('w')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    selectedColor === 'w'
                      ? 'bg-[#81B64C] text-[#FFFFFF]'
                      : 'text-[#BABABA] hover:text-[#FFFFFF]'
                  }`}
                >
                  <Circle
                    className="w-2.5 h-2.5 fill-[#FFFFFF] text-[#FFFFFF]"
                    strokeWidth={1.75}
                  />
                  Белые
                </button>
                <button
                  type="button"
                  onClick={() => onStudyColorChange('b')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    selectedColor === 'b'
                      ? 'bg-[#81B64C] text-[#FFFFFF]'
                      : 'text-[#BABABA] hover:text-[#FFFFFF]'
                  }`}
                >
                  <Circle
                    className={`w-2.5 h-2.5 ${
                      selectedColor === 'b'
                        ? 'fill-[#262421] text-[#FFFFFF]'
                        : 'fill-[#262421] text-[#BABABA]'
                    }`}
                    strokeWidth={1.75}
                  />
                  Чёрные
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 3 Top Section Tabs: Дебюты | Миттельшпиль | Эндшпиль */}
        <div
          role="tablist"
          aria-label="Разделы обучения"
          className="grid grid-cols-3 gap-1 p-1 rounded-[6px] bg-[#262421] border border-[#3C3A37]"
        >
          {(
            [
              { id: 'openings', label: 'Дебюты' },
              { id: 'middlegame', label: 'Миттельшпиль' },
              { id: 'endgame', label: 'Эндшпиль' },
            ] as const
          ).map((item) => {
            const active = sectionTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setSectionTab(item.id);
                  setCatalogNotice(null);
                }}
                className={`rounded-[5px] py-2 px-2 text-xs sm:text-[13px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#81B64C] text-[#FFFFFF]'
                    : 'text-[#BABABA] hover:text-[#FFFFFF] hover:bg-[#312E2B]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Weak topics strip (if any topics < 75%) */}
      {weakTopics.length > 0 && (
        <div className="rounded-[6px] bg-[#262421] border border-[#F7C631]/40 px-3 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="space-y-0.5">
            <div className="text-xs font-bold text-[#F7C631]">Слабые темы (точность &lt; 75%)</div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#FFFFFF]">
              {weakTopics.map((wt) => (
                <span
                  key={wt.topicId}
                  className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#312E2B] border border-[#3C3A37] px-2 py-0.5"
                >
                  <span>{wt.topicLabel}</span>
                  <span className="font-mono font-bold text-[#FF7769]">{wt.computedAccuracy}%</span>
                </span>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleOpenTopicForReview(weakTopics[0].topicId)}
            className="btn-chess-primary shrink-0 rounded-[5px] px-3 py-1.5 text-xs font-bold cursor-pointer self-start sm:self-auto"
          >
            Повторить
          </button>
        </div>
      )}

      {catalogNotice && (
        <div className="rounded-[6px] bg-[#262421] border border-[#81B64C]/50 px-3 py-2 flex items-center justify-between gap-2 text-xs text-[#FFFFFF] animate-fade-slide">
          <span>{catalogNotice}</span>
          <button
            type="button"
            onClick={() => setCatalogNotice(null)}
            className="text-[#BABABA] hover:text-[#FFFFFF] font-bold cursor-pointer"
          >
            Скрыть
          </button>
        </div>
      )}

      {/* ───────── SECTION 2: MIDDLEGAME ───────── */}
      {sectionTab === 'middlegame' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs text-[#BABABA]">
            <span>Следующий урок открывается при прохождении предыдущего от 70% и выше.</span>
            <span className="font-mono shrink-0">
              {MIDDLEGAME_LESSONS.filter((l) => progress.middlegameLessons?.[l.id]?.completed).length}/
              {MIDDLEGAME_LESSONS.length}
            </span>
          </div>

          <div className="space-y-1.5">
            {MIDDLEGAME_LESSONS.map((lesson, idx) => {
              const entry = progress.middlegameLessons?.[lesson.id];
              const pct = entry?.bestAccuracy ?? 0;
              const prevEntry =
                idx > 0 ? progress.middlegameLessons?.[MIDDLEGAME_LESSONS[idx - 1].id] : null;
              const unlockedByScore = idx === 0 || Boolean(prevEntry && prevEntry.bestAccuracy >= 70);
              const isLocked = !progress.unlockAllLessons && !unlockedByScore;
              const diff = difficultyMeta(lesson.difficulty);

              return (
                <div
                  key={lesson.id}
                  onClick={() => {
                    if (isLocked) {
                      setCatalogNotice(
                        `Урок «${lesson.title}» заблокирован. Пройдите предыдущий урок на 70% и выше (или включите «Открыть все уроки» в Настройках).`
                      );
                      return;
                    }
                    setCatalogNotice(null);
                    setActiveMiddlegameLesson(lesson);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      if (!isLocked) {
                        setActiveMiddlegameLesson(lesson);
                      }
                    }
                  }}
                  className={`rounded-[6px] border px-3.5 py-3 flex flex-col sm:flex-row sm:items-center gap-3 transition-colors cursor-pointer ${
                    isLocked
                      ? 'bg-[#262421]/65 border-[#3C3A37]/70 opacity-75 hover:opacity-90'
                      : 'bg-[#262421] hover:bg-[#2E2C29] border-[#3C3A37]'
                  }`}
                >
                  {/* Icon */}
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[6px] border border-[#3C3A37] bg-[#312E2B]"
                    style={{
                      color: isLocked
                        ? '#7B7872'
                        : entry?.completed
                          ? '#F7C631'
                          : '#81B64C',
                    }}
                  >
                    {isLocked ? (
                      <Lock className="w-5 h-5" strokeWidth={1.75} />
                    ) : entry?.completed ? (
                      <Trophy className="w-6 h-6" strokeWidth={1.75} />
                    ) : (
                      <MiddlegameIcon name={lesson.iconName} className="w-6 h-6" />
                    )}
                  </div>

                  {/* Middle: Title + difficulty + progress */}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 min-w-0 flex-wrap">
                        <span className="font-mono text-[11px] font-bold text-[#BABABA]">
                          #{lesson.order}
                        </span>
                        <h3 className="text-[15px] font-bold text-[#FFFFFF] truncate">
                          {lesson.title}
                        </h3>
                        <span style={{ color: diff.color }} className="text-[11px] font-bold">
                          {diff.label}
                        </span>
                        <span className="text-[11px] text-[#BABABA]">
                          · ~{lesson.estimatedMinutes} мин
                        </span>
                        {lesson.trainerLabel && (
                          <span className="text-[11px] font-semibold text-[#81B64C]">
                            · {lesson.trainerLabel}
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[11px] font-bold tabular-nums text-[#BABABA] shrink-0">
                        {pct}%
                      </span>
                    </div>

                    <p className="text-xs text-[#BABABA] truncate">{lesson.subtitle}</p>

                    <div className="h-1.5 w-full rounded-[2px] bg-[#312E2B] overflow-hidden">
                      <div
                        className="h-full bg-[#81B64C] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {/* Action CTA */}
                  <div className="shrink-0 sm:pl-2">
                    {isLocked ? (
                      <span className="inline-flex items-center gap-1 rounded-[5px] bg-[#312E2B] border border-[#3C3A37] px-2.5 py-1.5 text-xs font-bold text-[#BABABA]">
                        <Lock className="w-3.5 h-3.5" strokeWidth={1.75} />
                        Закрыто
                      </span>
                    ) : (
                      <span className="btn-chess-primary inline-flex items-center gap-1 rounded-[5px] px-3 py-1.5 text-xs font-bold">
                        {entry?.completed ? 'Повторить' : 'Начать'}
                        <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ───────── SECTION 3: ENDGAME ───────── */}
      {sectionTab === 'endgame' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs text-[#BABABA]">
            <span>Следующий урок открывается при прохождении предыдущего от 70% и выше.</span>
            <span className="font-mono shrink-0">
              {ENDGAME_LESSONS.filter((l) => progress.endgameLessons?.[l.id]?.completed).length}/
              {ENDGAME_LESSONS.length}
            </span>
          </div>

          <div className="space-y-1.5">
            {ENDGAME_LESSONS.map((lesson, idx) => {
              const entry = progress.endgameLessons?.[lesson.id];
              const pct = entry?.bestAccuracy ?? 0;
              const prevEntry =
                idx > 0 ? progress.endgameLessons?.[ENDGAME_LESSONS[idx - 1].id] : null;
              const unlockedByScore = idx === 0 || Boolean(prevEntry && prevEntry.bestAccuracy >= 70);
              const isLocked = !progress.unlockAllLessons && !unlockedByScore;
              const diff = difficultyMeta(lesson.difficulty);

              return (
                <div
                  key={lesson.id}
                  onClick={() => {
                    if (isLocked) {
                      setCatalogNotice(
                        `Эндшпиль «${lesson.title}» откроется после прохождения предыдущей темы на 70% и выше (или включите «Открыть все уроки» в Настройках).`
                      );
                      return;
                    }
                    if (!lesson.isInteractive) {
                      setCatalogNotice(`Урок «${lesson.title}» скоро будет доступен.`);
                      return;
                    }
                    setCatalogNotice(null);
                    setActiveEndgameLesson(lesson);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      if (!isLocked && lesson.isInteractive) {
                        setActiveEndgameLesson(lesson);
                      }
                    }
                  }}
                  className={`rounded-[6px] border px-3.5 py-3 flex flex-col sm:flex-row sm:items-center gap-3 transition-colors cursor-pointer ${
                    isLocked
                      ? 'bg-[#262421]/65 border-[#3C3A37]/70 opacity-75 hover:opacity-90'
                      : 'bg-[#262421] hover:bg-[#2E2C29] border-[#3C3A37]'
                  }`}
                >
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[6px] border border-[#3C3A37] bg-[#312E2B]"
                    style={{
                      color: isLocked ? '#7B7872' : entry?.completed ? '#F7C631' : '#81B64C',
                    }}
                  >
                    {isLocked ? (
                      <Lock className="w-5 h-5" strokeWidth={1.75} />
                    ) : entry?.completed ? (
                      <Trophy className="w-6 h-6" strokeWidth={1.75} />
                    ) : (
                      <EndgameIcon name={lesson.iconName} className="w-6 h-6" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 min-w-0 flex-wrap">
                        <span className="font-mono text-[11px] font-bold text-[#BABABA]">
                          #{lesson.order}
                        </span>
                        <h3 className="text-[15px] font-bold text-[#FFFFFF] truncate">
                          {lesson.title}
                        </h3>
                        <span style={{ color: diff.color }} className="text-[11px] font-bold">
                          {diff.label}
                        </span>
                        <span className="text-[11px] text-[#BABABA]">
                          · Цель: {lesson.targetOutcome === 'win' ? 'победа' : 'ничья'}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] font-bold tabular-nums text-[#BABABA] shrink-0">
                        {pct}%
                      </span>
                    </div>

                    <p className="text-xs text-[#BABABA] truncate">{lesson.subtitle}</p>

                    <div className="h-1.5 w-full rounded-[2px] bg-[#312E2B] overflow-hidden">
                      <div
                        className="h-full bg-[#81B64C] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="shrink-0 sm:pl-2">
                    {isLocked ? (
                      <span className="inline-flex items-center gap-1 rounded-[5px] bg-[#312E2B] border border-[#3C3A37] px-2.5 py-1.5 text-xs font-bold text-[#BABABA]">
                        <Lock className="w-3.5 h-3.5" strokeWidth={1.75} />
                        Закрыто
                      </span>
                    ) : !lesson.isInteractive ? (
                      <span className="btn-chess-secondary inline-flex items-center gap-1 rounded-[5px] px-3 py-1.5 text-xs font-bold">
                        Скоро
                      </span>
                    ) : (
                      <span className="btn-chess-primary inline-flex items-center gap-1 rounded-[5px] px-3 py-1.5 text-xs font-bold">
                        {entry?.completed ? 'Повторить' : 'Начать'}
                        <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ───────── SECTION 1: OPENINGS & SACRIFICES ───────── */}
      {sectionTab === 'openings' && (
        <>
          {/* Sub-Tabs + Search + Difficulty Filter */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            <div className="inline-flex items-center gap-1 p-0.5 rounded-[5px] bg-[#262421] border border-[#3C3A37] self-start">
              <button
                type="button"
                onClick={() => setOpeningsSubTab('openings')}
                className={`px-3 py-1.5 rounded-[4px] text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  openingsSubTab === 'openings'
                    ? 'bg-[#3C3A37] text-[#FFFFFF]'
                    : 'text-[#BABABA] hover:text-[#FFFFFF]'
                }`}
              >
                Дебюты и гамбиты ({openingsForColor.length})
              </button>
              <button
                type="button"
                onClick={() => setOpeningsSubTab('sacrifices')}
                className={`px-3 py-1.5 rounded-[4px] text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  openingsSubTab === 'sacrifices'
                    ? 'bg-[#3C3A37] text-[#FFFFFF]'
                    : 'text-[#BABABA] hover:text-[#FFFFFF]'
                }`}
              >
                Жертвы фигур ({sacrificesForColor.length})
              </button>
            </div>

            {openingsSubTab === 'openings' && (
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <div className="relative">
                  <Search
                    className="w-3.5 h-3.5 text-[#BABABA] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    strokeWidth={1.75}
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Поиск по названию…"
                    className="w-full sm:w-[200px] rounded-[5px] bg-[#262421] border border-[#3C3A37] pl-8 pr-2.5 py-1.5 text-xs text-[#FFFFFF] placeholder:text-[#BABABA]/60 focus:outline-none focus:border-[#81B64C]"
                  />
                </div>

                <div className="inline-flex items-center gap-0.5 p-0.5 rounded-[5px] bg-[#262421] border border-[#3C3A37] self-start">
                  {(['Все', 'Новичок', 'Средний', 'Продвинутый'] as const).map((diff) => (
                    <button
                      key={diff}
                      type="button"
                      onClick={() => setDifficultyFilter(diff)}
                      className={`px-2 py-1 rounded-[4px] text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                        difficultyFilter === diff
                          ? 'bg-[#81B64C] text-[#FFFFFF]'
                          : 'text-[#BABABA] hover:text-[#FFFFFF]'
                      }`}
                    >
                      {diff}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {openingsSubTab === 'sacrifices' ? (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_310px] gap-4 items-start">
          <div className="space-y-2">
            <div className="text-xs font-bold text-[#BABABA]">
              {selectedColor === 'w' ? 'Жертвы фигур за белых' : 'Жертвы фигур за чёрных'}
            </div>
            <div className="space-y-1.5">
              {sacrificesForColor.map((sac) => {
                const done = Boolean(progress.sacrificesCompleted[sac.id]);
                return (
                  <button
                    key={sac.id}
                    type="button"
                    onClick={() => {
                      setActiveSacrifice(sac);
                      setSacStepIdx(0);
                      setAiExplanation('');
                      setAiError('');
                    }}
                    className="w-full text-left rounded-[6px] bg-[#262421] hover:bg-[#2F2D29] border border-[#3C3A37] p-3 transition-colors flex items-center gap-3.5 cursor-pointer"
                  >
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[6px] bg-[#312E2B] border border-[#3C3A37] text-[#26C2A3]">
                      <Target className="w-5 h-5" strokeWidth={1.75} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-[11px]">
                        <span className="text-[#26C2A3] font-bold">{sac.categoryLabel}</span>
                        {done && <span className="text-[#81B64C] font-bold">Изучено</span>}
                      </div>
                      <h3 className="text-[15px] font-bold text-[#FFFFFF] truncate">{sac.title}</h3>
                      <p className="text-xs text-[#BABABA] truncate">{sac.summary}</p>
                    </div>
                    <div className="hidden sm:flex items-center gap-1 text-xs font-bold text-[#81B64C] shrink-0">
                      <span>{sac.steps.length} шага</span>
                      <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Checklist */}
          <aside className="rounded-[6px] bg-[#262421] border border-[#3C3A37] p-3 space-y-2.5">
            <div>
              <div className="flex items-center gap-2 text-[#FFFFFF]">
                <ShieldCheck className="w-4 h-4 text-[#81B64C]" strokeWidth={1.75} />
                <h3 className="text-[14px] font-bold">Чек-лист перед жертвой</h3>
              </div>
              <p className="mt-0.5 text-[11px] text-[#BABABA] tabular-nums">
                Отмечено: {checkedCount} / {SACRIFICE_CHECKLIST.length}
              </p>
            </div>

            <div className="space-y-1.5">
              {SACRIFICE_CHECKLIST.map((item) => {
                const checked = Boolean(checkedItems[item.id]);
                return (
                  <label
                    key={item.id}
                    className="flex items-start gap-2 rounded-[5px] bg-[#312E2B] border border-[#3C3A37] p-2 cursor-pointer hover:border-[#4E4B47] transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setCheckedItems((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                      }
                      className="mt-0.5 h-3.5 w-3.5 accent-[#81B64C] rounded-[2px] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#FFFFFF]">{item.title}</div>
                      <div className="mt-0.5 text-[11px] leading-snug text-[#BABABA]">
                        {item.detail}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>

            {checkedCount >= 4 && (
              <p className="rounded-[5px] bg-[#81B64C]/15 border border-[#81B64C]/50 px-2.5 py-2 text-xs text-[#FFFFFF]">
                Большинство условий выполнено. Перепроверьте конкретный расчёт вариантов.
              </p>
            )}
          </aside>
        </div>
      ) : filteredOpenings.length === 0 ? (
        <div className="rounded-[6px] bg-[#262421] border border-[#3C3A37] p-8 text-center space-y-1.5">
          <p className="text-[15px] font-bold text-[#FFFFFF]">Дебюты не найдены</p>
          <p className="text-xs text-[#BABABA]">Измените запрос или сбросьте фильтр сложности.</p>
        </div>
      ) : (
        /* Vertical list of large clickable rows (chess.com Lessons style) */
        <div className="space-y-1.5">
          {filteredOpenings.map((lesson) => {
            const pct = calcLessonProgressPct(lesson, selectedColor, progress);
            const isDual = lesson.playableColors.length === 2;
            const diffColor =
              lesson.difficulty === 'Новичок'
                ? '#96BC4B'
                : lesson.difficulty === 'Средний'
                ? '#F7C631'
                : '#E58F2A';

            return (
              <div
                key={lesson.id}
                onClick={() => startLesson(lesson, isDual ? selectedColor : selectedColor, 'learn', 0)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    startLesson(lesson, selectedColor, 'learn', 0);
                  }
                }}
                className="rounded-[6px] bg-[#262421] hover:bg-[#2E2C29] border border-[#3C3A37] px-3.5 py-3 flex flex-col sm:flex-row sm:items-center gap-3 transition-colors cursor-pointer"
              >
                {/* Left icon badge */}
                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[6px] border border-[#3C3A37] bg-[#312E2B]"
                  style={{ color: pct === 100 ? '#F7C631' : '#81B64C' }}
                >
                  {pct === 100 ? (
                    <Trophy className="w-6 h-6" strokeWidth={1.75} />
                  ) : (
                    <BookOpen className="w-6 h-6" strokeWidth={1.75} />
                  )}
                </div>

                {/* Middle: Title, meta, short idea, progress bar */}
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 min-w-0 flex-wrap">
                      <h3 className="text-[15px] font-bold text-[#FFFFFF] truncate">
                        {lesson.title}
                      </h3>
                      <span className="font-mono text-[11px] font-semibold text-[#BABABA]">
                        {lesson.eco}
                      </span>
                      <span style={{ color: diffColor }} className="text-[11px] font-bold">
                        {lesson.difficulty}
                      </span>
                      <span className="text-[11px] text-[#BABABA]">
                        · {lesson.branches.length} вет.
                      </span>
                    </div>
                    <span className="font-mono text-[11px] font-bold tabular-nums text-[#BABABA] shrink-0">
                      {pct}%
                    </span>
                  </div>

                  <p className="text-xs text-[#BABABA] truncate" title={lesson.shortIdea}>
                    {lesson.shortIdea}
                  </p>

                  <div className="h-1.5 w-full rounded-[2px] bg-[#312E2B] overflow-hidden">
                    <div
                      className="h-full bg-[#81B64C] transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/* Right: Compact tactile actions */}
                <div
                  className="flex items-center gap-1.5 shrink-0 sm:pl-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  {isDual ? (
                    <>
                      <button
                        type="button"
                        onClick={() => startLesson(lesson, 'w', 'learn', 0)}
                        className="btn-chess-primary rounded-[5px] py-1.5 px-3 text-xs font-bold whitespace-nowrap cursor-pointer"
                      >
                        Белые
                      </button>
                      <button
                        type="button"
                        onClick={() => startLesson(lesson, 'b', 'learn', 0)}
                        className="btn-chess-secondary rounded-[5px] py-1.5 px-3 text-xs font-bold whitespace-nowrap cursor-pointer"
                      >
                        Чёрные
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => startLesson(lesson, selectedColor, 'learn', 0)}
                        className="btn-chess-primary rounded-[5px] py-1.5 px-3 text-xs font-bold whitespace-nowrap cursor-pointer"
                      >
                        Урок
                      </button>
                      <button
                        type="button"
                        onClick={() => startLesson(lesson, selectedColor, 'quiz', 0)}
                        className="btn-chess-secondary rounded-[5px] py-1.5 px-3 text-xs font-bold whitespace-nowrap cursor-pointer"
                      >
                        Тест
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
        </>
      )}
    </div>
  );
};
