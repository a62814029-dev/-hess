import React, { useRef, useState } from 'react';
import { ChevronUp, X } from 'lucide-react';

interface MobileBottomSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  collapsedContent?: React.ReactNode;
  hideCollapsedBar?: boolean;
  title?: string;
  headerExtra?: React.ReactNode;
  children: React.ReactNode;
  barProgressPct?: number | null;
}

export const MobileBottomSheet: React.FC<MobileBottomSheetProps> = ({
  open,
  onOpenChange,
  collapsedContent,
  hideCollapsedBar = false,
  title = 'Детали',
  headerExtra,
  children,
  barProgressPct = null,
}) => {
  const barTouchStartY = useRef<number | null>(null);
  const sheetTouchStartY = useRef<number | null>(null);
  const [dragY, setDragY] = useState(0);
  const [hasDragged, setHasDragged] = useState(false);

  const handleClose = () => {
    setDragY(0);
    setHasDragged(false);
    onOpenChange(false);
  };

  return (
    <>
      {/* Collapsed 1-line peek bar */}
      {!hideCollapsedBar && (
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
          className="relative flex h-[40px] w-full shrink-0 items-center justify-between gap-2 rounded-[8px] bg-[#262421] border border-[#3C3A37] px-3 text-left overflow-hidden transition-[transform,opacity] duration-200 active:scale-[0.985] cursor-pointer"
        >
          <div className="min-w-0 flex-1 flex items-center gap-2 text-[13px]">
            {collapsedContent}
          </div>
          <ChevronUp className="w-4 h-4 shrink-0 text-[#BABABA]" strokeWidth={2} />

          {barProgressPct !== null && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-[#312E2B]">
              <div
                className="h-full bg-[#81B64C] transition-all duration-200"
                style={{ width: `${Math.max(8, Math.min(100, barProgressPct))}%` }}
              />
            </div>
          )}
        </button>
      )}

      {/* Expanded 60% height overlay drawer */}
      {open && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/55 transition-opacity duration-200"
            onClick={handleClose}
          />
          <section
            role="dialog"
            aria-modal="true"
            aria-label={title}
            style={{
              height: 'calc(var(--app-height, 100dvh) * 0.6)',
              transform: dragY > 0 ? `translate3d(0, ${dragY}px, 0)` : undefined,
              transition: dragY > 0 ? 'none' : 'transform 200ms ease-out, opacity 200ms ease-out',
            }}
            className={`fixed inset-x-0 bottom-[calc(56px+env(safe-area-inset-bottom))] z-50 flex flex-col rounded-t-[16px] bg-[#262421] border-t border-x border-[#3C3A37] shadow-[0_-10px_32px_rgba(0,0,0,0.6)] ${
              hasDragged ? '' : 'animate-sheet-slide-up'
            }`}
          >
            {/* Swipe-down header handle */}
            <div
              onTouchStart={(e) => {
                sheetTouchStartY.current = e.touches[0]?.clientY ?? null;
                setHasDragged(true);
                setDragY(0);
              }}
              onTouchMove={(e) => {
                const startY = sheetTouchStartY.current;
                const curY = e.touches[0]?.clientY ?? null;
                if (startY !== null && curY !== null) {
                  setDragY(Math.max(0, curY - startY));
                }
              }}
              onTouchEnd={() => {
                if (dragY > 56) {
                  handleClose();
                } else {
                  setDragY(0);
                }
                sheetTouchStartY.current = null;
              }}
              className="flex min-h-[46px] shrink-0 items-center justify-between gap-2 border-b border-[#3C3A37] px-3.5 touch-none"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  aria-hidden="true"
                  className="inline-block h-1.5 w-9 rounded-full bg-[#5A5752] shrink-0"
                />
                <span className="truncate text-[15px] font-bold text-[#FFFFFF]">{title}</span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {headerExtra}
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Свернуть панель"
                  className="flex h-[40px] w-[40px] items-center justify-center rounded-[8px] text-[#BABABA] active:bg-[#312E2B] transition-transform duration-150 active:scale-[0.95] cursor-pointer"
                >
                  <X className="w-5 h-5" strokeWidth={1.75} />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 space-y-3">
              {children}
            </div>
          </section>
        </>
      )}
    </>
  );
};
