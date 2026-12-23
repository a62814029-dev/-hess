import React, { useId, useState } from 'react';
import { X } from 'lucide-react';
import { chessSounds } from '../utils/sounds';

interface ChessMascotProps {
  tip: string;
  cheer?: boolean;
  onDismiss?: () => void;
}

/**
 * Clean classic Staunton chess knight emblem (pure SVG, transparent background)
 * used as the sidebar brand mark next to "Шахматный тренер".
 */
export const BrandKnightIcon: React.FC<{ className?: string }> = ({ className = 'h-7 w-7' }) => (
  <svg viewBox="0 0 46 46" className={className} aria-hidden="true">
    <g transform="translate(-1, 1)">
      {/* Neck & chest (classic Staunton proportions) */}
      <path
        d="M 22,10 C 32.5,11 38.5,18 38,37.5 L 15,37.5 C 15,29.5 25,31.5 23,18"
        fill="#81B64C"
        stroke="#161513"
        strokeWidth="1.9"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {/* Sculpted mane shading along back edge */}
      <path
        d="M 24.4,11.8 C 32.2,13.6 36.4,19.8 36.1,36.4 L 30.8,36.4 C 31.3,22 28.4,15.8 23,12.8 Z"
        fill="#5D8C34"
      />
      {/* Subtle crest highlight */}
      <path
        d="M 24.8,12.4 C 30.8,14.2 34.4,19.8 34.3,34.4"
        fill="none"
        stroke="#B3DC77"
        strokeWidth="1.35"
        strokeLinecap="round"
        opacity="0.85"
      />
      {/* Head & muzzle fill (no seam line across neck) */}
      <path
        d="M 24,18 C 24.38,20.91 18.45,25.37 16,27 C 13,29 13.18,31.34 11,31 C 9.958,30.06 12.41,27.96 11,28 C 10,28 11.19,29.23 10,30 C 9,30 5.997,31 6,26 C 6,24 12,14 12,14 C 12,14 13.89,12.1 14,10.5 C 13.27,9.506 13.5,8.5 13.5,7.5 C 14.5,6.5 16.5,10 16.5,10 L 18.5,10 C 18.5,10 19.28,8.008 21,7 C 22,7 22,10 22,10 Z"
        fill="#81B64C"
      />
      {/* Brow highlight */}
      <path
        d="M 13.3,13.6 C 11.5,16.5 8.8,21.2 8.1,24"
        fill="none"
        stroke="#C4E58F"
        strokeWidth="1.25"
        strokeLinecap="round"
        opacity="0.8"
      />
      {/* Crisp outer contour of head */}
      <path
        d="M 24,18 C 24.38,20.91 18.45,25.37 16,27 C 13,29 13.18,31.34 11,31 C 9.958,30.06 12.41,27.96 11,28 C 10,28 11.19,29.23 10,30 C 9,30 5.997,31 6,26 C 6,24 12,14 12,14 C 12,14 13.89,12.1 14,10.5 C 13.27,9.506 13.5,8.5 13.5,7.5 C 14.5,6.5 16.5,10 16.5,10 L 18.5,10 C 18.5,10 19.28,8.008 21,7 C 22,7 22,10 22,10"
        fill="none"
        stroke="#161513"
        strokeWidth="1.9"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {/* Classic carved eye */}
      <ellipse cx="14.5" cy="15.5" rx="0.95" ry="1.6" transform="rotate(30 14.5 15.5)" fill="#161513" />
      {/* Carved nostril */}
      <circle cx="9.1" cy="25.3" r="0.95" fill="#161513" />
      {/* Stepped pedestal base */}
      <rect x="13" y="36.2" width="27" height="3.1" rx="1.2" fill="#81B64C" stroke="#161513" strokeWidth="1.7" />
      <rect x="11" y="38.8" width="31" height="3.4" rx="1.5" fill="#5D8C34" stroke="#161513" strokeWidth="1.7" />
      {/* Small golden 4-point spark accent */}
      <path
        d="M 38,7.5 L 39.7,12.3 L 44.5,14 L 39.7,15.7 L 38,20.5 L 36.3,15.7 L 31.5,14 L 36.3,12.3 Z"
        fill="#F6C84C"
        stroke="#161513"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
    </g>
  </svg>
);

/**
 * Exact pure-SVG vector recreation of the coach knight emblem (zero external assets)
 * used on the floating coach button and the daily coach tip card.
 */
export const KnightMascotIcon: React.FC<{ className?: string }> = ({ className = 'h-10 w-10' }) => {
  const uid = useId().replace(/:/g, '');
  const bodyGradId = `coach-body-${uid}`;
  const shadowGradId = `coach-shadow-${uid}`;
  const maneGradId = `coach-mane-${uid}`;
  const baseGradId = `coach-base-${uid}`;

  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={bodyGradId} x1="20%" y1="5%" x2="80%" y2="85%">
          <stop offset="0%" stopColor="#8FD261" />
          <stop offset="55%" stopColor="#84CC5A" />
          <stop offset="100%" stopColor="#7AC255" />
        </linearGradient>
        <linearGradient id={shadowGradId} x1="35%" y1="20%" x2="85%" y2="95%">
          <stop offset="0%" stopColor="#4F943D" />
          <stop offset="100%" stopColor="#498D39" />
        </linearGradient>
        <linearGradient id={maneGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#82CD5C" />
          <stop offset="55%" stopColor="#71B94F" />
          <stop offset="100%" stopColor="#5DA941" />
        </linearGradient>
        <linearGradient id={baseGradId} x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stopColor="#82C959" />
          <stop offset="32%" stopColor="#70B84E" />
          <stop offset="62%" stopColor="#5CA543" />
          <stop offset="100%" stopColor="#3F8134" />
        </linearGradient>
      </defs>

      {/* Main knight body & head with transparent eye cutout */}
      <path
        fillRule="evenodd"
        fill={`url(#${bodyGradId})`}
        d="M41.6 5.0 C42.1 5.1 42.4 4.8 43.3 5.2 C44.2 5.6 46.0 6.7 47.2 7.7 C48.3 8.7 49.7 10.2 50.6 11.5 C51.6 12.8 51.8 14.6 53.0 15.7 C54.3 16.8 56.7 17.1 58.4 18.2 C60.1 19.3 62.3 21.0 63.7 22.3 C65.0 23.6 65.9 24.5 67.0 26.3 C68.1 28.0 69.7 31.1 70.6 33.2 C71.5 35.2 72.0 36.9 72.5 39.1 C72.9 41.3 73.4 44.1 73.5 47.0 C73.5 49.8 73.2 53.1 72.6 56.6 C72.0 60.2 70.1 66.6 69.7 69.3 C69.3 72.1 69.7 72.7 70.0 74.1 C70.3 75.5 71.1 77.0 71.6 78.4 L26.7 78.2 C26.7 77.2 26.5 76.2 26.5 75.1 C26.6 74.1 26.6 73.2 27.1 71.7 C27.5 70.1 28.6 67.2 29.6 65.4 C30.6 63.6 30.7 63.1 33.3 60.4 C35.8 57.7 43.0 51.0 45.4 48.4 C47.9 45.8 47.7 45.8 48.5 44.4 C49.4 43.1 50.3 41.2 50.8 40.0 C51.4 38.8 51.5 38.0 51.7 37.1 C51.9 36.1 51.9 35.0 52.0 34.0 C51.3 35.1 50.4 36.7 49.7 37.5 C49.0 38.4 48.3 38.9 47.7 39.4 C47.0 39.9 46.5 40.2 45.7 40.5 C45.0 40.8 45.0 41.2 43.0 41.3 C41.0 41.5 35.4 41.4 33.5 41.5 C31.5 41.7 31.5 41.9 30.7 42.2 C29.9 42.6 29.2 42.8 28.3 43.6 C27.4 44.4 25.9 46.7 25.3 47.3 C24.6 48.0 24.6 47.8 24.1 47.8 C23.5 47.8 22.9 48.1 21.7 47.4 C20.5 46.7 17.6 44.6 16.6 43.5 C15.6 42.5 15.7 41.7 15.5 40.7 C15.4 39.7 15.5 38.1 15.7 37.1 C15.9 36.1 16.3 35.3 16.7 34.7 C17.1 34.0 16.6 34.5 18.1 33.3 C19.7 32.0 23.6 29.2 26.4 26.7 C29.2 24.3 33.4 19.7 35.7 17.8 C38.0 15.9 39.9 16.8 40.7 14.9 C41.6 13.0 40.9 7.7 41.0 6.1 C41.2 4.6 41.4 5.4 41.6 5.0 Z M43.3 23.0 C42.8 23.8 42.5 24.6 42.0 25.3 C41.4 26.0 40.6 27.0 39.8 27.5 C39.0 28.0 37.9 28.2 36.9 28.3 C35.9 28.5 34.8 28.3 33.7 28.3 C34.3 27.7 34.9 27.0 35.6 26.3 C36.2 25.7 36.8 25.0 38.0 24.5 C39.1 23.9 42.0 23.2 43.3 23.0 Z"
      />

      {/* Sculpted dark-green shadow inside the right side of the neck */}
      <path
        fill={`url(#${shadowGradId})`}
        d="M67.9 27.9 C68.5 28.9 69.0 29.5 69.6 30.9 C70.2 32.2 71.2 34.3 71.8 36.5 C72.3 38.7 73.0 42.6 73.3 44.7 C73.6 46.7 73.5 47.7 73.5 49.4 C73.4 51.2 73.4 52.5 72.8 55.7 C72.2 58.8 70.1 66.4 69.7 69.3 C69.2 72.3 69.7 72.7 70.0 74.1 C70.3 75.5 71.2 76.9 71.7 78.3 L39.6 78.3 C39.8 77.1 39.8 75.7 40.1 74.5 C40.3 73.3 40.4 72.4 41.1 70.9 C41.7 69.4 43.1 66.8 44.0 65.3 C45.0 63.8 44.7 64.0 47.0 61.6 C49.3 59.3 56.1 53.4 58.7 50.6 C61.3 47.8 62.3 45.7 63.4 44.1 C64.4 42.5 64.6 41.9 65.2 40.5 C65.8 39.0 66.6 36.6 67.0 35.1 C67.4 33.6 67.7 32.4 67.8 31.3 C68.0 30.2 67.9 29.0 67.9 27.9 Z"
      />

      {/* Detached curved mane crescent */}
      <path
        fill={`url(#${maneGradId})`}
        d="M52.1 7.7 C54.4 8.0 57.2 8.2 59.0 8.6 C60.7 9.0 62.0 9.6 63.2 10.1 C64.4 10.7 65.4 11.1 66.7 11.9 C67.9 12.8 69.8 14.1 71.1 15.2 C72.4 16.3 73.7 17.8 74.6 18.9 C75.6 20.0 76.1 20.8 76.9 22.0 C77.6 23.2 78.7 25.4 79.3 26.6 C79.9 27.8 80.1 28.6 80.5 29.7 C80.8 30.9 81.3 32.5 81.5 33.8 C81.8 35.1 82.0 36.2 82.0 38.1 C82.0 40.0 81.9 43.3 81.5 45.6 C81.1 48.0 80.1 50.3 79.3 52.6 C79.2 50.1 79.2 47.2 78.9 44.8 C78.6 42.5 78.2 40.4 77.6 38.1 C76.9 35.7 75.6 32.2 74.7 30.1 C73.8 28.0 72.9 26.4 71.9 25.0 C71.0 23.5 70.0 22.2 68.9 20.9 C67.7 19.6 66.1 18.0 64.8 17.0 C63.5 15.9 62.4 15.1 60.9 14.3 C59.3 13.4 56.5 12.5 55.1 11.5 C53.7 10.4 53.1 8.9 52.1 7.7 Z"
      />

      {/* Stepped pedestal base */}
      <path
        fill={`url(#${baseGradId})`}
        d="M29.6 81.9 L75.6 81.9 C76.3 83.1 76.7 84.6 77.7 85.7 C78.7 86.8 81.2 88.2 82.1 88.9 C83.0 89.6 82.9 89.7 83.3 90.3 C83.6 90.9 84.1 91.7 84.3 92.4 C84.5 93.1 84.4 94.0 84.5 94.8 L20.7 95.0 C20.7 94.2 20.6 93.3 20.8 92.6 C21.0 91.8 20.9 91.3 22.0 90.1 C23.1 89.0 26.5 86.7 27.7 85.4 C28.9 84.0 29.0 83.0 29.6 81.9 Z"
      />
    </svg>
  );
};

/** Original friendly chess knight companion (SVG, zero external assets). */
export const ChessMascot: React.FC<ChessMascotProps> = ({ tip, cheer = false, onDismiss }) => {
  const [bubbleOpen, setBubbleOpen] = useState(true);

  return (
    <div className="fixed bottom-[calc(70px+env(safe-area-inset-bottom))] right-3 lg:bottom-5 lg:right-5 z-30 flex items-end gap-2 pointer-events-none">
      {bubbleOpen && tip && (
        <div
          role="status"
          className="pointer-events-auto relative max-w-[200px] sm:max-w-[230px] rounded-[12px] bg-[#262421] border border-[#3C3A37] shadow-[0_8px_24px_rgba(0,0,0,0.45)] px-3 py-2.5 pr-7 text-[13px] font-medium leading-snug text-[#FFFFFF] animate-study-fade-up"
        >
          {tip}
          <button
            type="button"
            onClick={() => {
              chessSounds.uiClick();
              setBubbleOpen(false);
              onDismiss?.();
            }}
            aria-label="Скрыть подсказку"
            className="absolute top-1.5 right-1.5 flex h-5 w-5 items-center justify-center rounded-full text-[#BABABA] hover:bg-[#312E2B] hover:text-[#FFFFFF] cursor-pointer"
          >
            <X className="w-3 h-3" strokeWidth={2} />
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={() => {
          chessSounds.uiClick();
          setBubbleOpen((v) => !v);
        }}
        aria-label="Конь-помощник"
        className={`pointer-events-auto flex h-13 w-13 shrink-0 items-center justify-center rounded-full bg-[#262421] border-2 border-[#81B64C]/70 shadow-[0_6px_18px_rgba(0,0,0,0.45)] transition-transform active:scale-95 cursor-pointer ${
          cheer ? 'animate-mascot-cheer' : 'animate-mascot-bob'
        }`}
      >
        <KnightMascotIcon className="h-10 w-10" />
      </button>
    </div>
  );
};
