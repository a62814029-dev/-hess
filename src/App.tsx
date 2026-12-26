import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Compass,
  Crosshair,
  Flame,
  MoreHorizontal,
  Puzzle,
  Settings,
  Swords,
  TrendingUp,
  Volume2,
  VolumeX,
  X,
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
import { KnSwitch } from './components/ui/Primitives';
import { BoardSettingsProvider } from './contexts/BoardSettingsContext';
import { useIsMobileViewport } from './hooks/useIsMobileViewport';

export default function App() {
  // Open directly on Играть — no landing hero page
  const [mode, setMode] = useState<AppMode>('play');
  const [progress, setProgress] = useState<UserProgressStore>(() => loadProgressStore());
  const [reviewSession, setReviewSession] = useState<ReviewSessionInput | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [studyLessonLocked, setStudyLessonLocked] = useState(false);
  const { isMobile } = useIsMobileViewport();
  const mainRef = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    if (mainRef.current) mainRef.current.scrollTop = 0;
    window.scrollTo(0, 0);
  }, [mode]);

  useEffect(() => {
    chessSounds.setEnabled(progress.soundEnabled);
  }, [progress.soundEnabled]);

  useEffect(() => {
    if (!settingsOpen && !moreOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSettingsOpen(false);
        setMoreOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settingsOpen, moreOpen]);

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

  const handleOpenReview = useCallback((payload: ReviewSessionInput) => {
    setReviewSession(payload);
    setMode('review');
  }, []);

  const handleSwitchMode = useCallback((nextMode: 'play' | 'study' | 'coach') => {
    setMode(nextMode);
  }, []);

  const sidebarItems: Array<{
    id: 'play' | 'study' | 'puzzles' | 'coords' | 'coach' | 'review' | 'stats';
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
  ];

  const isViewportLocked =
    mode === 'play' ||
    mode === 'puzzles' ||
    mode === 'coords' ||
    mode === 'coach' ||
    mode === 'review' ||
    (mode === 'study' && studyLessonLocked);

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
              const active = mode === item.id || (item.id === 'play' && mode === 'home');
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
        {isMobile && (mode === 'play' || mode === 'home') && (
          <header className="flex items-center justify-between px-3 h-[48px] bg-[#262421] border-b border-[#3C3A37] shrink-0">
            <KnightlyLogo className="h-[26px] w-auto" />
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
                onClick={() => setSettingsOpen(true)}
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
              ? `flex-1 w-full min-w-0 min-h-0 px-2 pt-1 pb-[calc(56px+env(safe-area-inset-bottom))] ${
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
            key={mode === 'home' ? 'play' : mode}
            className={`animate-view-enter ${isViewportLocked ? 'h-full min-h-0' : ''}`}
          >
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

            {(mode === 'play' || mode === 'home') && (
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
                onStartPlay={() => setMode('play')}
                onOpenPuzzles={() => setMode('puzzles')}
              />
            )}
          </div>
        </main>

        {/* Bottom navigation bar: 5 tabs on mobile (<=768px), 5 tabs on tablet (769..1023px) */}
        {isMobile ? (
          <nav
            aria-label="Мобильная навигация"
            className="fixed bottom-0 inset-x-0 z-40 grid grid-cols-5 h-[calc(56px+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] bg-[#262421] border-t border-[#3C3A37] shadow-[0_-2px_10px_rgba(0,0,0,0.3)]"
          >
            {sidebarItems
              .filter((item) => item.id !== 'puzzles' && item.id !== 'stats' && item.id !== 'coords')
              .map((item) => {
                const Icon = item.icon;
                const active = mode === item.id && !moreOpen;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      setMode(item.id);
                    }}
                    className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-[color,transform,opacity] duration-200 active:scale-[0.97] cursor-pointer ${
                      active ? 'text-[#81B64C] bg-[#312E2B]/55' : 'text-[#BABABA]'
                    }`}
                  >
                    <Icon className="w-[22px] h-[22px]" strokeWidth={active ? 2.1 : 1.75} />
                    <span className="truncate max-w-full px-0.5">{item.label}</span>
                  </button>
                );
              })}
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition-[color,transform,opacity] duration-200 active:scale-[0.97] cursor-pointer ${
                moreOpen || mode === 'puzzles' || mode === 'stats' || mode === 'coords'
                  ? 'text-[#81B64C] bg-[#312E2B]/55'
                  : 'text-[#BABABA]'
              }`}
            >
              <MoreHorizontal
                className="w-[22px] h-[22px]"
                strokeWidth={
                  moreOpen || mode === 'puzzles' || mode === 'stats' || mode === 'coords' ? 2.1 : 1.75
                }
              />
              <span>Ещё</span>
            </button>
          </nav>
        ) : (
          <nav
            aria-label="Мобильная навигация"
            className="lg:hidden fixed bottom-0 inset-x-0 z-40 grid grid-cols-7 h-14 bg-[#262421] border-t border-[#3C3A37] shadow-[0_-2px_10px_rgba(0,0,0,0.3)]"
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

        {/* Mobile "Ещё" fixed sheet */}
        {isMobile && moreOpen && (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3 pb-[calc(64px+env(safe-area-inset-bottom))]"
            onClick={() => setMoreOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Дополнительные настройки"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-[8px] bg-[#262421] border border-[#3C3A37] shadow-[0_12px_36px_rgba(0,0,0,0.6)] p-4 space-y-3 animate-fade-slide"
            >
              <div className="flex items-center justify-between pb-2 border-b border-[#3C3A37]">
                <h2 className="text-[16px] font-bold text-[#FFFFFF]">Ещё</h2>
                <button
                  type="button"
                  onClick={() => setMoreOpen(false)}
                  aria-label="Закрыть"
                  className="flex h-[40px] w-[40px] items-center justify-center rounded-[6px] text-[#BABABA] active:bg-[#312E2B]"
                >
                  <X className="w-5 h-5" strokeWidth={1.75} />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    setMode('puzzles');
                  }}
                  className={`flex min-h-[48px] w-full items-center gap-2 rounded-[8px] border px-3 text-[13.5px] font-bold transition-colors cursor-pointer ${
                    mode === 'puzzles'
                      ? 'bg-[#2C3326]/75 border-[#81B64C]/45 text-[#FFFFFF]'
                      : 'bg-[#312E2B] border-[#3C3A37] text-[#FFFFFF] active:bg-[#3C3A37]'
                  }`}
                >
                  <Puzzle className="w-4 h-4 text-[#81B64C] shrink-0" strokeWidth={1.9} />
                  <span>Задачи</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    setMode('coords');
                  }}
                  className={`flex min-h-[48px] w-full items-center gap-2 rounded-[8px] border px-3 text-[13.5px] font-bold transition-colors cursor-pointer ${
                    mode === 'coords'
                      ? 'bg-[#2C3326]/75 border-[#81B64C]/45 text-[#FFFFFF]'
                      : 'bg-[#312E2B] border-[#3C3A37] text-[#FFFFFF] active:bg-[#3C3A37]'
                  }`}
                >
                  <Crosshair className="w-4 h-4 text-[#81B64C] shrink-0" strokeWidth={1.9} />
                  <span className="truncate">Координаты</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    setMode('stats');
                  }}
                  className={`col-span-2 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[8px] border px-3 text-[13.5px] font-bold transition-colors cursor-pointer ${
                    mode === 'stats'
                      ? 'bg-[#2C3326]/75 border-[#81B64C]/45 text-[#FFFFFF]'
                      : 'bg-[#312E2B] border-[#3C3A37] text-[#FFFFFF] active:bg-[#3C3A37]'
                  }`}
                >
                  <TrendingUp className="w-4 h-4 text-[#81B64C] shrink-0" strokeWidth={1.9} />
                  <span>Статистика</span>
                </button>
              </div>

              {/* Real Streak & Game Statistics */}
              {(() => {
                const games = progress.savedGames ?? [];
                let wins = 0;
                let draws = 0;
                let losses = 0;
                for (const g of games) {
                  if (g.result === '1/2-1/2') draws += 1;
                  else if (
                    (g.result === '1-0' && g.playerColor === 'w') ||
                    (g.result === '0-1' && g.playerColor === 'b')
                  ) {
                    wins += 1;
                  } else {
                    losses += 1;
                  }
                }
                const streak = progress.dailyStreak?.currentStreak ?? 0;
                const best = Math.max(progress.dailyStreak?.bestStreak ?? 0, streak);
                return (
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-[8px] bg-[#312E2B] border border-[#3C3A37] p-2.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#BABABA]">
                        <Flame className="w-3.5 h-3.5 text-[#F59E0B]" strokeWidth={2} />
                        Серия
                      </div>
                      <div className="mt-1 font-mono text-[16px] font-bold text-[#FFFFFF] tabular-nums">
                        {streak} дн.
                      </div>
                      <div className="text-[11px] text-[#9B9892] tabular-nums">
                        Лучшая: {best} дн.
                      </div>
                    </div>
                    <div className="rounded-[8px] bg-[#312E2B] border border-[#3C3A37] p-2.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#BABABA]">
                        <BarChart3 className="w-3.5 h-3.5 text-[#81B64C]" strokeWidth={2} />
                        Статистика
                      </div>
                      <div className="mt-1 font-mono text-[16px] font-bold text-[#FFFFFF] tabular-nums">
                        {games.length} игр
                      </div>
                      <div className="text-[11px] font-mono text-[#9B9892] tabular-nums">
                        +{wins} / ={draws} / -{losses}
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div className="divide-y divide-[#3C3A37]">
                <KnSwitch
                  checked={progress.highlightLastMove}
                  onChange={setHighlightLastMove}
                  label="Подсвечивать последний ход"
                />
                <KnSwitch
                  checked={progress.showCoordinates !== false}
                  onChange={setShowCoordinates}
                  label="Координаты доски (a–h, 1–8)"
                />
                <KnSwitch
                  checked={progress.soundEnabled}
                  onChange={toggleSound}
                  label="Звук ходов"
                />
                <KnSwitch
                  checked={progress.ponderEnabled}
                  onChange={setPonderEnabled}
                  label="Думать во время хода соперника"
                />
                <KnSwitch
                  checked={progress.premoveEnabled !== false}
                  onChange={setPremoveEnabled}
                  label="Предварительные ходы"
                />
                <KnSwitch
                  checked={progress.mascotEnabled !== false}
                  onChange={setMascotEnabled}
                  label="Конь-помощник в учёбе"
                />
              </div>

              <div className="grid grid-cols-1 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    setSettingsOpen(true);
                  }}
                  className="btn-chess-secondary flex min-h-[46px] w-full items-center justify-center gap-2 rounded-[8px] text-[14px] font-semibold cursor-pointer"
                >
                  <Settings className="w-4 h-4 text-[#BABABA]" strokeWidth={1.75} />
                  Все настройки
                </button>
                <button
                  type="button"
                  onClick={() => setMoreOpen(false)}
                  className="btn-chess-primary min-h-[46px] w-full rounded-[8px] text-[14px] font-bold cursor-pointer"
                >
                  Готово
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Categorized Settings Modal */}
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

        <DebugPanel />
      </div>
    </BoardSettingsProvider>
  );
}
