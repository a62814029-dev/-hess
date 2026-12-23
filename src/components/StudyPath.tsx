import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Clock, Lock, Play, RotateCcw, Star, X } from 'lucide-react';
import type { DifficultyLevel } from '../types/chess';
import { chessSounds } from '../utils/sounds';

export interface PathLessonItem {
  id: string;
  order: number;
  title: string;
  description: string;
  difficulty: DifficultyLevel;
  estimatedMinutes: number;
  trainerLabel?: string;
  bestAccuracy: number;
  completed: boolean;
  unlocked: boolean;
  isInteractive: boolean;
  icon: React.ReactNode;
}

interface StudyPathProps {
  items: PathLessonItem[];
  onStartLesson: (id: string) => void;
  isMobile: boolean;
}

function getStars(accuracy: number, completed: boolean): number {
  if (!completed && accuracy < 70) return 0;
  if (accuracy >= 95) return 3;
  if (accuracy >= 85) return 2;
  return 1;
}

function getDifficultyDots(diff: DifficultyLevel): { filled: number; color: string; label: string } {
  if (diff === 'beginner') return { filled: 1, color: '#81B64C', label: 'Новичок' };
  if (diff === 'intermediate') return { filled: 2, color: '#F7C631', label: 'Средний' };
  return { filled: 3, color: '#E58F2A', label: 'Продвинутый' };
}

// Gentle horizontal offsets (in px) for a winding chess-journey feel
const WAVE_OFFSETS_DESKTOP = [0, -76, -110, -56, 48, 108, 66, 0, -82, -32];
const WAVE_OFFSETS_MOBILE = [0, -48, -64, -20, 46, 64, 24, -40, -58, 0];

export const StudyPath: React.FC<StudyPathProps> = ({ items, onStartLesson, isMobile }) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [shakingId, setShakingId] = useState<string | null>(null);
  const [tooltipId, setTooltipId] = useState<string | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState(0);

  const completedCount = useMemo(() => items.filter((i) => i.completed).length, [items]);
  const progressPct = items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

  // First unlocked uncompleted lesson is the "current" pulsing node
  const currentId = useMemo(() => {
    const found = items.find((i) => i.unlocked && !i.completed && i.isInteractive);
    return found?.id ?? null;
  }, [items]);

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedId) ?? null,
    [items, selectedId]
  );

  useEffect(() => {
    if (!selectedId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedId]);

  const handleLockedClick = (id: string) => {
    chessSounds.uiClick();
    setShakingId(null);
    window.requestAnimationFrame(() => {
      setShakingId(id);
    });
    setTooltipId(id);
    window.setTimeout(() => {
      setTooltipId((prev) => (prev === id ? null : prev));
    }, 1800);
    window.setTimeout(() => {
      setShakingId((prev) => (prev === id ? null : prev));
    }, 400);
  };

  const handleOpenNode = (item: PathLessonItem) => {
    if (!item.unlocked) {
      handleLockedClick(item.id);
      return;
    }
    chessSounds.uiClick();
    setDragOffsetY(0);
    setSelectedId(item.id);
  };

  const nodeSize = isMobile ? 64 : 72;
  const rowHeight = isMobile ? 124 : 134;
  const offsets = isMobile ? WAVE_OFFSETS_MOBILE : WAVE_OFFSETS_DESKTOP;
  const pathCenterX = isMobile ? 160 : 220;
  const svgWidth = pathCenterX * 2;
  const svgHeight = Math.max(rowHeight, items.length * rowHeight);

  const coords = items.map((_, idx) => ({
    x: pathCenterX + offsets[idx % offsets.length],
    y: idx * rowHeight + (isMobile ? 54 : 58),
  }));

  return (
    <div className="space-y-4 pb-6">
      {/* Compact Top Progress Strip: "3 из 8" */}
      <div className="rounded-[12px] bg-[#262421] border border-[#3C3A37] px-4 py-3 flex items-center gap-3">
        <span className="text-[14px] font-bold text-[#FFFFFF] whitespace-nowrap tabular-nums">
          {completedCount} из {items.length}
        </span>
        <div className="h-2.5 flex-1 rounded-full bg-[#312E2B] overflow-hidden">
          <div
            className="h-full rounded-full bg-[#81B64C] transition-all duration-300 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <span className="font-mono text-[13px] font-bold text-[#81B64C] tabular-nums">
          {progressPct}%
        </span>
      </div>

      {/* Winding Vertical Lesson Path */}
      <div className="relative mx-auto flex justify-center pt-4" style={{ maxWidth: `${svgWidth}px`, minHeight: `${svgHeight}px` }}>
        {/* Connecting curved SVG lines */}
        <svg
          width={svgWidth}
          height={svgHeight}
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 overflow-visible"
          aria-hidden="true"
        >
          {coords.slice(0, -1).map((from, idx) => {
            const to = coords[idx + 1];
            const midY = (from.y + to.y) / 2;
            const d = `M ${from.x} ${from.y} C ${from.x} ${midY}, ${to.x} ${midY}, ${to.x} ${to.y}`;
            const isGreen = items[idx].completed;
            return (
              <path
                key={items[idx].id}
                d={d}
                fill="none"
                stroke={isGreen ? '#81B64C' : '#3C3A37'}
                strokeWidth={isGreen ? 7 : 6}
                strokeLinecap="round"
                strokeDasharray={isGreen ? '100' : '8 10'}
                pathLength={100}
                className={isGreen ? 'animate-path-draw' : undefined}
              />
            );
          })}
        </svg>

        {/* Lesson Nodes */}
        <div className="relative w-full" style={{ height: `${svgHeight}px` }}>
          {items.map((item, idx) => {
            const pos = coords[idx];
            const isCurrent = item.id === currentId;
            const stars = getStars(item.bestAccuracy, item.completed);
            const isShaking = shakingId === item.id;
            const showTip = tooltipId === item.id;
            const size = isCurrent ? nodeSize + 8 : nodeSize;

            return (
              <div
                key={item.id}
                className="absolute -translate-x-1/2 flex flex-col items-center animate-study-fade-up"
                style={{
                  left: `${(pos.x / svgWidth) * 100}%`,
                  top: `${pos.y - size / 2}px`,
                  animationDelay: `${Math.min(idx, 10) * 40}ms`,
                  zIndex: showTip ? 30 : isCurrent ? 20 : 10,
                }}
              >
                {/* Floating "Начать" bubble above current node */}
                {isCurrent && (
                  <button
                    type="button"
                    onClick={() => handleOpenNode(item)}
                    className="absolute -top-9 left-1/2 rounded-[10px] bg-[#81B64C] px-3 py-1 text-[12px] font-bold text-[#FFFFFF] shadow-[0_4px_12px_rgba(0,0,0,0.4)] whitespace-nowrap animate-node-bubble cursor-pointer"
                  >
                    Начать
                    <span
                      aria-hidden="true"
                      className="absolute left-1/2 -bottom-1.5 h-3 w-3 -translate-x-1/2 rotate-45 bg-[#81B64C]"
                    />
                  </button>
                )}

                {/* Locked tooltip */}
                {showTip && (
                  <div
                    role="status"
                    className="absolute -top-11 left-1/2 -translate-x-1/2 rounded-[8px] bg-[#1E1C1A] border border-[#3C3A37] px-2.5 py-1.5 text-[12px] font-semibold text-[#FFFFFF] shadow-[0_6px_18px_rgba(0,0,0,0.55)] whitespace-nowrap animate-study-fade-up"
                  >
                    Пройди предыдущий урок
                  </div>
                )}

                {/* Circular Node Button */}
                <div className="relative flex items-center justify-center">
                  {isCurrent && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute rounded-full border-4 border-[#81B64C] animate-node-pulse"
                      style={{ width: `${size + 14}px`, height: `${size + 14}px` }}
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => handleOpenNode(item)}
                    aria-label={`${item.title}${!item.unlocked ? ' (закрыт)' : item.completed ? ' (пройден)' : ''}`}
                    className={`relative flex items-center justify-center rounded-full border-b-[5px] transition-[transform,background-color] duration-150 ease-out active:scale-[0.95] cursor-pointer ${
                      isShaking ? 'animate-node-shake' : ''
                    } ${
                      !item.unlocked
                        ? 'bg-[#3A3734] border-[#262421] text-[#7B7872]'
                        : item.completed
                          ? 'bg-[#81B64C] border-[#45753C] text-[#FFFFFF] hover:bg-[#90C35B]'
                          : isCurrent
                            ? 'bg-[#81B64C] border-[#45753C] text-[#FFFFFF] shadow-[0_6px_22px_rgba(129,182,76,0.35)] hover:bg-[#90C35B]'
                            : 'bg-[#2E2C29] border-[#1F1D1B] text-[#81B64C] ring-2 ring-[#4A4743] hover:bg-[#3C3A37]'
                    }`}
                    style={{ width: `${size}px`, height: `${size}px` }}
                  >
                    {!item.unlocked ? (
                      <Lock className={isMobile ? 'w-6 h-6' : 'w-7 h-7'} strokeWidth={2} />
                    ) : (
                      <span className="scale-110">{item.icon}</span>
                    )}

                    {/* Completed corner checkmark */}
                    {item.completed && (
                      <span
                        aria-hidden="true"
                        className="absolute -right-0.5 -bottom-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#FFFFFF] text-[#45753C] border-2 border-[#312E2B]"
                      >
                        <Check className="w-3.5 h-3.5" strokeWidth={3} />
                      </span>
                    )}
                  </button>
                </div>

                {/* 1-3 Stars under completed nodes */}
                {item.completed && (
                  <div className="mt-1.5 flex items-center gap-0.5" aria-label={`${stars} из 3 звёзд`}>
                    {[1, 2, 3].map((n) => (
                      <Star
                        key={n}
                        className={`w-4 h-4 ${
                          n <= stars
                            ? 'fill-[#F7C631] text-[#F7C631]'
                            : 'fill-[#3C3A37] text-[#3C3A37]'
                        }`}
                        strokeWidth={1.75}
                      />
                    ))}
                  </div>
                )}

                {/* Short title (max 2 lines) */}
                <span
                  className={`mt-1 text-center text-[13px] font-bold leading-tight line-clamp-2 max-w-[144px] ${
                    !item.unlocked ? 'text-[#8E8A84]' : 'text-[#FFFFFF]'
                  }`}
                >
                  {item.title}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Lesson Detail Sheet / Modal */}
      {selectedItem && (() => {
        const diff = getDifficultyDots(selectedItem.difficulty);
        const stars = getStars(selectedItem.bestAccuracy, selectedItem.completed);

        return (
          <div
            className={`fixed inset-0 z-50 flex bg-black/60 ${
              isMobile ? 'items-end justify-center' : 'items-center justify-center p-4'
            }`}
            onClick={() => setSelectedId(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={selectedItem.title}
              onClick={(e) => e.stopPropagation()}
              onTouchStart={(e) => {
                if (!isMobile) return;
                touchStartYRef.current = e.touches[0].clientY;
              }}
              onTouchMove={(e) => {
                if (!isMobile || touchStartYRef.current === null) return;
                const dy = Math.max(0, e.touches[0].clientY - touchStartYRef.current);
                setDragOffsetY(dy);
              }}
              onTouchEnd={() => {
                if (!isMobile) return;
                if (dragOffsetY > 80) {
                  setSelectedId(null);
                }
                setDragOffsetY(0);
                touchStartYRef.current = null;
              }}
              style={
                isMobile
                  ? {
                      transform: dragOffsetY > 0 ? `translateY(${dragOffsetY}px)` : undefined,
                      minHeight: '50dvh',
                      maxHeight: '62dvh',
                    }
                  : undefined
              }
              className={`w-full bg-[#262421] border border-[#3C3A37] shadow-[0_14px_40px_rgba(0,0,0,0.65)] animate-sheet-slide-up ${
                isMobile
                  ? 'rounded-t-[20px] px-5 pt-3 pb-[calc(24px+env(safe-area-inset-bottom))] flex flex-col'
                  : 'max-w-[420px] rounded-[16px] p-6 space-y-5'
              }`}
            >
              {isMobile && (
                <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-[#4B4844]" aria-hidden="true" />
              )}

              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-b-4 ${
                      selectedItem.completed
                        ? 'bg-[#81B64C] border-[#45753C] text-[#FFFFFF]'
                        : 'bg-[#312E2B] border-[#1F1D1B] text-[#81B64C]'
                    }`}
                  >
                    {selectedItem.icon}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-[19px] font-bold text-[#FFFFFF] leading-snug">
                      {selectedItem.title}
                    </h2>
                    <div className="mt-1 flex items-center gap-2.5 text-[13px] text-[#BABABA]">
                      <span className="inline-flex items-center gap-1" title={diff.label}>
                        {[1, 2, 3].map((dot) => (
                          <span
                            key={dot}
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: dot <= diff.filled ? diff.color : '#3C3A37' }}
                          />
                        ))}
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
                        {selectedItem.estimatedMinutes} мин
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  aria-label="Закрыть"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#BABABA] hover:bg-[#312E2B] hover:text-[#FFFFFF] cursor-pointer"
                >
                  <X className="w-5 h-5" strokeWidth={1.75} />
                </button>
              </div>

              <div className={isMobile ? 'mt-4 flex-1 space-y-4 overflow-y-auto' : 'space-y-4'}>
                <p className="text-[14px] leading-relaxed text-[#E2E0DC]">
                  {selectedItem.description}
                </p>

                {selectedItem.trainerLabel && (
                  <div className="inline-flex items-center gap-2 rounded-[8px] bg-[#312E2B] px-3 py-1.5 text-[13px] font-semibold text-[#81B64C]">
                    <span>Тренажёр: {selectedItem.trainerLabel}</span>
                  </div>
                )}

                {selectedItem.completed && (
                  <div className="flex items-center justify-between rounded-[10px] bg-[#312E2B] px-3.5 py-2.5">
                    <div className="flex items-center gap-1">
                      {[1, 2, 3].map((n) => (
                        <Star
                          key={n}
                          className={`w-5 h-5 ${
                            n <= stars
                              ? 'fill-[#F7C631] text-[#F7C631]'
                              : 'fill-[#3C3A37] text-[#3C3A37]'
                          }`}
                          strokeWidth={1.75}
                        />
                      ))}
                    </div>
                    <span className="font-mono text-[15px] font-bold text-[#81B64C] tabular-nums">
                      Лучший: {selectedItem.bestAccuracy}%
                    </span>
                  </div>
                )}
              </div>

              <div className={isMobile ? 'pt-4' : 'pt-1'}>
                <button
                  type="button"
                  disabled={!selectedItem.isInteractive}
                  onClick={() => {
                    chessSounds.uiClick();
                    const id = selectedItem.id;
                    setSelectedId(null);
                    onStartLesson(id);
                  }}
                  className="btn-chess-primary w-full min-h-[52px] flex items-center justify-center gap-2 rounded-[10px] text-[16px] font-bold cursor-pointer"
                >
                  {selectedItem.completed ? (
                    <>
                      <RotateCcw className="w-5 h-5" strokeWidth={2} />
                      Повторить
                    </>
                  ) : (
                    <>
                      <Play className="w-5 h-5 fill-current" strokeWidth={1.75} />
                      {selectedItem.isInteractive ? 'Начать' : 'Скоро'}
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
