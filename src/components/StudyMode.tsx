import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
  Map as MapIcon,
  Play,
  Repeat,
  RotateCcw,
  Scale,
  Search,
  Shield,
  ShieldCheck,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Split,
  Swords,
  Target,
  Trophy,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import type {
  LessonBranch,
  LessonDefinition,
  PieceColor,
  SacrificeLesson,
  UserProgressStore,
} from '../types/chess';
import {
  LESSONS_CATALOG,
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
import { KnProgressBar } from './ui/Primitives';
import { StreakWidget } from './StreakWidget';
import { OpeningMiniBoard } from './OpeningMiniBoard';
import { SacrificeMiniBoard } from './SacrificeMiniBoard';
import { StudyPath, type PathLessonItem, type PathSectionSpec } from './StudyPath';
import {
  AchievementsCard,
  CoachTipCard,
  ContinueLessonCard,
  DailyGoalCard,
  DailyPuzzleCard,
  StudyMobileSummaryBar,
  WeakTopicsCard,
  getWeakTopicsList,
  type ContinueLessonInfo,
} from './StudySideWidgets';
import {
  computeUnlockedAchievements,
  incrementLessonsCompletedToday,
  loadStudyHubState,
  markChestOpened,
  markDailyPuzzleSolved,
  saveStudyHubState,
  type StudyHubState,
} from '../utils/studyHubStorage';
import { ChessMascot } from './ChessMascot';
import { StudyOnboarding } from './StudyOnboarding';
import { useBoardSize } from '../hooks/useBoardSize';
import { useIsMobileViewport } from '../hooks/useIsMobileViewport';
import { analysisEngine } from '../engine/analysisEngine';
import { formatEval } from '../engine/classification';
import { callGemini } from '../utils/aiExplain';
import { chessSounds } from '../utils/sounds';

const MIDDLEGAME_SECTIONS: PathSectionSpec[] = [
  { startIndex: 0, label: 'Основы', color: '#81B64C' },
  { startIndex: 2, label: 'Тактика и атака', color: '#F7C631' },
  { startIndex: 5, label: 'Мастерство', color: '#5C8BB0' },
];

const ENDGAME_SECTIONS: PathSectionSpec[] = [
  { startIndex: 0, label: 'Базовые маты и пешки', color: '#81B64C' },
  { startIndex: 3, label: 'Ладейный эндшпиль', color: '#F7C631' },
  { startIndex: 6, label: 'Сложные окончания', color: '#5C8BB0' },
];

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
  onDismissOnboarding?: () => void;
  mainRef?: React.RefObject<HTMLElement | null>;
}

type SectionTab = 'openings' | 'middlegame' | 'endgame';
type OpeningsSubTab = 'openings' | 'sacrifices';
type DifficultyFilter = 'Все' | 'Новичок' | 'Средний' | 'Продвинутый';

function openingDiffDots(difficulty: LessonDefinition['difficulty']): { filled: number; color: string } {
  if (difficulty === 'Новичок') return { filled: 1, color: '#81B64C' };
  if (difficulty === 'Средний') return { filled: 2, color: '#F7C631' };
  return { filled: 3, color: '#E58F2A' };
}

function SacrificeGoalIcon({ goalType, className }: { goalType: SacrificeLesson['goalType']; className?: string }) {
  switch (goalType) {
    case 'king':
      return <Crown className={className} strokeWidth={1.9} />;
    case 'lines':
      return <ArrowUpRight className={className} strokeWidth={2} />;
    case 'tempo':
      return <Zap className={className} strokeWidth={1.9} />;
    case 'position':
      return <Shield className={className} strokeWidth={1.9} />;
  }
}

function sacrificeGoalLabel(goalType: SacrificeLesson['goalType']): string {
  switch (goalType) {
    case 'king':
      return 'Атака на короля';
    case 'lines':
      return 'Открытые линии';
    case 'tempo':
      return 'Темп и развитие';
    case 'position':
      return 'Позиция';
  }
}

function sacrificeCostStyle(theme: SacrificeLesson['theme']): string {
  switch (theme) {
    case 'king':
      return 'bg-[#6D4339]/55 text-[#F6B7A9] border-[#8F584A]/60';
    case 'tempo':
    case 'lines':
      return 'bg-[#4F6C48]/50 text-[#CFE5B8] border-[#698E5F]/55';
    case 'positional':
      return 'bg-[#4F6270]/55 text-[#C7D9E7] border-[#698294]/60';
  }
}

function PawnGlyph({ color }: { color: PieceColor }) {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
      <circle
        cx="12"
        cy="7"
        r="3.6"
        fill={color === 'w' ? '#FFFFFF' : '#262421'}
        stroke={color === 'w' ? '#262421' : '#FFFFFF'}
        strokeWidth="1.6"
      />
      <path
        d="M8.5 13 C8.5 10.6, 15.5 10.6, 15.5 13 L14.4 17.6 L17.4 20 H6.6 L9.6 17.6 Z"
        fill={color === 'w' ? '#FFFFFF' : '#262421'}
        stroke={color === 'w' ? '#262421' : '#FFFFFF'}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CircularProgressRing({ pct }: { pct: number }) {
  const r = 13;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.min(100, Math.max(0, pct)) / 100) * c;
  return (
    <div
      className="relative flex h-8 w-8 items-center justify-center rounded-full bg-[#262421]/90 backdrop-blur-[2px] border border-[#3C3A37]/80"
      title={`${pct}%`}
      aria-label={`Прогресс ${pct}%`}
    >
      <svg className="h-8 w-8 -rotate-90" viewBox="0 0 32 32">
        <circle cx="16" cy="16" r={r} fill="none" stroke="#3C3A37" strokeWidth="3" />
        <circle
          cx="16"
          cy="16"
          r={r}
          fill="none"
          stroke={pct === 100 ? '#F7C631' : '#81B64C'}
          strokeWidth="3"
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-300 ease-out"
        />
      </svg>
      <span className="absolute font-mono text-[9px] font-bold text-[#FFFFFF] tabular-nums">
        {pct}
      </span>
    </div>
  );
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
  onDismissOnboarding,
  mainRef,
}) => {
  const { isMobile } = useIsMobileViewport();
  const [viewportW, setViewportW] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1280
  );
  useEffect(() => {
    const onResize = () => setViewportW(window.innerWidth);
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const sidePuzzleBoardSize = viewportW > 1280 ? 224 : 186;
  const selectedColor: PieceColor = progress.preferredStudyColor;
  const [sectionTab, setSectionTab] = useState<SectionTab>('openings');
  const [openingsSubTab, setOpeningsSubTab] = useState<OpeningsSubTab>('openings');
  const [searchQuery, setSearchQuery] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyFilter>('Все');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [detailOpening, setDetailOpening] = useState<LessonDefinition | null>(null);
  const [detailOpeningColor, setDetailOpeningColor] = useState<PieceColor>(selectedColor);
  const [detailBranchIdx, setDetailBranchIdx] = useState(0);
  const [mascotCheer, setMascotCheer] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(() => !progress.studyOnboardingDone);
  const [hubState, setHubState] = useState<StudyHubState>(() => loadStudyHubState(progress));

  useEffect(() => {
    setShowOnboarding(!progress.studyOnboardingDone);
  }, [progress.studyOnboardingDone]);

  // Keep achievements and today's completed count in sync with real progress changes
  useEffect(() => {
    setHubState((prev) => {
      const nextAch = computeUnlockedAchievements(progress, prev);
      if (nextAch.length === prev.unlockedAchievements.length) return prev;
      const next: StudyHubState = { ...prev, unlockedAchievements: nextAch };
      saveStudyHubState(next);
      return next;
    });
  }, [progress]);

  const [activeMiddlegameLesson, setActiveMiddlegameLesson] =
    useState<MiddlegameLessonSpec | null>(null);
  const [activeEndgameLesson, setActiveEndgameLesson] =
    useState<EndgameLessonSpec | null>(null);
  const [, setCatalogNotice] = useState<string | null>(null);

  const [activeLesson, setActiveLesson] = useState<LessonDefinition | null>(null);
  const [activeColor, setActiveColor] = useState<PieceColor>(selectedColor);
  const [activeBranchIdx, setActiveBranchIdx] = useState<number>(0);
  const [lessonMode, setLessonMode] = useState<'learn' | 'quiz'>('learn');

  const [activeSacrifice, setActiveSacrifice] = useState<SacrificeLesson | null>(null);
  const [sacStepIdx, setSacStepIdx] = useState(0);
  const [sacMode, setSacMode] = useState<'learn' | 'quiz'>('learn');
  const [sacQuizFeedback, setSacQuizFeedback] = useState<{
    type: 'prompt' | 'correct' | 'mistake';
    text: string;
  } | null>(null);
  const [sacQuizArrows, setSacQuizArrows] = useState<Arrow[]>([]);
  const [detailSacrifice, setDetailSacrifice] = useState<SacrificeLesson | null>(null);

  const savedScrollRef = useRef<{ main: number; win: number } | null>(null);
  const wasLessonOpenRef = useRef(false);
  const isLessonOpenRef = useRef(false);
  const prevSectionTabRef = useRef<SectionTab>(sectionTab);
  const prevOpeningsSubTabRef = useRef<OpeningsSubTab>(openingsSubTab);
  isLessonOpenRef.current = Boolean(
    activeMiddlegameLesson || activeEndgameLesson || activeLesson || activeSacrifice
  );

  const captureScrollBeforeLesson = useCallback(() => {
    if (isLessonOpenRef.current) return;
    savedScrollRef.current = {
      main: mainRef?.current?.scrollTop ?? 0,
      win: window.scrollY || 0,
    };
  }, [mainRef]);

  useLayoutEffect(() => {
    const isLessonOpen = Boolean(
      activeMiddlegameLesson || activeEndgameLesson || activeLesson || activeSacrifice
    );
    const mainEl = mainRef?.current ?? null;

    if (isLessonOpen) {
      if (mainEl) mainEl.scrollTop = 0;
      window.scrollTo(0, 0);
      wasLessonOpenRef.current = true;
      return;
    }

    if (wasLessonOpenRef.current) {
      wasLessonOpenRef.current = false;
      const saved = savedScrollRef.current;
      savedScrollRef.current = null;
      if (mainEl) mainEl.scrollTop = 0;
      window.scrollTo(0, 0);
      if (saved && (saved.main > 0 || saved.win > 0)) {
        const restore = () => {
          if (mainEl) mainEl.scrollTop = saved.main;
          if (saved.win > 0) window.scrollTo(0, saved.win);
        };
        restore();
        const rafId = window.requestAnimationFrame(restore);
        return () => window.cancelAnimationFrame(rafId);
      }
    }
  }, [activeMiddlegameLesson, activeEndgameLesson, activeLesson, activeSacrifice, mainRef]);

  useLayoutEffect(() => {
    if (
      prevSectionTabRef.current !== sectionTab ||
      prevOpeningsSubTabRef.current !== openingsSubTab
    ) {
      prevSectionTabRef.current = sectionTab;
      prevOpeningsSubTabRef.current = openingsSubTab;
      savedScrollRef.current = null;
      if (mainRef?.current) mainRef.current.scrollTop = 0;
      window.scrollTo(0, 0);
    }
  }, [sectionTab, openingsSubTab, mainRef]);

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

      captureScrollBeforeLesson();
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
        setAiError(
          gem.notice === 'Объяснение без ИИ'
            ? gem.notice
            : `${gem.notice} Показано пояснение по Stockfish.`
        );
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

  const startSacrifice = (sac: SacrificeLesson, mode: 'learn' | 'quiz') => {
    captureScrollBeforeLesson();
    setActiveLesson(null);
    setDetailSacrifice(null);
    setActiveSacrifice(sac);
    setSacStepIdx(0);
    setSacMode(mode);
    setAiExplanation('');
    setAiError('');
    setSacQuizArrows([]);
    setSacQuizFeedback(
      mode === 'quiz'
        ? { type: 'prompt', text: 'Найдите сильнейший ход жертвы на доске.' }
        : null
    );
  };

  const handleSacrificeQuizMove = ({
    from,
    to,
    promotion,
  }: {
    from: string;
    to: string;
    promotion?: string;
  }): boolean => {
    if (!activeSacrifice || !currentSacrificeStep || !currentSacrificeStep.moveSan) {
      return false;
    }
    const test = new Chess(currentSacrificeStep.fen);
    let attempted = null;
    try {
      attempted = test.move({ from, to, promotion: promotion ?? 'q' });
    } catch {
      return false;
    }
    if (!attempted) return false;

    if (attempted.san === currentSacrificeStep.moveSan) {
      if (attempted.san.includes('+') || attempted.san.includes('#')) chessSounds.check();
      else if (attempted.captured) chessSounds.capture();
      else chessSounds.move();

      setSacQuizArrows([
        { startSquare: from, endSquare: to, color: 'rgba(129, 182, 76, 0.92)' },
      ]);
      setSacQuizFeedback({
        type: 'correct',
        text: `Верно! ${attempted.san}. ${currentSacrificeStep.whyGood ?? ''}`.trim(),
      });
      return true;
    }

    chessSounds.error();
    const expectedMove = new Chess(currentSacrificeStep.fen);
    try {
      const exp = expectedMove.move(currentSacrificeStep.moveSan);
      if (exp) {
        setSacQuizArrows([
          { startSquare: from, endSquare: to, color: 'rgba(202, 52, 49, 0.82)' },
          { startSquare: exp.from, endSquare: exp.to, color: 'rgba(129, 182, 76, 0.9)' },
        ]);
      }
    } catch {
      setSacQuizArrows([]);
    }
    setSacQuizFeedback({
      type: 'mistake',
      text: `Попробуйте иначе (не ${attempted.san}). Подсказка показана зелёной стрелкой.`,
    });
    return false;
  };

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
        setAiError(
          gem.notice === 'Объяснение без ИИ'
            ? gem.notice
            : `${gem.notice} Показан разбор Stockfish.`
        );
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
        onCompleteAttempt={(res) => {
          onRecordStudyAttempt('middlegame', res);
          if (res.passed || res.accuracy >= 70) {
            setHubState((prev) => incrementLessonsCompletedToday(prev, progress));
          }
        }}
      />
    );
  }

  // ───────── VIEW: ACTIVE ENDGAME LESSON ─────────
  if (activeEndgameLesson) {
    return (
      <EndgameLessonPlayer
        lesson={activeEndgameLesson}
        onExit={() => setActiveEndgameLesson(null)}
        onCompleteAttempt={(res) => {
          onRecordStudyAttempt('endgame', res);
          if (res.passed || res.accuracy >= 70) {
            setHubState((prev) => incrementLessonsCompletedToday(prev, progress));
          }
        }}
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
                {aiError && (
                  <p className={`mt-1.5 text-[11px] ${aiError === 'Объяснение без ИИ' ? 'text-[#9B9892]' : 'text-[#F7C631]'}`}>
                    {aiError}
                  </p>
                )}

                {lastExplainContext && (!aiExplanation || (Boolean(aiError) && aiError !== 'Объяснение без ИИ')) && (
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
    const isQuizStepSolved = sacMode === 'quiz' && sacQuizFeedback?.type === 'correct';
    const boardFenToShow =
      isQuizStepSolved && currentSacrificeStep.moveSan
        ? (() => {
            try {
              const g = new Chess(currentSacrificeStep.fen);
              g.move(currentSacrificeStep.moveSan);
              return g.fen();
            } catch {
              return currentSacrificeStep.fen;
            }
          })()
        : currentSacrificeStep.fen;

    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setActiveSacrifice(null);
              setAiExplanation('');
              setAiError('');
              setSacQuizFeedback(null);
              setSacQuizArrows([]);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#BABABA] hover:text-[#FFFFFF] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
            К жертвам фигур
          </button>

          <div className="flex items-center gap-1 p-0.5 rounded-[6px] bg-[#262421] border border-[#3C3A37]">
            <button
              type="button"
              onClick={() => startSacrifice(activeSacrifice, 'learn')}
              className={`px-2.5 py-1 rounded-[4px] text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                sacMode === 'learn' ? 'bg-[#81B64C] text-[#FFFFFF]' : 'text-[#BABABA] hover:text-[#FFFFFF]'
              }`}
            >
              Обучение
            </button>
            <button
              type="button"
              onClick={() => startSacrifice(activeSacrifice, 'quiz')}
              className={`px-2.5 py-1 rounded-[4px] text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                sacMode === 'quiz' ? 'bg-[#81B64C] text-[#FFFFFF]' : 'text-[#BABABA] hover:text-[#FFFFFF]'
              }`}
            >
              Тест
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-4 items-start">
          <div ref={containerRef} className="flex justify-center w-full">
            <InteractiveBoard
              boardId="sacrifice-board"
              fen={boardFenToShow}
              orientation={activeSacrifice.playerColor}
              size={boardSize}
              lastMove={
                sacMode === 'learn' || isQuizStepSolved
                  ? currentSacrificeStep.from && currentSacrificeStep.to
                    ? { from: currentSacrificeStep.from, to: currentSacrificeStep.to }
                    : null
                  : null
              }
              arrows={sacMode === 'quiz' ? sacQuizArrows : currentSacrificeStep.arrows ?? []}
              canMoveColor={
                sacMode === 'quiz' && !isQuizStepSolved && currentSacrificeStep.moveSan
                  ? activeSacrifice.playerColor
                  : 'none'
              }
              onUserMove={sacMode === 'quiz' ? handleSacrificeQuizMove : undefined}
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

            {sacMode === 'quiz' && sacQuizFeedback && (
              <div
                className={`rounded-[6px] p-2.5 border text-xs leading-relaxed ${
                  sacQuizFeedback.type === 'correct'
                    ? 'bg-[#81B64C]/15 border-[#81B64C]/55 text-[#FFFFFF]'
                    : sacQuizFeedback.type === 'mistake'
                      ? 'bg-[#CA3431]/15 border-[#CA3431]/55 text-[#FFFFFF]'
                      : 'bg-[#312E2B] border-[#3C3A37] text-[#E2E0DC]'
                }`}
              >
                {sacQuizFeedback.text}
              </div>
            )}

            <div className="rounded-[5px] bg-[#312E2B] border border-[#3C3A37] p-3 space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-bold text-[#FFFFFF]">{currentSacrificeStep.title}</h3>
                {currentSacrificeStep.moveSan && (sacMode === 'learn' || isQuizStepSolved) && (
                  <span className="font-mono text-sm font-bold text-[#26C2A3]">
                    {currentSacrificeStep.moveSan}
                  </span>
                )}
              </div>
              <p className="text-xs leading-relaxed text-[#FFFFFF]/90">
                {sacMode === 'quiz' && !isQuizStepSolved
                  ? 'Сделайте правильный ход жертвы прямо на доске.'
                  : currentSacrificeStep.description}
              </p>

              {(sacMode === 'learn' || isQuizStepSolved) && (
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
              )}
            </div>

            {aiExplanation && (
              <div className="rounded-[5px] bg-[#312E2B] border border-[#3C3A37] p-2.5 text-xs leading-relaxed text-[#FFFFFF]">
                {aiExplanation}
              </div>
            )}
            {aiError && (
              <p className={`text-[11px] ${aiError === 'Объяснение без ИИ' ? 'text-[#9B9892]' : 'text-[#F7C631]'}`}>
                {aiError}
              </p>
            )}

            {sacMode === 'learn' && (
              <button
                type="button"
                onClick={handleExplainSacrifice}
                disabled={aiLoading}
                className="btn-chess-secondary flex items-center justify-center gap-1.5 w-full rounded-[6px] py-2 text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5 text-[#BABABA]" strokeWidth={1.75} />
                {aiLoading ? 'Готовлю пояснение…' : aiError ? 'Повторить через ИИ' : 'Спросить подробнее'}
              </button>
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setSacStepIdx((i) => Math.max(0, i - 1));
                  setAiExplanation('');
                  setAiError('');
                  setSacQuizArrows([]);
                  setSacQuizFeedback(
                    sacMode === 'quiz'
                      ? { type: 'prompt', text: 'Найдите сильнейший ход жертвы на доске.' }
                      : null
                  );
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
                    setSacQuizFeedback(null);
                    setSacQuizArrows([]);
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
                    setSacQuizArrows([]);
                    setSacQuizFeedback(
                      sacMode === 'quiz'
                        ? { type: 'prompt', text: 'Найдите следующий ход комбинации.' }
                        : null
                    );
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

  const weakTopics = Object.values(progress.topicStats ?? {})
    .map((t) => ({
      ...t,
      computedAccuracy: t.attempts > 0 ? Math.round((t.correct / t.attempts) * 100) : 0,
    }))
    .filter((t) => t.attempts > 0 && t.computedAccuracy < 75);
  const streakState = progress.dailyStreak ?? {
    currentStreak: 0,
    lastActiveDate: '',
    totalActiveDays: 0,
    bestStreak: 0,
    activeDates: [],
  };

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

  const tabIndex = sectionTab === 'openings' ? 0 : sectionTab === 'middlegame' ? 1 : 2;
  const activeFiltersCount = (searchQuery.trim() ? 1 : 0) + (difficultyFilter !== 'Все' ? 1 : 0);

  const middlegamePathItems: PathLessonItem[] = MIDDLEGAME_LESSONS.map((lesson, idx) => {
    const entry = progress.middlegameLessons?.[lesson.id];
    const prevEntry =
      idx > 0 ? progress.middlegameLessons?.[MIDDLEGAME_LESSONS[idx - 1].id] : null;
    const unlockedByScore = idx === 0 || Boolean(prevEntry && prevEntry.bestAccuracy >= 70);
    return {
      id: lesson.id,
      order: lesson.order,
      title: lesson.title,
      description: lesson.subtitle,
      difficulty: lesson.difficulty,
      estimatedMinutes: lesson.estimatedMinutes,
      trainerLabel: lesson.trainerLabel,
      bestAccuracy: entry?.bestAccuracy ?? 0,
      completed: Boolean(entry?.completed),
      unlocked: Boolean(progress.unlockAllLessons || unlockedByScore),
      isInteractive: lesson.isInteractive,
      icon: <MiddlegameIcon name={lesson.iconName} className="w-7 h-7" />,
    };
  });

  const endgamePathItems: PathLessonItem[] = ENDGAME_LESSONS.map((lesson, idx) => {
    const entry = progress.endgameLessons?.[lesson.id];
    const prevEntry = idx > 0 ? progress.endgameLessons?.[ENDGAME_LESSONS[idx - 1].id] : null;
    const unlockedByScore = idx === 0 || Boolean(prevEntry && prevEntry.bestAccuracy >= 70);
    return {
      id: lesson.id,
      order: lesson.order,
      title: lesson.title,
      description: lesson.subtitle,
      difficulty: lesson.difficulty,
      estimatedMinutes: 5,
      trainerLabel: lesson.targetOutcome === 'win' ? 'Победа' : 'Ничья',
      bestAccuracy: entry?.bestAccuracy ?? 0,
      completed: Boolean(entry?.completed),
      unlocked: Boolean(progress.unlockAllLessons || unlockedByScore),
      isInteractive: lesson.isInteractive,
      icon: <EndgameIcon name={lesson.iconName} className="w-7 h-7" />,
    };
  });

  const weakTopicsList = getWeakTopicsList(progress);

  const nextMiddlegameLesson: ContinueLessonInfo | null = (() => {
    const nextItem =
      middlegamePathItems.find((i) => i.unlocked && !i.completed && i.isInteractive) ??
      middlegamePathItems[0];
    if (!nextItem) return null;
    const spec = MIDDLEGAME_LESSONS.find((l) => l.id === nextItem.id);
    const fen = spec?.reinforcementPositions?.[0]?.fen ?? 'r1bq1rk1/ppp2ppp/2n1pn2/3p4/1b1P4/2NBPN2/PPP2PPP/R1BQK2R w KQ - 0 7';
    const turn: PieceColor = fen.split(' ')[1] === 'b' ? 'b' : 'w';
    return {
      id: nextItem.id,
      title: nextItem.title,
      fen,
      orientation: turn,
      completedAll: middlegamePathItems.every((i) => i.completed),
    };
  })();

  const nextEndgameLesson: ContinueLessonInfo | null = (() => {
    const nextItem =
      endgamePathItems.find((i) => i.unlocked && !i.completed && i.isInteractive) ??
      endgamePathItems[0];
    if (!nextItem) return null;
    const spec = ENDGAME_LESSONS.find((l) => l.id === nextItem.id);
    const step0 = spec?.ideaSteps?.[0];
    const fen = step0?.fen ?? '8/8/4k3/8/8/3Q4/8/4K3 w - - 0 1';
    const arr0 = step0?.arrows?.[0];
    return {
      id: nextItem.id,
      title: nextItem.title,
      fen,
      orientation: 'w',
      arrow: arr0 ? { from: arr0.startSquare, to: arr0.endSquare } : undefined,
      completedAll: endgamePathItems.every((i) => i.completed),
    };
  })();

  const handleDailyPuzzleSolved = (dateKey: string) => {
    setHubState((prev) => markDailyPuzzleSolved(prev, dateKey));
  };

  const handleOpenRewardChest = (chestId: string) => {
    setHubState((prev) => markChestOpened(prev, chestId));
    setMascotCheer(true);
    window.setTimeout(() => setMascotCheer(false), 1200);
  };

  const renderPathWithHub = (opts: {
    keyId: string;
    pathItems: PathLessonItem[];
    sections: PathSectionSpec[];
    prefix: string;
    nextLesson: ContinueLessonInfo | null;
    onStart: (id: string) => void;
  }) => (
    <div key={opts.keyId} className="w-full min-w-0 overflow-x-clip space-y-4 animate-study-fade-up">
      {/* Phone (< 768px): compact row with Continue + Daily Goal + "Ещё" drawer */}
      <div className="hidden max-[768px]:block w-full min-w-0">
        <StudyMobileSummaryBar
          nextLesson={opts.nextLesson}
          hubState={hubState}
          weakTopics={weakTopicsList}
          onStartLesson={opts.onStart}
          onReviewTopic={handleOpenTopicForReview}
          onPuzzleSolved={handleDailyPuzzleSolved}
        />
      </div>

      {/* Tablet (768px – 1099px): 3 balanced columns with Achievements directly beneath Daily Puzzle */}
      <div className="hidden min-[768px]:max-[1100px]:grid w-full min-w-0 grid-cols-3 gap-3 items-start">
        <div className="flex min-w-0 flex-col gap-3">
          <ContinueLessonCard lesson={opts.nextLesson} onStart={opts.onStart} />
          <DailyGoalCard completedToday={hubState.lessonsCompletedToday} />
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <WeakTopicsCard topics={weakTopicsList} onReviewTopic={handleOpenTopicForReview} />
          <CoachTipCard />
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <DailyPuzzleCard
            solvedDates={hubState.solvedPuzzleDates}
            onPuzzleSolved={handleDailyPuzzleSolved}
            boardSize={188}
            boardId="daily-puzzle-tablet"
          />
          <AchievementsCard unlockedIds={hubState.unlockedAchievements} stars={hubState.stars} />
        </div>
      </div>

      {/* Desktop (>= 1100px): 3 columns (220px sidebars on 1100–1280px, 260px above 1280px) */}
      <div className="w-full min-w-0 min-[1100px]:grid min-[1100px]:grid-cols-[220px_minmax(0,1fr)_220px] min-[1281px]:grid-cols-[260px_minmax(0,1fr)_260px] min-[1100px]:gap-3 min-[1281px]:gap-4 items-start">
        <aside className="hidden min-[1100px]:flex min-w-0 flex-col gap-2.5 sticky top-[61px] max-h-[calc(100dvh-69px)] overflow-y-auto overscroll-contain no-scrollbar pb-2">
          <ContinueLessonCard lesson={opts.nextLesson} onStart={opts.onStart} />
          <DailyGoalCard completedToday={hubState.lessonsCompletedToday} />
          <WeakTopicsCard topics={weakTopicsList} onReviewTopic={handleOpenTopicForReview} />
        </aside>

        <div className="min-w-0 w-full">
          <StudyPath
            items={opts.pathItems}
            isMobile={isMobile}
            sections={opts.sections}
            openedChests={hubState.openedChests}
            onOpenChest={handleOpenRewardChest}
            pathIdPrefix={opts.prefix}
            onStartLesson={opts.onStart}
          />
        </div>

        <aside className="hidden min-[1100px]:flex min-w-0 flex-col gap-2.5 sticky top-[61px] max-h-[calc(100dvh-69px)] overflow-y-auto overscroll-contain no-scrollbar pb-2">
          <DailyPuzzleCard
            solvedDates={hubState.solvedPuzzleDates}
            onPuzzleSolved={handleDailyPuzzleSolved}
            boardSize={sidePuzzleBoardSize}
            boardId="daily-puzzle-desktop"
          />
          <AchievementsCard unlockedIds={hubState.unlockedAchievements} stars={hubState.stars} />
          <CoachTipCard />
        </aside>
      </div>
    </div>
  );

  const mascotTip =
    sectionTab === 'openings'
      ? 'Выбери дебют и нажми «Учить»!'
      : sectionTab === 'middlegame'
        ? 'Нажми на зелёный кружок на дорожке!'
        : 'Тренируй важные эндшпили по шагам!';

  const openOpeningDetail = (lesson: LessonDefinition) => {
    chessSounds.uiClick();
    setDetailOpening(lesson);
    setDetailOpeningColor(lesson.playableColors.includes(selectedColor) ? selectedColor : lesson.playableColors[0]);
    setDetailBranchIdx(0);
  };

  const overallCourseStats = (() => {
    const openingsDone = Object.values(progress.lessons ?? {}).filter((l) => l?.completed).length;
    const sacrificesDone = Object.values(progress.sacrificesCompleted ?? {}).filter(Boolean).length;
    const mgDone = Object.values(progress.middlegameLessons ?? {}).filter((l) => l?.completed).length;
    const egDone = Object.values(progress.endgameLessons ?? {}).filter((l) => l?.completed).length;
    const total =
      LESSONS_CATALOG.length +
      SACRIFICE_LESSONS.length +
      MIDDLEGAME_LESSONS.length +
      ENDGAME_LESSONS.length;
    const done = Math.min(total, openingsDone + sacrificesDone + mgDone + egDone);
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    return { done, total, pct };
  })();

  const nextOpeningForColor =
    openingsForColor.find((l) => calcLessonProgressPct(l, selectedColor, progress) < 100) ??
    openingsForColor[0] ??
    null;
  const nextOpeningPct = nextOpeningForColor
    ? calcLessonProgressPct(nextOpeningForColor, selectedColor, progress)
    : 0;
  const dailyDoneCount = Math.min(hubState.lessonsCompletedToday ?? 0, 3);

  return (
    <div className="w-full min-w-0 space-y-4 pb-20 lg:pb-8">
      {/* Clean Header: Title + Side Switcher + Streak Widget */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-[#FFFFFF]">Учёба</h1>
          <p className="mt-0.5 text-[13px] text-[#BABABA]">
            Дебюты, планы миттельшпиля и практические эндшпили
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {sectionTab === 'openings' && (
            <div
              role="group"
              aria-label="Выбор стороны"
              className="inline-flex items-center gap-1 rounded-[10px] bg-[#262421] border border-[#3C3A37] p-1 min-h-[44px]"
            >
              <button
                type="button"
                onClick={() => {
                  chessSounds.uiClick();
                  onStudyColorChange('w');
                }}
                className={`inline-flex items-center gap-1.5 rounded-[7px] px-3 py-1.5 text-[13.5px] font-semibold transition-[background-color,color,transform] duration-150 active:scale-[0.97] whitespace-nowrap cursor-pointer ${
                  selectedColor === 'w'
                    ? 'bg-[#81B64C] text-[#FFFFFF]'
                    : 'text-[#BABABA] hover:text-[#FFFFFF]'
                }`}
              >
                <PawnGlyph color="w" />
                Белые
              </button>
              <button
                type="button"
                onClick={() => {
                  chessSounds.uiClick();
                  onStudyColorChange('b');
                }}
                className={`inline-flex items-center gap-1.5 rounded-[7px] px-3 py-1.5 text-[13.5px] font-semibold transition-[background-color,color,transform] duration-150 active:scale-[0.97] whitespace-nowrap cursor-pointer ${
                  selectedColor === 'b'
                    ? 'bg-[#81B64C] text-[#FFFFFF]'
                    : 'text-[#BABABA] hover:text-[#FFFFFF]'
                }`}
              >
                <PawnGlyph color="b" />
                Чёрные
              </button>
            </div>
          )}

          <StreakWidget streak={streakState} />
        </div>
      </div>

      {/* Compact Overall Progress Hub Strip */}
      <div className="kn-panel px-4 py-3 grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto] gap-3 items-center">
        <div className="min-w-0 space-y-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[13px] font-semibold text-[#FFFFFF]">Общий прогресс курса</span>
            <span className="font-mono text-[12px] font-semibold text-[#BABABA] tabular-nums">
              {overallCourseStats.done} / {overallCourseStats.total} ({overallCourseStats.pct}%)
            </span>
          </div>
          <KnProgressBar
            value={overallCourseStats.pct}
            tone="green"
            heightClass="h-2"
            ariaLabel="Общий прогресс обучения"
          />
        </div>
        <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 sm:border-l sm:border-[#3C3A37] sm:pl-4 shrink-0">
          <span className="text-[11.5px] text-[#BABABA]">Цель дня</span>
          <span
            className={`font-mono text-[14px] font-bold tabular-nums ${
              dailyDoneCount >= 3 ? 'text-[#F59E0B]' : 'text-[#FFFFFF]'
            }`}
          >
            {dailyDoneCount} / 3 уроков
          </span>
        </div>
      </div>

      {/* Sticky 3 Section Tabs with Line Icons & Sliding Green Underline */}
      <div className="sticky top-0 z-20 -mx-2 px-2 sm:mx-0 sm:px-0 bg-[#312E2B]/95 backdrop-blur-sm border-b border-[#3C3A37]">
        <div role="tablist" aria-label="Разделы обучения" className="relative grid grid-cols-3">
          {(
            [
              { id: 'openings', label: 'Дебюты', Icon: BookOpen },
              { id: 'middlegame', label: 'Миттельшпиль', Icon: Swords },
              { id: 'endgame', label: 'Эндшпиль', Icon: Crown },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = sectionTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  if (sectionTab !== id) {
                    chessSounds.uiClick();
                    setSectionTab(id);
                    setCatalogNotice(null);
                  }
                }}
                className={`flex min-h-[52px] items-center justify-center gap-2 px-2 text-[14px] sm:text-[15px] font-bold transition-colors duration-150 whitespace-nowrap cursor-pointer ${
                  active ? 'text-[#FFFFFF]' : 'text-[#BABABA] hover:text-[#FFFFFF]'
                }`}
              >
                <Icon
                  className={`w-5 h-5 shrink-0 transition-colors ${
                    active ? 'text-[#81B64C]' : 'text-[#8E8A84]'
                  }`}
                  strokeWidth={1.9}
                />
                <span className="truncate">{label}</span>
              </button>
            );
          })}

          {/* Sliding Green Underline */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-0 h-[3px] w-1/3 rounded-t-full bg-[#81B64C] transition-transform duration-200 ease-out"
            style={{ transform: `translateX(${tabIndex * 100}%)` }}
          />
        </div>
      </div>

      {/* Compact Weak Topics Strip (Openings only; Middlegame/Endgame show dedicated sidebar widget) */}
      {sectionTab === 'openings' && weakTopics.length > 0 && (
        <div className="rounded-[12px] bg-[#262421] border border-[#F7C631]/40 px-4 py-3 flex items-center justify-between gap-3 animate-study-fade-up">
          <div className="min-w-0 flex items-center gap-2 flex-wrap">
            <span className="text-[13px] font-bold text-[#F7C631]">Повторить:</span>
            {weakTopics.slice(0, 2).map((wt) => (
              <span
                key={wt.topicId}
                className="text-[13px] font-semibold text-[#FFFFFF]"
              >
                {wt.topicLabel}{' '}
                <span className="font-mono text-[#FF7769]">{wt.computedAccuracy}%</span>
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              chessSounds.uiClick();
              handleOpenTopicForReview(weakTopics[0].topicId);
            }}
            className="btn-chess-secondary shrink-0 min-h-[40px] rounded-[8px] px-3 text-[13px] font-bold cursor-pointer"
          >
            Повторить
          </button>
        </div>
      )}

      {/* ───────── SECTION 2: MIDDLEGAME PATH ───────── */}
      {sectionTab === 'middlegame' &&
        renderPathWithHub({
          keyId: 'tab-mg',
          pathItems: middlegamePathItems,
          sections: MIDDLEGAME_SECTIONS,
          prefix: 'mg',
          nextLesson: nextMiddlegameLesson,
          onStart: (id) => {
            const found = MIDDLEGAME_LESSONS.find((l) => l.id === id);
            if (found) {
              captureScrollBeforeLesson();
              setMascotCheer(true);
              window.setTimeout(() => setMascotCheer(false), 1200);
              setActiveMiddlegameLesson(found);
            }
          },
        })}

      {/* ───────── SECTION 3: ENDGAME PATH ───────── */}
      {sectionTab === 'endgame' &&
        renderPathWithHub({
          keyId: 'tab-eg',
          pathItems: endgamePathItems,
          sections: ENDGAME_SECTIONS,
          prefix: 'eg',
          nextLesson: nextEndgameLesson,
          onStart: (id) => {
            const found = ENDGAME_LESSONS.find((l) => l.id === id);
            if (found && found.isInteractive) {
              captureScrollBeforeLesson();
              setMascotCheer(true);
              window.setTimeout(() => setMascotCheer(false), 1200);
              setActiveEndgameLesson(found);
            }
          },
        })}

      {/* ───────── SECTION 1: OPENINGS MINI-BOARD GRID & SACRIFICES ───────── */}
      {sectionTab === 'openings' && (
        <div key="tab-op" className="space-y-4 animate-study-fade-up">
          {/* Continue Learning Quick Banner */}
          {nextOpeningForColor && (
            <div className="rounded-[10px] bg-[#2C3326]/65 border border-[#81B64C]/35 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <div className="text-[11.5px] font-semibold text-[#81B64C]">
                  {nextOpeningPct > 0 ? 'Продолжить обучение' : 'С чего начать'}
                </div>
                <div className="text-[15px] sm:text-[16px] font-bold text-[#FFFFFF] truncate">
                  {nextOpeningForColor.title}
                </div>
                <div className="text-[12px] text-[#BABABA] font-mono tabular-nums">
                  {nextOpeningForColor.eco} · {nextOpeningForColor.difficulty} · {nextOpeningPct}%
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  chessSounds.uiClick();
                  const orientation: PieceColor = nextOpeningForColor.playableColors.includes(
                    selectedColor
                  )
                    ? selectedColor
                    : nextOpeningForColor.playerColor;
                  startLesson(nextOpeningForColor, orientation, 'learn', 0);
                }}
                className="btn-chess-primary inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[8px] px-4 text-[14px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" strokeWidth={1.75} />
                {nextOpeningPct > 0 ? 'Продолжить' : 'Начать урок'}
              </button>
            </div>
          )}

          {/* Compact Sub-Toggle + Collapsible Filters Icon Button */}
          <div className="flex items-center justify-between gap-2.5">
            <div className="inline-flex items-center gap-1 rounded-[10px] bg-[#262421] border border-[#3C3A37] p-1">
              <button
                type="button"
                onClick={() => {
                  chessSounds.uiClick();
                  setOpeningsSubTab('openings');
                }}
                className={`min-h-[38px] rounded-[7px] px-3 text-[13px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  openingsSubTab === 'openings'
                    ? 'bg-[#3C3A37] text-[#FFFFFF]'
                    : 'text-[#BABABA] hover:text-[#FFFFFF]'
                }`}
              >
                Дебюты
              </button>
              <button
                type="button"
                onClick={() => {
                  chessSounds.uiClick();
                  setOpeningsSubTab('sacrifices');
                }}
                className={`min-h-[38px] rounded-[7px] px-3 text-[13px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  openingsSubTab === 'sacrifices'
                    ? 'bg-[#3C3A37] text-[#FFFFFF]'
                    : 'text-[#BABABA] hover:text-[#FFFFFF]'
                }`}
              >
                Жертвы
              </button>
            </div>

            {openingsSubTab === 'openings' && (
              <button
                type="button"
                onClick={() => {
                  chessSounds.uiClick();
                  setFiltersOpen((v) => !v);
                }}
                aria-expanded={filtersOpen}
                className={`inline-flex min-h-[46px] items-center gap-2 rounded-[10px] border px-3.5 text-[14px] font-bold transition-[background-color,border-color,transform] active:scale-[0.97] cursor-pointer ${
                  filtersOpen || activeFiltersCount > 0
                    ? 'bg-[#3C3A37] border-[#81B64C]/60 text-[#FFFFFF]'
                    : 'bg-[#262421] border-[#3C3A37] text-[#BABABA] hover:text-[#FFFFFF]'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" strokeWidth={1.9} />
                <span>Фильтры</span>
                {activeFiltersCount > 0 && (
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#81B64C] font-mono text-[11px] font-bold text-[#FFFFFF]">
                    {activeFiltersCount}
                  </span>
                )}
              </button>
            )}
          </div>

          {/* Collapsible Search & Difficulty Panel */}
          {openingsSubTab === 'openings' && filtersOpen && (
            <div className="rounded-[12px] bg-[#262421] border border-[#3C3A37] p-3 flex flex-col sm:flex-row sm:items-center gap-2.5 animate-study-fade-up">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 text-[#BABABA] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.75}
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Найти дебют…"
                  className="w-full min-h-[44px] rounded-[8px] bg-[#312E2B] border border-[#3C3A37] pl-9 pr-9 text-[14px] text-[#FFFFFF] placeholder:text-[#BABABA]/60 focus:outline-none focus:border-[#81B64C]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Очистить поиск"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#BABABA] hover:text-[#FFFFFF] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1 overflow-x-auto">
                {(['Все', 'Новичок', 'Средний', 'Продвинутый'] as const).map((diff) => (
                  <button
                    key={diff}
                    type="button"
                    onClick={() => {
                      chessSounds.uiClick();
                      setDifficultyFilter(diff);
                    }}
                    className={`min-h-[44px] rounded-[8px] px-3 text-[13px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                      difficultyFilter === diff
                        ? 'bg-[#81B64C] text-[#FFFFFF]'
                        : 'bg-[#312E2B] text-[#BABABA] hover:text-[#FFFFFF]'
                    }`}
                  >
                    {diff}
                  </button>
                ))}
              </div>
            </div>
          )}

          {openingsSubTab === 'sacrifices' ? (
            /* Sacrifices Mini-Board Grid: 3 full-width cols desktop, 2 cols mobile */
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
              {sacrificesForColor.map((sac, idx) => {
                const done = Boolean(progress.sacrificesCompleted[sac.id]);
                const pct = done ? 100 : 0;
                const diff = openingDiffDots(sac.difficulty);

                return (
                  <article
                    key={sac.id}
                    onClick={() => {
                      chessSounds.uiClick();
                      setDetailSacrifice(sac);
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        chessSounds.uiClick();
                        setDetailSacrifice(sac);
                      }
                    }}
                    style={{ animationDelay: `${Math.min(idx, 9) * 40}ms` }}
                    className="group flex flex-col rounded-[12px] bg-[#262421] border border-[#3C3A37] p-2.5 sm:p-3 transition-[transform,border-color] duration-150 ease-out hover:-translate-y-0.5 hover:border-[#524E49] cursor-pointer animate-study-fade-up"
                  >
                    {/* Top: Cropped Sacrifice SVG Mini-Board (no overlaid progress badge) */}
                    <SacrificeMiniBoard lesson={sac} />

                    {/* Short title + circular progress ring beside title */}
                    <div className="mt-2.5 flex-1 flex flex-col gap-2">
                      <div className="flex items-start justify-between gap-1.5">
                        <h3 className="min-w-0 text-[14px] sm:text-[16px] font-bold text-[#FFFFFF] leading-tight line-clamp-2">
                          {sac.shortTitle}
                        </h3>
                        <div className="shrink-0">
                          <CircularProgressRing pct={pct} />
                        </div>
                      </div>

                      {/* Compact tags: cost badge, goal icon, 1–3 difficulty dots */}
                      <div className="flex items-center justify-between gap-1.5 flex-wrap">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`inline-flex items-center rounded-[5px] border px-1.5 py-0.5 font-mono text-[10px] sm:text-[11px] font-bold leading-none whitespace-nowrap ${sacrificeCostStyle(sac.theme)}`}
                          >
                            {sac.costLabel}
                          </span>
                          <span
                            className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] bg-[#312E2B] text-[#E2E0DC]"
                            title={sacrificeGoalLabel(sac.goalType)}
                            aria-label={sacrificeGoalLabel(sac.goalType)}
                          >
                            <SacrificeGoalIcon goalType={sac.goalType} className="w-3 h-3" />
                          </span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0" title={sac.difficulty}>
                          {[1, 2, 3].map((dot) => (
                            <span
                              key={dot}
                              className="h-2 w-2 rounded-full"
                              style={{
                                backgroundColor: dot <= diff.filled ? diff.color : '#3C3A37',
                              }}
                            />
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          chessSounds.uiClick();
                          startSacrifice(sac, 'learn');
                        }}
                        className="btn-chess-primary mt-auto w-full min-h-[44px] sm:min-h-[48px] flex items-center justify-center gap-1.5 rounded-[8px] text-[14px] font-bold cursor-pointer"
                      >
                        <Play className="w-4 h-4 fill-current" strokeWidth={1.75} />
                        Учить
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : filteredOpenings.length === 0 ? (
            <div className="rounded-[14px] bg-[#262421] border border-[#3C3A37] p-8 text-center space-y-3">
              <p className="text-[17px] font-bold text-[#FFFFFF]">Ничего не найдено</p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setDifficultyFilter('Все');
                }}
                className="btn-chess-secondary min-h-[48px] rounded-[10px] px-5 text-[14px] font-bold cursor-pointer"
              >
                Сбросить
              </button>
            </div>
          ) : (
            /* Opening Mini-Board Tile Grid: 3 cols desktop, 2 cols tablet, 2 compact cols mobile */
            <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
              {filteredOpenings.map((lesson, idx) => {
                const pct = calcLessonProgressPct(lesson, selectedColor, progress);
                const diff = openingDiffDots(lesson.difficulty);
                const previewMoves = lesson.branches[0]?.movesSan ?? [];
                const boardOrientation: PieceColor = lesson.playableColors.includes(selectedColor)
                  ? selectedColor
                  : lesson.playerColor;

                return (
                  <article
                    key={lesson.id}
                    onClick={() => openOpeningDetail(lesson)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openOpeningDetail(lesson);
                      }
                    }}
                    style={{ animationDelay: `${Math.min(idx, 9) * 40}ms` }}
                    className="group flex flex-col rounded-[12px] bg-[#262421] border border-[#3C3A37] p-2.5 sm:p-3 transition-[transform,border-color] duration-150 ease-out hover:-translate-y-0.5 hover:border-[#524E49] cursor-pointer animate-study-fade-up"
                  >
                    {/* Top: Cached Lazy Cropped Mini-Board (no overlaid progress badge) */}
                    <OpeningMiniBoard
                      lessonId={lesson.id}
                      movesSan={previewMoves}
                      orientation={boardOrientation}
                      eco={lesson.eco}
                    />

                    {/* Title + Circular Progress Ring beside title + Difficulty Dots */}
                    <div className="mt-2.5 flex-1 flex flex-col gap-2">
                      <div className="min-w-0">
                        <div className="flex items-start justify-between gap-1.5">
                          <h3 className="min-w-0 text-[14px] sm:text-[17px] font-bold text-[#FFFFFF] leading-tight line-clamp-2">
                            {lesson.title}
                          </h3>
                          <div className="shrink-0">
                            <CircularProgressRing pct={pct} />
                          </div>
                        </div>
                        <div className="mt-1.5 flex items-center gap-1" title={lesson.difficulty}>
                          {[1, 2, 3].map((dot) => (
                            <span
                              key={dot}
                              className="h-2 w-2 rounded-full"
                              style={{
                                backgroundColor: dot <= diff.filled ? diff.color : '#3C3A37',
                              }}
                            />
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          chessSounds.uiClick();
                          startLesson(lesson, boardOrientation, 'learn', 0);
                        }}
                        className="btn-chess-primary mt-auto w-full min-h-[44px] sm:min-h-[48px] flex items-center justify-center gap-1.5 rounded-[8px] text-[14px] font-bold cursor-pointer"
                      >
                        <Play className="w-4 h-4 fill-current" strokeWidth={1.75} />
                        Учить
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Opening Detail Sheet / Modal */}
      {detailOpening && (
        <div
          className={`fixed inset-0 z-50 flex bg-black/60 ${
            isMobile ? 'items-end justify-center' : 'items-center justify-center p-4'
          }`}
          onClick={() => setDetailOpening(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={detailOpening.title}
            onClick={(e) => e.stopPropagation()}
            className={`w-full bg-[#262421] border border-[#3C3A37] shadow-[0_14px_40px_rgba(0,0,0,0.65)] animate-sheet-slide-up ${
              isMobile
                ? 'rounded-t-[20px] px-5 pt-3 pb-[calc(24px+env(safe-area-inset-bottom))] max-h-[82dvh] overflow-y-auto space-y-4'
                : 'max-w-[440px] rounded-[16px] p-5 space-y-4'
            }`}
          >
            {isMobile && (
              <div className="mx-auto h-1.5 w-12 rounded-full bg-[#4B4844]" aria-hidden="true" />
            )}

            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-28 shrink-0">
                  <OpeningMiniBoard
                    lessonId={detailOpening.id}
                    movesSan={detailOpening.branches[detailBranchIdx]?.movesSan ?? detailOpening.branches[0]?.movesSan ?? []}
                    orientation={detailOpeningColor}
                    eco={detailOpening.eco}
                    showBadge={false}
                  />
                </div>
                <div className="min-w-0 space-y-1">
                  <h2 className="text-[19px] font-bold text-[#FFFFFF] leading-tight">
                    {detailOpening.title}
                  </h2>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[12px] text-[#BABABA]">
                      {detailOpening.eco}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      {[1, 2, 3].map((dot) => {
                        const d = openingDiffDots(detailOpening.difficulty);
                        return (
                          <span
                            key={dot}
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: dot <= d.filled ? d.color : '#3C3A37' }}
                          />
                        );
                      })}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailOpening(null)}
                aria-label="Закрыть"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#BABABA] hover:bg-[#312E2B] hover:text-[#FFFFFF] cursor-pointer"
              >
                <X className="w-5 h-5" strokeWidth={1.75} />
              </button>
            </div>

            <p className="text-[14px] leading-relaxed text-[#E2E0DC]">
              {detailOpening.description}
            </p>

            {/* Dual-color side picker */}
            {detailOpening.playableColors.length === 2 && (
              <div className="grid grid-cols-2 gap-2">
                {(['w', 'b'] as const).map((side) => (
                  <button
                    key={side}
                    type="button"
                    onClick={() => {
                      chessSounds.uiClick();
                      setDetailOpeningColor(side);
                    }}
                    className={`min-h-[48px] flex items-center justify-center gap-2 rounded-[10px] border text-[14px] font-bold transition-colors cursor-pointer ${
                      detailOpeningColor === side
                        ? 'bg-[#3C3A37] border-[#81B64C] text-[#FFFFFF]'
                        : 'bg-[#312E2B] border-[#3C3A37] text-[#BABABA]'
                    }`}
                  >
                    <PawnGlyph color={side} />
                    {side === 'w' ? 'Белые' : 'Чёрные'}
                  </button>
                ))}
              </div>
            )}

            {/* Branch Selector */}
            {detailOpening.branches.length > 1 && (
              <div className="space-y-1.5">
                <div className="text-[12px] font-bold text-[#BABABA]">Вариант</div>
                <div className="flex flex-wrap gap-1.5">
                  {detailOpening.branches.map((br, idx) => (
                    <button
                      key={br.id}
                      type="button"
                      onClick={() => {
                        chessSounds.uiClick();
                        setDetailBranchIdx(idx);
                      }}
                      className={`min-h-[40px] rounded-[8px] px-3 text-[13px] font-bold transition-colors cursor-pointer ${
                        idx === detailBranchIdx
                          ? 'bg-[#81B64C] text-[#FFFFFF]'
                          : 'bg-[#312E2B] text-[#BABABA] hover:text-[#FFFFFF]'
                      }`}
                    >
                      {br.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-[1fr_auto] gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  chessSounds.uiClick();
                  const lesson = detailOpening;
                  setDetailOpening(null);
                  startLesson(lesson, detailOpeningColor, 'learn', detailBranchIdx);
                }}
                className="btn-chess-primary min-h-[52px] flex items-center justify-center gap-2 rounded-[10px] text-[16px] font-bold cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" strokeWidth={1.75} />
                Учить
              </button>
              <button
                type="button"
                onClick={() => {
                  chessSounds.uiClick();
                  const lesson = detailOpening;
                  setDetailOpening(null);
                  startLesson(lesson, detailOpeningColor, 'quiz', detailBranchIdx);
                }}
                className="btn-chess-secondary min-h-[52px] flex items-center justify-center px-5 rounded-[10px] text-[15px] font-bold cursor-pointer"
              >
                Тест
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sacrifice Detail Sheet / Modal */}
      {detailSacrifice && (
        <div
          className={`fixed inset-0 z-50 flex bg-black/60 ${
            isMobile ? 'items-end justify-center' : 'items-center justify-center p-4'
          }`}
          onClick={() => setDetailSacrifice(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={detailSacrifice.title}
            onClick={(e) => e.stopPropagation()}
            className={`w-full bg-[#262421] border border-[#3C3A37] shadow-[0_14px_40px_rgba(0,0,0,0.65)] animate-sheet-slide-up ${
              isMobile
                ? 'rounded-t-[20px] px-5 pt-3 pb-[calc(24px+env(safe-area-inset-bottom))] max-h-[85dvh] overflow-y-auto space-y-4'
                : 'max-w-[440px] rounded-[16px] p-5 space-y-4'
            }`}
          >
            {isMobile && (
              <div className="mx-auto h-1.5 w-12 rounded-full bg-[#4B4844]" aria-hidden="true" />
            )}

            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <h2 className="text-[19px] font-bold text-[#FFFFFF] leading-tight">
                  {detailSacrifice.title}
                </h2>
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`inline-flex items-center rounded-[5px] border px-2 py-0.5 font-mono text-[11px] font-bold leading-none ${sacrificeCostStyle(detailSacrifice.theme)}`}
                  >
                    {detailSacrifice.costLabel}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[12px] text-[#BABABA]">
                    <SacrificeGoalIcon goalType={detailSacrifice.goalType} className="w-3.5 h-3.5 text-[#E2E0DC]" />
                    {sacrificeGoalLabel(detailSacrifice.goalType)}
                  </span>
                  <span className="inline-flex items-center gap-1" title={detailSacrifice.difficulty}>
                    {[1, 2, 3].map((dot) => {
                      const d = openingDiffDots(detailSacrifice.difficulty);
                      return (
                        <span
                          key={dot}
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: dot <= d.filled ? d.color : '#3C3A37' }}
                        />
                      );
                    })}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailSacrifice(null)}
                aria-label="Закрыть"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#BABABA] hover:bg-[#312E2B] hover:text-[#FFFFFF] cursor-pointer"
              >
                <X className="w-5 h-5" strokeWidth={1.75} />
              </button>
            </div>

            <SacrificeMiniBoard lesson={detailSacrifice} className="max-w-[300px] mx-auto" />

            <p className="text-[14px] leading-relaxed text-[#E2E0DC]">
              {detailSacrifice.summary}
            </p>

            <div className="grid grid-cols-[1fr_auto] gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  chessSounds.uiClick();
                  startSacrifice(detailSacrifice, 'learn');
                }}
                className="btn-chess-primary min-h-[52px] flex items-center justify-center gap-2 rounded-[10px] text-[16px] font-bold cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" strokeWidth={1.75} />
                Учить
              </button>
              <button
                type="button"
                onClick={() => {
                  chessSounds.uiClick();
                  startSacrifice(detailSacrifice, 'quiz');
                }}
                className="btn-chess-secondary min-h-[52px] flex items-center justify-center px-5 rounded-[10px] text-[15px] font-bold cursor-pointer"
              >
                Тест
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Friendly Knight Mascot */}
      {progress.mascotEnabled !== false && !detailOpening && !detailSacrifice && !showOnboarding && (
        <ChessMascot tip={mascotTip} cheer={mascotCheer} />
      )}

      {/* 3-Step First-Time Onboarding */}
      {showOnboarding && (
        <StudyOnboarding
          onFinish={() => {
            setShowOnboarding(false);
            onDismissOnboarding?.();
          }}
        />
      )}
    </div>
  );
};
