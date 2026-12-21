import type { HintTimeMode, LessonProgress, SavedGameRecord, UserProgressStore } from '../types/chess';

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

const DEFAULT_STORE: UserProgressStore = {
  lessons: {},
  sacrificesCompleted: {},
  savedGames: [],
  soundEnabled: true,
  highlightLastMove: true,
  ponderEnabled: !isMobileDevice(),
  preferredBotLevel: 5,
  preferredStudyColor: 'w',
};

export function loadProgressStore(): UserProgressStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STORE, ponderEnabled: !isMobileDevice() };
    const parsed = JSON.parse(raw) as Partial<UserProgressStore>;
    return {
      lessons: parsed.lessons ?? {},
      sacrificesCompleted: parsed.sacrificesCompleted ?? {},
      savedGames: Array.isArray(parsed.savedGames) ? parsed.savedGames.slice(0, 30) : [],
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      highlightLastMove:
        typeof parsed.highlightLastMove === 'boolean' ? parsed.highlightLastMove : true,
      ponderEnabled:
        typeof parsed.ponderEnabled === 'boolean' ? parsed.ponderEnabled : !isMobileDevice(),
      preferredBotLevel:
        typeof parsed.preferredBotLevel === 'number'
          ? Math.max(1, Math.min(20, parsed.preferredBotLevel))
          : 5,
      preferredStudyColor: parsed.preferredStudyColor === 'b' ? 'b' : 'w',
    };
  } catch {
    return { ...DEFAULT_STORE };
  }
}

export function saveProgressStore(store: UserProgressStore) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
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

export function markSacrificeCompleted(
  store: UserProgressStore,
  sacrificeId: string
): UserProgressStore {
  const next: UserProgressStore = {
    ...store,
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
  const next: UserProgressStore = {
    ...store,
    savedGames: [game, ...store.savedGames.filter((g) => g.id !== game.id)].slice(0, 20),
  };
  saveProgressStore(next);
  return next;
}

