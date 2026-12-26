import React, { useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  Grid3X3,
  Swords,
  User,
  Volume2,
} from 'lucide-react';
import type { BoardThemeId, UserProgressStore } from '../types/chess';
import { BOARD_THEMES } from '../contexts/BoardSettingsContext';
import { estimateBotElo, getBotTitle } from '../engine/stockfishService';
import { chessSounds } from '../utils/sounds';
import { KnSwitch } from './ui/Primitives';

interface MobileSettingsScreenProps {
  progress: UserProgressStore;
  onBack: () => void;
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

export const MobileSettingsScreen: React.FC<MobileSettingsScreenProps> = ({
  progress,
  onBack,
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
  const [nameDraft, setNameDraft] = useState(progress.playerDisplayName ?? '');
  const [nameSaved, setNameSaved] = useState(false);

  const currentBoardTheme: BoardThemeId = progress.boardTheme ?? 'knightly';
  const showCoords = progress.showCoordinates !== false;

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    onSetPlayerDisplayName(nameDraft.trim());
    setNameSaved(true);
    window.setTimeout(() => setNameSaved(false), 1800);
  };

  return (
    <div className="flex h-full min-h-0 flex-col overflow-x-hidden bg-[#312E2B]">
      {/* Header with Back button */}
      <header className="flex h-[48px] shrink-0 items-center gap-1 border-b border-[#3C3A37] bg-[#262421] px-1.5">
        <button
          type="button"
          onClick={onBack}
          aria-label="Назад"
          className="flex min-h-[42px] items-center gap-0.5 rounded-[8px] px-2 text-[14px] font-semibold text-[#BABABA] active:bg-[#312E2B] active:text-[#FFFFFF] cursor-pointer"
        >
          <ChevronLeft className="h-5 w-5" strokeWidth={2} />
          <span>Назад</span>
        </button>
        <h1 className="ml-1 truncate text-[15.5px] font-bold text-[#FFFFFF]">
          Настройки
        </h1>
      </header>

      {/* Scrollable grouped settings */}
      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-3 pt-3 pb-[calc(74px+env(safe-area-inset-bottom))] space-y-3">
        {/* Compact Profile Name */}
        <form
          onSubmit={handleSaveName}
          className="flex items-center gap-2 rounded-[10px] border border-[#3C3A37] bg-[#262421] p-2.5"
        >
          <div className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-[7px] border border-[#3C3A37] bg-[#312E2B]">
            <User className="h-4 w-4 text-[#BABABA]" strokeWidth={2} />
          </div>
          <input
            type="text"
            value={nameDraft}
            maxLength={28}
            onChange={(e) => setNameDraft(e.target.value)}
            placeholder="Имя игрока"
            aria-label="Имя игрока"
            className="h-[36px] min-w-0 flex-1 rounded-[7px] border border-[#3C3A37] bg-[#312E2B] px-2.5 text-[13.5px] text-[#FFFFFF] placeholder:text-[#7D7974] focus:border-[#81B64C] focus:outline-none"
          />
          <button
            type="submit"
            className="btn-chess-primary flex min-h-[36px] shrink-0 items-center gap-1 rounded-[7px] px-3 text-[12.5px] font-bold cursor-pointer"
          >
            {nameSaved && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
            <span>{nameSaved ? 'Готово' : 'Ок'}</span>
          </button>
        </form>

        {/* Group 1: Игра */}
        <section className="rounded-[10px] border border-[#3C3A37] bg-[#262421] p-3">
          <div className="mb-2 flex items-center gap-2 text-[13px] font-bold text-[#FFFFFF]">
            <Swords className="h-4 w-4 text-[#81B64C]" strokeWidth={2} />
            <h2>Игра</h2>
          </div>

          <div className="mb-2 rounded-[8px] border border-[#3C3A37] bg-[#312E2B] p-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="mobile-settings-bot-level"
                className="shrink-0 text-[12.5px] font-semibold text-[#FFFFFF]"
              >
                Уровень бота
              </label>
              <span className="truncate font-mono text-[11.5px] font-bold text-[#81B64C] tabular-nums">
                {progress.preferredBotLevel}/20 · {getBotTitle(progress.preferredBotLevel)}
                {progress.preferredBotLevel < 20
                  ? ` (${estimateBotElo(progress.preferredBotLevel)})`
                  : ''}
              </span>
            </div>
            <input
              id="mobile-settings-bot-level"
              type="range"
              min={1}
              max={20}
              value={progress.preferredBotLevel}
              onChange={(e) => onSetPreferredBotLevel(Number(e.target.value))}
              className="mt-2 h-2 w-full cursor-pointer rounded-[4px] bg-[#262421] accent-[#81B64C]"
            />
            <div className="mt-1 flex justify-between font-mono text-[10.5px] text-[#9A9690] tabular-nums">
              <span>1 · 800</span>
              <span>10 · 1800</span>
              <span>20 · макс.</span>
            </div>
          </div>

          <div className="divide-y divide-[#3C3A37]">
            <KnSwitch
              checked={progress.ponderEnabled}
              onChange={onSetPonderEnabled}
              label="Думать во время хода соперника"
              description="Ускоряет ответ бота, но нагружает устройство."
            />
            <KnSwitch
              checked={progress.premoveEnabled !== false}
              onChange={onSetPremoveEnabled}
              label="Предварительные ходы"
              description="Можно выбрать свой ход заранее, пока думает бот."
            />
          </div>
        </section>

        {/* Group 2: Доска */}
        <section className="rounded-[10px] border border-[#3C3A37] bg-[#262421] p-3">
          <div className="mb-2.5 flex items-center gap-2 text-[13px] font-bold text-[#FFFFFF]">
            <Grid3X3 className="h-4 w-4 text-[#81B64C]" strokeWidth={2} />
            <h2>Доска</h2>
          </div>

          <div className="mb-2.5 grid grid-cols-2 gap-2">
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
                      ? 'border-[#81B64C] bg-[#312E2B]'
                      : 'border-[#3C3A37] bg-[#2C2A27] active:bg-[#363430]'
                  }`}
                >
                  <div className="grid h-9 w-full grid-cols-2 grid-rows-2 overflow-hidden rounded-[4px] border border-black/20">
                    <div style={{ backgroundColor: theme.light }} />
                    <div style={{ backgroundColor: theme.dark }} />
                    <div style={{ backgroundColor: theme.dark }} />
                    <div style={{ backgroundColor: theme.light }} />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-1">
                    <span className="truncate text-[12px] font-semibold text-[#FFFFFF]">
                      {theme.label}
                    </span>
                    {selected && (
                      <Check className="h-3.5 w-3.5 shrink-0 text-[#81B64C]" strokeWidth={2.5} />
                    )}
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
            />
            <KnSwitch
              checked={showCoords}
              onChange={onSetShowCoordinates}
              label="Координаты на доске"
            />
          </div>
        </section>

        {/* Group 3: Звук */}
        <section className="rounded-[10px] border border-[#3C3A37] bg-[#262421] p-3">
          <div className="mb-1 flex items-center gap-2 text-[13px] font-bold text-[#FFFFFF]">
            <Volume2 className="h-4 w-4 text-[#81B64C]" strokeWidth={2} />
            <h2>Звук</h2>
          </div>

          <KnSwitch
            checked={progress.soundEnabled}
            onChange={() => onToggleSound()}
            label="Звук ходов и событий"
          />

          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => chessSounds.move()}
              disabled={!progress.soundEnabled}
              className="btn-chess-secondary min-h-[38px] rounded-[8px] px-3 text-[12.5px] font-semibold cursor-pointer disabled:opacity-45"
            >
              Проверить ход
            </button>
            <button
              type="button"
              onClick={() => chessSounds.capture()}
              disabled={!progress.soundEnabled}
              className="btn-chess-secondary min-h-[38px] rounded-[8px] px-3 text-[12.5px] font-semibold cursor-pointer disabled:opacity-45"
            >
              Проверить взятие
            </button>
          </div>
        </section>

        {/* Group 4: Обучение */}
        <section className="rounded-[10px] border border-[#3C3A37] bg-[#262421] p-3">
          <div className="mb-1 flex items-center gap-2 text-[13px] font-bold text-[#FFFFFF]">
            <BookOpen className="h-4 w-4 text-[#81B64C]" strokeWidth={2} />
            <h2>Обучение</h2>
          </div>

          <div className="divide-y divide-[#3C3A37]">
            <KnSwitch
              checked={progress.mascotEnabled !== false}
              onChange={onSetMascotEnabled}
              label="Конь-помощник в учёбе"
            />
            <KnSwitch
              checked={Boolean(progress.unlockAllLessons)}
              onChange={onSetUnlockAllLessons}
              label="Открыть все уроки сразу"
            />
          </div>

          <button
            type="button"
            onClick={onResetStudyOnboarding}
            className="btn-chess-secondary mt-2 min-h-[40px] w-full rounded-[8px] px-3 text-[12.5px] font-semibold cursor-pointer"
          >
            Показать подсказки учёбы снова
          </button>
        </section>
      </div>
    </div>
  );
};
