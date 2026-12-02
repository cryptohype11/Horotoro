import { ReactNode, useId } from 'react';
import { Check } from 'lucide-react';

interface GlassCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
  alignTop?: boolean;
}

export function GlassCheckbox({
  checked,
  onChange,
  children,
  alignTop = false,
}: GlassCheckboxProps) {
  const checkboxId = useId();

  return (
    <div className={`flex ${alignTop ? 'items-start' : 'items-center'} gap-2`}>
      <button
        id={checkboxId}
        type="button"
        role="checkbox"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative -ml-2 -my-2 flex h-[40px] w-[40px] shrink-0 cursor-pointer items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${
          alignTop ? 'mt-[-7px]' : ''
        }`}
      >
        <span
          className={`flex h-[22px] w-[22px] items-center justify-center rounded-[6px] transition-all duration-150 ${
            checked
              ? 'bg-gradient-to-br from-[#2ee84b] to-[#12b753] shadow-[0_3px_10px_rgba(24,200,82,0.45)]'
              : 'border border-white/75 bg-white/[0.06] hover:border-white'
          }`}
        >
          {checked && <Check className="h-[14px] w-[14px] text-white" strokeWidth={3.2} />}
        </span>
      </button>

      <label
        htmlFor={checkboxId}
        className="cursor-pointer select-none text-[14.5px] leading-[1.45] text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.22)]"
      >
        {children}
      </label>
    </div>
  );
}
