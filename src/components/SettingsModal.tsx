import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Check,
  Cpu,
  Flame,
  Grid3X3,
  Shield,
  Swords,
  User,
  Volume2,
  X,
} from 'lucide-react';
import type { BoardThemeId, UserProgressStore } from '../types/chess';
import { BOARD_THEMES } from '../contexts/BoardSettingsContext';
import { estimateBotElo, getBotTitle } from '../engine/stockfishService';
import { chessSounds } from '../utils/sounds';
import { KnSwitch } from './ui/Primitives';

type SettingsTab = 'profile' | 'game' | 'board' | 'sound' | 'study' | 'system';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  progress: UserProgressStore;
  isMobile: boolean;
  onSetHighlightLastMove: (enabled: boolean) => void;
  onSetShowCoordinates: (enabled: boolean) => void;
  onSetBoardTheme: (theme: BoardThemeId) => void;
  onToggleSound: () => void;
  onSetPonderEnabled: (enabled: boolean) => void;
  onSetPremoveEnabled: (enabled: boolean) => void;
  onSetPreferredBotLevel: (level: number) => void;
  onSetUnlockAllLessons: (enabled: boolean) => void;
  onSetMascotEnabled: (enabled: boolean) => void;
  onSetPlayerDisplayName: (name: string) => void;
  onResetStudyOnboarding: () => void;
}

const TABS: Array<{
  id: SettingsTab;
  label: string;
  icon: React.FC<{ className?: string; strokeWidth?: number }>;
}> = [
  { id: 'profile', label: 'Профиль', icon: User },
  { id: 'game', label: 'Игра', icon: Swords },
  { id: 'board', label: 'Доска', icon: Grid3X3 },
  { id: 'sound', label: 'Звук', icon: Volume2 },
  { id: 'study', label: 'Обучение', icon: BookOpen },
  { id: 'system', label: 'Данные', icon: Shield },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  progress,
  isMobile,
  onSetHighlightLastMove,
  onSetShowCoordinates,
  onSetBoardTheme,
  onToggleSound,
  onSetPonderEnabled,
  onSetPremoveEnabled,
  onSetPreferredBotLevel,
  onSetUnlockAllLessons,
  onSetMascotEnabled,
  onSetPlayerDisplayName,
  onResetStudyOnboarding,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('game');
  const [nameDraft, setNameDraft] = useState(progress.playerDisplayName ?? '');
  const [nameSaved, setNameSaved] = useState(false);

  const stats = useMemo(() => {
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
    const openingDone = Object.values(progress.lessons ?? {}).filter((l) => l.completed).length;
    const mgDone = Object.values(progress.middlegameLessons ?? {}).filter((l) => l.completed).length;
    const egDone = Object.values(progress.endgameLessons ?? {}).filter((l) => l.completed).length;
    const sacDone = Object.values(progress.sacrificesCompleted ?? {}).filter(Boolean).length;

    return {
      totalGames: games.length,
      wins,
      draws,
      losses,
      streak: progress.dailyStreak?.currentStreak ?? 0,
      bestStreak: Math.max(progress.dailyStreak?.bestStreak ?? 0, progress.dailyStreak?.currentStreak ?? 0),
      completedLessons: openingDone + mgDone + egDone + sacDone,
    };
  }, [progress]);

  if (!open) return null;

  const currentBoardTheme: BoardThemeId = progress.boardTheme ?? 'knightly';
  const showCoords = progress.showCoordinates !== false;

  const handleSaveName = () => {
    onSetPlayerDisplayName(nameDraft.trim().slice(0, 28));
    setNameSaved(true);
    window.setTimeout(() => setNameSaved(false), 1600);
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex bg-black/65 ${
        isMobile ? 'items-end justify-center' : 'items-center justify-center p-4'
      }`}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Настройки Knightly"
        onClick={(e) => e.stopPropagation()}
        className={`w-full bg-[#262421] border border-[#3C3A37] shadow-[0_16px_48px_rgba(0,0,0,0.6)] flex flex-col overflow-hidden animate-fade-slide ${
          isMobile
            ? 'max-h-[88dvh] rounded-t-[16px] pb-[env(safe-area-inset-bottom)]'
            : 'max-w-[700px] h-[520px] max-h-[86dvh] rounded-[10px]'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#3C3A37] shrink-0">
          <div>
            <h2 className="text-[17px] font-bold text-[#FFFFFF] leading-tight">Настройки</h2>
            <p className="text-[12px] text-[#9A9690] mt-0.5">
              Все изменения сохраняются автоматически в этом браузере
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть настройки"
            className="flex h-9 w-9 items-center justify-center rounded-[8px] text-[#BABABA] hover:bg-[#312E2B] hover:text-[#FFFFFF] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Body */}
        <div className={`flex flex-1 min-h-0 ${isMobile ? 'flex-col' : 'flex-row'}`}>
          {/* Category Nav */}
          <nav
            aria-label="Категории настроек"
            className={
              isMobile
                ? 'flex items-center gap-1 overflow-x-auto px-3 py-2 border-b border-[#3C3A37] no-scrollbar shrink-0 bg-[#23211E]'
                : 'flex flex-col gap-0.5 w-[184px] shrink-0 p-2.5 border-r border-[#3C3A37] bg-[#23211E]'
            }
          >
            {TABS.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    chessSounds.uiClick();
                    setActiveTab(id);
                  }}
                  className={`flex items-center gap-2.5 rounded-[7px] text-[13.5px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isMobile ? 'px-3 py-2 min-h-[38px]' : 'w-full px-3 py-2.5 min-h-[40px] text-left'
                  } ${
                    active
                      ? 'bg-[#363430] text-[#FFFFFF]'
                      : 'text-[#BABABA] hover:bg-[#2C2A27] hover:text-[#FFFFFF]'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${active ? 'text-[#81B64C]' : 'text-[#9A9690]'}`}
                    strokeWidth={1.85}
                  />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          {/* Content Pane */}
          <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-5">
            {activeTab === 'profile' && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-[15px] font-bold text-[#FFFFFF]">Профиль игрока</h3>
                  <p className="text-[12.5px] text-[#9A9690] mt-0.5">
                    Отображается под доской во время партий со Stockfish.
                  </p>
                </div>

                <div className="space-y-2">
                  <label htmlFor="kn-player-name" className="block text-[13px] font-semibold text-[#FFFFFF]">
                    Имя
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="kn-player-name"
                      type="text"
                      maxLength={28}
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      placeholder="Вы"
                      className="flex-1 min-h-[42px] rounded-[8px] bg-[#312E2B] border border-[#3C3A37] px-3 text-[14px] text-[#FFFFFF] placeholder:text-[#7D7972] focus:outline-none focus:border-[#81B64C]"
                    />
                    <button
                      type="button"
                      onClick={handleSaveName}
                      className="btn-chess-primary min-h-[42px] px-4 text-[13.5px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      {nameSaved && <Check className="w-4 h-4" strokeWidth={2.5} />}
                      {nameSaved ? 'Сохранено' : 'Сохранить'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-[#3C3A37]">
                  <div className="kn-subcard p-3">
                    <div className="flex items-center gap-1.5 text-[12px] text-[#BABABA]">
                      <BarChart3 className="w-3.5 h-3.5 text-[#81B64C]" strokeWidth={1.85} />
                      Партии
                    </div>
                    <div className="mt-1.5 font-mono text-[20px] font-bold text-[#FFFFFF] tabular-nums">
                      {stats.totalGames}
                    </div>
                    <div className="mt-0.5 font-mono text-[11.5px] text-[#9A9690] tabular-nums">
                      +{stats.wins} · ={stats.draws} · −{stats.losses}
                    </div>
                  </div>
                  <div className="kn-subcard p-3">
                    <div className="flex items-center gap-1.5 text-[12px] text-[#BABABA]">
                      <Flame className="w-3.5 h-3.5 text-[#F59E0B]" strokeWidth={1.85} />
                      Серия
                    </div>
                    <div className="mt-1.5 font-mono text-[20px] font-bold text-[#FFFFFF] tabular-nums">
                      {stats.streak} дн.
                    </div>
                    <div className="mt-0.5 text-[11.5px] text-[#9A9690] tabular-nums">
                      Рекорд: {stats.bestStreak} дн.
                    </div>
                  </div>
                  <div className="kn-subcard p-3">
                    <div className="flex items-center gap-1.5 text-[12px] text-[#BABABA]">
                      <BookOpen className="w-3.5 h-3.5 text-[#EBECD0]" strokeWidth={1.85} />
                      Уроки
                    </div>
                    <div className="mt-1.5 font-mono text-[20px] font-bold text-[#FFFFFF] tabular-nums">
                      {stats.completedLessons}
                    </div>
                    <div className="mt-0.5 text-[11.5px] text-[#9A9690]">
                      пройдено
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'game' && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-[15px] font-bold text-[#FFFFFF]">Игровые настройки</h3>
                  <p className="text-[12.5px] text-[#9A9690] mt-0.5">
                    Поведение движка Stockfish и параметры партий.
                  </p>
                </div>

                <div className="kn-subcard p-3.5 space-y-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <label htmlFor="settings-bot-level" className="text-[13.5px] font-semibold text-[#FFFFFF]">
                      Уровень Stockfish по умолчанию
                    </label>
                    <span className="font-mono text-[13px] font-bold text-[#81B64C] tabular-nums">
                      {progress.preferredBotLevel}/20 · {getBotTitle(progress.preferredBotLevel)}
                      {progress.preferredBotLevel < 20 ? ` (${estimateBotElo(progress.preferredBotLevel)})` : ''}
                    </span>
                  </div>
                  <input
                    id="settings-bot-level"
                    type="range"
                    min={1}
                    max={20}
                    value={progress.preferredBotLevel}
                    onChange={(e) => onSetPreferredBotLevel(Number(e.target.value))}
                    className="w-full accent-[#81B64C] cursor-pointer h-2 bg-[#262421] rounded-[4px]"
                  />
                  <div className="flex justify-between font-mono text-[11px] text-[#9A9690] tabular-nums">
                    <span>1 · 800</span>
                    <span>10 · 1800</span>
                    <span>20 · макс.</span>
                  </div>
                </div>

                <div className="divide-y divide-[#3C3A37] border-t border-[#3C3A37]">
                  <KnSwitch
                    checked={progress.ponderEnabled}
                    onChange={onSetPonderEnabled}
                    label="Думать во время хода соперника (Ponder)"
                    description="Ускоряет ответ бота, но использует больше ресурсов устройства."
                  />
                  <KnSwitch
                    checked={progress.premoveEnabled !== false}
                    onChange={onSetPremoveEnabled}
                    label="Предварительные ходы"
                    description="Позволяет выбрать свой ход заранее, пока думает бот."
                  />
                </div>
              </div>
            )}

            {activeTab === 'board' && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-[15px] font-bold text-[#FFFFFF]">Дизайн доски</h3>
                  <p className="text-[12.5px] text-[#9A9690] mt-0.5">
                    Оформление применяется ко всем доскам: Играть, Подсказки, Разбор и Учёба.
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(Object.keys(BOARD_THEMES) as BoardThemeId[]).map((id) => {
                    const theme = BOARD_THEMES[id];
                    const selected = currentBoardTheme === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          chessSounds.uiClick();
                          onSetBoardTheme(id);
                        }}
                        className={`rounded-[8px] border p-2 text-left transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#312E2B] border-[#81B64C]'
                            : 'bg-[#2C2A27] border-[#3C3A37] hover:border-[#53504B]'
                        }`}
                      >
                        <div className="grid grid-cols-2 grid-rows-2 h-12 w-full overflow-hidden rounded-[5px] border border-black/20">
                          <div style={{ backgroundColor: theme.light }} />
                          <div style={{ backgroundColor: theme.dark }} />
                          <div style={{ backgroundColor: theme.dark }} />
                          <div style={{ backgroundColor: theme.light }} />
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-1">
                          <span className="text-[12.5px] font-semibold text-[#FFFFFF] truncate">
                            {theme.label}
                          </span>
                          {selected && <Check className="w-3.5 h-3.5 text-[#81B64C] shrink-0" strokeWidth={2.5} />}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="divide-y divide-[#3C3A37] border-t border-[#3C3A37]">
                  <KnSwitch
                    checked={progress.highlightLastMove}
                    onChange={onSetHighlightLastMove}
                    label="Подсвечивать последний ход"
                    description="Выделяет начальное и конечное поле предыдущего хода."
                  />
                  <KnSwitch
                    checked={showCoords}
                    onChange={onSetShowCoordinates}
                    label="Показывать координаты на доске"
                    description="Буквы a–h и цифры 1–8 по краям клеток."
                  />
                </div>
              </div>
            )}

            {activeTab === 'sound' && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-[15px] font-bold text-[#FFFFFF]">Звуки</h3>
                  <p className="text-[12.5px] text-[#9A9690] mt-0.5">
                    Синтезированные сигналы для ходов, взятий, шахов и завершения партии.
                  </p>
                </div>

                <div className="divide-y divide-[#3C3A37] border-t border-[#3C3A37]">
                  <KnSwitch
                    checked={progress.soundEnabled}
                    onChange={() => onToggleSound()}
                    label="Звук ходов и событий"
                    description="Воспроизводит короткие звуки при взаимодействии с доской."
                  />
                </div>

                <div className="flex items-center gap-2 flex-wrap pt-1">
                  <button
                    type="button"
                    onClick={() => chessSounds.move()}
                    disabled={!progress.soundEnabled}
                    className="btn-chess-secondary px-3.5 py-2 text-[13px] font-semibold cursor-pointer"
                  >
                    Проверить ход
                  </button>
                  <button
                    type="button"
                    onClick={() => chessSounds.capture()}
                    disabled={!progress.soundEnabled}
                    className="btn-chess-secondary px-3.5 py-2 text-[13px] font-semibold cursor-pointer"
                  >
                    Проверить взятие
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'study' && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-[15px] font-bold text-[#FFFFFF]">Обучение</h3>
                  <p className="text-[12.5px] text-[#9A9690] mt-0.5">
                    Параметры прохождения уроков и подсказок для новичков.
                  </p>
                </div>

                <div className="divide-y divide-[#3C3A37] border-t border-[#3C3A37]">
                  <KnSwitch
                    checked={progress.mascotEnabled !== false}
                    onChange={onSetMascotEnabled}
                    label="Конь-помощник в учёбе"
                    description="Показывает короткие подсказки и советы в разделе обучения."
                  />
                  <KnSwitch
                    checked={Boolean(progress.unlockAllLessons)}
                    onChange={onSetUnlockAllLessons}
                    label="Открыть все уроки сразу"
                    description="Позволяет переходить к любому уроку миттельшпиля и эндшпиля."
                  />
                </div>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onResetStudyOnboarding();
                      onClose();
                    }}
                    className="btn-chess-secondary px-4 py-2.5 text-[13px] font-semibold cursor-pointer"
                  >
                    Показать подсказки учёбы снова
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'system' && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-[15px] font-bold text-[#FFFFFF]">Данные и диагностика</h3>
                  <p className="text-[12.5px] text-[#9A9690] mt-0.5">
                    Конфиденциальность и технические инструменты.
                  </p>
                </div>

                <div className="kn-subcard p-3.5 text-[13px] leading-relaxed text-[#BABABA]">
                  Ваш прогресс уроков, серия занятий, сохранённые партии и настройки хранятся
                  только локально в памяти этого браузера.
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      window.dispatchEvent(new Event('toggle-chess-debug'));
                    }}
                    className="btn-chess-secondary inline-flex items-center gap-2 px-4 py-2.5 text-[13px] font-semibold cursor-pointer"
                  >
                    <Cpu className="w-4 h-4 text-[#81B64C]" strokeWidth={1.8} />
                    Отладка движка и экрана
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-[#3C3A37] bg-[#23211E] shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="btn-chess-primary min-h-[40px] px-5 text-[13.5px] font-bold cursor-pointer"
          >
            Готово
          </button>
        </div>
      </div>
    </div>
  );
};
