import { HTMLAttributes, ReactNode, useId, useState } from 'react';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';

interface GlassInputProps {
  icon?: ReactNode;
  type?: 'text' | 'email' | 'password';
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoComplete?: string;
  inputMode?: HTMLAttributes<HTMLInputElement>['inputMode'];
  pattern?: string;
  maxLength?: number;
  error?: string;
  showPasswordLabel?: string;
  hidePasswordLabel?: string;
  disabled?: boolean;
}

export function GlassInput({
  icon,
  type = 'text',
  value,
  onChange,
  placeholder,
  autoComplete,
  inputMode,
  pattern,
  maxLength,
  error,
  showPasswordLabel = 'Show password',
  hidePasswordLabel = 'Hide password',
  disabled = false,
}: GlassInputProps) {
  const inputId = useId();
  const [revealed, setRevealed] = useState(false);

  const isPassword = type === 'password';
  const effectiveType = isPassword ? (revealed ? 'text' : 'password') : type;

  return (
    <div className="space-y-1">
      <div
        className={`relative flex h-[50px] items-center rounded-[8px] border bg-white transition-colors duration-150 ${
          error
            ? 'border-rose-500 ring-1 ring-rose-500/20'
            : 'border-[#d3d8e0] hover:border-[#b5bdc9] focus-within:border-[#0d192b]'
        }`}
      >
        {icon && (
          <label
            htmlFor={inputId}
            className="pointer-events-none flex h-full w-[44px] shrink-0 items-center justify-center text-[#8e96a3]"
          >
            {icon}
          </label>
        )}

        <input
          id={inputId}
          type={effectiveType}
          inputMode={inputMode}
          pattern={pattern}
          maxLength={maxLength}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${inputId}-error` : undefined}
          className={`h-full w-full bg-transparent ${
            icon ? 'pr-3' : 'px-4'
          } text-[15px] font-normal text-[#111827] placeholder:text-[#8c939f] focus:outline-none disabled:cursor-not-allowed disabled:opacity-60`}
        />

        {isPassword && (
          <button
            type="button"
            onClick={() => setRevealed((prev) => !prev)}
            aria-label={revealed ? hidePasswordLabel : showPasswordLabel}
            aria-pressed={revealed}
            className="mr-1.5 flex h-[40px] w-[40px] shrink-0 cursor-pointer items-center justify-center rounded-md text-[#9ca3af] transition-colors hover:text-[#4b5563] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d192b]"
          >
            {revealed ? (
              <Eye className="h-[19px] w-[19px]" strokeWidth={1.65} />
            ) : (
              <EyeOff className="h-[19px] w-[19px]" strokeWidth={1.65} />
            )}
          </button>
        )}
      </div>

      {error && (
        <p
          id={`${inputId}-error`}
          role="alert"
          className="flex items-start gap-1.5 pl-0.5 text-[12.5px] font-medium leading-snug text-rose-600"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
