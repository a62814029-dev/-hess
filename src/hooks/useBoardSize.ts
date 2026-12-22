import { useEffect, useRef, useState } from 'react';
import { getVisualViewportHeight, MOBILE_BREAKPOINT_PX } from './useIsMobileViewport';

interface UseBoardSizeOptions {
  /** Total vertical chrome reserved outside the board square on desktop. */
  reservedVerticalPx?: number;
  /** Vertical chrome reserved outside the board square on mobile (<= 768px). */
  mobileReservedVerticalPx?: number;
  /** Width reserved alongside the board (e.g. EvalBar + gap). */
  reservedHorizontalPx?: number;
  /** Width reserved alongside the board on mobile (<= 768px). */
  mobileReservedHorizontalPx?: number;
  minSize?: number;
  maxSize?: number;
}

// Shared reactive latest board size for DebugPanel (D)
let currentReportedBoardSize = 480;
const boardSizeListeners = new Set<(size: number) => void>();

export function reportActiveBoardSize(size: number) {
  if (currentReportedBoardSize === size) return;
  currentReportedBoardSize = size;
  boardSizeListeners.forEach((cb) => cb(size));
}

export function getReportedBoardSize(): number {
  return currentReportedBoardSize;
}

export function subscribeBoardSize(cb: (size: number) => void): () => void {
  boardSizeListeners.add(cb);
  cb(currentReportedBoardSize);
  return () => {
    boardSizeListeners.delete(cb);
  };
}

/**
 * Computes fixed chessboard pixel dimensions:
 * - Mobile (<= 768px): min(screenWidth - 16 - mobileReservedH, visualViewportHeight - mobileReservedV)
 * - Desktop (> 768px): min(availableW, visualViewportHeight - reservedVerticalPx)
 * Uses visualViewport.height (no 100vh) so mobile browser bars never push the layout.
 */
export function useBoardSize({
  reservedVerticalPx = 220,
  mobileReservedVerticalPx = 276,
  reservedHorizontalPx = 0,
  mobileReservedHorizontalPx = 0,
  minSize = 220,
  maxSize = 860,
}: UseBoardSizeOptions = {}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [boardSize, setBoardSize] = useState<number>(() => {
    if (typeof window === 'undefined') return 480;
    const vw = window.innerWidth;
    const vh = getVisualViewportHeight();
    if (vw <= MOBILE_BREAKPOINT_PX) {
      const availW = vw - 16 - mobileReservedHorizontalPx;
      const availH = vh - mobileReservedVerticalPx;
      return Math.max(minSize, Math.floor(Math.min(maxSize, availW, availH)));
    }
    return 480;
  });

  useEffect(() => {
    const compute = () => {
      const vw = window.innerWidth;
      const vh = getVisualViewportHeight();

      if (vw <= MOBILE_BREAKPOINT_PX) {
        const availW = Math.max(minSize, vw - 16 - mobileReservedHorizontalPx);
        const availH = Math.max(minSize, vh - mobileReservedVerticalPx);
        const next = Math.max(minSize, Math.floor(Math.min(maxSize, availW, availH)));
        setBoardSize(next);
        reportActiveBoardSize(next);
        return;
      }

      const isDesktop = vw >= 1024;
      const elWidth = containerRef.current?.clientWidth ?? (isDesktop ? vw - 640 : vw - 16);
      const availableW = Math.max(minSize, elWidth - reservedHorizontalPx);

      if (!isDesktop) {
        // Tablet 769..1023 (unchanged)
        const next = Math.floor(Math.min(maxSize, availableW));
        setBoardSize(next);
        reportActiveBoardSize(next);
        return;
      }

      // Desktop: strictly fits within viewport height minus header & margins
      const availableH = Math.max(minSize, vh - reservedVerticalPx);
      const next = Math.max(minSize, Math.floor(Math.min(maxSize, availableW, availableH)));
      setBoardSize(next);
      reportActiveBoardSize(next);
    };

    compute();
    window.addEventListener('resize', compute);
    window.addEventListener('orientationchange', compute);
    const vv = window.visualViewport;
    vv?.addEventListener('resize', compute);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      observer = new ResizeObserver(compute);
      observer.observe(containerRef.current);
    }

    return () => {
      window.removeEventListener('resize', compute);
      window.removeEventListener('orientationchange', compute);
      vv?.removeEventListener('resize', compute);
      observer?.disconnect();
    };
  }, [
    reservedVerticalPx,
    mobileReservedVerticalPx,
    reservedHorizontalPx,
    mobileReservedHorizontalPx,
    minSize,
    maxSize,
  ]);

  return { containerRef, boardSize };
}
