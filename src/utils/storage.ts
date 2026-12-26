import type {
  BoardThemeId,
  DailyStreakState,
  HintTimeMode,
  LessonProgress,
  SavedGameRecord,
  StudySectionLessonProgress,
  TopicStat,
  UserProgressStore,
} from '../types/chess';
import {
  applyRatedGameToStats,
  createEmptyRatingStats,
  normalizeRatingStats,
} from './ratingStats';

const STORAGE_KEY = 'chess_trainer_ru_v1';
const HINT_MODE_STORAGE_KEY = 'chess_trainer_hint_mode_v1';

export function loadHintTimeMode(): HintTimeMode {
  try {
    const raw = localStorage.getItem(HINT_MODE_STORAGE_KEY);
    if (raw === 'bullet' || raw === 'blitz' || raw === 'rapid') return raw;
  } catch {
    // ignore storage read errors
  }
  return 'blitz';
}

export function saveHintTimeMode(mode: HintTimeMode) {
  try {
    localStorage.setItem(HINT_MODE_STORAGE_KEY, mode);
  } catch {
    // ignore storage write errors
  }
}

export function isMobileDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const uaMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent
  );
  return uaMobile || window.innerWidth < 768;
}

function getLocalDateKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getYesterdayDateKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return getLocalDateKey(d);
}

const DEFAULT_STREAK: DailyStreakState = {
  currentStreak: 0,
  lastActiveDate: '',
  totalActiveDays: 0,
  bestStreak: 0,
  activeDates: [],
};

const DEFAULT_STORE: UserProgressStore = {
  lessons: {},
  sacrificesCompleted: {},
  middlegameLessons: {},
  endgameLessons: {},
  topicStats: {},
  dailyStreak: { ...DEFAULT_STREAK },
  savedGames: [],
  soundEnabled: true,
  highlightLastMove: true,
  ponderEnabled: !isMobileDevice(),
  premoveEnabled: true,
  preferredBotLevel: 5,
  preferredStudyColor: 'w',
  unlockAllLessons: false,
  mascotEnabled: true,
  studyOnboardingDone: false,
  boardTheme: 'knightly',
  showCoordinates: true,
  playerDisplayName: '',
  ratingStats: createEmptyRatingStats(),
};

function normalizeActiveDates(dates: unknown, fallbackLastDate: string): string[] {
  const unique = new Set<string>();
  if (Array.isArray(dates)) {
    for (const item of dates) {
      if (typeof item === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item)) {
        unique.add(item);
      }
    }
  }
  if (fallbackLastDate && /^\d{4}-\d{2}-\d{2}$/.test(fallbackLastDate)) {
    unique.add(fallbackLastDate);
  }
  return Array.from(unique).sort().slice(-30);
}

export function loadProgressStore(): UserProgressStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STORE, ponderEnabled: !isMobileDevice() };
    const parsed = JSON.parse(raw) as Partial<UserProgressStore>;

    const rawStreak = parsed.dailyStreak;
    const today = getLocalDateKey();
    const yesterday = getYesterdayDateKey();
    const streakValid =
      rawStreak &&
      (rawStreak.lastActiveDate === today || rawStreak.lastActiveDate === yesterday);

    const hydratedCurrent = streakValid ? rawStreak.currentStreak ?? 0 : 0;
    const legacyPeak = Math.max(
      typeof rawStreak?.bestStreak === 'number' ? rawStreak.bestStreak : 0,
      rawStreak?.currentStreak ?? 0,
      hydratedCurrent
    );

    const dailyStreak: DailyStreakState = rawStreak
      ? {
          currentStreak: hydratedCurrent,
          lastActiveDate: rawStreak.lastActiveDate ?? '',
          totalActiveDays: rawStreak.totalActiveDays ?? 0,
          bestStreak: legacyPeak,
          activeDates: normalizeActiveDates(rawStreak.activeDates, rawStreak.lastActiveDate ?? ''),
        }
      : { ...DEFAULT_STREAK };

    return {
      lessons: parsed.lessons ?? {},
      sacrificesCompleted: parsed.sacrificesCompleted ?? {},
      middlegameLessons: parsed.middlegameLessons ?? {},
      endgameLessons: parsed.endgameLessons ?? {},
      topicStats: parsed.topicStats ?? {},
      dailyStreak,
      savedGames: Array.isArray(parsed.savedGames) ? parsed.savedGames.slice(0, 30) : [],
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      highlightLastMove:
        typeof parsed.highlightLastMove === 'boolean' ? parsed.highlightLastMove : true,
      ponderEnabled:
        typeof parsed.ponderEnabled === 'boolean' ? parsed.ponderEnabled : !isMobileDevice(),
      premoveEnabled:
        typeof parsed.premoveEnabled === 'boolean' ? parsed.premoveEnabled : true,
      preferredBotLevel:
        typeof parsed.preferredBotLevel === 'number'
          ? Math.max(1, Math.min(20, parsed.preferredBotLevel))
          : 5,
      preferredStudyColor: parsed.preferredStudyColor === 'b' ? 'b' : 'w',
      unlockAllLessons: Boolean(parsed.unlockAllLessons),
      mascotEnabled: typeof parsed.mascotEnabled === 'boolean' ? parsed.mascotEnabled : true,
      studyOnboardingDone: Boolean(parsed.studyOnboardingDone),
      boardTheme:
        parsed.boardTheme === 'walnut' ||
        parsed.boardTheme === 'slate' ||
        parsed.boardTheme === 'olive'
          ? parsed.boardTheme
          : ('knightly' as BoardThemeId),
      showCoordinates: typeof parsed.showCoordinates === 'boolean' ? parsed.showCoordinates : true,
      playerDisplayName:
        typeof parsed.playerDisplayName === 'string' ? parsed.playerDisplayName.slice(0, 28) : '',
      ratingStats: normalizeRatingStats(
        parsed.ratingStats,
        Array.isArray(parsed.savedGames) ? parsed.savedGames.slice(0, 30) : []
      ),
    };
  } catch {
    return { ...DEFAULT_STORE, ratingStats: createEmptyRatingStats() };
  }
}

export function saveProgressStore(store: UserProgressStore) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

export function bumpDailyStreak(prev: DailyStreakState): DailyStreakState {
  const today = getLocalDateKey();
  const prevDates = normalizeActiveDates(prev.activeDates, prev.lastActiveDate);
  if (prev.lastActiveDate === today) {
    return {
      ...prev,
      bestStreak: Math.max(prev.bestStreak ?? 0, prev.currentStreak),
      activeDates: prevDates.includes(today) ? prevDates : [...prevDates, today].slice(-30),
    };
  }
  const yesterday = getYesterdayDateKey();
  const nextCount = prev.lastActiveDate === yesterday ? prev.currentStreak + 1 : 1;
  const nextDates = prevDates.includes(today) ? prevDates : [...prevDates, today].slice(-30);
  return {
    currentStreak: nextCount,
    lastActiveDate: today,
    totalActiveDays: (prev.totalActiveDays ?? 0) + 1,
    bestStreak: Math.max(prev.bestStreak ?? 0, nextCount),
    activeDates: nextDates,
  };
}

export function updateLessonProgress(
  store: UserProgressStore,
  lessonId: string,
  patch: Partial<LessonProgress> & { completedBranchKey?: string }
): UserProgressStore {
  const prev = store.lessons[lessonId] ?? {
    completed: false,
    quizPassed: false,
    bestQuizAccuracy: 0,
    lastPracticed: new Date().toISOString(),
    completedBranches: {},
  };
  const nextBranches = {
    ...(prev.completedBranches ?? {}),
    ...(patch.completedBranches ?? {}),
    ...(patch.completedBranchKey ? { [patch.completedBranchKey]: true } : {}),
  };
  const { completedBranchKey: _unused, ...cleanPatch } = patch;
  void _unused;
  const next: UserProgressStore = {
    ...store,
    dailyStreak: bumpDailyStreak(store.dailyStreak),
    lessons: {
      ...store.lessons,
      [lessonId]: {
        ...prev,
        ...cleanPatch,
        completedBranches: nextBranches,
        bestQuizAccuracy: Math.max(prev.bestQuizAccuracy, cleanPatch.bestQuizAccuracy ?? 0),
        lastPracticed: new Date().toISOString(),
      },
    },
  };
  saveProgressStore(next);
  return next;
}

export function recordStudySectionAttempt(
  store: UserProgressStore,
  payload: {
    section: 'middlegame' | 'endgame';
    lessonId: string;
    topicId: string;
    topicLabel: string;
    accuracy: number;
    completedGames: number;
    totalGames: number;
    attemptsDelta: number;
    correctDelta: number;
  }
): UserProgressStore {
  const mapKey = payload.section === 'middlegame' ? 'middlegameLessons' : 'endgameLessons';
  const prevSectionMap = store[mapKey];
  const prevLesson: StudySectionLessonProgress = prevSectionMap[payload.lessonId] ?? {
    lessonId: payload.lessonId,
    bestAccuracy: 0,
    completedGames: 0,
    totalGames: payload.totalGames,
    unlocked: true,
    completed: false,
    lastPracticed: new Date().toISOString(),
  };

  const bestAccuracy = Math.max(prevLesson.bestAccuracy, Math.round(payload.accuracy));
  const completed = prevLesson.completed || bestAccuracy >= 70;

  const prevTopic: TopicStat = store.topicStats[payload.topicId] ?? {
    topicId: payload.topicId,
    topicLabel: payload.topicLabel,
    section: payload.section,
    attempts: 0,
    correct: 0,
    bestAccuracy: 0,
    lastPracticed: new Date().toISOString(),
  };

  const next: UserProgressStore = {
    ...store,
    dailyStreak: bumpDailyStreak(store.dailyStreak),
    [mapKey]: {
      ...prevSectionMap,
      [payload.lessonId]: {
        ...prevLesson,
        bestAccuracy,
        completedGames: Math.max(prevLesson.completedGames, payload.completedGames),
        totalGames: payload.totalGames,
        unlocked: true,
        completed,
        lastPracticed: new Date().toISOString(),
      },
    },
    topicStats: {
      ...store.topicStats,
      [payload.topicId]: {
        ...prevTopic,
        attempts: prevTopic.attempts + payload.attemptsDelta,
        correct: prevTopic.correct + payload.correctDelta,
        bestAccuracy: Math.max(prevTopic.bestAccuracy, Math.round(payload.accuracy)),
        lastPracticed: new Date().toISOString(),
      },
    },
  };
  saveProgressStore(next);
  return next;
}

export function markSacrificeCompleted(
  store: UserProgressStore,
  sacrificeId: string
): UserProgressStore {
  const next: UserProgressStore = {
    ...store,
    dailyStreak: bumpDailyStreak(store.dailyStreak),
    sacrificesCompleted: {
      ...store.sacrificesCompleted,
      [sacrificeId]: true,
    },
  };
  saveProgressStore(next);
  return next;
}

export function addSavedGame(
  store: UserProgressStore,
  game: SavedGameRecord
): UserProgressStore {
  const prevStats = normalizeRatingStats(store.ratingStats, store.savedGames);
  const nextStats = applyRatedGameToStats(prevStats, game);
  const next: UserProgressStore = {
    ...store,
    savedGames: [game, ...store.savedGames.filter((g) => g.id !== game.id)].slice(0, 20),
    ratingStats: nextStats,
  };
  saveProgressStore(next);
  return next;
}
