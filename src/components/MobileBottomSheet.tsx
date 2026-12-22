import React, { useRef } from 'react';
import { ChevronUp, X } from 'lucide-react';

interface MobileBottomSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  collapsedContent: React.ReactNode;
  title?: string;
  headerExtra?: React.ReactNode;
  children: React.ReactNode;
  barProgressPct?: number | null;
}

export const MobileBottomSheet: React.FC<MobileBottomSheetProps> = ({
  open,
  onOpenChange,
  collapsedContent,
  title = 'Детали',
  headerExtra,
  children,
  barProgressPct = null,
}) => {
  const barTouchStartY = useRef<number | null>(null);
  const sheetTouchStartY = useRef<number | null>(null);

  return (
    <>
      {/* Collapsed 1-line peek bar */}
      <button
        type="button"
        onClick={() => onOpenChange(true)}
        onTouchStart={(e) => {
          barTouchStartY.current = e.touches[0]?.clientY ?? null;
        }}
        onTouchEnd={(e) => {
          const startY = barTouchStartY.current;
          barTouchStartY.current = null;
          const endY = e.changedTouches[0]?.clientY ?? null;
          if (startY !== null && endY !== null && startY - endY > 22) {
            onOpenChange(true);
          }
        }}
        aria-expanded={open}
        className="relative flex h-[44px] w-full shrink-0 items-center justify-between gap-2 rounded-[6px] bg-[#262421] border border-[#3C3A37] px-3 text-left overflow-hidden cursor-pointer"
      >
        <div className="min-w-0 flex-1 flex items-center gap-2 text-[14px]">
          {collapsedContent}
        </div>
        <ChevronUp className="w-5 h-5 shrink-0 text-[#BABABA]" strokeWidth={1.75} />

        {barProgressPct !== null && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-[#312E2B]">
            <div
              className="h-full bg-[#81B64C] transition-all duration-200"
              style={{ width: `${Math.max(8, Math.min(100, barProgressPct))}%` }}
            />
          </div>
        )}
      </button>

      {/* Expanded 60% height overlay drawer */}
      {open && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/55"
            onClick={() => onOpenChange(false)}
          />
          <section
            role="dialog"
            aria-modal="true"
            aria-label={title}
            style={{ height: 'calc(var(--app-height, 100dvh) * 0.6)' }}
            className="fixed inset-x-0 bottom-[calc(56px+env(safe-area-inset-bottom))] z-50 flex flex-col rounded-t-[12px] bg-[#262421] border-t border-x border-[#3C3A37] shadow-[0_-10px_32px_rgba(0,0,0,0.6)] animate-fade-slide"
          >
            {/* Swipe-down header handle */}
            <div
              onTouchStart={(e) => {
                sheetTouchStartY.current = e.touches[0]?.clientY ?? null;
              }}
              onTouchEnd={(e) => {
                const startY = sheetTouchStartY.current;
                sheetTouchStartY.current = null;
                const endY = e.changedTouches[0]?.clientY ?? null;
                if (startY !== null && endY !== null && endY - startY > 36) {
                  onOpenChange(false);
                }
              }}
              className="flex min-h-[44px] shrink-0 items-center justify-between gap-2 border-b border-[#3C3A37] px-3 touch-none"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  aria-hidden="true"
                  className="inline-block h-1 w-8 rounded-full bg-[#5A5752] shrink-0"
                />
                <span className="truncate text-[14px] font-bold text-[#FFFFFF]">{title}</span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {headerExtra}
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  aria-label="Свернуть панель"
                  className="flex h-[44px] w-[44px] items-center justify-center rounded-[6px] text-[#BABABA] active:bg-[#312E2B] cursor-pointer"
                >
                  <X className="w-5 h-5" strokeWidth={1.75} />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 space-y-2.5">
              {children}
            </div>
          </section>
        </>
      )}
    </>
  );
};
