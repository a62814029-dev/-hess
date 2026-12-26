import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  BarChart3,
  BookOpen,
  Compass,
  Crosshair,
  Home,
  MoreHorizontal,
  Puzzle,
  Settings,
  Swords,
  TrendingUp,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AppMode, BoardThemeId, PieceColor, UserProgressStore } from './types/chess';
import {
  addSavedGame,
  loadProgressStore,
  markSacrificeCompleted,
  recordStudySectionAttempt,
  saveProgressStore,
  updateLessonProgress,
} from './utils/storage';
import { chessSounds } from './utils/sounds';
import { PlayMode } from './components/PlayMode';
import { StudyMode } from './components/StudyMode';
import { CoachMode } from './components/CoachMode';
import { PuzzlesMode } from './components/PuzzlesMode';
import { StatsMode } from './components/StatsMode';
import { CoordinatesMode } from './components/CoordinatesMode';
import { KnightlyLogo } from './components/KnightlyLogo';
import { GameReviewMode, type ReviewSessionInput } from './components/GameReviewMode';
import { DebugPanel } from './components/DebugPanel';
import { SettingsModal } from './components/SettingsModal';
import { MobileHomeScreen } from './components/MobileHomeScreen';
import { MobileMoreScreen } from './components/MobileMoreScreen';
import { MobileSettingsScreen } from './components/MobileSettingsScreen';
import { LeaderboardMode } from './components/LeaderboardMode';
import { auth } from './firebase/config';
import { loadPuzzleStats } from './utils/lichessPuzzles';
import {
  areLeaderboardPayloadsEqual,
  fetchMyLeaderboardEntry,
  saveMyLeaderboardEntry,
  type LeaderboardEntry,
} from './utils/leaderboardService';
import { INITIAL_PLAYER_ELO } from './utils/ratingStats';
import { BoardSettingsProvider } from './contexts/BoardSettingsContext';
import { MOBILE_BREAKPOINT_PX, useIsMobileViewport } from './hooks/useIsMobileViewport';

const VALID_APP_MODES = new Set<AppMode>([
  'home',
  'study',
  'play',
  'puzzles',
  'coach',
  'review',
  'stats',
  'coords',
  'leaderboard',
  'more',
  'settings',
]);

function isValidAppMode(value: unknown): value is AppMode {
  return typeof value === 'string' && VALID_APP_MODES.has(value as AppMode);
}

export default function App() {
  // Mobile (<768px) opens on Home; desktop opens directly on Играть
  const [mode, setMode] = useState<AppMode>(() =>
    typeof window !== 'undefined' && window.innerWidth < MOBILE_BREAKPOINT_PX ? 'home' : 'play'
  );
  const [progress, setProgress] = useState<UserProgressStore>(() => loadProgressStore());
  const [reviewSession, setReviewSession] = useState<ReviewSessionInput | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [studyLessonLocked, setStudyLessonLocked] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [myLeaderboardEntry, setMyLeaderboardEntry] = useState<LeaderboardEntry | null>(null);
  const { isMobile } = useIsMobileViewport();
  const mainRef = useRef<HTMLElement | null>(null);

  // Track Firebase auth state (optional; app works fully without signing in)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setMyLeaderboardEntry(null);
        return;
      }
      try {
        const entry = await fetchMyLeaderboardEntry(user.uid);
        setMyLeaderboardEntry(entry);
      } catch {
        setMyLeaderboardEntry(null);
      }
    });
    return unsubscribe;
  }, []);

  // Silently sync updated stats only if the user is signed in AND already joined the leaderboard
  useEffect(() => {
    if (!authReady || !firebaseUser || !myLeaderboardEntry) return;
    const rs = progress.ratingStats;
    if (!rs) return;
    const puzzlesSolved = loadPuzzleStats().totalSolved;
    const nextStats = {
      rating: rs.rating ?? INITIAL_PLAYER_ELO,
      peakRating: rs.peakRating ?? rs.rating ?? INITIAL_PLAYER_ELO,
      wins: rs.wins ?? 0,
      draws: rs.draws ?? 0,
      losses: rs.losses ?? 0,
      puzzlesSolved,
    };
    if (
      areLeaderboardPayloadsEqual(myLeaderboardEntry, {
        nickname: myLeaderboardEntry.nickname,
        ...nextStats,
      })
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      void saveMyLeaderboardEntry({
        uid: firebaseUser.uid,
        nickname: myLeaderboardEntry.nickname,
        stats: nextStats,
        existingEntry: myLeaderboardEntry,
      })
        .then((saved) => setMyLeaderboardEntry(saved))
        .catch(() => {
          // Non-blocking background sync; manual sync stays available in Лидеры
        });
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [authReady, firebaseUser, myLeaderboardEntry, progress.ratingStats]);

  useLayoutEffect(() => {
    if (mainRef.current) mainRef.current.scrollTop = 0;
    window.scrollTo(0, 0);
  }, [mode]);

  useEffect(() => {
    chessSounds.setEnabled(progress.soundEnabled);
  }, [progress.soundEnabled]);

  const mobileHistoryRef = useRef<AppMode[]>([mode]);
  const modeRef = useRef<AppMode>(mode);
  const isMobileRef = useRef<boolean>(isMobile);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    isMobileRef.current = isMobile;
  }, [isMobile]);

  useEffect(() => {
    if (!isMobile) return;
    if (!isValidAppMode(window.history.state?.knightlyMobileMode)) {
      window.history.replaceState({ knightlyMobileMode: modeRef.current }, '');
    }
    const onPopState = (event: PopStateEvent) => {
      if (!isMobileRef.current) return;
      const stateMode = event.state?.knightlyMobileMode;
      if (isValidAppMode(stateMode)) {
        const stack = mobileHistoryRef.current;
        if (stack.length > 1 && stack[stack.length - 2] === stateMode) {
          stack.pop();
        } else if (stack[stack.length - 1] !== stateMode) {
          stack.push(stateMode);
        }
        setMode(stateMode);
        return;
      }
      if (mobileHistoryRef.current.length > 1) {
        mobileHistoryRef.current.pop();
        setMode(mobileHistoryRef.current[mobileHistoryRef.current.length - 1]);
      } else {
        setMode('home');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [isMobile]);

  const navigateMode = useCallback((nextMode: AppMode) => {
    if (nextMode === modeRef.current) return;
    if (isMobileRef.current) {
      mobileHistoryRef.current.push(nextMode);
      window.history.pushState({ knightlyMobileMode: nextMode }, '');
    }
    setMode(nextMode);
  }, []);

  const goBackMobile = useCallback(() => {
    if (mobileHistoryRef.current.length > 1 && window.history.state?.knightlyMobileMode) {
      window.history.back();
      return;
    }
    if (mobileHistoryRef.current.length > 1) {
      mobileHistoryRef.current.pop();
      setMode(mobileHistoryRef.current[mobileHistoryRef.current.length - 1]);
      return;
    }
    mobileHistoryRef.current = ['home'];
    setMode('home');
  }, []);

  useEffect(() => {
    if (!settingsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSettingsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settingsOpen]);

  const toggleSound = () => {
    setProgress((prev) => {
      const next = { ...prev, soundEnabled: !prev.soundEnabled };
      saveProgressStore(next);
      return next;
    });
  };

  const setHighlightLastMove = useCallback((enabled: boolean) => {
    setProgress((prev) => {
      const next = { ...prev, highlightLastMove: enabled };
      saveProgressStore(next);
      return next;
    });
  }, []);

  const setShowCoordinates = useCallback((enabled: boolean) => {
    setProgress((prev) => {
      const next = { ...prev, showCoordinates: enabled };
      saveProgressStore(next);
      return next;
    });
  }, []);

  const setBoardTheme = useCallback((theme: BoardThemeId) => {
    setProgress((prev) => {
      const next = { ...prev, boardTheme: theme };
      saveProgressStore(next);
      return next;
    });
  }, []);

  const setPlayerDisplayName = useCallback((name: string) => {
    setProgress((prev) => {
      const next = { ...prev, playerDisplayName: name.slice(0, 28) };
      saveProgressStore(next);
      return next;
    });
  }, []);

  const setPonderEnabled = useCallback((enabled: boolean) => {
    setProgress((prev) => {
      const next = { ...prev, ponderEnabled: enabled };
      saveProgressStore(next);
      return next;
    });
  }, []);

  const setPremoveEnabled = useCallback((enabled: boolean) => {
    setProgress((prev) => {
      const next = { ...prev, premoveEnabled: enabled };
      saveProgressStore(next);
      return next;
    });
  }, []);

  const setUnlockAllLessons = useCallback((enabled: boolean) => {
    setProgress((prev) => {
      const next = { ...prev, unlockAllLessons: enabled };
      saveProgressStore(next);
      return next;
    });
  }, []);

  const setMascotEnabled = useCallback((enabled: boolean) => {
    setProgress((prev) => {
      const next = { ...prev, mascotEnabled: enabled };
      saveProgressStore(next);
      return next;
    });
  }, []);

  const setStudyOnboardingDone = useCallback((done: boolean) => {
    setProgress((prev) => {
      const next = { ...prev, studyOnboardingDone: done };
      saveProgressStore(next);
      return next;
    });
  }, []);

  const handleBotLevelChange = useCallback((level: number) => {
    setProgress((prev) => {
      const next = { ...prev, preferredBotLevel: level };
      saveProgressStore(next);
      return next;
    });
  }, []);

  const handleStudyColorChange = useCallback((color: PieceColor) => {
    setProgress((prev) => {
      const next = { ...prev, preferredStudyColor: color };
      saveProgressStore(next);
      return next;
    });
  }, []);

  const handleUpdateLesson = useCallback(
    (
      lessonId: string,
      patch: {
        completed?: boolean;
        quizPassed?: boolean;
        bestQuizAccuracy?: number;
        completedBranchKey?: string;
      }
    ) => {
      setProgress((prev) => updateLessonProgress(prev, lessonId, patch));
    },
    []
  );

  const handleCompleteSacrifice = useCallback((sacrificeId: string) => {
    setProgress((prev) => markSacrificeCompleted(prev, sacrificeId));
  }, []);

  const handleRecordStudyAttempt = useCallback(
    (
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
    ) => {
      setProgress((prev) =>
        recordStudySectionAttempt(prev, {
          section,
          lessonId: result.lessonId,
          topicId: result.topicId,
          topicLabel: result.topicLabel,
          accuracy: result.accuracy,
          completedGames: result.passed ? Math.max(1, result.total) : result.correct,
          totalGames: Math.max(1, result.total),
          attemptsDelta: result.total,
          correctDelta: result.correct,
        })
      );
    },
    []
  );

  const handleSaveGame = useCallback(
    (record: {
      id?: string;
      playerColor: PieceColor;
      botLevel: number;
      result: string;
      resultReason: string;
      pgn: string;
      movesCount: number;
      openingName?: string;
    }) => {
      const gameId = record.id || `${Date.now()}`;
      setProgress((prev) =>
        addSavedGame(prev, {
          ...record,
          id: gameId,
          date: new Date().toISOString(),
        })
      );
    },
    []
  );

  const handleOpenReview = useCallback(
    (payload: ReviewSessionInput) => {
      setReviewSession(payload);
      navigateMode('review');
    },
    [navigateMode]
  );

  const handleSwitchMode = useCallback(
    (nextMode: 'play' | 'study' | 'coach') => {
      navigateMode(nextMode);
    },
    [navigateMode]
  );

  const sidebarItems: Array<{
    id: 'play' | 'study' | 'puzzles' | 'coords' | 'coach' | 'review' | 'stats' | 'leaderboard';
    label: string;
    icon: React.FC<{ className?: string; strokeWidth?: number }>;
  }> = [
    { id: 'play', label: 'Играть', icon: Swords },
    { id: 'study', label: 'Учёба', icon: BookOpen },
    { id: 'puzzles', label: 'Задачи', icon: Puzzle },
    { id: 'coords', label: 'Координаты', icon: Crosshair },
    { id: 'coach', label: 'Подсказки', icon: Compass },
    { id: 'review', label: 'Разбор', icon: BarChart3 },
    { id: 'stats', label: 'Статистика', icon: TrendingUp },
    { id: 'leaderboard', label: 'Лидеры', icon: Trophy },
  ];

  const isFullScreenMobileView =
    isMobile && (mode === 'home' || mode === 'more' || mode === 'settings');

  const isViewportLocked =
    mode === 'play' ||
    mode === 'puzzles' ||
    mode === 'coords' ||
    mode === 'coach' ||
    mode === 'review' ||
    isFullScreenMobileView ||
    (mode === 'study' && studyLessonLocked);

  const mobileBottomNavItems: Array<{
    id: 'home' | 'puzzles' | 'study' | 'review' | 'more';
    label: string;
    icon: React.FC<{ className?: string; strokeWidth?: number }>;
  }> = [
    { id: 'home', label: 'Главная', icon: Home },
    { id: 'puzzles', label: 'Задачи', icon: Puzzle },
    { id: 'study', label: 'Учёба', icon: BookOpen },
    { id: 'review', label: 'Разбор', icon: BarChart3 },
    { id: 'more', label: 'Ещё', icon: MoreHorizontal },
  ];

  const isMoreSectionMode =
    mode === 'more' ||
    mode === 'settings' ||
    mode === 'coach' ||
    mode === 'coords' ||
    mode === 'stats' ||
    mode === 'leaderboard';

  return (
    <BoardSettingsProvider
      value={{
        highlightLastMove: progress.highlightLastMove,
        setHighlightLastMove,
        boardTheme: progress.boardTheme ?? 'knightly',
        setBoardTheme,
        showCoordinates: progress.showCoordinates !== false,
        setShowCoordinates,
        playerDisplayName: progress.playerDisplayName ?? '',
      }}
    >
      <div
        style={isMobile ? { height: 'var(--app-height, 100dvh)' } : undefined}
        className={
          isMobile
            ? 'flex flex-col bg-[#312E2B] text-[#FFFFFF] overflow-hidden pt-[env(safe-area-inset-top)]'
            : `min-h-[100dvh] flex flex-col lg:flex-row bg-[#312E2B] text-[#FFFFFF] overflow-x-clip ${
                isViewportLocked ? 'lg:h-[100dvh] lg:overflow-hidden' : ''
              }`
        }
      >
        {/* Desktop left vertical sidebar */}
        <aside
          aria-label="Навигация"
          className="hidden lg:flex lg:sticky lg:top-0 lg:h-[100dvh] lg:self-start lg:w-[212px] lg:shrink-0 lg:flex-col lg:overflow-y-auto bg-[#262421] border-r border-[#3C3A37] z-30"
        >
          <button
            type="button"
            onClick={() => setMode('play')}
            className="flex items-center px-4 py-4 text-left hover:bg-[#312E2B]/50 transition-colors cursor-pointer"
            aria-label="Knightly"
          >
            <KnightlyLogo className="w-full max-w-[164px] h-auto" />
          </button>

          <nav className="flex flex-col gap-1 px-2.5 pt-2 flex-1">
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              const active =
                mode === item.id ||
                (item.id === 'play' &&
                  (mode === 'home' || mode === 'more' || mode === 'settings'));
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`flex items-center gap-3 w-full h-[42px] rounded-[8px] px-3 text-[14px] font-semibold text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#363430] text-[#FFFFFF]'
                      : 'text-[#BABABA] hover:bg-[#312E2B]/70 hover:text-[#FFFFFF]'
                  }`}
                >
                  <Icon
                    className={`w-[19px] h-[19px] shrink-0 transition-colors ${
                      active ? 'text-[#81B64C]' : 'text-[#9B9892]'
                    }`}
                    strokeWidth={active ? 2 : 1.75}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Bottom Settings item */}
          <div className="p-2.5 border-t border-[#3C3A37]">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="flex items-center gap-3 w-full h-[42px] rounded-[8px] px-3 text-[14px] font-semibold text-[#BABABA] hover:bg-[#312E2B]/70 hover:text-[#FFFFFF] transition-colors cursor-pointer"
            >
              <Settings className="w-[19px] h-[19px] shrink-0 text-[#9B9892]" strokeWidth={1.75} />
              <span>Настройки</span>
            </button>
          </div>
        </aside>

        {/* Mobile thin 48px top bar on Играть screen */}
        {isMobile && mode === 'play' && (
          <header className="flex items-center justify-between px-3 h-[48px] bg-[#262421] border-b border-[#3C3A37] shrink-0">
            <KnightlyLogo className="h-[24px] w-auto" />
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={toggleSound}
                aria-label={progress.soundEnabled ? 'Выключить звук' : 'Включить звук'}
                className="flex h-[40px] w-[40px] items-center justify-center rounded-[8px] text-[#BABABA] hover:text-[#FFFFFF] active:bg-[#312E2B] transition-transform duration-150 active:scale-[0.95] cursor-pointer"
              >
                {progress.soundEnabled ? (
                  <Volume2 className="w-5 h-5 text-[#81B64C]" strokeWidth={1.85} />
                ) : (
                  <VolumeX className="w-5 h-5" strokeWidth={1.85} />
                )}
              </button>
              <button
                type="button"
                onClick={() => navigateMode('settings')}
                aria-label="Настройки"
                className="flex h-[40px] w-[40px] items-center justify-center rounded-[8px] text-[#BABABA] hover:text-[#FFFFFF] active:bg-[#312E2B] transition-transform duration-150 active:scale-[0.95] cursor-pointer"
              >
                <Settings className="w-5 h-5" strokeWidth={1.85} />
              </button>
            </div>
          </header>
        )}

        {/* Tablet compact top bar (769..1023px only; hidden on <=768px mobile & >=1024px desktop) */}
        {!isMobile && (
          <header className="lg:hidden flex items-center justify-between px-3 h-11 bg-[#262421] border-b border-[#3C3A37] shrink-0">
            <KnightlyLogo className="h-[24px] w-auto" />
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={toggleSound}
                aria-label={progress.soundEnabled ? 'Выключить звук' : 'Включить звук'}
                className="p-1.5 rounded-[5px] text-[#BABABA] hover:text-[#FFFFFF] hover:bg-[#312E2B] cursor-pointer"
              >
                {progress.soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-[#81B64C]" strokeWidth={1.75} />
                ) : (
                  <VolumeX className="w-4 h-4" strokeWidth={1.75} />
                )}
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label="Настройки"
                className="p-1.5 rounded-[5px] text-[#BABABA] hover:text-[#FFFFFF] hover:bg-[#312E2B] cursor-pointer"
              >
                <Settings className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>
          </header>
        )}

        {/* Main Content */}
        <main
          ref={mainRef}
          className={
            isMobile
              ? isFullScreenMobileView
                ? 'flex-1 w-full min-w-0 min-h-0 overflow-hidden'
                : `flex-1 w-full min-w-0 min-h-0 px-2 pt-1 pb-[calc(56px+env(safe-area-inset-bottom))] ${
                    isViewportLocked ? 'overflow-hidden' : 'overflow-y-auto overscroll-contain'
                  }`
              : `flex-1 w-full min-w-0 px-2.5 sm:px-4 pb-[68px] lg:pb-3 ${
                  isViewportLocked
                    ? 'py-2 lg:py-2.5 min-h-0 lg:h-full lg:overflow-hidden'
                    : mode === 'study'
                      ? 'py-4 max-w-[1260px] lg:mx-auto'
                      : 'py-4 max-w-[1060px] lg:mx-auto'
                }`
          }
        >
          <div
            key={!isMobile && (mode === 'home' || mode === 'more' || mode === 'settings') ? 'play' : mode}
            className={`animate-view-enter ${isViewportLocked ? 'h-full min-h-0' : ''}`}
          >
            {isMobile && mode === 'home' && (
              <MobileHomeScreen
                progress={progress}
                onStartPlay={() => navigateMode('play')}
                onPlayRecommendedBot={(botLevel) => {
                  handleBotLevelChange(botLevel);
                  navigateMode('play');
                }}
                onOpenPuzzles={() => navigateMode('puzzles')}
                onOpenStats={() => navigateMode('stats')}
                onOpenReview={() => navigateMode('review')}
              />
            )}

            {isMobile && mode === 'more' && (
              <MobileMoreScreen
                activeMode={mode}
                onNavigate={(nextMode) => navigateMode(nextMode)}
                onOpenSettings={() => navigateMode('settings')}
              />
            )}

            {isMobile && mode === 'settings' && (
              <MobileSettingsScreen
                progress={progress}
                onBack={goBackMobile}
                onSetHighlightLastMove={setHighlightLastMove}
                onSetShowCoordinates={setShowCoordinates}
                onSetBoardTheme={setBoardTheme}
                onToggleSound={toggleSound}
                onSetPonderEnabled={setPonderEnabled}
                onSetPremoveEnabled={setPremoveEnabled}
                onSetPreferredBotLevel={handleBotLevelChange}
                onSetUnlockAllLessons={setUnlockAllLessons}
                onSetMascotEnabled={setMascotEnabled}
                onSetPlayerDisplayName={setPlayerDisplayName}
                onResetStudyOnboarding={() => {
                  setStudyOnboardingDone(false);
                  navigateMode('study');
                }}
              />
            )}

            {mode === 'study' && (
              <StudyMode
                mainRef={mainRef}
                progress={progress}
                onStudyColorChange={handleStudyColorChange}
                onUpdateLesson={handleUpdateLesson}
                onCompleteSacrifice={handleCompleteSacrifice}
                onRecordStudyAttempt={handleRecordStudyAttempt}
                onLessonViewportLockChange={setStudyLessonLocked}
                onDismissOnboarding={() => setStudyOnboardingDone(true)}
              />
            )}

            {(mode === 'play' || (!isMobile && (mode === 'home' || mode === 'more' || mode === 'settings'))) && (
              <PlayMode
                initialBotLevel={progress.preferredBotLevel}
                ponderEnabled={progress.ponderEnabled}
                premoveEnabled={progress.premoveEnabled !== false}
                ratingStats={progress.ratingStats}
                onBotLevelChange={handleBotLevelChange}
                onOpenReview={handleOpenReview}
                onSaveGame={handleSaveGame}
                onSwitchMode={handleSwitchMode}
              />
            )}

            {mode === 'puzzles' && <PuzzlesMode />}

            {mode === 'coords' && <CoordinatesMode />}

            {mode === 'coach' && <CoachMode onSwitchMode={handleSwitchMode} />}

            {mode === 'review' && (
              <GameReviewMode
                initialSession={reviewSession}
                savedGames={progress.savedGames}
              />
            )}

            {mode === 'stats' && progress.ratingStats && (
              <StatsMode
                ratingStats={progress.ratingStats}
                onStartPlay={() => navigateMode('play')}
                onOpenPuzzles={() => navigateMode('puzzles')}
              />
            )}

            {mode === 'leaderboard' && (
              <LeaderboardMode
                ratingStats={progress.ratingStats}
                authReady={authReady}
                firebaseUser={firebaseUser}
                myEntry={myLeaderboardEntry}
                onMyEntryChange={setMyLeaderboardEntry}
              />
            )}
          </div>
        </main>

        {/* Bottom navigation bar: 5 tabs on mobile (<768px), 7 tabs on tablet (768..1023px) */}
        {isMobile ? (
          <nav
            aria-label="Мобильная навигация"
            className="fixed bottom-0 inset-x-0 z-40 grid grid-cols-5 h-[calc(56px+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] bg-[#262421] border-t border-[#3C3A37] shadow-[0_-2px_10px_rgba(0,0,0,0.3)]"
          >
            {mobileBottomNavItems.map((item) => {
              const Icon = item.icon;
              const active =
                item.id === 'more' ? isMoreSectionMode : mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateMode(item.id)}
                  className={`flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-0.5 text-[10.5px] font-bold transition-[color,transform,opacity] duration-150 active:scale-[0.96] cursor-pointer ${
                    active ? 'text-[#81B64C] bg-[#312E2B]/55' : 'text-[#BABABA]'
                  }`}
                >
                  <Icon className="w-[21px] h-[21px] shrink-0" strokeWidth={active ? 2.15 : 1.75} />
                  <span className="truncate max-w-full px-0.5">{item.label}</span>
                </button>
              );
            })}
          </nav>
        ) : (
          <nav
            aria-label="Мобильная навигация"
            className="lg:hidden fixed bottom-0 inset-x-0 z-40 grid grid-cols-8 h-14 bg-[#262421] border-t border-[#3C3A37] shadow-[0_-2px_10px_rgba(0,0,0,0.3)]"
          >
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              const active = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-colors cursor-pointer ${
                    active ? 'text-[#81B64C] bg-[#312E2B]/60' : 'text-[#BABABA]'
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={1.75} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        )}

        {/* Categorized Settings Modal (desktop & tablet only) */}
        {!isMobile && (
          <SettingsModal
            open={settingsOpen}
            onClose={() => setSettingsOpen(false)}
            progress={progress}
            isMobile={isMobile}
            onSetHighlightLastMove={setHighlightLastMove}
            onSetShowCoordinates={setShowCoordinates}
            onSetBoardTheme={setBoardTheme}
            onToggleSound={toggleSound}
            onSetPonderEnabled={setPonderEnabled}
            onSetPremoveEnabled={setPremoveEnabled}
            onSetPreferredBotLevel={handleBotLevelChange}
            onSetUnlockAllLessons={setUnlockAllLessons}
            onSetMascotEnabled={setMascotEnabled}
            onSetPlayerDisplayName={setPlayerDisplayName}
            onResetStudyOnboarding={() => {
              setStudyOnboardingDone(false);
              setSettingsOpen(false);
              setMode('study');
            }}
          />
        )}

        <DebugPanel />
      </div>
    </BoardSettingsProvider>
  );
}
