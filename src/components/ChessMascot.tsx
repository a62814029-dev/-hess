import React, { useState } from 'react';
import { X } from 'lucide-react';
import { chessSounds } from '../utils/sounds';

interface ChessMascotProps {
  tip: string;
  cheer?: boolean;
  onDismiss?: () => void;
}

/** Reusable friendly chess knight mascot SVG (zero external assets). */
export const KnightMascotIcon: React.FC<{ className?: string }> = ({ className = 'h-10 w-10' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    {/* Warm mane highlight */}
    <path
      d="M33 10 C42 12 49 21 48 34 C47 38 45 43 44 46 L39 44 C41 36 42 26 36 18 Z"
      fill="#81B64C"
    />
    {/* Friendly knight head & neck */}
    <path
      d="M16 54 V49 L24 41 C23 35 26 30 30 27 L20 29 C16 29 14 25 16 21 C19 15 26 11 33 11 L36 6 L40 13 C45 18 46 28 43 41 L49 49 V54 Z"
      fill="#EBECD0"
      stroke="#262421"
      strokeWidth="2.5"
      strokeLinejoin="round"
    />
    {/* Cute eye */}
    <circle cx="28" cy="20" r="2.6" fill="#262421" />
    <circle cx="28.8" cy="19.2" r="0.9" fill="#FFFFFF" />
    {/* Gentle smile */}
    <path
      d="M18.5 26.2 C20.2 27.6 22.2 27.4 23.6 26.2"
      fill="none"
      stroke="#262421"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    {/* Green base collar */}
    <rect x="14" y="51" width="36" height="6" rx="3" fill="#81B64C" stroke="#262421" strokeWidth="2" />
  </svg>
);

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
