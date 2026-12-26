import React from 'react';
import {
  BarChart3,
  BookOpen,
  ChevronRight,
  Compass,
  Crosshair,
  Puzzle,
  Settings,
  Swords,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import type { AppMode } from '../types/chess';
import { KnightlyLogo } from './KnightlyLogo';

interface MobileMoreScreenProps {
  activeMode: AppMode;
  onNavigate: (mode: AppMode) => void;
  onOpenSettings: () => void;
}

const SECTION_TILES: Array<{
  id: Exclude<AppMode, 'home' | 'more' | 'settings'>;
  label: string;
  icon: React.FC<{ className?: string; strokeWidth?: number }>;
}> = [
  { id: 'coach', label: 'Подсказки', icon: Compass },
  { id: 'coords', label: 'Координаты', icon: Crosshair },
  { id: 'stats', label: 'Статистика', icon: TrendingUp },
  { id: 'leaderboard', label: 'Лидеры', icon: Trophy },
  { id: 'play', label: 'Играть', icon: Swords },
  { id: 'study', label: 'Учёба', icon: BookOpen },
  { id: 'puzzles', label: 'Задачи', icon: Puzzle },
  { id: 'review', label: 'Разбор', icon: BarChart3 },
];

export const MobileMoreScreen: React.FC<MobileMoreScreenProps> = ({
  activeMode,
  onNavigate,
  onOpenSettings,
}) => {
  return (
    <div className="flex h-full min-h-0 flex-col overflow-x-hidden bg-[#312E2B]">
      {/* Header */}
      <header className="flex h-[48px] shrink-0 items-center justify-between border-b border-[#3C3A37] bg-[#262421] px-3">
        <h1 className="text-[16px] font-bold text-[#FFFFFF]">Ещё</h1>
        <KnightlyLogo className="h-[20px] w-auto shrink-0 opacity-90" />
      </header>

      {/* Full-screen grid of sections + single bottom Settings row */}
      <div className="flex min-h-0 flex-1 flex-col justify-between gap-4 overflow-y-auto overflow-x-hidden overscroll-contain px-3 pt-3 pb-[calc(70px+env(safe-area-inset-bottom))]">
        <section aria-label="Разделы приложения">
          <div className="grid grid-cols-3 gap-2">
            {SECTION_TILES.map((tile) => {
              const Icon = tile.icon;
              const isCurrent = activeMode === tile.id;
              return (
                <button
                  key={tile.id}
                  type="button"
                  onClick={() => onNavigate(tile.id)}
                  className={`flex min-h-[82px] min-w-0 flex-col items-center justify-center gap-1.5 rounded-[10px] border p-2 text-center transition-[background-color,transform] duration-150 active:scale-[0.97] cursor-pointer ${
                    isCurrent
                      ? 'border-[#81B64C]/60 bg-[#2C3326]/75'
                      : 'border-[#3C3A37] bg-[#262421] active:bg-[#363430]'
                  }`}
                >
                  <div className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[8px] border border-[#3C3A37] bg-[#312E2B]">
                    <Icon className="h-[17px] w-[17px] text-[#81B64C]" strokeWidth={2} />
                  </div>
                  <span className="max-w-full truncate text-[11.5px] font-semibold leading-tight text-[#FFFFFF]">
                    {tile.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Bottom single row: Settings */}
        <button
          type="button"
          onClick={onOpenSettings}
          className="flex min-h-[50px] w-full shrink-0 items-center justify-between gap-3 rounded-[10px] border border-[#3C3A37] bg-[#262421] px-3.5 text-left transition-colors active:bg-[#363430] cursor-pointer"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-[7px] border border-[#3C3A37] bg-[#312E2B]">
              <Settings className="h-[17px] w-[17px] text-[#81B64C]" strokeWidth={2} />
            </div>
            <span className="truncate text-[14px] font-semibold text-[#FFFFFF]">
              Настройки
            </span>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-[#9A9690]" strokeWidth={2} />
        </button>
      </div>
    </div>
  );
};
