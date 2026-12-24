import React from 'react';

interface KnSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
}

export const KnSwitch: React.FC<KnSwitchProps> = ({
  checked,
  onChange,
  label,
  description,
}) => (
  <label className="flex min-h-[44px] items-center justify-between gap-4 py-2.5 cursor-pointer select-none">
    <div className="min-w-0">
      <div className="text-[14px] font-medium text-[#FFFFFF] leading-snug">{label}</div>
      {description && (
        <div className="mt-0.5 text-[12px] text-[#9A9690] leading-snug">{description}</div>
      )}
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-[6px] border transition-colors duration-150 cursor-pointer ${
        checked
          ? 'bg-[#81B64C] border-[#81B64C]'
          : 'bg-[#312E2B] border-[#4B4844] hover:border-[#5E5A55]'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-4 w-4 rounded-[4px] bg-[#FFFFFF] transition-transform duration-150 ${
          checked ? 'translate-x-[22px]' : 'translate-x-[3px]'
        }`}
      />
    </button>
  </label>
);

interface KnProgressBarProps {
  value: number;
  tone?: 'green' | 'gold';
  heightClass?: string;
  ariaLabel?: string;
}

export const KnProgressBar: React.FC<KnProgressBarProps> = ({
  value,
  tone = 'green',
  heightClass = 'h-2',
  ariaLabel,
}) => {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={ariaLabel}
      className={`${heightClass} w-full overflow-hidden rounded-[4px] bg-[#312E2B]`}
    >
      <div
        className={`h-full rounded-[4px] transition-[width] duration-300 ease-out ${
          tone === 'gold' ? 'bg-[#F59E0B]' : 'bg-[#81B64C]'
        }`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
};

interface KnEmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export const KnEmptyState: React.FC<KnEmptyStateProps> = ({
  icon,
  title,
  description,
  action,
}) => (
  <div className="kn-panel flex flex-col items-center justify-center px-6 py-12 text-center">
    {icon && (
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-[10px] bg-[#312E2B] border border-[#3C3A37] text-[#BABABA]">
        {icon}
      </div>
    )}
    <h3 className="text-[16px] font-bold text-[#FFFFFF]">{title}</h3>
    {description && (
      <p className="mt-1.5 max-w-[360px] text-[13.5px] leading-relaxed text-[#BABABA]">
        {description}
      </p>
    )}
    {action && <div className="mt-4">{action}</div>}
  </div>
);
