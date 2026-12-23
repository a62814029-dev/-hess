import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Compass,
  Flame,
  MoreHorizontal,
  Settings,
  Swords,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { AppMode, PieceColor, UserProgressStore } from './types/chess';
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
import { GameReviewMode, type ReviewSessionInput } from './components/GameReviewMode';
import { DebugPanel } from './components/DebugPanel';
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

  const setPonderEnabled = useCallback((enabled: boolean) => {
    setProgress((prev) => {
      const next = { ...prev, ponderEnabled: enabled };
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
      playerColor: PieceColor;
      botLevel: number;
      result: string;
      resultReason: string;
      pgn: string;
      movesCount: number;
      openingName?: string;
    }) => {
      setProgress((prev) =>
        addSavedGame(prev, {
          id: `${Date.now()}`,
          date: new Date().toISOString(),
          ...record,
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
    id: 'play' | 'study' | 'coach' | 'review';
    label: string;
    icon: React.FC<{ className?: string; strokeWidth?: number }>;
  }> = [
    { id: 'play', label: 'Играть', icon: Swords },
    { id: 'study', label: 'Учёба', icon: BookOpen },
    { id: 'coach', label: 'Подсказки', icon: Compass },
    { id: 'review', label: 'Разбор', icon: BarChart3 },
  ];

  const isViewportLocked =
    mode === 'play' ||
    mode === 'coach' ||
    mode === 'review' ||
    (mode === 'study' && studyLessonLocked);

  return (
    <BoardSettingsProvider
      value={{
        highlightLastMove: progress.highlightLastMove,
        setHighlightLastMove,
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
        {/* Desktop left vertical sidebar (200px) */}
        <aside
          aria-label="Навигация"
          className="hidden lg:flex lg:w-[200px] lg:shrink-0 lg:flex-col bg-[#262421] border-r border-[#3C3A37] shadow-[2px_0_12px_rgba(0,0,0,0.3)] z-30"
        >
          {/* App title (no chess.com branding/logo) */}
          <button
            type="button"
            onClick={() => setMode('play')}
            className="flex items-center gap-2 px-4 py-4 text-left hover:bg-[#312E2B]/60 transition-colors cursor-pointer"
          >
            <img
              src="./icons/icon-192.png"
              alt=""
              className="w-7 h-7 shrink-0 rounded-[7px] object-cover"
              aria-hidden="true"
            />
            <span className="text-[14px] font-bold leading-tight text-[#FFFFFF]">
              Шахматный тренер
            </span>
          </button>

          <nav className="flex flex-col gap-0.5 px-2 pt-1 flex-1">
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              const active = mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`flex items-center gap-3 w-full rounded-[6px] px-3 py-2.5 text-[14px] font-bold text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#3C3A37] text-[#FFFFFF]'
                      : 'text-[#BABABA] hover:bg-[#312E2B] hover:text-[#FFFFFF]'
                  }`}
                >
                  <Icon
                    className={`w-5 h-5 shrink-0 ${active ? 'text-[#81B64C]' : 'text-[#BABABA]'}`}
                    strokeWidth={1.75}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Bottom Settings item */}
          <div className="p-2 border-t border-[#3C3A37] space-y-0.5">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="flex items-center gap-3 w-full rounded-[6px] px-3 py-2.5 text-[14px] font-bold text-[#BABABA] hover:bg-[#312E2B] hover:text-[#FFFFFF] transition-colors cursor-pointer"
            >
              <Settings className="w-5 h-5 shrink-0" strokeWidth={1.75} />
              <span>Настройки</span>
            </button>
          </div>
        </aside>

        {/* Mobile thin 48px top bar on Играть screen */}
        {isMobile && (mode === 'play' || mode === 'home') && (
          <header className="flex items-center justify-between px-3 h-[48px] bg-[#262421] border-b border-[#3C3A37] shrink-0">
            <span className="text-[16px] font-bold tracking-tight text-[#FFFFFF]">
              Шахматный тренер
            </span>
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
            <span className="text-[14px] font-bold text-[#FFFFFF]">Шахматный тренер</span>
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
              onBotLevelChange={handleBotLevelChange}
              onOpenReview={handleOpenReview}
              onSaveGame={handleSaveGame}
              onSwitchMode={handleSwitchMode}
            />
          )}

          {mode === 'coach' && <CoachMode onSwitchMode={handleSwitchMode} />}

          {mode === 'review' && (
            <GameReviewMode
              initialSession={reviewSession}
              savedGames={progress.savedGames}
            />
          )}
        </main>

        {/* Bottom navigation bar: 5 tabs on mobile (<=768px), 4 tabs on tablet (769..1023px) */}
        {isMobile ? (
          <nav
            aria-label="Мобильная навигация"
            className="fixed bottom-0 inset-x-0 z-40 grid grid-cols-5 h-[calc(56px+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] bg-[#262421] border-t border-[#3C3A37] shadow-[0_-2px_10px_rgba(0,0,0,0.3)]"
          >
            {sidebarItems.map((item) => {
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
                moreOpen ? 'text-[#81B64C] bg-[#312E2B]/55' : 'text-[#BABABA]'
              }`}
            >
              <MoreHorizontal className="w-[22px] h-[22px]" strokeWidth={moreOpen ? 2.1 : 1.75} />
              <span>Ещё</span>
            </button>
          </nav>
        ) : (
          <nav
            aria-label="Мобильная навигация"
            className="lg:hidden fixed bottom-0 inset-x-0 z-40 grid grid-cols-4 h-14 bg-[#262421] border-t border-[#3C3A37] shadow-[0_-2px_10px_rgba(0,0,0,0.3)]"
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

              <label className="flex min-h-[44px] items-center justify-between gap-3 cursor-pointer select-none">
                <span className="text-[14px] font-medium text-[#FFFFFF]">
                  Подсвечивать последний ход
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={progress.highlightLastMove}
                  onClick={() => setHighlightLastMove(!progress.highlightLastMove)}
                  className={`relative inline-flex h-6 w-11 shrink-0 rounded-[5px] border transition-colors cursor-pointer ${
                    progress.highlightLastMove
                      ? 'bg-[#81B64C] border-[#81B64C]'
                      : 'bg-[#312E2B] border-[#3C3A37]'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 my-[3px] rounded-[3px] bg-[#FFFFFF] transition-transform ${
                      progress.highlightLastMove ? 'translate-x-[22px]' : 'translate-x-[3px]'
                    }`}
                  />
                </button>
              </label>

              <label className="flex min-h-[44px] items-center justify-between gap-3 cursor-pointer select-none pt-2 border-t border-[#3C3A37]">
                <span className="text-[14px] font-medium text-[#FFFFFF]">Звук ходов</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={progress.soundEnabled}
                  onClick={toggleSound}
                  className={`relative inline-flex h-6 w-11 shrink-0 rounded-[5px] border transition-colors cursor-pointer ${
                    progress.soundEnabled
                      ? 'bg-[#81B64C] border-[#81B64C]'
                      : 'bg-[#312E2B] border-[#3C3A37]'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 my-[3px] rounded-[3px] bg-[#FFFFFF] transition-transform ${
                      progress.soundEnabled ? 'translate-x-[22px]' : 'translate-x-[3px]'
                    }`}
                  />
                </button>
              </label>

              <label className="flex min-h-[44px] items-center justify-between gap-3 cursor-pointer select-none pt-2 border-t border-[#3C3A37]">
                <span className="text-[14px] font-medium text-[#FFFFFF] leading-snug">
                  Думать во время хода соперника (Ponder)
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={progress.ponderEnabled}
                  onClick={() => setPonderEnabled(!progress.ponderEnabled)}
                  className={`relative inline-flex h-6 w-11 shrink-0 rounded-[5px] border transition-colors cursor-pointer ${
                    progress.ponderEnabled
                      ? 'bg-[#81B64C] border-[#81B64C]'
                      : 'bg-[#312E2B] border-[#3C3A37]'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 my-[3px] rounded-[3px] bg-[#FFFFFF] transition-transform ${
                      progress.ponderEnabled ? 'translate-x-[22px]' : 'translate-x-[3px]'
                    }`}
                  />
                </button>
              </label>

              <label className="flex min-h-[44px] items-center justify-between gap-3 cursor-pointer select-none pt-2 border-t border-[#3C3A37]">
                <span className="text-[14px] font-medium text-[#FFFFFF] leading-snug">
                  Открыть все уроки (для проверки)
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(progress.unlockAllLessons)}
                  onClick={() => setUnlockAllLessons(!progress.unlockAllLessons)}
                  className={`relative inline-flex h-6 w-11 shrink-0 rounded-[5px] border transition-colors cursor-pointer ${
                    progress.unlockAllLessons
                      ? 'bg-[#81B64C] border-[#81B64C]'
                      : 'bg-[#312E2B] border-[#3C3A37]'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 my-[3px] rounded-[3px] bg-[#FFFFFF] transition-transform ${
                      progress.unlockAllLessons ? 'translate-x-[22px]' : 'translate-x-[3px]'
                    }`}
                  />
                </button>
              </label>

              <label className="flex min-h-[44px] items-center justify-between gap-3 cursor-pointer select-none pt-2 border-t border-[#3C3A37]">
                <span className="text-[14px] font-medium text-[#FFFFFF] leading-snug">
                  Конь-помощник в учёбе
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={progress.mascotEnabled !== false}
                  onClick={() => setMascotEnabled(progress.mascotEnabled === false)}
                  className={`relative inline-flex h-6 w-11 shrink-0 rounded-[5px] border transition-colors cursor-pointer ${
                    progress.mascotEnabled !== false
                      ? 'bg-[#81B64C] border-[#81B64C]'
                      : 'bg-[#312E2B] border-[#3C3A37]'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 my-[3px] rounded-[3px] bg-[#FFFFFF] transition-transform ${
                      progress.mascotEnabled !== false ? 'translate-x-[22px]' : 'translate-x-[3px]'
                    }`}
                  />
                </button>
              </label>

              <button
                type="button"
                onClick={() => {
                  setStudyOnboardingDone(false);
                  setMoreOpen(false);
                  setMode('study');
                }}
                className="btn-chess-secondary min-h-[48px] w-full rounded-[6px] text-[14px] font-bold cursor-pointer"
              >
                Показать подсказки учёбы снова
              </button>



              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  window.dispatchEvent(new Event('toggle-chess-debug'));
                }}
                className="btn-chess-secondary min-h-[48px] w-full rounded-[6px] text-[14px] font-bold cursor-pointer"
              >
                Отладка движка и экрана
              </button>

              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="btn-chess-primary min-h-[48px] w-full rounded-[6px] text-[14px] font-bold cursor-pointer"
              >
                Готово
              </button>
            </div>
          </div>
        )}

        {/* Settings modal */}
        {settingsOpen && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
            onClick={() => setSettingsOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Настройки"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xs rounded-[6px] bg-[#262421] border border-[#3C3A37] shadow-[0_8px_32px_rgba(0,0,0,0.55)] p-4 space-y-3 animate-fade-slide"
            >
              <div className="flex items-center justify-between pb-2 border-b border-[#3C3A37]">
                <h2 className="text-[16px] font-bold text-[#FFFFFF]">Настройки</h2>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  aria-label="Закрыть настройки"
                  className="text-[#BABABA] hover:text-[#FFFFFF] p-0.5 cursor-pointer"
                >
                  <X className="w-4 h-4" strokeWidth={1.75} />
                </button>
              </div>

              <label className="flex items-center justify-between gap-3 cursor-pointer select-none">
                <span className="text-[13px] font-medium text-[#FFFFFF]">
                  Подсвечивать последний ход
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={progress.highlightLastMove}
                  onClick={() => setHighlightLastMove(!progress.highlightLastMove)}
                  className={`relative inline-flex h-5 w-9 shrink-0 rounded-[5px] border transition-colors cursor-pointer ${
                    progress.highlightLastMove
                      ? 'bg-[#81B64C] border-[#81B64C]'
                      : 'bg-[#312E2B] border-[#3C3A37]'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-3.5 w-3.5 my-[2px] rounded-[3px] bg-[#FFFFFF] transition-transform ${
                      progress.highlightLastMove ? 'translate-x-[17px]' : 'translate-x-[2px]'
                    }`}
                  />
                </button>
              </label>

              <label className="flex items-center justify-between gap-3 cursor-pointer select-none pt-2.5 border-t border-[#3C3A37]">
                <span className="text-[13px] font-medium text-[#FFFFFF]">Звук ходов</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={progress.soundEnabled}
                  onClick={toggleSound}
                  className={`relative inline-flex h-5 w-9 shrink-0 rounded-[5px] border transition-colors cursor-pointer ${
                    progress.soundEnabled
                      ? 'bg-[#81B64C] border-[#81B64C]'
                      : 'bg-[#312E2B] border-[#3C3A37]'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-3.5 w-3.5 my-[2px] rounded-[3px] bg-[#FFFFFF] transition-transform ${
                      progress.soundEnabled ? 'translate-x-[17px]' : 'translate-x-[2px]'
                    }`}
                  />
                </button>
              </label>

              <label className="flex items-center justify-between gap-3 cursor-pointer select-none pt-2.5 border-t border-[#3C3A37]">
                <span className="text-[13px] font-medium text-[#FFFFFF] leading-snug">
                  Думать во время хода соперника (Ponder)
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={progress.ponderEnabled}
                  onClick={() => setPonderEnabled(!progress.ponderEnabled)}
                  className={`relative inline-flex h-5 w-9 shrink-0 rounded-[5px] border transition-colors cursor-pointer ${
                    progress.ponderEnabled
                      ? 'bg-[#81B64C] border-[#81B64C]'
                      : 'bg-[#312E2B] border-[#3C3A37]'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-3.5 w-3.5 my-[2px] rounded-[3px] bg-[#FFFFFF] transition-transform ${
                      progress.ponderEnabled ? 'translate-x-[17px]' : 'translate-x-[2px]'
                    }`}
                  />
                </button>
              </label>

              <label className="flex items-center justify-between gap-3 cursor-pointer select-none pt-2.5 border-t border-[#3C3A37]">
                <span className="text-[13px] font-medium text-[#FFFFFF] leading-snug">
                  Открыть все уроки (для проверки)
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(progress.unlockAllLessons)}
                  onClick={() => setUnlockAllLessons(!progress.unlockAllLessons)}
                  className={`relative inline-flex h-5 w-9 shrink-0 rounded-[5px] border transition-colors cursor-pointer ${
                    progress.unlockAllLessons
                      ? 'bg-[#81B64C] border-[#81B64C]'
                      : 'bg-[#312E2B] border-[#3C3A37]'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-3.5 w-3.5 my-[2px] rounded-[3px] bg-[#FFFFFF] transition-transform ${
                      progress.unlockAllLessons ? 'translate-x-[17px]' : 'translate-x-[2px]'
                    }`}
                  />
                </button>
              </label>

              <label className="flex items-center justify-between gap-3 cursor-pointer select-none pt-2.5 border-t border-[#3C3A37]">
                <span className="text-[13px] font-medium text-[#FFFFFF] leading-snug">
                  Конь-помощник в учёбе
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={progress.mascotEnabled !== false}
                  onClick={() => setMascotEnabled(progress.mascotEnabled === false)}
                  className={`relative inline-flex h-5 w-9 shrink-0 rounded-[5px] border transition-colors cursor-pointer ${
                    progress.mascotEnabled !== false
                      ? 'bg-[#81B64C] border-[#81B64C]'
                      : 'bg-[#312E2B] border-[#3C3A37]'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-3.5 w-3.5 my-[2px] rounded-[3px] bg-[#FFFFFF] transition-transform ${
                      progress.mascotEnabled !== false ? 'translate-x-[17px]' : 'translate-x-[2px]'
                    }`}
                  />
                </button>
              </label>

              <button
                type="button"
                onClick={() => {
                  setStudyOnboardingDone(false);
                  setSettingsOpen(false);
                  setMode('study');
                }}
                className="btn-chess-secondary w-full rounded-[6px] py-2 text-xs font-bold cursor-pointer"
              >
                Показать подсказки учёбы снова
              </button>



              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                className={`btn-chess-secondary w-full rounded-[6px] font-bold mt-1 cursor-pointer ${
                  isMobile ? 'min-h-[48px] text-[14px]' : 'py-2 text-xs'
                }`}
              >
                Готово
              </button>
            </div>
          </div>
        )}

        <DebugPanel />
      </div>
    </BoardSettingsProvider>
  );
}
