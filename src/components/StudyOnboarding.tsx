import React, { useState } from 'react';
import { ArrowRight, BookOpen, Compass, Star, X } from 'lucide-react';
import { chessSounds } from '../utils/sounds';

interface StudyOnboardingProps {
  onFinish: () => void;
}

const STEPS = [
  {
    icon: BookOpen,
    color: '#81B64C',
    title: 'Выбери урок',
    text: 'Нажми на дебют или кружок на дорожке.',
  },
  {
    icon: Compass,
    color: '#26C2A3',
    title: 'Решай на доске',
    text: 'Делай ходы прямо на доске. Подсказки всегда рядом.',
  },
  {
    icon: Star,
    color: '#F7C631',
    title: 'Получай звёзды',
    text: 'Пройди урок и открывай следующий шаг!',
  },
];

export const StudyOnboarding: React.FC<StudyOnboardingProps> = ({ onFinish }) => {
  const [stepIdx, setStepIdx] = useState(0);
  const current = STEPS[stepIdx];
  const Icon = current.icon;
  const isLast = stepIdx === STEPS.length - 1;

  const handleNext = () => {
    chessSounds.uiClick();
    if (isLast) {
      chessSounds.uiDing();
      onFinish();
    } else {
      setStepIdx((i) => i + 1);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Как заниматься"
    >
      <div className="relative w-full max-w-[360px] rounded-[18px] bg-[#262421] border border-[#3C3A37] shadow-[0_16px_44px_rgba(0,0,0,0.65)] p-6 text-center space-y-5 animate-study-fade-up">
        <button
          type="button"
          onClick={() => {
            chessSounds.uiClick();
            onFinish();
          }}
          aria-label="Пропустить"
          className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full text-[#BABABA] hover:bg-[#312E2B] hover:text-[#FFFFFF] cursor-pointer"
        >
          <X className="w-5 h-5" strokeWidth={1.75} />
        </button>

        {/* Step indicator dots */}
        <div className="flex items-center justify-center gap-2 pt-1">
          {STEPS.map((s, idx) => (
            <span
              key={s.title}
              className={`h-2 rounded-full transition-all duration-200 ${
                idx === stepIdx ? 'w-7 bg-[#81B64C]' : idx < stepIdx ? 'w-2 bg-[#81B64C]/55' : 'w-2 bg-[#3C3A37]'
              }`}
            />
          ))}
        </div>

        {/* Icon circle */}
        <div
          className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[#312E2B] border-2"
          style={{ borderColor: current.color }}
        >
          <Icon className="w-10 h-10" style={{ color: current.color }} strokeWidth={1.9} />
        </div>

        <div className="space-y-1.5">
          <div className="text-[12px] font-bold text-[#BABABA]">
            Шаг {stepIdx + 1} из {STEPS.length}
          </div>
          <h2 className="text-[22px] font-bold text-[#FFFFFF]">{current.title}</h2>
          <p className="text-[14px] text-[#E2E0DC] leading-snug">{current.text}</p>
        </div>

        <div className="space-y-2 pt-1">
          <button
            type="button"
            onClick={handleNext}
            className="btn-chess-primary w-full min-h-[52px] flex items-center justify-center gap-2 rounded-[10px] text-[16px] font-bold cursor-pointer"
          >
            {isLast ? 'Понятно!' : 'Дальше'}
            <ArrowRight className="w-5 h-5" strokeWidth={2} />
          </button>

          {!isLast && (
            <button
              type="button"
              onClick={() => {
                chessSounds.uiClick();
                onFinish();
              }}
              className="w-full py-2 text-[13px] font-semibold text-[#BABABA] hover:text-[#FFFFFF] cursor-pointer"
            >
              Пропустить
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
