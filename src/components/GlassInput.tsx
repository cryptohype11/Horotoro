import { ReactNode, useId, useState } from 'react';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';

interface GlassInputProps {
  icon: ReactNode;
  type?: 'text' | 'email' | 'password';
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoComplete?: string;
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
    <div className="space-y-1.5">
      <div
        className={`group relative flex h-[54px] items-center rounded-[14px] border transition-all duration-150 ${
          error
            ? 'border-rose-300/95 bg-rose-950/30 ring-2 ring-rose-400/25'
            : 'border-white/75 bg-white/[0.04] hover:border-white/95 hover:bg-white/[0.08] focus-within:border-white focus-within:bg-black/15 focus-within:ring-2 focus-within:ring-white/25'
        }`}
      >
        <label
          htmlFor={inputId}
          className="pointer-events-none flex h-full w-[52px] shrink-0 items-center justify-center text-white/95"
        >
          {icon}
        </label>

        <input
          id={inputId}
          type={effectiveType}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${inputId}-error` : undefined}
          className="h-full w-full bg-transparent pr-3 text-[16px] font-normal tracking-[0.01em] text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.2)] placeholder:font-normal placeholder:text-white/90 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
        />

        {isPassword && (
          <button
            type="button"
            onClick={() => setRevealed((prev) => !prev)}
            aria-label={revealed ? hidePasswordLabel : showPasswordLabel}
            aria-pressed={revealed}
            className="mr-1 flex h-[44px] w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-xl text-white/90 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            {revealed ? (
              <Eye className="h-[22px] w-[22px]" strokeWidth={1.65} />
            ) : (
              <EyeOff className="h-[22px] w-[22px]" strokeWidth={1.65} />
            )}
          </button>
        )}
      </div>

      {error && (
        <p
          id={`${inputId}-error`}
          role="alert"
          className="flex items-start gap-1.5 pl-1 text-[13px] font-medium leading-snug text-rose-100 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-300" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
