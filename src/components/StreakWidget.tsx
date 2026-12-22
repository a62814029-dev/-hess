import React from 'react';

interface StreakWidgetProps {
  currentStreak: number;
}

function getDayNoun(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 19) return 'дней';
  if (mod10 === 1) return 'день';
  if (mod10 >= 2 && mod10 <= 4) return 'дня';
  return 'дней';
}

export const StreakWidget: React.FC<StreakWidgetProps> = ({ currentStreak }) => {
  const activeToday = currentStreak > 0;
  const noun = getDayNoun(currentStreak);
  const target = currentStreak >= 7 ? Math.ceil((currentStreak + 1) / 7) * 7 : 7;
  const progressPct = Math.min(100, Math.round((currentStreak / target) * 100));

  const radius = 18;
  const circ = 2 * Math.PI * radius;
  const strokeDashoffset = circ - (progressPct / 100) * circ;

  return (
    <div className="relative inline-flex items-center gap-2.5 rounded-[8px] bg-[#262421] border border-[#3C3A37] px-3 py-1.5 shadow-[0_2px_8px_rgba(0,0,0,0.3)] overflow-hidden group">
      {activeToday && (
        <span
          aria-hidden="true"
          className="absolute inset-0 bg-[#E58F2A]/10 pointer-events-none animate-pulse"
        />
      )}

      {/* SVG Flame with Circular Progress */}
      <div className="relative flex items-center justify-center w-9 h-9 shrink-0">
        <svg className="w-9 h-9 -rotate-90" viewBox="0 0 42 42">
          <circle
            cx="21"
            cy="21"
            r={radius}
            fill="transparent"
            stroke="#3C3A37"
            strokeWidth="3"
          />
          <circle
            cx="21"
            cy="21"
            r={radius}
            fill="transparent"
            stroke="#E58F2A"
            strokeWidth="3"
            strokeDasharray={circ}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            className="transition-all duration-500 ease-out"
          />
        </svg>

        <div className="absolute inset-0 flex items-center justify-center">
          <svg
            viewBox="0 0 24 24"
            className={`w-4 h-4 transition-transform duration-300 ${
              activeToday ? 'text-[#E58F2A] scale-105 animate-bounce' : 'text-[#BABABA]'
            }`}
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M12 23c-4.97 0-9-3.58-9-8 0-3.5 2.5-6.5 4-8 .5-.5 1.5.5 1 1.5-.5 1-.5 2 0 3 .85.85 2 1.5 2 2.5 0-1.5 1-2.5 1.5-3.5.5-1 0-3-1-4.5 3 1.5 5.5 4.5 5.5 8 0 4.42-4.03 8-9 8z" />
          </svg>
        </div>
      </div>

      <div className="flex flex-col min-w-0">
        <div className="text-[10px] font-semibold text-[#BABABA] uppercase tracking-wider leading-none">
          Серия
        </div>
        <div className="flex items-baseline gap-1 mt-0.5">
          <span className="font-mono text-[15px] font-bold tabular-nums text-[#FFFFFF]">
            {currentStreak}
          </span>
          <span className="text-[11px] font-medium text-[#BABABA]">{noun}</span>
        </div>
      </div>
    </div>
  );
};
