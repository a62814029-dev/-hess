import React, { useEffect, useMemo } from 'react';
import { ArrowRight, RotateCcw, Star } from 'lucide-react';
import { chessSounds } from '../utils/sounds';

interface RewardOutcomeRow {
  id: string;
  label: string;
  detail?: string;
  rightText: string;
  tone: 'good' | 'warn' | 'bad';
}

interface LessonRewardViewProps {
  title: string;
  subtitle?: string;
  accuracy: number;
  passed: boolean;
  stats: Array<{ label: string; value: string; color?: string }>;
  rows?: RewardOutcomeRow[];
  primaryLabel: string;
  onPrimary: () => void;
  secondaryLabel: string;
  onSecondary: () => void;
  tertiaryLabel?: string;
  onTertiary?: () => void;
}

const CONFETTI_COLORS = ['#81B64C', '#F7C631', '#E58F2A', '#26C2A3', '#FFFFFF', '#90C35B'];

export const LessonRewardView: React.FC<LessonRewardViewProps> = ({
  title,
  subtitle,
  accuracy,
  passed,
  stats,
  rows,
  primaryLabel,
  onPrimary,
  secondaryLabel,
  onSecondary,
  tertiaryLabel,
  onTertiary,
}) => {
  const stars = !passed ? 0 : accuracy >= 95 ? 3 : accuracy >= 85 ? 2 : 1;

  useEffect(() => {
    if (passed) {
      chessSounds.fanfare();
    } else {
      chessSounds.uiDing();
    }
  }, [passed]);

  // Deterministic lightweight confetti particles (26 pieces, ~1.5s)
  const particles = useMemo(() => {
    if (!passed) return [];
    return Array.from({ length: 26 }).map((_, i) => {
      const spread = (i % 2 === 0 ? 1 : -1) * (25 + ((i * 37) % 130));
      const drop = 110 + ((i * 53) % 150);
      const rot = (i % 2 === 0 ? 1 : -1) * (180 + ((i * 71) % 300));
      const leftPct = 15 + ((i * 29) % 70);
      const delayMs = (i % 7) * 55;
      const durMs = 1150 + (i % 5) * 140;
      const size = i % 3 === 0 ? 10 : 7;
      const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      return { leftPct, spread, drop, rot, delayMs, durMs, size, color, round: i % 4 === 0 };
    });
  }, [passed]);

  return (
    <div className="relative h-full flex items-center justify-center p-3 overflow-y-auto overscroll-contain">
      <div className="relative w-full max-w-[480px] rounded-[16px] bg-[#262421] border border-[#3C3A37] p-5 sm:p-6 space-y-5 shadow-[0_14px_40px_rgba(0,0,0,0.45)] overflow-hidden animate-study-fade-up">
        {/* CSS-only Confetti burst */}
        {particles.length > 0 && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[260px] overflow-hidden">
            {particles.map((p, idx) => (
              <span
                key={idx}
                className="absolute top-0 animate-confetti-fall"
                style={
                  {
                    left: `${p.leftPct}%`,
                    width: `${p.size}px`,
                    height: `${p.round ? p.size : p.size * 0.6}px`,
                    borderRadius: p.round ? '9999px' : '2px',
                    backgroundColor: p.color,
                    '--confetti-dx': `${p.spread}px`,
                    '--confetti-dy': `${p.drop}px`,
                    '--confetti-rot': `${p.rot}deg`,
                    '--confetti-delay': `${p.delayMs}ms`,
                    '--confetti-dur': `${p.durMs}ms`,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
        )}

        {/* Stars Row */}
        <div className="relative z-10 flex flex-col items-center text-center pt-1">
          <div className="flex items-center justify-center gap-2">
            {[1, 2, 3].map((n) => {
              const earned = n <= stars;
              const isCenter = n === 2;
              return (
                <div
                  key={n}
                  className="animate-star-pop"
                  style={{ animationDelay: `${n * 130}ms` }}
                >
                  <Star
                    className={`${isCenter ? 'w-14 h-14 -translate-y-2' : 'w-11 h-11'} ${
                      earned
                        ? 'fill-[#F7C631] text-[#E58F2A] drop-shadow-[0_4px_12px_rgba(247,198,49,0.45)]'
                        : 'fill-[#3C3A37] text-[#4B4844]'
                    }`}
                    strokeWidth={1.75}
                  />
                </div>
              );
            })}
          </div>

          <h2 className="mt-3 text-[22px] font-bold text-[#FFFFFF] leading-tight">
            {passed ? 'Отлично!' : 'Попробуй ещё раз'}
          </h2>
          <p className="mt-1 text-[14px] font-medium text-[#BABABA]">
            {subtitle || title}
          </p>
        </div>

        {/* Metrics */}
        <div className="relative z-10 grid grid-cols-3 gap-2">
          {stats.map((s) => (
            <div key={s.label} className="rounded-[10px] bg-[#312E2B] px-2.5 py-2.5 text-center">
              <div className="text-[12px] text-[#BABABA]">{s.label}</div>
              <div
                className="mt-0.5 font-mono text-[22px] font-bold tabular-nums"
                style={{ color: s.color || '#FFFFFF' }}
              >
                {s.value}
              </div>
            </div>
          ))}
        </div>

        {/* Compact outcomes list */}
        {rows && rows.length > 0 && (
          <div className="relative z-10 space-y-1.5 max-h-[150px] overflow-y-auto overscroll-contain pr-1">
            {rows.map((row) => (
              <div
                key={row.id}
                className="flex items-center justify-between gap-2 rounded-[8px] bg-[#312E2B] px-3 py-2 text-[13px]"
              >
                <span className="truncate font-semibold text-[#FFFFFF]">{row.label}</span>
                <div className="flex items-center gap-2 shrink-0">
                  {row.detail && (
                    <span className="font-mono text-[12px] text-[#BABABA]">{row.detail}</span>
                  )}
                  <span
                    className={`font-bold ${
                      row.tone === 'good'
                        ? 'text-[#81B64C]'
                        : row.tone === 'warn'
                          ? 'text-[#F7C631]'
                          : 'text-[#FF7769]'
                    }`}
                  >
                    {row.rightText}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Actions */}
        <div className="relative z-10 space-y-2 pt-1">
          <button
            type="button"
            onClick={() => {
              chessSounds.uiClick();
              onPrimary();
            }}
            className="btn-chess-primary w-full min-h-[52px] flex items-center justify-center gap-2 rounded-[10px] text-[16px] font-bold cursor-pointer"
          >
            {primaryLabel}
            <ArrowRight className="w-5 h-5" strokeWidth={2} />
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                chessSounds.uiClick();
                onSecondary();
              }}
              className="btn-chess-secondary flex-1 min-h-[48px] flex items-center justify-center gap-2 rounded-[10px] text-[14px] font-bold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" strokeWidth={1.9} />
              {secondaryLabel}
            </button>
            {tertiaryLabel && onTertiary && (
              <button
                type="button"
                onClick={() => {
                  chessSounds.uiClick();
                  onTertiary();
                }}
                className="btn-chess-secondary flex-1 min-h-[48px] flex items-center justify-center rounded-[10px] text-[14px] font-bold cursor-pointer"
              >
                {tertiaryLabel}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
