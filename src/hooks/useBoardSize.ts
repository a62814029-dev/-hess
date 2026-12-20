import { useEffect, useRef, useState } from 'react';

interface UseBoardSizeOptions {
  /** Total vertical chrome reserved outside the board square (header + player bars/nav bar + paddings). */
  reservedVerticalPx?: number;
  /** Width reserved alongside the board (e.g. EvalBar + gap). */
  reservedHorizontalPx?: number;
  minSize?: number;
  maxSize?: number;
}

/**
 * Dynamically computes the chessboard pixel size so that on desktop it fits
 * completely inside 100vh without page scroll, and on mobile it fills width.
 */
export function useBoardSize({
  reservedVerticalPx = 220,
  reservedHorizontalPx = 0,
  minSize = 240,
  maxSize = 860,
}: UseBoardSizeOptions = {}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [boardSize, setBoardSize] = useState<number>(480);

  useEffect(() => {
    const compute = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const isDesktop = vw >= 1024;
      const elWidth = containerRef.current?.clientWidth ?? (isDesktop ? vw - 640 : vw - 16);
      const availableW = Math.max(minSize, elWidth - reservedHorizontalPx);

      if (!isDesktop) {
        // Mobile / tablet: board fills full available width cleanly
        setBoardSize(Math.floor(Math.min(maxSize, availableW)));
        return;
      }

      // Desktop: board strictly fits within viewport height minus header & margins
      const availableH = Math.max(minSize, vh - reservedVerticalPx);
      const size = Math.floor(Math.min(maxSize, availableW, availableH));
      setBoardSize(Math.max(minSize, size));
    };

    compute();
    window.addEventListener('resize', compute);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      observer = new ResizeObserver(compute);
      observer.observe(containerRef.current);
    }

    return () => {
      window.removeEventListener('resize', compute);
      observer?.disconnect();
    };
  }, [reservedVerticalPx, reservedHorizontalPx, minSize, maxSize]);

  return { containerRef, boardSize };
}
