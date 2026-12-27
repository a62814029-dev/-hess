import React, { useState } from 'react';
import {
  Bot,
  Check,
  ChevronDown,
  Dices,
  Eye,
  EyeOff,
  LayoutGrid,
  Maximize2,
  Play,
  Users,
  X,
  Zap,
} from 'lucide-react';
import type { TimeControl } from '../types/chess';
import {
  BOT_CATEGORIES,
  BOTS,
  getBotsByCategory,
  type BotProfile,
} from '../data/bots';
import { BotAvatar } from './BotAvatar';
import { KnightlyLogo } from './KnightlyLogo';
import { chessSounds } from '../utils/sounds';

interface BotSelectorProps {
  selectedBot: BotProfile;
  defeatedBotIds: string[];
  playOpponent: 'bot' | 'local' | 'position' | 'chess960';
  onChangePlayOpponent: (next: 'bot' | 'local' | 'position' | 'chess960') => void;
  onSelectBot: (bot: BotProfile) => void;
  timeControl: TimeControl;
  timeControls: TimeControl[];
  onChangeTimeControl: (tc: TimeControl) => void;
  colorChoice: 'w' | 'b' | 'random';
  onChangeColorChoice: (c: 'w' | 'b' | 'random') => void;
  blindfoldMode: boolean;
  onToggleBlindfold: () => void;
  engineLoading: boolean;
  isMobile: boolean;
  onStartGame: () => void;
}

function KingSideIcon({ color }: { color: 'w' | 'b' }) {
  const isWhite = color === 'w';
  return (
    <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" aria-hidden="true">
      <path
        d="M14 3.5v3M12 5h4"
        stroke={isWhite ? '#F4F5E5' : '#A8B2AA'}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M9.5 11.5c0-2.5 2-4 4.5-4s4.5 1.5 4.5 4c0 1.8-.9 3.4-1.8 4.8l1.3 4.2H10l1.3-4.2c-.9-1.4-1.8-3-1.8-4.8Z"
        fill={isWhite ? '#F4F5E5' : '#262C27'}
        stroke={isWhite ? '#222822' : '#9AA49C'}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <rect
        x="8"
        y="21"
        width="12"
        height="3.2"
        rx="1.2"
        fill={isWhite ? '#F4F5E5' : '#262C27'}
        stroke={isWhite ? '#222822' : '#9AA49C'}
        strokeWidth="1.5"
      />
    </svg>
  );
}

export const BotSelector: React.FC<BotSelectorProps> = ({
  selectedBot,
  defeatedBotIds,
  playOpponent,
  onChangePlayOpponent,
  onSelectBot,
  timeControl,
  timeControls,
  onChangeTimeControl,
  colorChoice,
  onChangeColorChoice,
  blindfoldMode,
  onToggleBlindfold,
  engineLoading,
  isMobile,
  onStartGame,
}) => {
  const [timeMenuOpen, setTimeMenuOpen] = useState(false);
  const [portraitsModalOpen, setPortraitsModalOpen] = useState(false);

  const selectedDefeated = defeatedBotIds.includes(selectedBot.id);
  const historicalMasters = BOTS.filter((b) => b.category === 'great_players' && Boolean(b.lifeYears));
  const getSurname = (fullName: string) => {
    const parts = fullName.trim().split(/\s+/);
    return parts[parts.length - 1] ?? fullName;
  };

  return (
    <div className="relative flex h-full min-h-0 w-full flex-col overflow-hidden rounded-[12px] bg-gradient-to-b from-[#16281C] via-[#1B3122] to-[#122017] border border-[#2C4733]">
      {/* Subtle arched Knightly background motif */}
      <svg
        aria-hidden="true"
        viewBox="0 0 400 600"
        preserveAspectRatio="xMidYMin slice"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.09]"
      >
        <path
          d="M90 600 L90 210 C90 105 140 50 200 50 C260 50 310 105 310 210 L310 600 Z"
          fill="none"
          stroke="#81B64C"
          strokeWidth="12"
        />
        <path
          d="M130 600 L130 220 C130 140 162 100 200 100 C238 100 270 140 270 220 L270 600"
          fill="none"
          stroke="#81B64C"
          strokeWidth="6"
        />
        <line x1="200" y1="50" x2="200" y2="330" stroke="#81B64C" strokeWidth="4" />
        <line x1="115" y1="185" x2="285" y2="185" stroke="#81B64C" strokeWidth="4" />
      </svg>

      {/* Top Knightly Header + Mode Switcher + Selected Bot Hero */}
      <div className="relative z-10 shrink-0 px-2.5 sm:px-4 pt-1.5 sm:pt-2.5 pb-2 border-b border-white/10 bg-[#15251A]/80 backdrop-blur-sm space-y-1.5 sm:space-y-2">
        <div className="flex items-center justify-between gap-2">
          <KnightlyLogo className="h-[20px] sm:h-[24px] w-auto shrink-0" />
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                chessSounds.uiClick();
                onToggleBlindfold();
              }}
              aria-pressed={blindfoldMode}
              title={blindfoldMode ? 'Слепая игра: включена' : 'Слепая игра: выключена'}
              className={`flex h-[26px] items-center gap-1 rounded-[7px] px-2 text-[11px] font-bold transition-colors cursor-pointer ${
                blindfoldMode
                  ? 'bg-[#81B64C] text-[#FFFFFF]'
                  : 'bg-[#223627] text-[#B7C7BA] border border-white/10 hover:text-[#FFFFFF]'
              }`}
            >
              {blindfoldMode ? (
                <EyeOff className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
              ) : (
                <Eye className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
              )}
              <span className="hidden sm:inline">Слепая</span>
            </button>
            <span className="rounded-[7px] bg-[#223627] border border-white/10 px-2 py-0.5 font-mono text-[11px] font-bold text-[#A5C989] tabular-nums shrink-0">
              {BOTS.length} ботов
            </span>
          </div>
        </div>

        {/* Mode switcher: С ботом | Вдвоём | С позиции | 960 */}
        <div
          role="tablist"
          aria-label="Режим игры"
          className="grid grid-cols-4 gap-1 rounded-[8px] bg-[#101C14]/90 border border-white/10 p-0.5 sm:p-1"
        >
          {([
            { id: 'bot', label: 'С ботом', icon: Bot },
            { id: 'local', label: 'Вдвоём', icon: Users },
            { id: 'position', label: 'С позиции', icon: LayoutGrid },
            { id: 'chess960', label: '960', icon: Dices },
          ] as const).map((opt) => {
            const Icon = opt.icon;
            const active = playOpponent === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  chessSounds.uiClick();
                  onChangePlayOpponent(opt.id);
                }}
                className={`flex h-[29px] sm:h-[32px] items-center justify-center gap-1 rounded-[6px] px-1 text-[11px] sm:text-[12px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#81B64C] text-[#FFFFFF]'
                    : 'text-[#B5C4B7] hover:text-[#FFFFFF]'
                }`}
                title={opt.id === 'chess960' ? 'Шахматы Фишера 960' : undefined}
              >
                <Icon className="w-3.5 h-3.5 shrink-0 hidden sm:inline-block" strokeWidth={1.9} />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>

        {/* Selected Bot Hero: Portrait + Name, Role, Rating, 1-line Style Phrase */}
        <div className="flex items-center gap-2.5 sm:gap-3.5 pt-0.5">
          <BotAvatar
            bot={selectedBot}
            className="w-[62px] h-[62px] sm:w-[78px] sm:h-[78px] rounded-[11px] border-2 border-[#81B64C]/75 shadow-md"
          />

          <div className="min-w-0 flex-1 space-y-0.5">
            {/* Name + Rating */}
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0">
              <h2 className="text-[16px] sm:text-[19px] font-extrabold tracking-tight text-[#FFFFFF] leading-tight truncate">
                {selectedBot.name}
              </h2>
              <span className="font-mono text-[14px] sm:text-[16px] font-bold text-[#9AD15C] tabular-nums shrink-0">
                {selectedBot.rating}
              </span>
              {selectedDefeated && (
                <span className="inline-flex items-center gap-0.5 text-[10.5px] sm:text-[11px] font-bold text-[#81B64C] shrink-0">
                  <Check className="w-3 h-3" strokeWidth={2.6} />
                  Побеждён
                </span>
              )}
            </div>

            {/* Role ("кто он") */}
            <div className="text-[12px] sm:text-[13px] font-bold text-[#E6EFE7] leading-tight truncate">
              {selectedBot.role}
            </div>

            {/* Optional disclaimer subtitle for historical players */}
            {selectedBot.subtitle && (
              <div className="text-[10.5px] sm:text-[11px] font-medium text-[#A5C989] leading-tight">
                {selectedBot.subtitle}
              </div>
            )}

            {/* One short phrase about playing style */}
            <p className="text-[11.5px] sm:text-[12px] text-[#B8C7BA] leading-snug line-clamp-2">
              {selectedBot.stylePhrase}
            </p>
          </div>
        </div>
      </div>

      {/* Scrollable 5-column Bot Grid by Categories */}
      <div
        className="relative z-10 min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain touch-pan-y px-2.5 sm:px-4 pt-2.5 pb-4 space-y-3.5"
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        {BOT_CATEGORIES.map((category) => {
          const categoryBots = getBotsByCategory(category.id);
          return (
            <section key={category.id} aria-labelledby={`cat-${category.id}`} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <div className="flex items-baseline gap-2">
                  <h3
                    id={`cat-${category.id}`}
                    className="text-[13.5px] sm:text-[15px] font-bold text-[#FFFFFF] tracking-tight"
                  >
                    {category.label}
                  </h3>
                  <span className="font-mono text-[12.5px] font-bold text-[#9AB09E] tabular-nums">
                    {categoryBots.length}
                  </span>
                </div>
                {category.id === 'great_players' && (
                  <button
                    type="button"
                    onClick={() => {
                      chessSounds.uiClick();
                      setPortraitsModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-[6px] bg-[#223627] border border-white/10 px-2 py-0.5 text-[10.5px] font-bold text-[#A5C989] hover:text-[#FFFFFF] hover:border-[#81B64C]/70 transition-colors cursor-pointer"
                    title="Посмотреть портреты исторических шахматистов крупно"
                  >
                    <Maximize2 className="w-3 h-3" strokeWidth={2.2} />
                    Крупно
                  </button>
                )}
              </div>

              <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                {categoryBots.map((bot) => {
                  const defeated = defeatedBotIds.includes(bot.id);
                  const active = selectedBot.id === bot.id;
                  const isHistorical = Boolean(bot.lifeYears);

                  return (
                    <button
                      key={bot.id}
                      type="button"
                      onClick={() => {
                        chessSounds.uiClick();
                        onSelectBot(bot);
                      }}
                      aria-pressed={active}
                      title={`${bot.name} — ${bot.role} (${bot.rating})`}
                      className={`group relative aspect-square w-full overflow-hidden rounded-[9px] transition-[transform,box-shadow,border-color] duration-150 active:scale-[0.95] cursor-pointer ${
                        active
                          ? 'ring-2 ring-[#81B64C] ring-offset-2 ring-offset-[#192D1F] shadow-lg'
                          : 'border border-white/15 hover:border-[#81B64C]/80'
                      }`}
                    >
                      <BotAvatar bot={bot} className="h-full w-full" />

                      <span className="pointer-events-none absolute top-0.5 left-0.5 rounded-[4px] bg-[#0F1B12]/82 px-1 py-[1px] font-mono text-[8.5px] sm:text-[10px] font-bold leading-none text-[#F1F5F2] tabular-nums">
                        {bot.rating}
                      </span>

                      {isHistorical && (
                        <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0D1710]/95 via-[#0D1710]/80 to-transparent px-0.5 pt-2 pb-[2px] text-center text-[7.5px] sm:text-[9px] font-bold leading-none tracking-tight text-[#F6EFE2] truncate">
                          {getSurname(bot.name)}
                        </span>
                      )}

                      {defeated && (
                        <span
                          aria-label="Побеждён"
                          className="pointer-events-none absolute top-0.5 right-0.5 flex h-3.5 w-3.5 sm:h-4 sm:w-4 items-center justify-center rounded-full bg-[#81B64C] text-[#FFFFFF] shadow"
                        >
                          <Check className="w-2.5 h-2.5" strokeWidth={3} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Pinned Bottom Controls Bar: Time + White/Random/Black + Green Play */}
      <div className="relative z-20 shrink-0 border-t border-white/10 bg-[#17281C] px-2.5 sm:px-4 pt-2 pb-2 sm:pb-2.5 space-y-1.5 sm:space-y-2 shadow-[0_-6px_18px_rgba(0,0,0,0.28)]">
        {/* Time Selector Popover anchored directly above the bottom dock */}
        {timeMenuOpen && (
          <>
            <button
              type="button"
              aria-label="Закрыть выбор времени"
              onClick={() => setTimeMenuOpen(false)}
              className="fixed inset-0 z-20 cursor-default"
            />
            <div className="absolute left-2.5 right-2.5 sm:left-4 sm:right-4 bottom-full mb-2 z-30 rounded-[10px] border border-[#3E5C45] bg-[#1D3123] p-1.5 shadow-2xl grid grid-cols-5 gap-1">
              {timeControls.map((tc) => {
                const active = timeControl.id === tc.id;
                return (
                  <button
                    key={tc.id}
                    type="button"
                    onClick={() => {
                      chessSounds.uiClick();
                      onChangeTimeControl(tc);
                      setTimeMenuOpen(false);
                    }}
                    className={`min-h-[38px] rounded-[7px] px-1 text-[11px] sm:text-[12px] font-bold font-mono tabular-nums whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#81B64C] text-[#FFFFFF]'
                        : 'bg-[#253B2B] text-[#DCE6DD] hover:bg-[#2E4835]'
                    }`}
                  >
                    {tc.label}
                  </button>
                );
              })}
            </div>
          </>
        )}

        <div className="flex items-center gap-2">
          {/* Time control pill button */}
          <button
            type="button"
            onClick={() => {
              chessSounds.uiClick();
              setTimeMenuOpen((prev) => !prev);
            }}
            aria-expanded={timeMenuOpen}
            className={`flex min-w-0 flex-1 items-center justify-between gap-2 rounded-[9px] bg-[#26382A] border border-white/10 px-3 text-[13.5px] sm:text-[14px] font-bold text-[#FFFFFF] hover:bg-[#2E4333] transition-colors cursor-pointer ${
              isMobile ? 'h-[40px]' : 'h-[44px]'
            }`}
          >
            <span className="flex min-w-0 items-center gap-2">
              <Zap className="w-4 h-4 text-[#FACC15] fill-[#FACC15] shrink-0" strokeWidth={1.8} />
              <span className="truncate font-mono tabular-nums">
                {timeControl.id === '5+0' ? '5 минут' : timeControl.label}
              </span>
            </span>
            <ChevronDown
              className={`w-4 h-4 text-[#B5C4B7] shrink-0 transition-transform ${
                timeMenuOpen ? 'rotate-180' : ''
              }`}
              strokeWidth={2}
            />
          </button>

          {/* White / Random / Black side choice */}
          <div className="flex shrink-0 items-center gap-1.5" role="group" aria-label="Выбор цвета">
            <button
              type="button"
              onClick={() => {
                chessSounds.uiClick();
                onChangeColorChoice('w');
              }}
              aria-pressed={colorChoice === 'w'}
              title="Играть белыми"
              className={`flex items-center justify-center rounded-[9px] transition-colors cursor-pointer ${
                isMobile ? 'h-[40px] w-[40px]' : 'h-[44px] w-[44px]'
              } ${
                colorChoice === 'w'
                  ? 'bg-[#314835] ring-2 ring-[#81B64C]'
                  : 'bg-[#26382A] border border-white/10 hover:bg-[#2E4333]'
              }`}
            >
              <KingSideIcon color="w" />
            </button>

            <button
              type="button"
              onClick={() => {
                chessSounds.uiClick();
                onChangeColorChoice('random');
              }}
              aria-pressed={colorChoice === 'random'}
              title="Случайный цвет"
              className={`relative flex items-center justify-center overflow-hidden rounded-[9px] transition-colors cursor-pointer ${
                isMobile ? 'h-[40px] w-[40px]' : 'h-[44px] w-[44px]'
              } ${
                colorChoice === 'random'
                  ? 'ring-2 ring-[#81B64C]'
                  : 'border border-white/10'
              }`}
            >
              <span
                aria-hidden="true"
                className="absolute inset-y-0 left-0 w-1/2 bg-[#F4F5E5]"
              />
              <span
                aria-hidden="true"
                className="absolute inset-y-0 right-0 w-1/2 bg-[#1B221D]"
              />
              <span className="relative z-10 text-[20px] font-black leading-none text-[#F4F5E5] drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
                ?
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                chessSounds.uiClick();
                onChangeColorChoice('b');
              }}
              aria-pressed={colorChoice === 'b'}
              title="Играть чёрными"
              className={`flex items-center justify-center rounded-[9px] transition-colors cursor-pointer ${
                isMobile ? 'h-[40px] w-[40px]' : 'h-[44px] w-[44px]'
              } ${
                colorChoice === 'b'
                  ? 'bg-[#314835] ring-2 ring-[#81B64C]'
                  : 'bg-[#26382A] border border-white/10 hover:bg-[#2E4333]'
              }`}
            >
              <KingSideIcon color="b" />
            </button>
          </div>
        </div>

        {/* Big green Play button */}
        <button
          type="button"
          onClick={onStartGame}
          className={`btn-chess-primary flex w-full items-center justify-center gap-2 rounded-[10px] border-b-[4px] border-[#45753C] font-bold text-[#FFFFFF] transition-[transform,opacity] duration-150 active:scale-[0.98] cursor-pointer ${
            isMobile ? 'h-[46px] text-[16px]' : 'h-[50px] text-[17px]'
          }`}
        >
          {engineLoading ? (
            <span
              aria-label="Загрузка движка"
              className="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin"
            />
          ) : (
            <Play className="w-5 h-5 fill-current" strokeWidth={1.75} />
          )}
          Играть
        </button>
      </div>

      {/* Large historical portraits comparison modal */}
      {portraitsModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Портреты исторических шахматистов"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-6 backdrop-blur-xs"
          onClick={() => setPortraitsModalOpen(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-[780px] flex-col overflow-hidden rounded-[14px] border border-[#3E5C45] bg-[#16281C] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
              <div>
                <h3 className="text-[16px] sm:text-[18px] font-extrabold text-[#FFFFFF] leading-tight">
                  Исторические шахматисты
                </h3>
                <p className="text-[11.5px] text-[#A5C989]">
                  Портреты SVG крупным планом для сравнения
                </p>
              </div>
              <button
                type="button"
                aria-label="Закрыть"
                onClick={() => setPortraitsModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#223627] text-[#DCE6DD] hover:bg-[#2E4835] hover:text-[#FFFFFF] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={2.2} />
              </button>
            </div>
            <div className="overflow-y-auto p-3 sm:p-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {historicalMasters.map((bot) => (
                <button
                  key={bot.id}
                  type="button"
                  onClick={() => {
                    chessSounds.uiClick();
                    onSelectBot(bot);
                    setPortraitsModalOpen(false);
                  }}
                  className={`flex flex-col items-center gap-1.5 rounded-[12px] border p-2.5 text-center transition-colors cursor-pointer ${
                    selectedBot.id === bot.id
                      ? 'border-[#81B64C] bg-[#213B28]'
                      : 'border-white/10 bg-[#1B3122] hover:border-[#81B64C]/70'
                  }`}
                >
                  <BotAvatar
                    bot={bot}
                    className="h-[120px] w-[120px] sm:h-[136px] sm:w-[136px] rounded-[11px] border border-white/15 shadow-md"
                  />
                  <div className="text-[13.5px] font-extrabold text-[#FFFFFF] leading-tight">
                    {getSurname(bot.name)}
                  </div>
                  <div className="text-[10.5px] font-mono text-[#A5C989] tabular-nums">
                    {bot.lifeYears} · {bot.rating}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
