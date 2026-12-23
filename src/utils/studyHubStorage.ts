import type { UserProgressStore } from '../types/chess';

const STUDY_HUB_STORAGE_KEY = 'chess_trainer_study_hub_v1';

export interface StudyHubState {
  todayDate: string;
  /** Number of middlegame/endgame lessons completed today (real completions). */
  lessonsCompletedToday: number;
  /** Dates (YYYY-MM-DD) when the player solved the daily puzzle. */
  solvedPuzzleDates: string[];
  /** Stars earned from daily puzzles & reward chests. */
  stars: number;
  /** Reward chest IDs opened by the player (e.g. "mg-chest-3"). */
  openedChests: string[];
  /** Unlocked achievement IDs persisted locally. */
  unlockedAchievements: string[];
}

export function getLocalDateKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function createDefaultState(today = getLocalDateKey()): StudyHubState {
  return {
    todayDate: today,
    lessonsCompletedToday: 0,
    solvedPuzzleDates: [],
    stars: 0,
    openedChests: [],
    unlockedAchievements: [],
  };
}

/** Count lessons in progress store whose lastPracticed falls on today's local date and completed=true. */
export function countLessonsPracticedToday(progress: UserProgressStore, today = getLocalDateKey()): number {
  let count = 0;
  for (const map of [progress.middlegameLessons, progress.endgameLessons]) {
    for (const entry of Object.values(map ?? {})) {
      if (!entry?.completed || !entry.lastPracticed) continue;
      const d = new Date(entry.lastPracticed);
      if (!Number.isNaN(d.getTime()) && getLocalDateKey(d) === today) {
        count += 1;
      }
    }
  }
  return count;
}

export function computeUnlockedAchievements(
  progress: UserProgressStore,
  hub: StudyHubState
): string[] {
  const ids = new Set<string>(hub.unlockedAchievements);

  const mgEntries = Object.values(progress.middlegameLessons ?? {});
  const egEntries = Object.values(progress.endgameLessons ?? {});
  const allEntries = [...mgEntries, ...egEntries];
  const completedCount = allEntries.filter((e) => e.completed).length;
  const maxAccuracy = allEntries.reduce((acc, e) => Math.max(acc, e.bestAccuracy ?? 0), 0);
  const openingMaxAcc = Object.values(progress.lessons ?? {}).reduce(
    (acc, e) => Math.max(acc, e.bestQuizAccuracy ?? 0),
    0
  );
  const bestStreak = Math.max(
    progress.dailyStreak?.bestStreak ?? 0,
    progress.dailyStreak?.currentStreak ?? 0
  );

  if (completedCount >= 1) ids.add('first-lesson');
  if (bestStreak >= 3) ids.add('streak-3');
  if (maxAccuracy >= 95 || openingMaxAcc >= 95) ids.add('sharp-eye');
  if (hub.solvedPuzzleDates.length >= 1) ids.add('puzzle-solver');
  if (hub.openedChests.length >= 1) ids.add('chest-finder');
  if (completedCount >= 5) ids.add('scholar-5');

  return Array.from(ids);
}

export function loadStudyHubState(progress?: UserProgressStore): StudyHubState {
  const today = getLocalDateKey();
  let state = createDefaultState(today);

  try {
    const raw = localStorage.getItem(STUDY_HUB_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StudyHubState>;
      const isSameDay = parsed.todayDate === today;
      state = {
        todayDate: today,
        lessonsCompletedToday: isSameDay && typeof parsed.lessonsCompletedToday === 'number'
          ? Math.max(0, parsed.lessonsCompletedToday)
          : 0,
        solvedPuzzleDates: Array.isArray(parsed.solvedPuzzleDates)
          ? Array.from(new Set(parsed.solvedPuzzleDates.filter((d) => typeof d === 'string'))).slice(-120)
          : [],
        stars: typeof parsed.stars === 'number' ? Math.max(0, parsed.stars) : 0,
        openedChests: Array.isArray(parsed.openedChests)
          ? Array.from(new Set(parsed.openedChests.filter((id) => typeof id === 'string')))
          : [],
        unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
          ? Array.from(new Set(parsed.unlockedAchievements.filter((id) => typeof id === 'string')))
          : [],
      };
    }
  } catch {
    // ignore storage errors
  }

  if (progress) {
    const realTodayCount = countLessonsPracticedToday(progress, today);
    if (realTodayCount > state.lessonsCompletedToday) {
      state = { ...state, lessonsCompletedToday: realTodayCount };
    }
    const mergedAch = computeUnlockedAchievements(progress, state);
    if (mergedAch.length !== state.unlockedAchievements.length) {
      state = { ...state, unlockedAchievements: mergedAch };
      saveStudyHubState(state);
    }
  }

  return state;
}

export function saveStudyHubState(state: StudyHubState): void {
  try {
    localStorage.setItem(STUDY_HUB_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function markDailyPuzzleSolved(prev: StudyHubState, dateKey = getLocalDateKey()): StudyHubState {
  if (prev.solvedPuzzleDates.includes(dateKey)) return prev;
  const next: StudyHubState = {
    ...prev,
    solvedPuzzleDates: [...prev.solvedPuzzleDates, dateKey].slice(-120),
    stars: prev.stars + 1,
    unlockedAchievements: prev.unlockedAchievements.includes('puzzle-solver')
      ? prev.unlockedAchievements
      : [...prev.unlockedAchievements, 'puzzle-solver'],
  };
  saveStudyHubState(next);
  return next;
}

export function markChestOpened(prev: StudyHubState, chestId: string): StudyHubState {
  if (prev.openedChests.includes(chestId)) return prev;
  const next: StudyHubState = {
    ...prev,
    openedChests: [...prev.openedChests, chestId],
    stars: prev.stars + 1,
    unlockedAchievements: prev.unlockedAchievements.includes('chest-finder')
      ? prev.unlockedAchievements
      : [...prev.unlockedAchievements, 'chest-finder'],
  };
  saveStudyHubState(next);
  return next;
}

export function incrementLessonsCompletedToday(
  prev: StudyHubState,
  progress: UserProgressStore
): StudyHubState {
  const today = getLocalDateKey();
  const baseCount = prev.todayDate === today ? prev.lessonsCompletedToday : 0;
  const realCount = countLessonsPracticedToday(progress, today);
  const nextCount = Math.max(baseCount + 1, realCount);
  const interim: StudyHubState = {
    ...prev,
    todayDate: today,
    lessonsCompletedToday: nextCount,
  };
  const next: StudyHubState = {
    ...interim,
    unlockedAchievements: computeUnlockedAchievements(progress, interim),
  };
  saveStudyHubState(next);
  return next;
}
