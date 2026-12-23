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

export interface PathSectionSpec {
  startIndex: number;
  label: string;
  color: string;
}

interface StudyPathProps {
  items: PathLessonItem[];
  onStartLesson: (id: string) => void;
  isMobile: boolean;
  sections?: PathSectionSpec[];
  openedChests?: string[];
  onOpenChest?: (chestId: string) => void;
  pathIdPrefix?: string;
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

// Wider alternating zigzag for a lively chess journey
const WAVE_OFFSETS_DESKTOP = [0, -108, -124, 96, 122, -92, -120, 92, 118, 0];
const WAVE_OFFSETS_MOBILE = [0, -64, -74, 56, 74, -56, -72, 54, 68, 0];

/** Subtle linear chess decor SVG icons along path edges (opacity 0.08). */
function DecorGlyph({ kind }: { kind: 'rook' | 'knight' | 'bishop' | 'crown' | 'pawn' | 'king' | 'star' }) {
  switch (kind) {
    case 'rook':
      return (
        <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" className="w-12 h-12" aria-hidden="true">
          <path d="M12 40h24v-4H12v4zm3-4 2-18h14l2 18M13 18h22v-6h-5v3h-4v-3h-4v3h-4v-3h-5v6z" />
        </svg>
      );
    case 'knight':
      return (
        <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" className="w-14 h-14" aria-hidden="true">
          <path d="M14 40h20v-4l-4-6c2-5 1-14-4-18l-2-4-3 5c-4 1-7 4-9 8l3 2 5-2-2 6c-3 3-4 7-4 13z" />
        </svg>
      );
    case 'bishop':
      return (
        <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" className="w-12 h-12" aria-hidden="true">
          <circle cx="24" cy="9" r="3" />
          <path d="M24 12c-5 4-8 10-8 16 0 4 3 7 8 7s8-3 8-7c0-6-3-12-8-16zM15 40h18M21 20l6 6" />
        </svg>
      );
    case 'crown':
      return (
        <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" className="w-12 h-12" aria-hidden="true">
          <path d="M10 34h28l2-18-9 8-7-12-7 12-9-8 2 18zM12 39h24" />
        </svg>
      );
    case 'pawn':
      return (
        <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" className="w-10 h-10" aria-hidden="true">
          <circle cx="24" cy="14" r="5" />
          <path d="M19 20h10l-1 8 5 8H15l5-8-1-8zM14 40h20" />
        </svg>
      );
    case 'king':
      return (
        <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" className="w-14 h-14" aria-hidden="true">
          <path d="M24 6v9M20 10h8M14 39h20M16 34l-3-12c0-4 3-7 7-7 2 0 3 1 4 2 1-1 2-2 4-2 4 0 7 3 7 7l-3 12H16z" />
        </svg>
      );
    case 'star':
      return (
        <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" className="w-9 h-9" aria-hidden="true">
          <path d="M24 8l4.5 9.5 10.5 1.5-7.5 7.2 1.8 10.3L24 31.6l-9.3 4.9 1.8-10.3L9 19l10.5-1.5L24 8z" />
        </svg>
      );
  }
}

/** Reward chest SVG shown after every 3rd lesson on the path. */
function ChestButton({
  unlocked,
  opened,
  justOpened,
  onClick,
}: {
  unlocked: boolean;
  opened: boolean;
  justOpened: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={opened ? 'Сундук открыт' : unlocked ? 'Открыть сундук-награду' : 'Сундук закрыт'}
      className={`relative flex h-16 w-16 items-center justify-center rounded-[16px] border-b-4 transition-[transform,opacity,background-color] duration-200 cursor-pointer ${
        justOpened ? 'animate-chest-open' : unlocked && !opened ? 'animate-chest-ready' : ''
      } ${
        opened
          ? 'bg-[#312E2B] border-[#262421] text-[#81B64C]'
          : unlocked
            ? 'bg-[#46361B] border-[#2A1F0D] text-[#F7C631] shadow-[0_6px_18px_rgba(247,198,49,0.28)] hover:bg-[#544120]'
            : 'bg-[#2C2A27] border-[#1F1D1B] text-[#6B6862] opacity-85'
      }`}
    >
      <svg viewBox="0 0 48 48" className="w-10 h-10" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {/* Chest body */}
        <rect x="8" y="21" width="32" height="19" rx="3" fill={unlocked && !opened ? '#8A641E' : opened ? '#3C3A37' : '#35322F'} fillOpacity="0.45" />
        {/* Chest lid (pivots slightly when opened) */}
        <g style={opened ? { transform: 'translate(2px, -6px) rotate(-14deg)', transformOrigin: '10px 21px' } : undefined}>
          <path d="M8 21v-5a5 5 0 0 1 5-5h22a5 5 0 0 1 5 5v5H8z" fill={unlocked && !opened ? '#B98727' : opened ? '#4A4743' : '#35322F'} fillOpacity="0.55" />
          <path d="M24 11v10" />
        </g>
        {/* Clasp */}
        <rect x="20.5" y="19" width="7" height="7" rx="1.5" fill={opened ? '#81B64C' : unlocked ? '#F7C631' : '#56534E'} stroke="currentColor" strokeWidth="2" />
      </svg>

      {opened && (
        <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#81B64C] text-[#FFFFFF] border-2 border-[#312E2B]">
          <Check className="w-3 h-3" strokeWidth={3} />
        </span>
      )}
      {!unlocked && !opened && (
        <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#262421] text-[#8E8A84] border border-[#3C3A37]">
          <Lock className="w-2.5 h-2.5" strokeWidth={2.2} />
        </span>
      )}
    </button>
  );
}

const DECOR_ITEMS: Array<{
  kind: 'rook' | 'knight' | 'bishop' | 'crown' | 'pawn' | 'king' | 'star';
  side: 'left' | 'right';
  topPct: number;
  factor: number;
  rotate: number;
}> = [
  { kind: 'knight', side: 'left', topPct: 6, factor: 0.06, rotate: -10 },
  { kind: 'star', side: 'right', topPct: 16, factor: -0.05, rotate: 12 },
  { kind: 'rook', side: 'right', topPct: 30, factor: 0.08, rotate: 6 },
  { kind: 'pawn', side: 'left', topPct: 44, factor: -0.07, rotate: -8 },
  { kind: 'bishop', side: 'right', topPct: 58, factor: 0.05, rotate: 10 },
  { kind: 'crown', side: 'left', topPct: 72, factor: 0.09, rotate: -6 },
  { kind: 'king', side: 'right', topPct: 86, factor: -0.06, rotate: 8 },
];

export const StudyPath: React.FC<StudyPathProps> = ({
  items,
  onStartLesson,
  isMobile,
  sections = [],
  openedChests = [],
  onOpenChest,
  pathIdPrefix = 'path',
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [shakingId, setShakingId] = useState<string | null>(null);
  const [tooltipId, setTooltipId] = useState<string | null>(null);
  const [chestTipId, setChestTipId] = useState<string | null>(null);
  const [justOpenedChestId, setJustOpenedChestId] = useState<string | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const pathRootRef = useRef<HTMLDivElement | null>(null);
  const decorRefs = useRef<Array<HTMLDivElement | null>>([]);
  const sheetDescRef = useRef<HTMLDivElement | null>(null);
  const [hasDraggedSheet, setHasDraggedSheet] = useState(false);

  const closeSheet = () => {
    setSelectedId(null);
    setDragOffsetY(0);
    setHasDraggedSheet(false);
    touchStartYRef.current = null;
  };

  const completedCount = useMemo(() => items.filter((i) => i.completed).length, [items]);
  const progressPct = items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

  const currentId = useMemo(() => {
    const found = items.find((i) => i.unlocked && !i.completed && i.isInteractive);
    return found?.id ?? null;
  }, [items]);

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedId) ?? null,
    [items, selectedId]
  );

  // Determine section color per item index
  const sectionByStart = useMemo(() => {
    const map = new Map<number, PathSectionSpec>();
    for (const s of sections) map.set(s.startIndex, s);
    return map;
  }, [sections]);

  const getSectionColor = (idx: number): string => {
    let color = '#81B64C';
    for (const s of sections) {
      if (s.startIndex <= idx) color = s.color;
    }
    return color;
  };

  useEffect(() => {
    if (!selectedId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeSheet();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedId]);

  // Subtle GPU-only scroll parallax on linear chess decor (respects prefers-reduced-motion)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const mainEl = document.querySelector('main');
    let rafId = 0;

    const updateParallax = () => {
      const scrollTop = mainEl && mainEl.scrollTop > 0 ? mainEl.scrollTop : window.scrollY;
      decorRefs.current.forEach((el, i) => {
        if (!el) return;
        const spec = DECOR_ITEMS[i];
        const dy = Math.max(-42, Math.min(42, scrollTop * spec.factor));
        el.style.transform = `translate3d(0, ${dy.toFixed(1)}px, 0) rotate(${spec.rotate}deg)`;
      });
      rafId = 0;
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateParallax);
      }
    };

    updateParallax();
    window.addEventListener('scroll', onScroll, { passive: true });
    mainEl?.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      mainEl?.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const handleLockedClick = (id: string) => {
    chessSounds.uiClick();
    setShakingId(null);
    window.requestAnimationFrame(() => setShakingId(id));
    setTooltipId(id);
    window.setTimeout(() => setTooltipId((prev) => (prev === id ? null : prev)), 1800);
    window.setTimeout(() => setShakingId((prev) => (prev === id ? null : prev)), 400);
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

  // Layout geometry including vertical space for section banners, active bubble clearance, and reward chests
  const nodeSize = isMobile ? 64 : 74;
  const rowHeight = isMobile ? 148 : 162;
  const bannerGap = isMobile ? 56 : 60;
  const chestGap = isMobile ? 104 : 112;
  const offsets = isMobile ? WAVE_OFFSETS_MOBILE : WAVE_OFFSETS_DESKTOP;
  const pathCenterX = isMobile ? 168 : 260;
  const svgWidth = pathCenterX * 2;

  const layout = useMemo(() => {
    const coords: Array<{ x: number; y: number }> = [];
    const banners: Array<{ label: string; color: string; y: number; key: string }> = [];
    const chests: Array<{ id: string; x: number; y: number; afterIdx: number; unlocked: boolean }> = [];

    let cursorY = 12;
    items.forEach((item, idx) => {
      const sec = sectionByStart.get(idx);
      if (sec) {
        banners.push({
          label: sec.label,
          color: sec.color,
          y: cursorY,
          key: `sec-${idx}-${sec.label}`,
        });
        cursorY += bannerGap;
      } else if (item.id === currentId && idx > 0) {
        // Extra room so floating "Начать" bubble never overlaps the previous node's stars/title
        cursorY += isMobile ? 42 : 44;
      }

      const x = pathCenterX + offsets[idx % offsets.length];
      const centerY = cursorY + (isMobile ? 48 : 52);
      coords.push({ x, y: centerY });
      cursorY += rowHeight;

      // Insert a reward chest after every 3rd lesson (indices 2, 5, 8)
      if ((idx + 1) % 3 === 0) {
        const chestId = `${pathIdPrefix}-chest-${idx + 1}`;
        const prevThreeDone = items
          .slice(Math.max(0, idx - 2), idx + 1)
          .every((it) => it.completed);
        chests.push({
          id: chestId,
          x: pathCenterX,
          y: cursorY + chestGap * 0.42,
          afterIdx: idx,
          unlocked: prevThreeDone,
        });
        cursorY += chestGap;
      }
    });

    return { coords, banners, chests, totalHeight: Math.max(rowHeight, cursorY + 24) };
  }, [items, sectionByStart, currentId, bannerGap, rowHeight, chestGap, pathCenterX, offsets, isMobile, pathIdPrefix]);

  return (
    <div ref={pathRootRef} className="space-y-4 pb-6">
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
      <div
        className="relative mx-auto w-full flex justify-center overflow-x-clip"
        style={{ maxWidth: `${svgWidth}px`, minHeight: `${layout.totalHeight}px` }}
      >
        {/* Subtle Linear Chess Decor Along Edges (opacity 0.08, parallax transform only) */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {DECOR_ITEMS.map((spec, idx) => (
            <div
              key={`${spec.kind}-${idx}`}
              ref={(el) => {
                decorRefs.current[idx] = el;
              }}
              className="absolute text-[#FFFFFF] opacity-[0.08] will-change-transform"
              style={{
                top: `${spec.topPct}%`,
                [spec.side]: isMobile ? '2px' : '10px',
                transform: `translate3d(0, 0, 0) rotate(${spec.rotate}deg)`,
              }}
            >
              <DecorGlyph kind={spec.kind} />
            </div>
          ))}
        </div>

        {/* Connecting curved Bezier SVG lines (responsive width matching node percentages) */}
        <svg
          viewBox={`0 0 ${svgWidth} ${layout.totalHeight}`}
          preserveAspectRatio="none"
          className="pointer-events-none absolute top-0 left-0 w-full h-full overflow-visible"
          aria-hidden="true"
        >
          {layout.coords.slice(0, -1).map((from, idx) => {
            const to = layout.coords[idx + 1];
            const midY = (from.y + to.y) / 2;
            const d = `M ${from.x} ${from.y} C ${from.x} ${midY}, ${to.x} ${midY}, ${to.x} ${to.y}`;
            const isCompleted = items[idx].completed;
            const strokeColor = isCompleted ? getSectionColor(idx) : '#3C3A37';
            return (
              <path
                key={items[idx].id}
                d={d}
                fill="none"
                stroke={strokeColor}
                strokeWidth={isCompleted ? 7 : 6}
                strokeLinecap="round"
                strokeDasharray={isCompleted ? '100' : '8 10'}
                pathLength={100}
                vectorEffect="non-scaling-stroke"
                className={isCompleted ? 'animate-path-draw' : undefined}
              />
            );
          })}
        </svg>

        {/* Interactive Nodes, Section Banners & Reward Chests */}
        <div className="relative w-full" style={{ height: `${layout.totalHeight}px` }}>
          {/* Section Banners */}
          {layout.banners.map((b) => (
            <div
              key={b.key}
              className="absolute left-2 right-2 flex items-center gap-3"
              style={{ top: `${b.y}px` }}
            >
              <div className="h-[2px] flex-1 rounded-full" style={{ backgroundColor: `${b.color}55` }} />
              <div
                className="inline-flex items-center gap-2 rounded-[10px] bg-[#262421] border px-3.5 py-1.5 shadow-[0_4px_12px_rgba(0,0,0,0.3)]"
                style={{ borderColor: `${b.color}70` }}
              >
                <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: b.color }} />
                <span className="text-[13px] font-bold tracking-wide text-[#FFFFFF] whitespace-nowrap">
                  {b.label}
                </span>
              </div>
              <div className="h-[2px] flex-1 rounded-full" style={{ backgroundColor: `${b.color}55` }} />
            </div>
          ))}

          {/* Lesson Nodes */}
          {items.map((item, idx) => {
            const pos = layout.coords[idx];
            const isCurrent = item.id === currentId;
            const stars = getStars(item.bestAccuracy, item.completed);
            const isShaking = shakingId === item.id;
            const showTip = tooltipId === item.id;
            const size = isCurrent ? nodeSize + 8 : nodeSize;
            const secColor = getSectionColor(idx);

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
                          ? 'text-[#FFFFFF] hover:brightness-110'
                          : isCurrent
                            ? 'bg-[#81B64C] border-[#45753C] text-[#FFFFFF] shadow-[0_6px_22px_rgba(129,182,76,0.35)] hover:bg-[#90C35B]'
                            : 'bg-[#2E2C29] border-[#1F1D1B] text-[#81B64C] ring-2 ring-[#4A4743] hover:bg-[#3C3A37]'
                    }`}
                    style={{
                      width: `${size}px`,
                      height: `${size}px`,
                      ...(item.unlocked && item.completed
                        ? { backgroundColor: secColor, borderBottomColor: '#26242188' }
                        : undefined),
                    }}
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
                        className="absolute -right-0.5 -bottom-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#FFFFFF] text-[#262421] border-2 border-[#312E2B]"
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

                {/* Title wraps cleanly onto 2+ lines — NEVER truncated with ellipsis */}
                <span
                  className={`mt-1.5 text-center text-[13px] font-bold leading-snug break-words max-w-[136px] sm:max-w-[164px] ${
                    !item.unlocked ? 'text-[#8E8A84]' : 'text-[#FFFFFF]'
                  }`}
                >
                  {item.title}
                </span>
              </div>
            );
          })}

          {/* Reward Chests after every 3rd lesson */}
          {layout.chests.map((chest) => {
            const opened = openedChests.includes(chest.id);
            const justOpened = justOpenedChestId === chest.id;
            const showTip = chestTipId === chest.id;

            return (
              <div
                key={chest.id}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center z-10"
                style={{ left: `${(chest.x / svgWidth) * 100}%`, top: `${chest.y}px` }}
              >
                {showTip && (
                  <div
                    role="status"
                    className="mb-1.5 rounded-[8px] bg-[#1E1C1A] border border-[#3C3A37] px-2.5 py-1 text-[12px] font-semibold text-[#FFFFFF] whitespace-nowrap shadow-[0_6px_18px_rgba(0,0,0,0.55)] animate-study-fade-up"
                  >
                    {opened ? 'Награда получена (+1 ★)' : chest.unlocked ? '+1 ★ и достижение!' : 'Пройди 3 урока выше'}
                  </div>
                )}

                <ChestButton
                  unlocked={chest.unlocked}
                  opened={opened}
                  justOpened={justOpened}
                  onClick={() => {
                    if (opened) {
                      chessSounds.uiClick();
                      setChestTipId(chest.id);
                      window.setTimeout(() => setChestTipId((p) => (p === chest.id ? null : p)), 1600);
                      return;
                    }
                    if (!chest.unlocked) {
                      chessSounds.uiClick();
                      setChestTipId(chest.id);
                      window.setTimeout(() => setChestTipId((p) => (p === chest.id ? null : p)), 1800);
                      return;
                    }
                    chessSounds.fanfare();
                    setJustOpenedChestId(chest.id);
                    setChestTipId(chest.id);
                    onOpenChest?.(chest.id);
                    window.setTimeout(() => setJustOpenedChestId((p) => (p === chest.id ? null : p)), 700);
                    window.setTimeout(() => setChestTipId((p) => (p === chest.id ? null : p)), 2200);
                  }}
                />
                <span className="mt-1 text-[12px] font-semibold text-[#BABABA] whitespace-nowrap">
                  {opened ? 'Открыто' : chest.unlocked ? 'Награда!' : 'Сундук'}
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
              isMobile
                ? 'items-end justify-center pb-[calc(56px+env(safe-area-inset-bottom))]'
                : 'items-center justify-center p-4'
            }`}
            onClick={closeSheet}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={selectedItem.title}
              onClick={(e) => e.stopPropagation()}
              onTouchStart={(e) => {
                if (!isMobile) return;
                if (sheetDescRef.current && sheetDescRef.current.scrollTop > 0) {
                  touchStartYRef.current = null;
                  return;
                }
                touchStartYRef.current = e.touches[0].clientY;
              }}
              onTouchMove={(e) => {
                if (!isMobile || touchStartYRef.current === null) return;
                const dy = e.touches[0].clientY - touchStartYRef.current;
                if (dy > 0) {
                  if (!hasDraggedSheet) setHasDraggedSheet(true);
                  setDragOffsetY(dy);
                } else {
                  setDragOffsetY(0);
                }
              }}
              onTouchEnd={() => {
                if (!isMobile) return;
                if (dragOffsetY > 80) {
                  closeSheet();
                  return;
                }
                setDragOffsetY(0);
                touchStartYRef.current = null;
              }}
              style={
                isMobile
                  ? {
                      transform: dragOffsetY > 0 ? `translate3d(0, ${dragOffsetY}px, 0)` : undefined,
                      transition: dragOffsetY > 0 ? 'none' : 'transform 200ms ease-out',
                      maxHeight: 'min(70dvh, calc(var(--app-height, 100dvh) - 56px - env(safe-area-inset-bottom) - 12px))',
                    }
                  : undefined
              }
              className={`w-full bg-[#262421] border border-[#3C3A37] shadow-[0_14px_40px_rgba(0,0,0,0.65)] ${
                isMobile
                  ? 'rounded-t-[20px] px-5 pt-3 pb-4 flex flex-col overflow-hidden'
                  : 'max-w-[420px] rounded-[16px] p-6 space-y-5'
              } ${isMobile && hasDraggedSheet ? '' : 'animate-sheet-slide-up'}`}
            >
              {isMobile && (
                <div className="mx-auto mb-3 h-1.5 w-12 shrink-0 rounded-full bg-[#4B4844]" aria-hidden="true" />
              )}

              <div className="flex shrink-0 items-start justify-between gap-3">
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
                  onClick={closeSheet}
                  aria-label="Закрыть"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#BABABA] hover:bg-[#312E2B] hover:text-[#FFFFFF] cursor-pointer"
                >
                  <X className="w-5 h-5" strokeWidth={1.75} />
                </button>
              </div>

              <div
                ref={sheetDescRef}
                className={
                  isMobile
                    ? 'mt-3 min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain'
                    : 'space-y-4'
                }
              >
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

              <div className={isMobile ? 'shrink-0 pt-3' : 'pt-1'}>
                <button
                  type="button"
                  disabled={!selectedItem.isInteractive}
                  onClick={() => {
                    chessSounds.uiClick();
                    const id = selectedItem.id;
                    closeSheet();
                    onStartLesson(id);
                  }}
                  className="btn-chess-primary w-full h-[52px] min-h-[52px] flex items-center justify-center gap-2 rounded-[10px] text-[16px] font-bold cursor-pointer"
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
