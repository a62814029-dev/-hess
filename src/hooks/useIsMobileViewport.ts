import { useEffect, useState } from 'react';

export const MOBILE_BREAKPOINT_PX = 768;

export function getVisualViewportHeight(): number {
  if (typeof window === 'undefined') return 800;
  return Math.round(window.visualViewport?.height ?? window.innerHeight);
}

/**
 * Tracks mobile viewport state (width <= 768px) and keeps `--app-height` synced
 * with `window.visualViewport.height` on resize and orientationchange.
 */
export function useIsMobileViewport(): { isMobile: boolean; viewportHeight: number } {
  const [state, setState] = useState(() => ({
    isMobile: typeof window !== 'undefined' ? window.innerWidth <= MOBILE_BREAKPOINT_PX : false,
    viewportHeight: getVisualViewportHeight(),
  }));

  useEffect(() => {
    const sync = () => {
      const vh = getVisualViewportHeight();
      const isMob = window.innerWidth <= MOBILE_BREAKPOINT_PX;
      document.documentElement.style.setProperty('--app-height', `${vh}px`);
      if (isMob && window.scrollY !== 0) {
        window.scrollTo(0, 0);
      }
      setState((prev) =>
        prev.isMobile === isMob && prev.viewportHeight === vh
          ? prev
          : { isMobile: isMob, viewportHeight: vh }
      );
    };

    sync();
    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', sync);
    const vv = window.visualViewport;
    vv?.addEventListener('resize', sync);
    vv?.addEventListener('scroll', sync);

    return () => {
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', sync);
      vv?.removeEventListener('resize', sync);
      vv?.removeEventListener('scroll', sync);
    };
  }, []);

  return state;
}
