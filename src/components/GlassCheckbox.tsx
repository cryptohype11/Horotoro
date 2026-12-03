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
        className={`relative -ml-2 -my-2 flex h-[40px] w-[40px] shrink-0 cursor-pointer items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d192b] ${
          alignTop ? 'mt-[-7px]' : ''
        }`}
      >
        <span
          className={`flex h-[18px] w-[18px] items-center justify-center rounded-[4px] transition-colors duration-150 ${
            checked
              ? 'border border-[#0d192b] bg-[#0d192b]'
              : 'border border-[#c4cbd6] bg-white hover:border-[#0d192b]'
          }`}
        >
          {checked && <Check className="h-[12px] w-[12px] text-white" strokeWidth={3} />}
        </span>
      </button>

      <label
        htmlFor={checkboxId}
        className="cursor-pointer select-none text-[13px] leading-[1.45] text-[#5c6470]"
      >
        {children}
      </label>
    </div>
  );
}
