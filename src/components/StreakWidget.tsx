import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, Flame, Trophy, X } from 'lucide-react';
import type { DailyStreakState } from '../types/chess';
import { chessSounds } from '../utils/sounds';

interface StreakWidgetProps {
  streak: DailyStreakState;
}

const WEEK_LABELS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

function getLocalDateKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getDayNoun(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 19) return 'дней';
  if (mod10 === 1) return 'день';
  if (mod10 >= 2 && mod10 <= 4) return 'дня';
  return 'дней';
}

function getCurrentWeekDates(): Array<{ label: string; key: string; dayNum: number; isToday: boolean; isFuture: boolean }> {
  const now = new Date();
  const todayKey = getLocalDateKey(now);
  const jsDay = now.getDay(); // 0=Sun..6=Sat
  const offsetFromMonday = jsDay === 0 ? 6 : jsDay - 1;
  const monday = new Date(now);
  monday.setHours(12, 0, 0, 0);
  monday.setDate(now.getDate() - offsetFromMonday);

  return WEEK_LABELS.map((label, idx) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + idx);
    const key = getLocalDateKey(d);
    const isToday = key === todayKey;
    const isFuture = idx > offsetFromMonday;
    return { label, key, dayNum: d.getDate(), isToday, isFuture };
  });
}

const SPARKS = [
  { x: '-16px', y: '-18px', delay: '0ms', color: '#F7C631' },
  { x: '18px', y: '-20px', delay: '40ms', color: '#E58F2A' },
  { x: '-8px', y: '-26px', delay: '70ms', color: '#FFF3A8' },
  { x: '10px', y: '-27px', delay: '25ms', color: '#F7C631' },
  { x: '22px', y: '-6px', delay: '60ms', color: '#FF9B3D' },
  { x: '-20px', y: '-5px', delay: '35ms', color: '#FF9B3D' },
];

export const StreakWidget: React.FC<StreakWidgetProps> = ({ streak }) => {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [displayCount, setDisplayCount] = useState(streak.currentStreak);
  const [bursting, setBursting] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const prevLastActiveRef = useRef<string>(streak.lastActiveDate);

  const todayKey = getLocalDateKey();
  const activeToday = streak.lastActiveDate === todayKey && streak.currentStreak > 0;
  const bestStreak = Math.max(streak.bestStreak ?? 0, streak.currentStreak);
  const noun = getDayNoun(streak.currentStreak);

  const activeSet = useMemo(() => {
    const set = new Set<string>(streak.activeDates ?? []);
    if (streak.lastActiveDate) set.add(streak.lastActiveDate);
    return set;
  }, [streak.activeDates, streak.lastActiveDate]);

  const weekDays = useMemo(() => getCurrentWeekDates(), []);

  // Trigger burst + sparks when user becomes active today for the first time
  useEffect(() => {
    if (prevLastActiveRef.current !== todayKey && streak.lastActiveDate === todayKey) {
      setBursting(true);
      chessSounds.uiDing();
      const timer = window.setTimeout(() => setBursting(false), 750);
      prevLastActiveRef.current = streak.lastActiveDate;
      return () => window.clearTimeout(timer);
    }
    prevLastActiveRef.current = streak.lastActiveDate;
  }, [streak.lastActiveDate, todayKey]);

  // Smooth count-up when streak number increases
  useEffect(() => {
    const target = streak.currentStreak;
    if (target === displayCount) return;
    if (target < displayCount) {
      setDisplayCount(target);
      return;
    }
    const diff = target - displayCount;
    const stepMs = Math.max(40, Math.min(120, Math.round(400 / diff)));
    const timer = window.setTimeout(() => {
      setDisplayCount((c) => Math.min(target, c + 1));
    }, stepMs);
    return () => window.clearTimeout(timer);
  }, [streak.currentStreak, displayCount]);

  // Close popover on outside click / Escape
  useEffect(() => {
    if (!popoverOpen) return;
    const handlePointer = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setPopoverOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPopoverOpen(false);
    };
    document.addEventListener('mousedown', handlePointer);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointer);
      window.removeEventListener('keydown', handleKey);
    };
  }, [popoverOpen]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => {
          chessSounds.uiClick();
          setPopoverOpen((v) => !v);
        }}
        aria-expanded={popoverOpen}
        aria-label={`Серия: ${streak.currentStreak} ${noun}. Открыть календарь`}
        className={`relative inline-flex items-center gap-2.5 rounded-[12px] border px-3 py-2 text-left transition-[transform,border-color,background-color] duration-150 ease-out active:scale-[0.97] hover:-translate-y-0.5 cursor-pointer min-h-[48px] ${
          activeToday
            ? 'bg-[#262421] border-[#E58F2A]/50 shadow-[0_4px_16px_rgba(229,143,42,0.16)]'
            : 'bg-[#262421] border-[#3C3A37] hover:border-[#5E5A55]'
        }`}
      >
        {/* 3-Layer SVG Flame + Burst Sparks */}
        <div className="relative flex h-9 w-9 shrink-0 items-center justify-center">
          {bursting &&
            SPARKS.map((sp, idx) => (
              <span
                key={idx}
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-1/2 h-1.5 w-1.5 rounded-full animate-spark-float"
                style={
                  {
                    backgroundColor: sp.color,
                    '--spark-x': sp.x,
                    '--spark-y': sp.y,
                    animationDelay: sp.delay,
                  } as React.CSSProperties
                }
              />
            ))}

          <div
            className={`h-9 w-9 flex items-center justify-center ${
              bursting ? 'animate-flame-burst' : activeToday ? '' : 'animate-flame-dim-pulse'
            }`}
          >
            <svg viewBox="0 0 36 42" className="h-9 w-8 overflow-visible" aria-hidden="true">
              {/* Outer Layer */}
              <path
                d="M18 2 C21 9 31 15 31 26 C31 34 25.2 40 18 40 C10.8 40 5 34 5 26 C5 20 8.5 15.5 11.5 12 C11.2 15.2 12.6 17.5 14 18.5 C13.2 12 15 6.5 18 2 Z"
                fill={activeToday ? '#E58F2A' : '#57534E'}
                className={activeToday ? 'animate-flame-flicker' : undefined}
              />
              {/* Middle Layer */}
              <path
                d="M18 11 C20.5 16 26.5 19.5 26.5 27 C26.5 32.5 22.8 36.8 18 36.8 C13.2 36.8 9.5 32.5 9.5 27 C9.5 23 11.8 19.5 13.8 17.2 C13.8 19.2 14.9 20.5 15.8 21.2 C15.2 17.2 16.3 13.8 18 11 Z"
                fill={activeToday ? '#F7A928' : '#6E6A65'}
                className={activeToday ? 'animate-flame-flicker-inner' : undefined}
                style={{ animationDelay: '120ms' }}
              />
              {/* Core Layer */}
              <path
                d="M18 21 C19.8 24 22.5 26 22.5 29.8 C22.5 32.8 20.5 35 18 35 C15.5 35 13.5 32.8 13.5 29.8 C13.5 26.6 16.2 24 18 21 Z"
                fill={activeToday ? '#FFF099' : '#8A8680'}
                className={activeToday ? 'animate-flame-flicker-inner' : undefined}
              />
            </svg>
          </div>
        </div>

        {/* Count + 7-day Week Strip */}
        <div className="flex flex-col min-w-0">
          <div className="flex items-baseline gap-1.5 leading-none">
            <span
              className={`font-mono text-[20px] font-bold tabular-nums transition-transform duration-200 ${
                activeToday ? 'text-[#FFFFFF]' : 'text-[#BABABA]'
              } ${bursting ? 'scale-110' : 'scale-100'}`}
            >
              {displayCount}
            </span>
            <span className="text-[12px] font-bold text-[#BABABA]">{noun}</span>
          </div>

          {activeToday ? (
            <div className="mt-1.5 flex items-center gap-1" aria-label="Дни недели">
              {weekDays.map((day) => {
                const done = activeSet.has(day.key);
                return (
                  <span
                    key={day.key}
                    title={day.label}
                    className={`h-2 w-2 rounded-full transition-colors ${
                      done
                        ? 'bg-[#E58F2A]'
                        : day.isToday
                          ? 'ring-2 ring-[#F7C631] bg-transparent'
                          : 'bg-[#3C3A37]'
                    } ${day.isToday && done ? 'ring-2 ring-[#FFF099]/70 ring-offset-1 ring-offset-[#262421]' : ''}`}
                  />
                );
              })}
            </div>
          ) : (
            <span className="mt-1 text-[11px] font-semibold text-[#BABABA] leading-none whitespace-nowrap">
              Позанимайся сегодня
            </span>
          )}
        </div>
      </button>

      {/* Popover Calendar & Best Streak Record */}
      {popoverOpen && (
        <div
          role="dialog"
          aria-label="Календарь серии"
          className="absolute right-0 top-[calc(100%+8px)] z-40 w-[268px] rounded-[12px] bg-[#262421] border border-[#3C3A37] shadow-[0_12px_32px_rgba(0,0,0,0.55)] p-3.5 space-y-3 animate-study-fade-up"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[#FFFFFF]">
              <Calendar className="w-4 h-4 text-[#E58F2A]" strokeWidth={1.9} />
              <span className="text-[14px] font-bold">Эта неделя</span>
            </div>
            <button
              type="button"
              onClick={() => setPopoverOpen(false)}
              aria-label="Закрыть календарь"
              className="flex h-7 w-7 items-center justify-center rounded-[6px] text-[#BABABA] hover:bg-[#312E2B] hover:text-[#FFFFFF] cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {weekDays.map((day) => {
              const done = activeSet.has(day.key);
              return (
                <div key={day.key} className="flex flex-col items-center gap-1">
                  <span className="text-[10px] font-bold text-[#BABABA]">{day.label}</span>
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-full font-mono text-[12px] font-bold transition-transform ${
                      done
                        ? 'bg-[#E58F2A] text-[#1A1816]'
                        : day.isToday
                          ? 'bg-[#312E2B] text-[#FFFFFF] ring-2 ring-[#F7C631]'
                          : day.isFuture
                            ? 'bg-[#312E2B]/50 text-[#7B7872]'
                            : 'bg-[#312E2B] text-[#BABABA]'
                    } ${day.isToday && done ? 'ring-2 ring-[#FFF099]' : ''}`}
                  >
                    {done ? (
                      <Flame className="w-4 h-4 fill-current" strokeWidth={1.75} />
                    ) : (
                      day.dayNum
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#3C3A37]">
            <div className="rounded-[8px] bg-[#312E2B] px-2.5 py-2 flex items-center gap-2">
              <Flame
                className={`w-4 h-4 shrink-0 ${activeToday ? 'text-[#E58F2A]' : 'text-[#7B7872]'}`}
                strokeWidth={1.9}
              />
              <div className="min-w-0">
                <div className="text-[10px] font-semibold text-[#BABABA]">Сейчас</div>
                <div className="font-mono text-[14px] font-bold text-[#FFFFFF] tabular-nums">
                  {streak.currentStreak}
                </div>
              </div>
            </div>
            <div className="rounded-[8px] bg-[#312E2B] px-2.5 py-2 flex items-center gap-2">
              <Trophy className="w-4 h-4 shrink-0 text-[#F7C631]" strokeWidth={1.9} />
              <div className="min-w-0">
                <div className="text-[10px] font-semibold text-[#BABABA]">Рекорд</div>
                <div className="font-mono text-[14px] font-bold text-[#FFFFFF] tabular-nums">
                  {bestStreak}
                </div>
              </div>
            </div>
          </div>

          {!activeToday && (
            <p className="text-[12px] text-[#BABABA] text-center">
              Сделай один урок, чтобы зажечь огонёк сегодня
            </p>
          )}
        </div>
      )}
    </div>
  );
};
